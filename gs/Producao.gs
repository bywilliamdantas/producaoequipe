/* ---------- utilidades ---------- */
// Conserta texto com acento "quebrado" (ex.: INSTALAÃ‡ÃƒO -> INSTALAÇÃO), que acontece quando a
// exportação foi lida com a codificação errada. Texto normal passa direto, sem alteração.
const CP1252 = {0x20AC:0x80,0x201A:0x82,0x0192:0x83,0x201E:0x84,0x2026:0x85,0x2020:0x86,0x2021:0x87,0x02C6:0x88,0x2030:0x89,0x0160:0x8A,0x2039:0x8B,0x0152:0x8C,0x017D:0x8E,0x2018:0x91,0x2019:0x92,0x201C:0x93,0x201D:0x94,0x2022:0x95,0x2013:0x96,0x2014:0x97,0x02DC:0x98,0x2122:0x99,0x0161:0x9A,0x203A:0x9B,0x0153:0x9C,0x017E:0x9E,0x0178:0x9F};
function corrigeTexto(s) {
  s = String(s == null ? '' : s);
  if (!/[\u00C2\u00C3]/.test(s)) return s;
  try {
    let h = '';
    for (const ch of s) {
      let c = ch.codePointAt(0);
      if (CP1252[c]) c = CP1252[c];
      if (c > 255) return s;
      h += '%' + (c < 16 ? '0' : '') + c.toString(16);
    }
    return decodeURIComponent(h);
  } catch (e) { return s; }
}
function sa(s) { return corrigeTexto(s).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function up(s) { return corrigeTexto(s).trim().toUpperCase(); }
function chave(s) { return sa(s).trim().toLowerCase(); }

// Normaliza o tipo: sem acento, maiúsculas, e qualquer sinal/espaço estranho
// (espaço não separável, hífen, ponto, espaço duplo) vira um único espaço.
function tipoLimpo(s) {
  return sa(corrigeTexto(s).toUpperCase()).replace(/[^A-Z0-9]+/g, ' ').trim();
}
function ehInstalacaoFibra(s) { return tipoLimpo(s).indexOf('INSTALACAO FIBRA') >= 0; }
// Prestação de contas e Liberação de combustível (abastecimento) seguem a mesma regra: ficam fora de Concluídos
// Tipos de OS que NÃO são contabilizados em lugar nenhum (Produção, Concluídos, Backlog): comparação por "contém", sem acento nem pontuação.
// Para incluir outro tipo, acrescente uma linha aqui (ex.: 'JEBNET INFORMACOES SOBRE TRANSFERENCIA DE ENDERECO').
const TIPOS_NAO_CONTAM = [
  'DNET INFORMACOES SOBRE TRANSFERENCIA DE ENDERECO'
];
function ehTipoNaoContado(s) {
  const t = tipoLimpo(s);
  for (let i = 0; i < TIPOS_NAO_CONTAM.length; i++) if (t.indexOf(TIPOS_NAO_CONTAM[i]) >= 0) return true;
  return false;
}
// Fora de Concluídos (e de Reabertura de Instalação/Pendência): prestação de contas, combustível e os tipos de TIPOS_NAO_CONTAM
function ehPrestacaoContas(s) {
  const t = tipoLimpo(s);
  return t.indexOf('PRESTACAO DE CONTAS') >= 0 || t.indexOf('COMBUSTIVEL') >= 0 || ehTipoNaoContado(s);
}

// Tipos que sempre contam como concluído (ver TIPOS_SEMPRE_CONTAM no topo)
function ehTipoSempreConta(s) {
  const t = tipoLimpo(s);
  for (let i = 0; i < TIPOS_SEMPRE_CONTAM.length; i++) if (t.indexOf(TIPOS_SEMPRE_CONTAM[i]) >= 0) return true;
  return false;
}
// Reabertura de verdade = coluna Reabertura = 1, exceto nos tipos que sempre contam
function ehReabertura(x) {
  return Number(String(x.re).replace(',', '.')) === 1 && !ehTipoSempreConta(x.tp);
}

// Classificação de UMA OS encerrada (fonte única da regra; usada por montar() e pelos testes).
//   cat: 'reabInst' | 'reabPend' | 'reabOutros' (reabertura) · 'outros' (prestação de contas / combustível) · 'inst' | 'pend' (contam como concluído)
function classificarOS(x) {
  const pc = ehPrestacaoContas(x.tp), inst = ehInstalacaoFibra(x.tp);
  // 6.2: reaberta e encerrada no MESMO DIA do primeiro encerramento (x.rd, ver marcarReabMesmoDia) conta também como concluída
  if (ehReabertura(x)) return { reab: true, concl: !!x.rd && !pc, cat: pc ? 'reabOutros' : inst ? 'reabInst' : 'reabPend', catC: inst ? 'inst' : 'pend' };
  if (pc) return { reab: false, concl: false, cat: 'outros' };
  return { reab: false, concl: true, cat: inst ? 'inst' : 'pend' };
}

/* ---------- metas por tipo de técnico ---------- */
function numPT(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const t = String(v == null ? '' : v).trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return isFinite(n) ? n : null;
}
// Aba Metas: Tipo | Meta I | Meta II | Meta III | Meta IV  ->  mapa['condominio'] = [3.5, 4.4, 5.5, 6.5]
function lerMetas(ss) { return viaCache('metas', CACHE_TTL_CFG, null, () => lerMetasRaw(ss)); }
function lerMetasRaw(ss) {
  const mapa = {}, sh = ss.getSheetByName(ABA_METAS);
  if (!sh || sh.getLastRow() < 2) return { ok: false, mapa: mapa };
  sh.getDataRange().getValues().slice(1).forEach(r => {
    const k = chave(r[0]);
    if (!k) return;
    const m = [1, 2, 3, 4].map(i => numPT(r[i]));
    if (m.some(x => x == null)) return;
    mapa[k] = m;
  });
  return { ok: Object.keys(mapa).length > 0, mapa: mapa };
}
// quantas metas (0 a 4) o valor já alcançou
function faixaMeta(v, metas) { let f = 0; metas.forEach(m => { if (v + 1e-9 >= m) f++; }); return f; }
// cor: abaixo de 1 de distância da Meta I = observação (laranja); mais longe = atenção (vermelho);
// Meta I = normal (verde); Meta II ou mais = acima (azul)
function nivelMeta(v, metas) {
  const f = faixaMeta(v, metas);
  if (f >= 2) return 'acima';
  if (f === 1) return 'normal';
  return v + 1e-9 >= metas[0] - 1 ? 'obs' : 'atencao';
}

// Cor da produção de um dia sem meta por tipo: até 2 = atenção · 3 = observação · 4 e 5 = normal · acima de 5 = acima
function nivelDia(c) { return c <= 2 ? 'atencao' : c === 3 ? 'obs' : c <= 5 ? 'normal' : 'acima'; }
// Nível (cor) do técnico. Única fonte da regra: o front só exibe o que vem daqui.
//   com metas do tipo -> nivelMeta da média por dia produzido
//   sem metas, período de um dia só -> nivelDia
//   sem metas, período longo -> metas Normal / Observação do período (aba Config)
function calcularNivel(o) {
  if (o.metas) return o.diasMeta ? nivelMeta(o.media, o.metas) : 'atencao';
  if (o.diario) return nivelDia(o.concl);
  return o.concl >= o.metaN ? 'normal' : o.concl >= o.metaO ? 'obs' : 'atencao';
}

function lerData(v) {
  if (v instanceof Date) return isNaN(v) ? null : v;
  const m = String(v || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
  const i = String(v || '').match(/(\d{4})-(\d{2})-(\d{2})/);
  return i ? new Date(+i[1], +i[2] - 1, +i[3]) : null;
}
function dia(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function isoDia(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
const NOMES_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/**
 * Seleção do calendário (Produção mensal). Parâmetros:
 *   dias  = "2026-05-03,2026-05-10"   (dias avulsos)
 *   meses = "2026-04,2026-05"         (meses inteiros; no mês atual vale só até hoje)
 * Devolve o conjunto de dias (chaves yyyy-mm-dd), o menor/maior dia e o rótulo.
 */
function lerSelecao(p, hoje) {
  const set = {}, meses = [];
  String(p.meses || '').split(',').forEach(s => {
    const m = s.trim().match(/^(\d{4})-(\d{2})$/);
    if (!m) return;
    const y = +m[1], mo = +m[2] - 1, n = new Date(y, mo + 1, 0).getDate();
    meses.push({ y: y, mo: mo });
    for (let d = 1; d <= n; d++) { const dt = new Date(y, mo, d); if (dt <= hoje) set[isoDia(dt)] = 1; }
  });
  const chavesMeses = {};
  meses.forEach(x => { chavesMeses[x.y + '-' + ('0' + (x.mo + 1)).slice(-2)] = 1; });
  let avulsos = 0;
  String(p.dias || '').split(',').forEach(s => {
    const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return;
    const dt = new Date(+m[1], +m[2] - 1, +m[3]);
    if (dt > hoje) return;
    const k = isoDia(dt);
    if (!set[k]) { set[k] = 1; avulsos++; }
  });
  const chaves = Object.keys(set).sort();
  const partes = [];
  if (meses.length === 1) partes.push(NOMES_MES[meses[0].mo] + ' de ' + meses[0].y);
  else if (meses.length > 1) {
    const anos = Array.from(new Set(meses.map(x => x.y)));
    const todosDoAno = anos.length === 1 && meses.length === (anos[0] === hoje.getFullYear() ? hoje.getMonth() + 1 : 12);
    partes.push(todosDoAno ? 'Ano ' + anos[0] : meses.length + ' meses');
  }
  if (avulsos) partes.push(avulsos + (avulsos === 1 ? ' dia' : ' dias'));
  const iso2d = k => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10));
  return {
    set: set, n: chaves.length,
    ini: chaves.length ? iso2d(chaves[0]) : null,
    fim: chaves.length ? iso2d(chaves[chaves.length - 1]) : null,
    rotulo: partes.length ? partes.join(' + ') : 'Calendário (sem seleção)'
  };
}
function br(d) { return Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd/MM/yyyy'); }

/**
 * Lê uma aba de encerramentos e devolve as linhas já normalizadas.
 * Cada aba tem as colunas localizadas pelo próprio cabeçalho.
 */
// versão com cache (Encerramentos_Hoje usa o carimbo B2 do Sincronismo; Encerramentos usa C2)
function lerAbaC(ss, nome) {
  const s = sincMemo(ss);
  return viaCache('aba:' + nome, CACHE_TTL_DADOS, nome === ABA_HOJE ? s.hoje : s.base, () => lerAba(ss, nome),
    v => { (v.rows || []).forEach(x => { x.dt = x.dt ? new Date(x.dt) : null; x.dtr = x.dtr ? new Date(x.dtr) : null; }); return v; });
}
// 6.2: lerAbaC + marca das reaberturas feitas no mesmo dia do primeiro encerramento (x.rd). Use sempre esta.
function lerAbaR(ss, nome) {
  const v = lerAbaC(ss, nome);
  try { marcarReabMesmoDia(ss, v.rows, nome === ABA_HOJE); } catch (e) {}
  return v;
}
// Reaberta no mesmo dia? 1) registro do sistema (aba Encerramentos_Registro: primeiro encerramento visto);
// 2) planilha: coluna "Data última reabertura" no mesmo dia da conclusão. Sem nenhum dos dois, segue a regra antiga.
function marcarReabMesmoDia(ss, rows, ehHoje) {
  if (!rows.some(x => ehReabertura(x))) return;
  const reg = lerRegistro(ss), hoje = isoDia(dia(new Date()));
  rows.forEach(x => {
    if (!ehReabertura(x)) return;
    const dFim = x.dt ? isoDia(dia(x.dt)) : (ehHoje ? hoje : '');
    const r = reg[x.cod] || (x.prot ? reg['p:' + x.prot] : null);
    if (r && r.dt) { x.rdOrig = r.dt; x.rd = isoDia(dia(new Date(r.dt))) === dFim; x.rdFonte = 'registro'; return; }
    if (x.dtr) { x.rd = isoDia(dia(x.dtr)) === dFim; x.rdFonte = 'planilha'; return; }
  });
}
// id para achar a OS na aba Prioridades: o Protocolo (quando a aba de encerramentos tem a coluna) ou o Código
function idPrio(x, pm) { return x.prot && pm && pm.mapa && pm.mapa[digitosOS(x.prot)] ? x.prot : x.cod; }
function lerAba(ss, nome) {
  const sh = ss.getSheetByName(nome);
  const dados = sh && sh.getLastRow() > 1 ? sh.getDataRange().getValues() : [];
  if (!dados.length) return { total: 0, rows: [] };

  const cab = dados[0].map(chave);
  const col = n => cab.indexOf(chave(n));
  const iAt = col('Atendente'), iSt = col('Status'), iTp = col('Tipo Solicitação'),
        iRe = col('Reabertura'), iDt = col('DT conclusão'), iAtr = col('Em atraso'), iCod = col('Código');
  const iProt = col('Protocolo'), iDtr = col('Data última reabertura');      // 6.2: protocolo do cliente e data da reabertura
  // cliente / cidade / bairro: tenta os nomes mais comuns e, se não achar, qualquer cabeçalho que contenha a palavra
  const acha = (nomes, contem) => {
    for (let i = 0; i < nomes.length; i++) { const k = col(nomes[i]); if (k >= 0) return k; }
    for (let j = 0; j < cab.length; j++) { if (contem.some(w => cab[j].indexOf(w) >= 0)) return j; }
    return -1;
  };
  const iCli = acha(['Cliente', 'Nome Cliente', 'Nome do Cliente', 'nome_cliente', 'Nome Completo Cliente'], ['cliente']);
  const iCid = acha(['Cidade'], ['cidade']);
  const iBai = acha(['Bairro'], ['bairro']);
  if (iAt < 0 || iSt < 0 || iTp < 0 || iRe < 0) {
    throw new Error('Cabeçalho da aba ' + nome + ' não reconhecido (precisa de Atendente, Status, Tipo Solicitação, Reabertura).');
  }

  const rows = dados.slice(1)
    .filter(r => iCod < 0 ? up(r[iAt]) : String(r[iCod]).trim() !== '')
    .map(r => ({
      at: up(r[iAt]),
      st: up(r[iSt]),
      tp: corrigeTexto(r[iTp]),
      re: String(r[iRe]).trim(),
      dt: iDt >= 0 ? lerData(r[iDt]) : null,
      atr: iAtr >= 0 ? up(r[iAtr]) : '',
      cod: iCod >= 0 ? String(r[iCod]).trim() : '',
      prot: iProt >= 0 ? String(r[iProt]).trim() : '',
      dtr: iDtr >= 0 ? lerData(r[iDtr]) : null,
      cli: iCli >= 0 ? corrigeTexto(r[iCli]).trim() : '',
      cid: iCid >= 0 ? corrigeTexto(r[iCid]).trim() : '',
      bai: iBai >= 0 ? corrigeTexto(r[iBai]).trim() : ''
    }));
  return { total: dados.length, rows: rows };
}

/**
 * Lê a aba Base_Abertos (solicitações ainda não atendidas) e agrupa por responsável.
 * Devolve { ok, mapa } onde mapa[nome] = { total, play: [...], agenda: [...] } (itens: {tipo, protocolo, cliente, cidade, bairro, status, emp}).
 * Cabeçalho aceita "em_play" ou "em play" (underscore e espaço são tratados igual).
 */
function nomeKey(s) { return sa(up(s)).replace(/\s+/g, ' '); }
function chaveH(s) { return chave(s).replace(/[_\s]+/g, ' '); }

function lerAbertos(ss) { return viaCache('abertos', CACHE_TTL_DADOS, sincMemo(ss).abertos, () => lerAbertosRaw(ss)); }
function lerAbertosRaw(ss) {
  const sh = ss.getSheetByName(ABA_ABERTOS);
  if (!sh) return { ok: false, mapa: {} };
  if (sh.getLastRow() < 2) return { ok: true, mapa: {} };
  const dados = sh.getDataRange().getValues();
  const cab = dados[0].map(chaveH);
  const col = n => cab.indexOf(chaveH(n));
  const iResp = col('responsavel'), iPlay = col('em_play'), iTipo = col('tipo_solicitacao'),
        iProt = col('protocolo_novo'), iNome = col('nome_cliente'), iNome2 = col('nome_completo_cliente'), iCid = col('cidade'),
        iBai = col('bairro'), iSt = col('status_solicitacao'), iEq = col('equipe_solicitacao'), iC1 = col('cat_1'),
        iAtr = col('em_atraso'), iPz = col('data_prazo');
  if (iResp < 0 || iPlay < 0) return { ok: false, mapa: {} };

  const txt = (r, i) => i < 0 ? '' : corrigeTexto(r[i]).trim();
  const mapa = {};
  dados.slice(1).forEach(r => {
    const k = nomeKey(r[iResp]);
    if (!k) return;
    if (ehTipoNaoContado(txt(r, iTipo))) return;          // tipo que não é contabilizado (Play, agenda e Ativos)
    const m = mapa[k] || (mapa[k] = { total: 0, play: [], agenda: [] });
    m.total++;
    const tipoOS = txt(r, iTipo);
    const item = {
      tipo: tipoOS,
      protocolo: txt(r, iProt),
      cliente: txt(r, iNome) || txt(r, iNome2),
      cidade: txt(r, iCid),
      bairro: txt(r, iBai),
      status: txt(r, iSt),                                       // status_solicitacao (Agendado, Remarcação, Tratamento Infra...)
      emp: empresaDe(tipoOS, txt(r, iEq), txt(r, iC1)),          // mesma regra do Backlog
      atr: iAtr >= 0 && nomeKey(r[iAtr]) === 'SIM' ? 1 : 0,        // 1 = OS em atraso (coluna em_atraso = Sim)
      pz: iPz < 0 ? null : msDataHora(r[iPz])                      // data_prazo em milissegundos (ou null)
    };
    if (nomeKey(r[iPlay]) === 'SIM') m.play.push(item);
    else m.agenda.push(item);   // agendado, ainda não iniciou
  });
  return { ok: true, mapa: mapa };
}

// 5.8: a data tem hora? (sem hora, a planilha guarda 00:00:00 e não serve para o Tempo Médio)
function temHora(d) { return d instanceof Date && !isNaN(d) && (d.getHours() || d.getMinutes() || d.getSeconds()); }
// 5.8: Tempo Médio = média dos intervalos entre encerramentos seguidos do mesmo dia; ult = último encerramento
function tempoEntreEnc(hs) {
  let soma = 0, n = 0, ult = null;
  Object.keys(hs || {}).forEach(k => {
    const l = hs[k].slice().sort((a, b) => a - b);
    for (let i = 1; i < l.length; i++) { const dm = (l[i] - l[i - 1]) / 60000; if (dm > 0 && dm < 600) { soma += dm; n++; } }
    if (l.length && (ult == null || l[l.length - 1] > ult)) ult = l[l.length - 1];
  });
  return { med: n ? Math.round(soma / n) : null, ult: ult };
}
// 5.7: status "Remarcação" (com ou sem acento, em qualquer caixa)
function ehRemarcacao(x) { return nomeKey(x && x.status).indexOf('REMARC') >= 0; }
// 5.7: supervisor pode ver a produção das outras equipes (opção do menu; o front manda outras=1).
// Vale só para a Produção (montar / detalhe); Backlog, Roteirizador e demais telas continuam com a equipe dele.
function supVeOutras(usr, p) { return usr.papel === 'supervisor' && String((p && p.outras) || '') === '1'; }
function escopoProducao(usr, p, ss) {
  if (supVeOutras(usr, p)) return escopoEquipes({ papel: 'coordenador' }, p.sups, ss);
  return escopoEquipes(usr, p.sups, ss);
}

/* ---------- principal ---------- */
function montar(p, a) {
  const ss = a.ss, usr = a.usr, cfg = a.cfg;
  const escopo = escopoProducao(usr, p, ss);              // equipes que o perfil pode ver (validado no servidor; o parâmetro nunca é confiado)

  // técnicos ativos (aba Técnicos: Técnico | Supervisor | Login | Senha | Ativo)
  // técnico logado enxerga só a si mesmo; controlador só a equipe dele; supervisor e coordenador recebem todos (o painel filtra por equipe)
  const tecs = [];
  const escIso = /^\d{4}-\d{2}-\d{2}$/.test(String(p.escala || '')) ? String(p.escala) : '';
  let esc = null, nEsc = 0, nExt = 0;
  if (usr.papel !== 'tecnico') { try { esc = lerEscala(ss); } catch (e) { esc = null; } }     // técnico não usa o filtro de escala
  const escDia = escIso && esc && esc.ok ? (esc.mapaDia(escIso) || {}) : null;
  lerUsuarios(ss, ABA_TEC).forEach(u => {
    if (!u.ativo) return;
    if (usr.papel === 'tecnico' && nomeKey(u.nome) !== nomeKey(usr.nome)) return;
    if (usr.papel !== 'tecnico' && escopo.set && !escopo.set[nomeKey(u.ref)]) return;          // supervisor / controlador: só a equipe; coordenador: as pedidas
    let escReg = null;
    if (escDia) {                                    // filtro de escala: só quem está de escala (TRA em dia de escala) ou de extra na data
      const e = escDia[nomeKey(u.nome)];
      if (!e || e.t === 'vazio' || !(e.t === 'extra' || (e.t === 'trab' && esc.datas.some(d => d.iso === escIso && d.escala)))) return;
      escReg = { tp: e.t === 'extra' ? 'extra' : 'escala', cod: e.c };
      if (e.t === 'extra') nExt++; else nEsc++;
    }
    tecs.push({ nome: up(u.nome), supervisor: u.ref, tipo: u.tipo, esc: escReg, tel: u.contato && u.contato.length >= 10 ? u.contato : '' });
  });

  const hoje = dia(new Date());
  const per = String(p.periodo || 'hoje');
  let pm = { ok: false, mapa: {} };
  try { pm = lerPrioridades(ss); } catch (e) {}      // sem a aba Prioridades (ou com erro) o painel funciona igual, sem marcas

  // quais abas entram, conforme o filtro
  const usaBase = per !== 'hoje';
  const usaHoje = per !== 'ontem' && per !== 'ultimo';

  try { registrarEncerramentosAuto(ss); } catch (e) {}      // 6.2: guarda o primeiro encerramento de cada OS (no máx. a cada 5 min)
  const base = usaBase ? lerAbaR(ss, ABA_BASE) : { total: 0, rows: [] };
  const hojeAba = usaHoje ? lerAbaR(ss, ABA_HOJE) : { total: 0, rows: [] };

  // linhas de Encerramentos_Hoje sem data de conclusão valem como "hoje"
  hojeAba.rows.forEach(x => { if (!x.dt) x.dt = hoje; });

  // se a mesma OS está nas duas abas, vale a de Encerramentos_Hoje
  const codsHoje = new Set(hojeAba.rows.filter(x => x.cod).map(x => x.cod));
  let linhas = base.rows.filter(x => !(x.cod && codsHoje.has(x.cod))).concat(hojeAba.rows);

  // período
  const datas = linhas.map(x => x.dt).filter(Boolean).map(dia);
  const minD = datas.length ? new Date(Math.min.apply(null, datas)) : hoje;
  const maxD = datas.length ? new Date(Math.max.apply(null, datas)) : hoje;
  let ini = minD, fim = maxD, rotulo = 'Todo o período da base', filtra = true, sel = null;
  const addDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  if (per === 'cal') { sel = lerSelecao(p, hoje); ini = sel.ini || hoje; fim = sel.fim || hoje; rotulo = sel.rotulo; filtra = false; }
  else if (per === 'tudo') { filtra = false; }
  else if (per === 'ultimo') { ini = fim = maxD; rotulo = 'Último dia com dados'; }
  else if (per === 'hoje') { ini = fim = hoje; rotulo = 'Hoje'; filtra = false; } // a aba já é só de hoje
  else if (per === 'ontem') { ini = fim = addDias(hoje, -1); rotulo = 'Ontem'; }
  else if (per === '7d') { ini = addDias(hoje, -6); fim = hoje; rotulo = 'Últimos 7 dias'; }
  else if (per === 'mes') { ini = new Date(hoje.getFullYear(), hoje.getMonth(), 1); fim = hoje; rotulo = 'Mês atual'; }
  else if (per === 'custom' && p.ini && p.fim) { ini = lerData(p.ini); fim = lerData(p.fim); rotulo = 'Personalizado'; }
  if (sel) {
    linhas = linhas.filter(x => x.dt && sel.set[isoDia(dia(x.dt))]);
  } else if (filtra) {
    linhas = linhas.filter(x => x.dt && dia(x.dt) >= ini && dia(x.dt) <= fim);
  }
  // no calendário a meta considera só os dias realmente selecionados (e não o intervalo todo)
  const nDias = sel ? Math.max(1, sel.n) : Math.max(1, Math.round((fim - ini) / 86400000) + 1);
  // período de um dia só (Hoje, Ontem ou início = fim): sem meta por tipo, o nível segue nivelDia
  const diario = per === 'hoje' || per === 'ontem' || !!(ini && fim && isoDia(ini) === isoDia(fim));
  // escala do dia (aba Escala): num período de um dia só, cada técnico ganha a situação na escala (T, F, D.O. ...)
  // e quem está de folga / day off / férias / afastado sai da lista padrão da tela (o botão "Mostrar todos" traz de volta)
  const escDiaIso = diario && !escIso && esc && esc.ok && ini ? isoDia(dia(ini)) : '';
  const escMapaDia = escDiaIso && esc.temDia(escDiaIso) ? esc.mapaDia(escDiaIso) : null;
  const leve = String(p.leve || '') === '1';   // resposta leve: sem as listas de OS (vêm sob demanda por acao=detalhe)

  // comparativo (Etapa 13): concluídos por técnico no dia anterior e no mesmo dia da semana passada (mesma regra de concluídos, aba Encerramentos)
  let cmpAnt = null, cmpSem = null;
  if (per === 'hoje' || per === 'ontem') {
    const diaBase = per === 'hoje' ? hoje : addDias(hoje, -1);
    const nomes = {}; tecs.forEach(t => { nomes[nomeKey(t.nome)] = 1; });
    try {
      const rb = lerAbaR(ss, ABA_BASE).rows;
      cmpAnt = concluidosPorTecnicoDia(rb, addDias(diaBase, -1), nomes);
      cmpSem = concluidosPorTecnicoDia(rb, addDias(diaBase, -7), nomes);
    } catch (e) { cmpAnt = cmpSem = null; }
  }

  // contagem por técnico
  const mapa = {};
  tecs.forEach(t => { mapa[nomeKey(t.nome)] = { dias: {}, reabInst: 0, reabPend: 0, inst: 0, pend: 0, concl: 0, outros: 0, reabOutros: 0, cancel: 0, atraso: 0, naBase: false, conclItens: [], reabItens: [], prioAtend: 0, hs: {} }; });
  linhas.forEach(x => {
    const m = mapa[nomeKey(x.at)];
    if (!m) return;
    m.naBase = true;
    if (x.st === 'CANCELADO') m.cancel++;
    if (x.st !== 'ENCERRAMENTO') return;
    // controle por dia (dia produzido = ao menos um encerramento no dia)
    const kd = x.dt ? isoDia(dia(x.dt)) : '';
    const dd = kd ? (m.dias[kd] || (m.dias[kd] = { concl: 0, prod: 0, prio: 0 })) : { concl: 0, prod: 0, prio: 0 };
    dd.prod++;
    // 5.8: horários dos encerramentos (Tempo Médio e hora do último encerramento); só quando a data traz a hora
    if (kd && temHora(x.dt)) (m.hs[kd] || (m.hs[kd] = [])).push(x.dt.getTime());
    // prioridade atendida: o protocolo está na aba Prioridades e o encerramento é do dia do pedido ou depois
    const pmx = pm.ok ? pm.mapa[digitosOS(idPrio(x, pm))] : null;
    if (pmx && prioValeEnc(pmx, x.dt)) { m.prioAtend++; dd.prio++; }
    const cls = classificarOS(x);
    // Reabertura: conta só nas colunas de reabertura e sai de todo o resto
    // (Prestação de contas / combustível reabertos vão só para "Reab. prest. contas")
    if (cls.reab) {
      if (cls.cat === 'reabOutros') m.reabOutros++;
      else if (cls.cat === 'reabInst') m.reabInst++;
      else m.reabPend++;
      // 5.7: lista das reaberturas (aberta ao tocar em Reab. Inst. / Reab. Pend. na tela do técnico)
      if (m.reabItens.length < LIMITE_CONCL_ITENS) m.reabItens.push(comPrio({
        tipo: x.tp, protocolo: x.prot || x.cod, cliente: x.cli, cidade: x.cid, bairro: x.bai,
        status: x.rd ? 'Reaberta no mesmo dia' : 'Reaberta', emp: empresaDe(x.tp, '', ''), cat: cls.cat
      }, idPrio(x, pm), pm));
      if (!cls.concl) return;            // 6.2: reaberta no mesmo dia do primeiro encerramento segue e conta também em Concluídos
    }
    // Prestação de contas / combustível: só em "Outros tipos", fora de Instalação, Pendência e Concluídos
    const catC = cls.reab ? cls.catC : cls.cat;
    if (catC === 'outros') m.outros++;
    else {
      if (catC === 'inst') m.inst++; else m.pend++;
      m.concl++;
      dd.concl++;
      // detalhe da OS concluída (aberto ao clicar no valor de Concluídos); limite de segurança por técnico
      if (m.conclItens.length < LIMITE_CONCL_ITENS) {
        m.conclItens.push(comPrio({
          tipo: x.tp, protocolo: x.prot || x.cod, cliente: x.cli, cidade: x.cid, bairro: x.bai,
          status: x.rd ? 'Concluído (reaberta no mesmo dia)' : 'Concluído', emp: empresaDe(x.tp, '', ''), cat: catC     // cat: inst | pend (5.7: Pendências / Instalações clicáveis)
        }, idPrio(x, pm), pm));
      }
    }
    if (x.atr.indexOf('SIM') === 0) m.atraso++;
  });

  const ab = lerAbertos(ss);

  const metaN = cfg.metaNormal * nDias, metaO = cfg.metaObs * nDias;
  const mt = lerMetas(ss);
  const tecnicos = tecs.map(t => {
    const m = mapa[nomeKey(t.nome)];
    const a = ab.mapa[nomeKey(t.nome)];
    const agendaN = a ? a.total : 0;
    const produziu = (m.concl + m.outros + m.reabInst + m.reabPend + m.reabOutros) > 0;
    const ativo = produziu || (per === 'hoje' && (!ab.ok || agendaN > 0));

    // metas do tipo (aba Metas) e métricas por dia produzido
    const metas = mt.mapa[chave(t.tipo)] || null;
    const diasArr = Object.keys(m.dias).sort().filter(k => m.dias[k].prod > 0).map(k => {
      const c = m.dias[k].concl;
      return { iso: k, d: k.slice(8, 10) + '/' + k.slice(5, 7), concl: c, prio: m.dias[k].prio || 0,
               faixa: metas ? faixaMeta(c, metas) : null, nivel: metas ? nivelMeta(c, metas) : null };
    });
    const diasProd = diasArr.length;
    const diasMeta = per === 'hoje' ? (ativo ? 1 : 0) : diasProd;      // dias que entram na meta / GAP
    const metaRef = metas ? metas[cfg.metaGap - 1] : cfg.metaPadrao;
    const metaPer = Math.round(metaRef * diasMeta * 100) / 100;
    const media = diasMeta ? Math.round(m.concl / diasMeta * 100) / 100 : 0;
    const nivel = calcularNivel({ metas: metas, diasMeta: diasMeta, media: media, concl: m.concl, diario: diario, metaN: metaN, metaO: metaO });
    const tk = nomeKey(t.nome);
    const playIt = a ? a.play.map(it => comPrio(it, it.protocolo, pm)) : [];       // OS em execução / agendadas, com a marca de prioridade
    const agIt = a ? a.agenda.map(it => comPrio(it, it.protocolo, pm)) : [];
    const eD = escMapaDia ? escMapaDia[tk] : null;
    const escSit = !escMapaDia ? undefined : (eD && eD.t !== 'vazio' ? eD.t : 'sem');      // 'sem' = não está na escala (continua aparecendo)
    const regTec = {
      nome: t.nome, supervisor: t.supervisor, tipo: t.tipo, tel: t.tel,
      reabInst: m.reabInst, reabPend: m.reabPend, inst: m.inst, pend: m.pend, concl: m.concl,
      outros: m.outros, reabOutros: m.reabOutros, cancel: m.cancel, atraso: m.atraso,
      nivel: nivel,
      escTipo: t.esc ? t.esc.tp : undefined, escCod: t.esc ? t.esc.cod : undefined,    // só com o filtro de escala ligado
      escSit: escSit, escDiaCod: eD && eD.c ? eD.c : undefined,                         // escala do dia (só em período de um dia)
      // fora da escala do dia: folga / D.O. / férias / afastado e sem produção nem OS em play (quem trabalhou continua na lista)
      escFora: escSit && ESC_FORA[escSit] && !produziu && !playIt.length ? true : undefined,
      metasTipo: metas,                 // [Meta I, II, III, IV] ou null (sem Tipo / Tipo fora da aba Metas)
      metaRef: metaRef,                 // meta diária usada no GAP
      diasProd: diasProd, diasMeta: diasMeta,
      metaPer: metaPer,                 // meta do período = metaRef x dias produzidos
      gap: Math.round((m.concl - metaPer) * 100) / 100,
      media: media,
      dias: diasArr.slice(-62),         // detalhe diário (últimos 62 dias produzidos)
      semBase: !m.naBase,
      play: !ab.ok ? 'na' : agendaN ? (a.play.length ? 'play' : 'parado') : (produziu ? 'fim' : 'vazio'),
      produziu: produziu,
      // ativo: agendado (só no filtro Hoje) ou com encerramento no período; sem a base de abertos, em Hoje conta todos
      ativo: ativo,
      conclItens: m.conclItens,
      reabItens: m.reabItens,
      playItens: playIt,
      agendaItens: agIt,
      agenda: agendaN,
      // contadores para o detalhamento (a resposta leve não traz as listas): OS em atraso e prioridades
      playAtr: playIt.filter(x => x.atr).length, agendaAtr: agIt.filter(x => x.atr).length,
      prioPend: playIt.concat(agIt).filter(x => x.prio).length,   // prioridades ainda na agenda do técnico
      remarc: playIt.concat(agIt).filter(ehRemarcacao).length,     // 5.7: OS agendadas com ele com status Remarcação
      prioAtend: m.prioAtend                                       // prioridades atendidas por ele no período
    };
    const tmp = tempoEntreEnc(m.hs);
    regTec.tmMed = tmp.med;           // 5.8: minutos médios entre um encerramento e o próximo, no mesmo dia (null = sem hora suficiente)
    regTec.ultEnc = tmp.ult;          // 5.8: hora (ms) do último encerramento do período
    if (cmpAnt) { regTec.cmpOntem = cmpAnt[tk] || 0; regTec.cmpSemana = cmpSem[tk] || 0; }   // comparativo por técnico (o front soma os visíveis)
    return leve ? aliviarTecnico(regTec) : regTec;
  });

  const sinc = lerSinc(ss);

  const resp = {
    ok: true,
    usuario: usuarioPublico(usr),
    titulo: cfg.titulo, subtitulo: cfg.subtitulo,
    atualizado: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM HH:mm'),
    // horários da aba Sincronismo (milissegundos): B2 = Encerramentos_Hoje, C2 = Encerramentos
    hojeAtualizadoMs: sinc.hoje,
    baseAtualizadoMs: sinc.base,
    // em "Hoje" a aba pode estar vazia no começo do dia, isso é normal e não gera aviso
    abertosOk: ab.ok,
    baseVazia: per !== 'hoje' && !base.total && !hojeAba.total,
    periodo: { ini: br(ini), fim: br(fim), iniBR: br(ini), fimBR: br(fim), rotulo: rotulo },
    supervisores: usr.papel === 'tecnico' ? [] : usr.papel === 'coordenador' || supVeOutras(usr, p) ? listaSupervisores(ss) : supervisoresDoControlador(ss, usr),
    equipeFixa: usr.papel !== 'coordenador',            // true = o perfil não escolhe equipes (o servidor já limita)
    agoraMs: Date.now(),
    alerta: cfg.alerta, intervalos: cfg.intervalos,
    prioOk: pm.ok,
    escalaDatas: usr.papel === 'tecnico' || !esc || !esc.ok ? null : escalaDatasEscopo(esc, escopo, ss),      // datas do filtro de escala, contadas só no escopo
    escala: escIso ? { ok: !!(esc && esc.ok), data: escIso, nEscala: nEsc, nExtra: nExt } : null,
    escalaDia: escMapaDia ? { data: escDiaIso } : null,     // escala do dia aplicada à lista (o front esconde quem está fora)
    metas: { normal: metaN, obs: metaO },
    metaGap: cfg.metaGap,
    metasOk: mt.ok,
    tecnicos: tecnicos
  };
  // Etapa 13: comparativo do total (só Hoje e Ontem) e expediente para a projeção do dia
  if (cmpAnt) {
    const soma = o => Object.keys(o).reduce((a, k) => a + o[k], 0);
    resp.comparativo = { ontem: soma(cmpAnt), mesmoDiaSemanaPassada: soma(cmpSem), base: per };
  }
  resp.expediente = { ini: cfg.expedIni, fim: cfg.expedFim };
  return resp;
}

// Contagem de escala / extra por data, só das pessoas do escopo (o mapa completo da escala não sai do servidor)
function escalaDatasEscopo(esc, escopo, ss) {
  if (!escopo.set) return esc.datas;
  const nomes = {};
  lerUsuarios(ss, ABA_TEC).forEach(u => { if (u.ativo && escopo.set[nomeKey(u.ref)]) nomes[nomeKey(u.nome)] = 1; });
  return esc.datas.map(d => {
    let nE = 0, nX = 0; const dia = esc.mapaDia(d.iso) || {};
    Object.keys(nomes).forEach(k => { const e = dia[k]; if (!e) return; if (e.t === 'extra') nX++; else if (e.t === 'trab' && d.escala) nE++; });
    return { iso: d.iso, escala: d.escala, nEscala: nE, nExtra: nX };
  });
}
// Controlador: a lista de equipes do filtro tem só a equipe dele (nome como está na aba Supervisor / Técnicos)
function supervisoresDoControlador(ss, usr) {
  const k = nomeKey(usr.supervisor);
  const l = listaSupervisores(ss).filter(n => nomeKey(n) === k);
  return l.length ? l : (usr.supervisor ? [usr.supervisor] : []);
}
// Resposta leve (Etapa 8): troca as listas pesadas de OS por contadores
function aliviarTecnico(t) {
  const c = Object.assign({}, t);
  c.conclN = (t.conclItens || []).length; c.playN = (t.playItens || []).length; c.agendaN = (t.agendaItens || []).length;
  c.reabN = (t.reabItens || []).length;
  delete c.conclItens; delete c.playItens; delete c.agendaItens; delete c.reabItens;
  return c;
}
// Concluídos de um dia, por técnico (mesma regra de concluídos da tela). nomes = { nomeKey: 1 } dos técnicos visíveis
function concluidosPorTecnicoDia(rows, d, nomes) {
  const k = isoDia(d), r = {};
  rows.forEach(x => {
    if (!x.dt || x.st !== 'ENCERRAMENTO' || isoDia(dia(x.dt)) !== k) return;
    const n = nomeKey(x.at);
    if (!nomes[n] || !classificarOS(x).concl) return;
    r[n] = (r[n] || 0) + 1;
  });
  return r;
}

/* ---------- ações sob demanda (todas exigem o token) ---------- */
// acao=detalhe: tec, lista = concl | play | agenda | reab (+ mesmos filtros de período e equipes). Técnico só recebe a própria lista.
function acaoDetalhe(p, a) {
  const lista = String(p.lista || '');
  if (['concl', 'play', 'agenda', 'reab'].indexOf(lista) < 0) return { ok: false, error: 'Lista inválida.' };
  const r = montar(Object.assign({}, p, { leve: '0' }), a);
  if (!r.ok) return r;
  const k = nomeKey(p.tec);
  const t = (r.tecnicos || []).find(x => nomeKey(x.nome) === k);   // montar() já limita ao escopo do perfil
  const itens = !t ? [] : lista === 'concl' ? t.conclItens : lista === 'play' ? t.playItens : lista === 'reab' ? (t.reabItens || []) : t.agendaItens;
  return { ok: true, tec: String(p.tec || ''), lista: lista, itens: itens };
}
// acao=os: descrição de abertura de uma OS do Backlog (técnico só vê OS dele)
function acaoOS(p, a) {
  const id = String(p.id || '').trim();
  const b = lerBacklog(a.ss);
  if (!b.ok) return { ok: false, error: b.motivo };
  let x = b.itens.find(i => i.id === id);
  if (x && a.usr.papel === 'tecnico' && nomeKey(x.resp) !== nomeKey(a.usr.nome)) x = null;
  return { ok: true, id: id, desc: x ? x.desc : '' };
}
// acao=concluidosHoje: técnico só recebe as dele; com p.sups (validado) só os técnicos das equipes pedidas
function acaoConcluidosHoje(p, a) {
  const ch = concluidosHojeDetalhe(a.ss, a.usr.papel === 'tecnico' ? a.usr.nome : '', nomesDoEscopoBacklog(a, p));
  if (!ch) return { ok: false, error: 'Não foi possível ler os concluídos de hoje.' };
  return { ok: true, total: ch.total, itens: ch.itens };
}
