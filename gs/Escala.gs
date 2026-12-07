/* ---------- ESCALA (aba Escala: todos os dias da semana) ---------- */
const MES_ABREV = { jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5, jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11 };
// cabeçalho de data: data real, "dd/mm/aaaa" ou "1/nov." (sem ano: o mais próximo de hoje). Devolve "aaaa-mm-dd" ou ''
function isoDataEscala(v) {
  if (v instanceof Date) return isNaN(v) ? '' : isoDia(dia(v));
  const t = String(v == null ? '' : v).trim();
  if (!t) return '';
  const l = lerData(t);
  if (l && /\d{1,2}\/\d{1,2}\/\d{4}/.test(t)) return isoDia(dia(l));
  const m = chave(t).match(/^(\d{1,2})\s*\/\s*([a-z]{3})/);
  if (!m || MES_ABREV[m[2]] == null) return '';
  const h = dia(new Date()); let y = h.getFullYear(); const mo = MES_ABREV[m[2]];
  if (mo - h.getMonth() > 6) y--; else if (h.getMonth() - mo > 6) y++;
  const d = new Date(y, mo, +m[1]);
  return d.getMonth() === mo ? isoDia(d) : '';
}
// tipo do código da célula (legenda: T = trabalho · F = folga · D.O. = day off · EXTRA = extra)
//   extra | trab | folga | dayoff | ferias | afast (INSS, atestado, licença...) | outro | vazio
function tipoEscala(cod) {
  const t = tipoLimpo(cod);
  if (!t) return 'vazio';
  if (t.indexOf('EXTRA') >= 0) return 'extra';
  if (t === 'T' || t === 'TRA' || t === 'TRABALHO' || t === 'ESCALA' || t === 'ESC') return 'trab';
  if (t === 'D O' || t === 'DO' || t.indexOf('DAY OFF') === 0 || t.indexOf('DAYOFF') === 0) return 'dayoff';
  if (t.indexOf('FERIAS') >= 0) return 'ferias';
  if (t === 'FOL' || t === 'F' || t.indexOf('F ') === 0 || t.indexOf('FOLGA') === 0) return 'folga';
  if (/^(INSS|AT |ATEST|AFAST|LICEN|FALTA|SUSPENS|BH |DECL|CARRO)/.test(t + ' ')) return 'afast';
  return 'outro';
}
// tipos que tiram o técnico da escala do dia (não está trabalhando)
const ESC_FORA = { folga: 1, dayoff: 1, ferias: 1, afast: 1 };
const ESC_JANELA_ANT = 120;   // dias antes de hoje guardados da escala (produção de dias passados)
const ESC_JANELA_POS = 31;    // dias depois de hoje guardados (escala futura)
const ESC_LISTA_POS = 14;     // datas futuras de escala/extra mostradas no filtro "Escala / extra"

function lerEscala(ss) { return prepEscala(viaCache('escala2', CACHE_TTL_DADOS, null, () => lerEscalaRaw(ss))); }
// o cache guarda a escala compacta; aqui ela ganha o acesso por dia (montado só para os dias usados)
function prepEscala(e) {
  if (!e || !e.ok) return e || { ok: false, datas: [] };
  const idx = {}; (e.dias || []).forEach((iso, i) => { idx[iso] = i; });
  const memo = {};
  e.temDia = iso => idx[iso] != null;
  e.mapaDia = iso => {                                  // { nomeKey: { c: código, t: tipo } } do dia (ou null fora da escala)
    if (memo[iso]) return memo[iso];
    const i = idx[iso]; if (i == null) return null;
    const cods = String(e.cods[i] || '').split('\u0001'), m = {};
    e.nomes.forEach((k, j) => { const c = cods[j] || ''; m[k] = { c: c, t: tipoEscala(c) }; });
    return (memo[iso] = m);
  };
  return e;
}
/** { ok, nomes: [nomeKey], dias: [iso], cods: [códigos do dia separados por \u0001, na ordem de nomes],
 *    datas: [{ iso, escala (dia de escala), nEscala, nExtra }] (só dias de escala ou com extra, para o filtro) } */
function lerEscalaRaw(ss) {
  const sh = ss.getSheetByName(ABA_ESC);
  if (!sh) return { ok: false, motivo: 'A aba ' + ABA_ESC + ' não foi encontrada.', datas: [] };
  const v = sh.getLastRow() < 2 ? [] : sh.getDataRange().getValues();
  let h = -1, iCol = -1;
  for (let i = 0; i < Math.min(v.length, 40) && h < 0; i++) { const k = v[i].findIndex(c => chaveH(c) === 'colaborador'); if (k >= 0) { h = i; iCol = k; } }
  if (h < 0) return { ok: false, motivo: 'Não achei a coluna COLABORADOR na aba ' + ABA_ESC + '.', datas: [] };
  // colunas de data do cabeçalho, só dentro da janela (a aba pode ter o ano inteiro); data repetida vale a primeira
  const hj = dia(new Date()), addD = n => isoDia(new Date(hj.getFullYear(), hj.getMonth(), hj.getDate() + n));
  const de = addD(-ESC_JANELA_ANT), ate = addD(ESC_JANELA_POS), ateLista = addD(ESC_LISTA_POS);
  const cols = [], vistos = {};
  for (let j = iCol + 1; j < v[h].length; j++) {
    const iso = isoDataEscala(v[h][j]);
    if (!iso || vistos[iso] || iso < de || iso > ate) continue;
    vistos[iso] = 1; cols.push({ j: j, iso: iso });
  }
  // pessoas: toda linha abaixo do cabeçalho com nome (a aba repete o cabeçalho COLABORADOR em cada bloco; essas linhas são puladas)
  const lin = {}, nomes = [];
  v.slice(h + 1).forEach(r => {
    const k = nomeKey(r[iCol]);
    if (!k || chaveH(k) === 'colaborador') return;
    if (lin[k]) { cols.forEach(c => { if (!String(lin[k][c.j] == null ? '' : lin[k][c.j]).trim()) lin[k][c.j] = r[c.j]; }); return; }   // nome repetido: completa os vazios
    lin[k] = r.slice(); nomes.push(k);
  });
  const dias = [], cods = [], datas = [];
  cols.forEach(c => {
    let nF = 0, nExt = 0, nTra = 0;
    const lst = nomes.map(k => {
      const cod = corrigeTexto(lin[k][c.j]).replace(/\s+/g, ' ').replace(/\u0001/g, '').trim(), t = tipoEscala(cod);
      if (t === 'folga' && /^F\b/i.test(sa(cod))) nF++;
      if (t === 'extra') nExt++; if (t === 'trab') nTra++;
      return cod;
    });
    dias.push(c.iso); cods.push(lst.join('\u0001'));
    const d = new Date(+c.iso.slice(0, 4), +c.iso.slice(5, 7) - 1, +c.iso.slice(8, 10)), fim = d.getDay() === 0 || d.getDay() === 6;
    const escala = fim || (nomes.length > 0 && nF / nomes.length >= ESC_FERIADO_PCT);
    if ((!escala && !nExt) || c.iso > ateLista) return;   // dia comum sem extra (ou longe demais): fora da lista do filtro
    datas.push({ iso: c.iso, escala: escala, nEscala: escala ? nTra : 0, nExtra: nExt });
  });
  datas.sort((a, b) => a.iso < b.iso ? 1 : -1);
  return { ok: true, nomes: nomes, dias: dias, cods: cods, datas: datas };
}

/* ---------- 5.9: tela Escala (calendário completo) — só gestores (supervisor, controlador e coordenador) ----------
   acao=escalaCal&mes=aaaa-mm (+ sups / outras como na Produção). Devolve o mês pedido (ou o atual) com todos os
   técnicos ativos do alcance do perfil: código de cada dia (como está na aba) e o tipo (trab, folga, dayoff, ferias,
   afast, extra, outro, vazio). meses = meses disponíveis na janela da escala. */
function acaoEscalaCal(p, a) {
  if (a.usr.papel === 'tecnico') return { ok: false, error: 'A escala completa é só para supervisor, controlador e coordenador.' };
  const e = lerEscala(a.ss);
  if (!e || !e.ok) return { ok: false, error: (e && e.motivo) || 'A escala não está disponível.' };
  const escopo = escopoProducao(a.usr, p, a.ss);
  const pos = {}; e.nomes.forEach((k, i) => { pos[k] = i; });
  const tecs = [];
  lerUsuarios(a.ss, ABA_TEC).forEach(u => {
    if (!u.ativo) return;
    if (escopo.set && !escopo.set[nomeKey(u.ref)]) return;
    const k = nomeKey(u.nome);
    tecs.push({ k: k, nome: up(u.nome), sup: u.ref, tipo: u.tipo || '', i: pos[k] });
  });
  const meses = []; e.dias.forEach(iso => { const m = iso.slice(0, 7); if (meses.indexOf(m) < 0) meses.push(m); });
  meses.sort();
  const hoje = isoDia(dia(new Date())), mHoje = hoje.slice(0, 7);
  const mes = /^\d{4}-\d{2}$/.test(String(p.mes || '')) && meses.indexOf(String(p.mes)) >= 0 ? String(p.mes) : meses.indexOf(mHoje) >= 0 ? mHoje : (meses[meses.length - 1] || mHoje);
  const idx = []; e.dias.forEach((iso, i) => { if (iso.slice(0, 7) === mes) idx.push(i); });
  idx.sort((x, y) => e.dias[x] < e.dias[y] ? -1 : 1);
  const colsDia = idx.map(i => String(e.cods[i] || '').split('\u0001'));
  const dias = idx.map((i, j) => {
    const iso = e.dias[i], d = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
    let nF = 0; colsDia[j].forEach(c => { if (tipoEscala(c) === 'folga' && /^F\b/i.test(sa(c))) nF++; });
    const fim = d.getDay() === 0 || d.getDay() === 6;
    return { iso: iso, sem: d.getDay(), fim: fim, feriado: !fim && e.nomes.length > 0 && nF / e.nomes.length >= ESC_FERIADO_PCT };
  });
  const pessoas = tecs.map(t => {
    const c = colsDia.map(l => t.i == null ? '' : (l[t.i] || ''));
    return { nome: t.nome, sup: t.sup, tipo: t.tipo, semEscala: t.i == null ? true : undefined, c: c, t: c.map(tipoEscala) };
  }).sort((x, y) => (x.sup || '').localeCompare(y.sup || '') || x.nome.localeCompare(y.nome));
  return { ok: true, mes: mes, meses: meses, hoje: hoje, dias: dias, pessoas: pessoas,
           supervisores: a.usr.papel === 'coordenador' || supVeOutras(a.usr, p) ? listaSupervisores(a.ss) : supervisoresDoControlador(a.ss, a.usr) };
}
