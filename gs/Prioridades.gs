/* ---------- PRIORIDADES (aba Prioridades) ---------- */
function digitosOS(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
// Data/hora da aba Prioridades: Date, texto ou número serial do Sheets (dias desde 30/12/1899, sem fuso)
function msPrio(v) {
  if (typeof v === 'number' && v > 30000 && v < 80000) {
    const d = new Date(Math.round((v - 25569) * 864e5));
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()).getTime();
  }
  return msDataHora(v);
}
/**
 * Lê a aba Prioridades. Devolve { ok, n, mapa } onde mapa[protocolo só com dígitos] = { id, sol[], set[], jus[], rel, dt, n }.
 * A mesma OS pode ter vários pedidos: viram um registro só (n = quantidade de pedidos, dt = data do primeiro pedido).
 */
function lerPrioridades(ss) { return viaCache('prio', CACHE_TTL_DADOS, null, () => lerPrioridadesRaw(ss)); }
function lerPrioridadesRaw(ss) {
  const sh = ss.getSheetByName(ABA_PRIO);
  if (!sh) return { ok: false, n: 0, mapa: {}, motivo: 'A aba ' + ABA_PRIO + ' não foi encontrada.' };
  if (sh.getLastRow() < 2) return { ok: true, n: 0, mapa: {} };
  const v = sh.getDataRange().getValues();
  // linha do cabeçalho = a primeira (entre as 15 primeiras) que tem a célula "SOLICITANTE"
  let h = -1;
  for (let i = 0; i < Math.min(v.length, 15) && h < 0; i++) { if (v[i].some(c => chaveH(c) === 'solicitante')) h = i; }
  if (h < 0) h = 0;
  const ncol = v[h].length;
  // título da coluna: o da linha do cabeçalho ou, se estiver vazio, o da linha de cima (ex.: "DT REQUIS." fica uma linha acima)
  const cols = [];
  for (let j = 0; j < ncol; j++) cols.push(chaveH(v[h][j]) || (h > 0 ? chaveH(v[h - 1][j]) : ''));
  const exato = nomes => { for (let i = 0; i < nomes.length; i++) { const k = cols.indexOf(nomes[i]); if (k >= 0) return k; } return -1; };
  const contem = ws => { for (let j = 0; j < cols.length; j++) { if (cols[j] && ws.some(w => cols[j].indexOf(w) >= 0)) return j; } return -1; };
  let iProt = exato(['protocolo', 'protocolo novo', 'protocolo os', 'os', 'codigo']);
  if (iProt < 0) {                                   // coluna sem título: a que tem mais números de 8 ou mais dígitos
    let melhor = 0;
    for (let j = 0; j < ncol; j++) {
      let n = 0;
      for (let i = h + 1; i < Math.min(v.length, h + 60); i++) { if (/^\d{8,}$/.test(String(v[i][j]).trim())) n++; }
      if (n > melhor) { melhor = n; iProt = j; }
    }
  }
  if (iProt < 0) return { ok: false, n: 0, mapa: {}, motivo: 'Não achei a coluna do protocolo na aba ' + ABA_PRIO + '.' };
  const iSol = exato(['solicitante']), iSet = contem(['setor']), iJus = exato(['justificativa', 'motivo']),
        iRel = contem(['relato']), iDt = contem(['requis', 'data solicitacao', 'dt solicitacao']);
  const mapa = {}; let n = 0;
  for (let i = h + 1; i < v.length; i++) {
    const r = v[i], k = digitosOS(r[iProt]);
    if (k.length < 8) continue;
    const txt = j => j < 0 ? '' : corrigeTexto(r[j]).replace(/\s+/g, ' ').trim();
    const un = (arr, t) => { if (t && arr.indexOf(t) < 0) arr.push(t); };
    const dt = iDt < 0 ? null : msPrio(r[iDt]);
    let m = mapa[k];
    if (!m) { m = mapa[k] = { id: k, sol: [], set: [], jus: [], rel: '', dt: null, n: 0 }; n++; }
    m.n++;
    un(m.sol, txt(iSol)); un(m.set, txt(iSet)); un(m.jus, txt(iJus));
    const rel = txt(iRel); if (rel) m.rel = rel.length > 400 ? rel.slice(0, 400) + '…' : rel;   // vale o relato mais recente
    if (dt != null && (m.dt == null || dt < m.dt)) m.dt = dt;
  }
  return { ok: true, n: n, mapa: mapa };
}
// dados do pedido que vão junto da OS (compactos)
function prioInfo(m) { return { sol: m.sol.join(', '), set: m.set.join(', '), jus: m.jus.join(' / '), rel: m.rel, dt: m.dt, n: m.n }; }
// devolve a OS marcada como prioridade (prio = 1 e pr = dados do pedido); sem pedido, devolve a própria OS
function comPrio(item, id, pm) {
  const m = pm && pm.mapa ? pm.mapa[digitosOS(id)] : null;
  if (!m) return item;
  const c = Object.assign({}, item); c.prio = 1; c.pr = prioInfo(m);
  return c;
}
// o encerramento vale como atendimento se foi no dia do primeiro pedido ou depois
function prioValeEnc(m, dt) { return !!dt && (m.dt == null || dia(dt) >= dia(new Date(m.dt))); }

/**
 * Situação dos pedidos de prioridade (Backlog): cruza a aba Prioridades com a Base_Abertos e as abas de encerramento.
 *   pendente = ainda aberta (a tela conta pelas OS do backlog) · atendida = tem ENCERRAMENTO desde o pedido (lista dos últimos LIMITE_PRIO_DIAS dias)
 *   cancelada = só tem CANCELADO · sem registro = não está em nenhuma das bases
 * somenteNome (visão do técnico): só as atendidas por ele, sem canceladas nem sem registro.
 */
function situacaoPrioridades(ss, pm, bk, somenteNome, supsFiltro) {
  if (!pm || !pm.ok) return { ok: false };
  const ids = Object.keys(pm.mapa);
  const r = { ok: true, total: ids.length, atend: [], atendCortado: 0, cancel: 0, semReg: 0, semRegItens: [] };
  const abertas = {};
  (bk && bk.ok ? bk.itens : []).forEach(x => { const k = digitosOS(x.id); if (k) abertas[k] = 1; });
  try {
    const ab = lerAbertos(ss);
    if (ab.ok) Object.keys(ab.mapa).forEach(nm => { const m = ab.mapa[nm]; m.play.concat(m.agenda).forEach(it => { const k = digitosOS(it.protocolo); if (k) abertas[k] = 1; }); });
  } catch (e) {}
  const hoje = dia(new Date());
  const enc = {}, canc = {};
  const visita = (rows, ehHoje) => rows.forEach(x => {
    const k = digitosOS(idPrio(x, pm)), m = k && pm.mapa[k];
    if (!m) return;
    const dt = x.dt || (ehHoje ? hoje : null);
    if (x.st === 'ENCERRAMENTO' && prioValeEnc(m, dt)) {
      const d = dia(dt).getTime();
      if (!enc[k] || d < enc[k].d) enc[k] = { d: d, iso: isoDia(dia(dt)), at: x.at, tp: x.tp, cli: x.cli, cid: x.cid, bai: x.bai };
    } else if (x.st === 'CANCELADO') canc[k] = 1;
  });
  try {
    const base = lerAbaC(ss, ABA_BASE), hj = lerAbaC(ss, ABA_HOJE);
    const codsHoje = new Set(hj.rows.filter(x => x.cod).map(x => digitosOS(x.cod)));
    visita(base.rows.filter(x => !(x.cod && codsHoje.has(digitosOS(x.cod)))), false);   // vale a linha de Encerramentos_Hoje
    visita(hj.rows, true);
  } catch (e) { return { ok: false }; }
  const supT = lerSupervisoresTec(ss).mapa;
  const lim = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (LIMITE_PRIO_DIAS - 1)).getTime();
  const quem = somenteNome ? nomeKey(somenteNome) : '';
  const filtroSup = supsFiltro && supsFiltro.length ? supsFiltro : null;
  if (filtroSup) r.filtrado = true;
  const atend = [];
  ids.forEach(k => {
    if (abertas[k]) return;
    const m = pm.mapa[k], e = enc[k];
    if (e) {
      if ((quem && nomeKey(e.at) !== quem) || e.d < lim) return;
      if (filtroSup && filtroSup.indexOf(nomeKey(supT[nomeKey(e.at)] || '')) < 0) return;      // filtro de equipes aplicado no servidor
      atend.push({ id: m.id, iso: e.iso, ms: e.d, tec: e.at, sup: supT[nomeKey(e.at)] || '', tipo: e.tp, cli: e.cli, cid: e.cid, bai: e.bai, emp: empresaDe(e.tp, '', ''), cat: categoriaDe(e.tp), pr: prioInfo(m) });
    } else if (!quem && !filtroSup) {          // cancelada / sem registro não pertencem a equipe nenhuma: somem quando há filtro de equipes
      if (canc[k]) r.cancel++;
      else { r.semReg++; if (r.semRegItens.length < 100) r.semRegItens.push({ id: m.id, pr: prioInfo(m) }); }
    }
  });
  atend.sort((a, b) => b.ms - a.ms || a.id.localeCompare(b.id));
  if (atend.length > LIMITE_PRIO_LISTA) { r.atendCortado = atend.length - LIMITE_PRIO_LISTA; atend.length = LIMITE_PRIO_LISTA; }
  r.atend = atend;
  return r;
}
