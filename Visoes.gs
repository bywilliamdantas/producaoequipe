/* ============================================================
 * VISÕES SALVAS (Prompt 13): conjuntos de filtros por usuário, guardados no servidor (até VISOES_MAX por pessoa).
 * Cada visão: { id, nome, f: { periodo, ini, fim, cal:{dias,meses}, ordem, dir, escala, sups:[nomeKey] } }
 * As equipes são validadas contra o escopo do perfil ao salvar e de novo a cada pedido de produção.
 * ============================================================ */
const VISOES_MAX = 10;
const visKey = usr => 'vis:' + chave(usr.login);

function visoesLer(usr) {
  try { const v = JSON.parse(PropertiesService.getScriptProperties().getProperty(visKey(usr)) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
function visoesListar(a) { return { ok: true, visoes: visoesLer(a.usr), max: VISOES_MAX }; }
function filtroLimpo(f, a) {
  f = f || {};
  const per = ['hoje', 'ontem', 'ultimo', 'tudo', '7d', 'mes', 'custom', 'cal'].indexOf(f.periodo) >= 0 ? f.periodo : 'hoje';
  const ordens = ['sup', 'concl', 'atencao', 'reab', 'reabInst', 'reabPend', 'inst', 'pend', 'nome', 'play', 'gap'];
  const dt = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '';
  const lst = (arr, re) => (Array.isArray(arr) ? arr : []).map(String).filter(x => re.test(x)).slice(0, 400);
  const esc = escopoEquipes(a.usr, (Array.isArray(f.sups) ? f.sups : []).join('|'), a.ss);
  let sups = (Array.isArray(f.sups) ? f.sups : []).map(nomeKey).filter(k => k && (!esc.set || esc.set[k]));
  if (a.usr.papel !== 'coordenador') sups = [];       // perfis com equipe fixa não guardam equipes
  return {
    periodo: per, ini: dt(f.ini), fim: dt(f.fim),
    cal: { dias: lst(f.cal && f.cal.dias, /^\d{4}-\d{2}-\d{2}$/), meses: lst(f.cal && f.cal.meses, /^\d{4}-\d{2}$/) },
    ordem: ordens.indexOf(f.ordem) >= 0 ? f.ordem : 'sup', dir: f.dir === 'asc' || f.dir === 'desc' ? f.dir : '',
    escala: dt(f.escala), sups: sups
  };
}
function visoesSalvar(a, p) {
  const nome = String(p.nome || '').replace(/\s+/g, ' ').trim().slice(0, 30);
  if (!nome) return { ok: false, error: 'Dê um nome para a visão.' };
  const l = visoesLer(a.usr).filter(v => nomeKey(v.nome) !== nomeKey(nome));   // mesmo nome = substitui
  if (l.length >= VISOES_MAX) return { ok: false, error: 'Limite de ' + VISOES_MAX + ' visões. Exclua uma para salvar outra.' };
  l.push({ id: Utilities.getUuid().slice(0, 8), nome: nome, f: filtroLimpo(p.f, a) });
  PropertiesService.getScriptProperties().setProperty(visKey(a.usr), JSON.stringify(l));
  return { ok: true, visoes: l, max: VISOES_MAX };
}
function visoesExcluir(a, p) {
  const l = visoesLer(a.usr).filter(v => v.id !== String(p.id || ''));
  PropertiesService.getScriptProperties().setProperty(visKey(a.usr), JSON.stringify(l));
  return { ok: true, visoes: l, max: VISOES_MAX };
}
