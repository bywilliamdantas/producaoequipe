/* ----- ordenação: menu "Ordenar por" e cabeçalho da tabela (sincronizados) ----- */
const COL_ORD = ['reabInst', 'reabPend', 'inst', 'pend', 'agenda', 'concl', 'play', 'nome'];
const ORD_VALIDAS = COL_ORD.concat(['sup', 'atencao', 'reab']);
const dirPadrao = k => (k === 'nome' || k === 'play') ? 'asc' : 'desc';
const dirAtual = () => state.dir || dirPadrao(state.ordem);
if (ORD_VALIDAS.indexOf(state.ordem) < 0) state.ordem = 'sup';
function salvarFiltros() { store.set(K.filtros, { periodo: state.periodo, ini: state.ini, fim: state.fim, cal: state.cal, ordem: state.ordem, dir: state.dir, escala: state.escala }); }
function ordenarPor(k) {
  if (state.ordem === k) state.dir = dirAtual() === 'asc' ? 'desc' : 'asc';     // clicar de novo inverte
  else { state.ordem = k; state.dir = ''; }
  salvarFiltros(); render();
}
function pintarCabecalho() {
  document.querySelectorAll('.thead [data-k].th, .thead .th').forEach(b => {
    const k = b.dataset.k, on = state.ordem === k, cel = b.parentElement;
    b.classList.toggle('on', on);
    const s = b.querySelector('.seta'); if (s) s.remove();
    if (on) { const x = el('i', 'seta', dirAtual() === 'asc' ? '▲' : '▼'); x.setAttribute('aria-hidden', 'true'); b.appendChild(x); }
    cel.setAttribute('aria-sort', on ? (dirAtual() === 'asc' ? 'ascending' : 'descending') : 'none');
    b.title = on ? 'Ordenado ' + (dirAtual() === 'asc' ? 'do menor para o maior' : 'do maior para o menor') + '. Clique para inverter.' : 'Ordenar por esta coluna';
  });
}
document.querySelectorAll('.thead .th').forEach(b => { b.addEventListener('click', () => ordenarPor(b.dataset.k)); });

/* ----- cálculo do que aparece ----- */
/* filtro rápido (abas acima dos cards): Todos · Abaixo da meta · Em play · Pendências */
state.q = 'todos';
const abaixoMeta = t => t.metaPer !== undefined ? (Number(t.gap) || 0) < 0 : t.nivel === 'atencao';
const QF = { todos: () => true, abaixo: abaixoMeta, play: t => nPlay(t) > 0, pend: t => t.pend > 0,
  concl: t => t.concl > 0, ativos: t => t.ativo !== false, inst: t => t.inst > 0, prio: t => (t.prioPend || 0) > 0,
  remarc: t => nRemarc(t) > 0 };   // 6.4: card Remarcações
// 6.4: OS remarcadas na agenda do técnico (Remarcação, Reagendado, Tratamento Infra); servidor antigo: só o status Remarcação
function nRemarc(t) { return t.remInfra !== undefined ? (Number(t.remInfra) || 0) + (Number(t.remOut) || 0) : (Number(t.remarc) || 0); }   // concl, ativos e inst: usados pelos cards clicáveis
function segDesenhar() {
  const q = QF[state.q] ? state.q : 'todos';
  document.querySelectorAll('#seg button').forEach(b => {
    const k = b.dataset.q; b.setAttribute('aria-pressed', String(k === q));
    const n = b.querySelector('b'); if (n) n.textContent = (state.qN && state.qN[k] != null) ? state.qN[k] : 0;
  });
  kpiProdDesenhar(q);
}
document.querySelectorAll('#seg button').forEach(b => b.addEventListener('click', () => { state.q = b.dataset.q; render(); }));
/* cards da Produção clicáveis (como os do Backlog): mostram só os técnicos daquele card; clicar de novo volta a Todos */
const KPI_PROD = [
  ['concl', () => $('kConcl').closest('.kpi'), 'Concluídos', 'técnicos com OS concluídas'],
  ['abaixo', () => $('kGapCard'), 'Gap', 'técnicos abaixo da meta'],
  ['ativos', () => $('kTec').closest('.kpi'), 'Ativos', 'técnicos ativos'],
  ['pend', () => $('kPend').closest('.kpi'), 'Pendências', 'técnicos com pendências'],
  ['inst', () => $('kInst').closest('.kpi'), 'Instalações', 'técnicos com instalações'],
  ['play', () => $('kPlay').closest('.kpi'), 'Play', 'técnicos em play']
];
function kpiProdAcao(q) {
  if (ehTec()) { tecKpiAbrir(q); return; }          // 5.7: técnico: cada card abre as OS daquele número
  state.q = state.q === q ? 'todos' : q; render();
}
KPI_PROD.forEach(([q, get]) => {
  const k = get(); if (!k) return;
  k.classList.add('clk'); k.setAttribute('role', 'button'); k.tabIndex = 0;
  k.addEventListener('click', () => kpiProdAcao(q));
  k.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); kpiProdAcao(q); } });
});
function kpiProdDesenhar(q) {
  KPI_PROD.forEach(([k, get, lb, desc]) => {
    const c = get(); if (!c) return;
    if (ehTec()) {                                  // 5.7: no técnico o card não filtra, abre o detalhe
      const v = (c.querySelector('b') || {}).textContent || '', tx = TEC_KPI_TXT[k] || 'Ver detalhes';
      c.setAttribute('aria-pressed', 'false'); c.title = tx; c.setAttribute('aria-label', lb + ': ' + v + '. ' + tx);
      return;
    }
    const on = q === k, v = (c.querySelector('b') || {}).textContent || '';
    c.setAttribute('aria-pressed', String(on));
    c.title = on ? 'Voltar a todos os técnicos' : 'Ver só os ' + desc;
    c.setAttribute('aria-label', lb + ': ' + v + '. ' + (on ? 'Voltar a todos os técnicos' : 'Ver só os ' + desc));
  });
}
const iniciais = nome => { const p = tc(nome).split(/\s+/).filter(Boolean); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); };
const PLAY_SUB = { play: 'Em play', parado: 'Agendado', fim: 'Agenda concluída', vazio: 'Sem agenda' };
// progresso até a meta (computador); no celular a mesma informação vai na linha Meta/Gap
function celulaProg(t) {
  const c = el('div', 'r-prog'); c.setAttribute('role', 'cell');
  if (t.metaPer !== undefined) {
    const m = Number(t.metaPer) || 0, g = Number(t.gap) || 0;
    const tx = el('div', 'pm'); tx.appendChild(el('b', '', String(t.concl))); tx.appendChild(document.createTextNode(' de ' + fmtN2(m) + ' · '));
    tx.appendChild(el('b', g >= 0 ? 'pos' : 'neg', (g > 0 ? '+' : '') + fmtN2(g))); c.appendChild(tx);
    const pb = el('div', 'pb'); pb.setAttribute('aria-hidden', 'true'); const i = document.createElement('i');
    i.style.width = (m > 0 ? Math.min(100, t.concl / m * 100) : 0).toFixed(0) + '%'; pb.appendChild(i); c.appendChild(pb);
    c.setAttribute('aria-label', t.concl + ' de ' + fmtN2(m) + ' da meta, gap ' + (g > 0 ? '+' : '') + fmtN2(g));
  } else c.textContent = '–';
  return c;
}
/* ----- escala do dia (aba Escala): em período de um dia, só os escalados; "Mostrar todos" traz todo mundo ----- */
state.escTodos = false;                                     // false = só os escalados (padrão a cada carga da tela)
state.todos = false;                                        // 8.15: botão "Mostrar todos" (inclui os desativados; liga também os fora da escala)
const ESC_SIT = { folga: 'FOLGA', dayoff: 'D.O.', ferias: 'FÉRIAS', afast: 'AFASTADO' };
const ESC_SIT_EXT = { folga: 'Folga', dayoff: 'Day off', ferias: 'Férias', afast: 'Afastado' };
const escDiaAtivo = () => !!(state.dados && state.dados.escalaDia && !ehTec());
const escOculto = t => escDiaAtivo() && !state.escTodos && !!t.escFora;
function escBarDesenhar() {
  todosDesenhar();
  // 5.2: o card "Escala / Mostrar todos" saiu da tela principal; o controle fica no menu lateral (computador) e no menu ☰
  const bar = $('escBar'); if (bar) { bar.hidden = true; bar.innerHTML = ''; }
  const d = state.dados, l = escDiaAtivo() ? d.tecnicos.filter(t => t.escFora) : [];
  let det = '';
  if (l.length) { const cont = {}; l.forEach(t => { cont[t.escSit] = (cont[t.escSit] || 0) + 1; }); det = Object.keys(ESC_SIT_EXT).filter(k => cont[k]).map(k => cont[k] + ' ' + ESC_SIT_EXT[k].toLowerCase()).join(' · '); }
  const resumo = l.length ? (state.escTodos ? 'Mostrando todos os técnicos. ' : 'Só os escalados em ' + rotEsc(d.escalaDia.data) + '. ') + l.length + ' fora da escala' + (det ? ' (' + det + ')' : '') + (state.escTodos ? '' : ', fora da lista, dos cards e do Gap') + '.' : '';
  const mi = $('escMi');
  if (mi) {
    mi.hidden = !l.length;
    mi.setAttribute('aria-checked', String(state.escTodos)); mi.classList.toggle('on', state.escTodos);
    mi.querySelector('small').textContent = l.length ? (state.escTodos ? 'Todos os técnicos' : 'Só escalados · ' + l.length + ' fora da escala') : '';
    mi.title = resumo;
  }
  const sd = $('sdEsc');
  if (sd) {
    sd.hidden = !l.length || (typeof telaAtual === 'function' && telaAtual() !== 'prod');
    sd.querySelector('.sd-esc-tx').textContent = resumo;
    const b = sd.querySelector('.esc-tg'); b.setAttribute('aria-checked', String(state.escTodos)); b.classList.toggle('on', state.escTodos);
  }
}
document.querySelectorAll('.esc-tg').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); state.escTodos = !state.escTodos; render(); }));
// 8.15: "Mostrar todos" virou botão ao lado de Detalhes (saiu da Exibição): todos os técnicos, inclusive os desativados
function todosDesenhar() {
  const b = $('tpTodos'); if (!b) return;
  b.hidden = !state.user || ehTec();
  const on = !!state.todos;
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  const d = state.dados, nInat = d && d.tecnicos ? d.tecnicos.filter(t => t.inativo).length : 0;
  b.title = on ? 'Mostrando todos os técnicos' + (nInat ? ' (' + nInat + (nInat === 1 ? ' desativado' : ' desativados') + ')' : '') + '. Toque para voltar aos ativos.' : 'Mostrar todos os técnicos, inclusive os desativados e os fora da escala';
  if (typeof tpMenuPintar === 'function') tpMenuPintar();
}
$('tpTodos').addEventListener('click', e => {
  e.stopPropagation();
  state.todos = !state.todos; state.escTodos = state.todos;
  todosDesenhar(); tpMenuFechar(true); carregar();
});
function listaVisivel() {
  const d = state.dados; if (!d) return [];
  const b = semAcento(state.busca).trim();
  let l = d.tecnicos.filter(t =>
    (!b || semAcento(t.nome).includes(b)) && !escOculto(t));   // o filtro de equipes é aplicado no servidor; escala do dia aqui
  state.qN = {}; Object.keys(QF).forEach(k => { state.qN[k] = l.filter(QF[k]).length; });   // contagem de cada aba (busca e equipe já aplicadas)
  l = l.filter(QF[state.q] || QF.todos);
  const ordNivel = { atencao: 0, obs: 1, normal: 2, acima: 3 };
  const nm = (a, c) => a.nome.localeCompare(c.nome, 'pt-BR');
  const o = state.ordem;
  const sp = (a, c) => {
    const x = a.supervisor || '', y = c.supervisor || '';
    if (!x !== !y) return x ? -1 : 1;            // sem supervisor vai para o fim
    return x.localeCompare(y, 'pt-BR');
  };
  // Play: agrupa por situação (▶ em play, ■ agendado, ⏳ terminou, 👻 fantasma) e, dentro de cada grupo, A a Z
  const ordPlay = { play: 0, parado: 1, fim: 2, vazio: 3, na: 4 };
  const sg = dirAtual() === dirPadrao(o) ? 1 : -1;   // 1 = sentido padrão da coluna, -1 = invertido
  const num = k => (a, c) => (sg === 1 ? (Number(c[k]) || 0) - (Number(a[k]) || 0) : (Number(a[k]) || 0) - (Number(c[k]) || 0)) || nm(a, c);
  l = l.slice().sort(COL_ORD.indexOf(o) >= 0 && ['reabInst', 'reabPend', 'inst', 'pend', 'agenda'].indexOf(o) >= 0 ? num(o) : (a, c) =>
    o === 'play' ? sg * ((ordPlay[a.play] ?? 9) - (ordPlay[c.play] ?? 9)) || nm(a, c) :
    o === 'sup' ? sp(a, c) || (c.concl - a.concl) || nm(a, c) :
    o === 'nome' ? (sg === 1 ? nm(a, c) : nm(c, a)) :
    o === 'atencao' ? (ordNivel[a.nivel] - ordNivel[c.nivel]) || (a.concl - c.concl) || nm(a, c) :
    o === 'reab' ? ((c.reabInst + c.reabPend) - (a.reabInst + a.reabPend)) || (c.concl - a.concl) || nm(a, c) :
    (sg === 1 ? c.concl - a.concl : a.concl - c.concl) || nm(a, c));
  return l;
}

const NIVEL_EXT = { atencao: 'atenção', obs: 'observação', normal: 'normal', acima: 'acima da meta' };
const NIVEL_SIM = { atencao: '▼', obs: '●', normal: '✔', acima: '▲' };
const fmtN2 = n => (Math.round(n * 100) / 100).toString().replace('.', ',');

/* linha de cabeçalho da equipe (ordenação por supervisor): técnicos ativos, concluídos, meta e Gap do grupo (mesma conta do Gap geral) */
function linhaEquipe(gk, membros, temMeta, diario) {
  const nome = gk === '_sem' ? 'Sem supervisor' : tc(membros[0].supervisor);
  const ativos = membros.filter(t => t.ativo !== false).length;
  const concl = membros.reduce((s, t) => s + t.concl, 0);
  const meta = temMeta ? membros.reduce((s, t) => s + (Number(t.metaPer) || 0), 0) : ativos * 5;
  const fechado = state.grpFechado.has(gk);
  const r = el('div', 'grp' + (fechado ? ' fechado' : '')); r.setAttribute('role', 'row');
  const b = el('button', 'grp-btn'); b.type = 'button'; b.setAttribute('aria-expanded', String(!fechado));
  b.setAttribute('aria-label', 'Equipe ' + nome + ': ' + (fechado ? 'expandir' : 'recolher'));
  b.innerHTML = ic('chev'); b.appendChild(el('b', '', nome));
  b.onclick = () => { if (state.grpFechado.has(gk)) state.grpFechado.delete(gk); else state.grpFechado.add(gk); render(); };
  r.appendChild(b);
  return r;
}

// Meta e Gap do técnico numa célula só (aparece apenas no celular; no desktop e no Modo TV ficam todas as colunas)
function celulaMG(t) {
  const c = el('div', 'c mg'); c.setAttribute('role', 'cell');
  if (t.metaPer !== undefined) {
    const g = Number(t.gap) || 0, m = Number(t.metaPer) || 0;
    c.appendChild(el('b', '', 'Meta ' + fmtN2(m)));
    c.appendChild(el('small', g >= 0 ? 'pos' : 'neg', (g >= 0 ? '▲ ' : '▼ ') + (g > 0 ? '+' : '') + fmtN2(g)));
    c.setAttribute('aria-label', 'Meta ' + fmtN2(m) + ', gap ' + (g > 0 ? '+' : '') + fmtN2(g));
  } else c.textContent = '–';
  return c;
}
/* Em Caixa: OS em aberto na agenda do técnico (em play + agendadas). Mesmas cores dos concluídos:
   0 a 2 vermelho · 3 laranja · 4 e 5 verde · acima de 5 azul. Tocar no valor mostra as OS. */
const nivelCaixa = n => n <= 2 ? 'atencao' : n === 3 ? 'obs' : n <= 5 ? 'normal' : 'acima';
function celulaCaixa(t) {
  if (t.play === 'na' || t.play == null) { const c = celula('–'); c.dataset.c = 'caixa'; c.title = PLAY_TXT.na; return c; }
  const n = Number(t.agenda) || 0, nv = nivelCaixa(n);
  const c = celula('', nv + ' clk'); c.dataset.c = 'caixa';
  const b = el('button', 'c-btn'); b.type = 'button';
  b.appendChild(document.createTextNode(String(n)));
  const sy = el('span', 'nv', NIVEL_SIM[nv] || ''); sy.setAttribute('aria-hidden', 'true'); b.appendChild(sy);
  b.title = 'Ver as OS em caixa (agenda)';
  b.setAttribute('aria-label', tc(t.nome) + ': ' + n + (n === 1 ? ' OS em caixa' : ' OS em caixa') + '. Ver as OS da agenda');
  b.addEventListener('click', e => { e.stopPropagation(); abrirCaixa(t, b); });
  c.appendChild(b);
  return c;
}
function celula(valor, extra) {
  const c = el('div', 'c' + (extra ? ' ' + extra : '') + (valor === 0 && !extra ? ' zero' : ''), String(valor));
  c.setAttribute('role', 'cell');
  return c;
}

/* ----- Play (aba Base_Abertos) ----- */
// ▶ em execução · ■ agendado, ainda não iniciou · ⏳ sem agenda mas já concluiu · 👻 sem agenda e sem conclusão
const PLAY_TXT = { parado: 'Agendado, ainda não iniciou', fim: 'Agenda concluída', vazio: 'Nada agendado para este técnico', na: 'Base de abertos indisponível' };
function celulaPlay(t) {
  const c = el('div', 'pl'); c.setAttribute('role', 'cell');
  if (t.play === 'play' || t.play === 'parado' || t.play === 'fim' || t.play === 'vazio') {
    const rot = { play: 'Em execução: ver atividade', parado: 'Ver clientes agendados', fim: 'Agenda concluída', vazio: 'Sem agendamentos e sem conclusões' }[t.play];
    const b = el('button', 'pl-btn ' + t.play); b.type = 'button';
    b.innerHTML = ic({ play: 'play', fim: 'hourglass', vazio: 'ghost' }[t.play] || 'stop');
    b.title = rot;
    b.setAttribute('aria-label', tc(t.nome) + ': ' + rot);
    b.addEventListener('click', e => { e.stopPropagation(); abrirPlay(t); });
    b.addEventListener('keydown', e => e.stopPropagation());
    c.appendChild(b);
  } else {
    const s = el('span', 'pl-ic na', '–'); s.title = PLAY_TXT.na; c.appendChild(s);
  }
  return c;
}
// Selo vermelho "Em atraso" (tem texto e ícone, não depende só da cor). base = 'pchip' (cartões do Play) ou 'tag' (Backlog)
function seloAtraso(base) {
  const s = el('span', base + ' bad selo-atr');
  s.title = 'OS em atraso';
  s.innerHTML = ic('alert');
  s.appendChild(document.createTextNode('Em atraso'));
  return s;
}
// Selo violeta "Prioridade" (OS que está na aba Prioridades). base = 'pchip' (cartões) ou 'tag' (Backlog)
function seloPrio(base) {
  const s = el('span', base + ' prio selo-prio');
  s.title = 'OS com pedido de prioridade';
  s.innerHTML = ic('star');
  s.appendChild(document.createTextNode('Prioridade'));
  return s;
}
// texto curto do pedido: justificativa, quem pediu e setor
function prioResumo(pr) {
  if (!pr) return '';
  return [pr.jus, pr.sol ? 'pedido por ' + pr.sol : '', pr.set ? '(' + pr.set + ')' : ''].filter(Boolean).join(' · ');
}
function cartaoOS(p, rotulo, extra) {
  const card = el('div', 'pcard' + (extra ? ' ' + extra : '') + (p.prio ? ' prio' : ''));
  // cabeçalho: situação (Em execução / Agendado / Concluído) + empresa + status da OS (igual ao Backlog)
  const hd = el('div', 'pc-head');
  const lv = el('div', 'live'); lv.appendChild(el('i')); lv.appendChild(document.createTextNode(rotulo)); hd.appendChild(lv);
  if (p.emp) { const e = el('span', 'pchip', p.emp); e.title = 'Empresa'; e.style.setProperty('--h', empH(p.emp)); hd.appendChild(e); }
  if (p.status) { const st = el('span', 'pchip', p.status); st.title = 'Status da OS'; st.style.setProperty('--h', hueDe(p.status, ST_H)); hd.appendChild(st); }
  if (p.atr) hd.appendChild(seloAtraso('pchip'));
  if (p.prio) hd.appendChild(seloPrio('pchip'));
  card.appendChild(hd);
  [['Tipo', p.tipo], ['Protocolo', p.protocolo], ['Cliente', p.cliente], ['Cidade', p.cidade], ['Bairro', p.bairro]].concat(p.tecnico ? [['Técnico', tc(p.tecnico)]] : []).forEach(([k, v]) => {
    const f = el('div', 'pf'), vb = el('b', '', v || '—'); f.appendChild(el('span', '', k)); f.appendChild(k === 'Protocolo' ? protoCopiavel(vb, v) : vb); card.appendChild(f);
  });
  if (p.remDt) { const f = el('div', 'pf pf-rem' + (remarcHoje(p.remDt) ? ' hoje' : '')); f.appendChild(el('span', '', 'Remarcada')); f.appendChild(el('b', '', fmtRemarc(p.remDt))); card.appendChild(f); }   // 8.9
  if (p.prio && p.pr) { const f = el('div', 'pf'); f.appendChild(el('span', '', 'Prioridade')); f.appendChild(el('b', '', prioResumo(p.pr) || 'Pedido de prioridade')); card.appendChild(f); }
  return card;
}
// OS em aberto do técnico no formato do texto padrão (Copiar / Encaminhar)
const osObjPlay = (p, t) => ({ id: p.protocolo, tipo: p.tipo, emp: p.emp, cli: p.cliente, end: '', bai: p.bairro, cid: p.cidade, pz: p.pz, st: p.status, atr: p.atr, tec: t.nome, pr: p.prio ? p.pr : null });
function abrirPlay(t) {
  barraEnc($('dlgPlay'), null);
  const sup = t.supervisor ? 'Supervisor: ' + tc(t.supervisor) + ' · ' : '';
  const box = $('pLista'); box.innerHTML = '';
  $('pNome').textContent = tc(t.nome);
  const desenhar = (pl, ag) => {
    box.innerHTML = '';
    const todas = pl.concat(ag);
    barraEnc($('dlgPlay'), todas.length ? () => ({ grupos: [{ nome: t.nome, tel: t.tel, itens: todas.map(p => osObjPlay(p, t)) }], titulo: 'OS em aberto', opcoes: true }) : null);   // 8.9: mesmo Encaminhar do Backlog
    const nPr = pl.concat(ag).filter(x => x.prio).length, txtPr = nPr ? ' · Prioridades: ' + nPr : '';
    if (t.play === 'play') {
      $('pSub').textContent = sup + 'Em execução: ' + pl.length + ' · Agendadas: ' + ag.length + txtPr;
      pl.forEach(p => box.appendChild(cartaoOS(p, 'Em execução')));
      ag.forEach(p => box.appendChild(cartaoOS(p, 'Agendado', 'ag')));
    } else if (t.play === 'parado') {
      $('pSub').textContent = sup + 'Sem play · ' + ag.length + (ag.length === 1 ? ' agendado' : ' agendados') + txtPr;
      ag.forEach(p => box.appendChild(cartaoOS(p, 'Agendado', 'ag')));
    } else if (t.play === 'fim') {
      $('pSub').textContent = sup + 'Concluídos: ' + (t.concl || 0);
      const v = el('div', 'pvazio'); v.innerHTML = ic('hourglass');
      v.appendChild(el('b', '', 'Agenda concluída'));
      v.appendChild(el('p', '', 'Já encerrou OS e não tem mais nada agendado.'));
      box.appendChild(v);
    } else {
      $('pSub').textContent = sup + 'Sem demanda';
      const v = el('div', 'pvazio'); v.innerHTML = ic('ghost');
      v.appendChild(el('b', '', 'Sem agendamentos'));
      v.appendChild(el('p', '', 'Sem nada agendado e nenhuma OS concluída.'));
      box.appendChild(v);
    }
  };
  abrirDlg($('dlgPlay'));
  if (t.play !== 'play' && t.play !== 'parado') { desenhar([], []); return; }
  const prontas = (t.play !== 'play' || Array.isArray(t.playItens)) && Array.isArray(t.agendaItens);
  if (prontas) { desenhar(t.play === 'play' ? t.playItens : [], t.agendaItens); return; }
  $('pSub').textContent = sup + 'Carregando...';
  comCarregando(box, async ativo => {
    const pl = t.play === 'play' ? await detalheLista(t, 'play') : [];
    const ag = await detalheLista(t, 'agenda');
    if (ativo()) desenhar(pl, ag);
  });
}
// clique no valor de Concluídos: lista as OS concluídas do técnico no mesmo padrão dos cartões do Play
function abrirConcluidos(t, opener) {
  barraEnc($('dlgPlay'), null);
  const sup = t.supervisor ? 'Supervisor: ' + tc(t.supervisor) + ' · ' : '';
  const box = $('pLista'); box.innerHTML = '';
  $('pNome').textContent = tc(t.nome);
  const n = Number(t.concl) || 0;
  const desenhar = l => {
    box.innerHTML = '';
    const nPr = l.filter(x => x.prio).length;
    $('pSub').textContent = sup + 'Concluídos: ' + n + (l.length < n ? ' (mostrando ' + l.length + ')' : '') + (nPr ? ' · Prioridades: ' + nPr : '');
    if (!l.length) {
      const v = el('div', 'pvazio'); v.innerHTML = ic('check');
      v.appendChild(el('b', '', 'Nenhuma OS concluída'));
      v.appendChild(el('p', '', 'Este técnico ainda não concluiu nenhuma OS no período.'));
      box.appendChild(v);
    } else l.forEach(p => box.appendChild(cartaoOS(p, 'Concluído', 'cc')));
  };
  abrirDlg($('dlgPlay'), opener);
  if (Array.isArray(t.conclItens)) { desenhar(t.conclItens); return; }
  if (!n) { desenhar([]); return; }
  $('pSub').textContent = sup + 'Carregando...';
  comCarregando(box, async ativo => { const l = await detalheLista(t, 'concl'); if (ativo()) desenhar(l); });
}
function abrirCaixa(t, opener) {
  barraEnc($('dlgPlay'), null);
  const sup = t.supervisor ? 'Supervisor: ' + tc(t.supervisor) + ' · ' : '';
  const box = $('pLista'); box.innerHTML = '';
  $('pNome').textContent = tc(t.nome);
  const n = Number(t.agenda) || 0;
  const desenhar = (pl, ag) => {
    box.innerHTML = '';
    const todas = pl.concat(ag);
    barraEnc($('dlgPlay'), todas.length ? () => ({ grupos: [{ nome: t.nome, tel: t.tel, itens: todas.map(p => osObjPlay(p, t)) }], titulo: 'OS em aberto', opcoes: true }) : null);   // 8.9: mesmo Encaminhar do Backlog
    const nPr = todas.filter(x => x.prio).length;
    $('pSub').textContent = sup + 'Em caixa: ' + todas.length + (pl.length ? ' · Em execução: ' + pl.length : '') + ' · Agendadas: ' + ag.length + (nPr ? ' · Prioridades: ' + nPr : '');
    if (!todas.length) {
      const v = el('div', 'pvazio'); v.innerHTML = ic('cal');
      v.appendChild(el('b', '', 'Nenhuma OS em caixa'));
      v.appendChild(el('p', '', 'Este técnico não tem OS agendada no momento.'));
      box.appendChild(v);
    } else { pl.forEach(p => box.appendChild(cartaoOS(p, 'Em execução'))); ag.forEach(p => box.appendChild(cartaoOS(p, 'Agendado', 'ag'))); }
  };
  abrirDlg($('dlgPlay'), opener);
  if (!n) { desenhar([], []); return; }
  const prontas = (t.play !== 'play' || Array.isArray(t.playItens)) && Array.isArray(t.agendaItens);
  if (prontas) { desenhar(t.play === 'play' ? t.playItens : [], t.agendaItens); return; }
  $('pSub').textContent = sup + 'Carregando...';
  comCarregando(box, async ativo => {
    const pl = t.play === 'play' ? await detalheLista(t, 'play') : [];
    const ag = await detalheLista(t, 'agenda');
    if (ativo()) desenhar(pl, ag);
  });
}
$('pFechar').onclick = () => $('dlgPlay').close();

/* ===== 5.7: tela do técnico — cards e "Demais informações" clicáveis =====
   Cada número abre as OS dele no mesmo diálogo do Play / Concluídos. */
const TEC_KPI_TXT = { concl: 'Ver as OS concluídas', abaixo: 'Ver metas e desempenho', pend: 'Ver as pendências concluídas', inst: 'Ver as instalações concluídas', play: 'Ver as OS em play' };
const tecAtual = () => (state.dados && state.dados.tecnicos && state.dados.tecnicos[0]) || null;
function tecKpiAbrir(q) {
  const t = tecAtual(); if (!t) return;
  const card = (KPI_PROD.find(x => x[0] === q) || [])[1];
  const op = card ? card() : null;
  if (q === 'concl') abrirConcluidos(t, op);
  else if (q === 'abaixo') abrirTecnico(t, op);
  else if (q === 'play') abrirPlay(t);
  else if (q === 'pend' || q === 'inst') abrirListaTec(t, q, op);
}
const ehRemarc = x => semAcento(x && x.status).indexOf('remarc') >= 0;
const catConcl = x => x.cat || (semAcento(x.tipo).indexOf('instala') >= 0 ? 'inst' : 'pend');   // Code.gs antigo: sem o campo cat
const LISTA_TEC = {
  pend: { tit: 'Pendências', fonte: 'concl', f: x => catConcl(x) === 'pend', n: t => t.pend, ic: 'check', vz: 'Nenhuma pendência concluída', vzp: 'Nenhuma OS de pendência concluída no período.' },
  inst: { tit: 'Instalações', fonte: 'concl', f: x => catConcl(x) === 'inst', n: t => t.inst, ic: 'bars', vz: 'Nenhuma instalação concluída', vzp: 'Nenhuma OS de instalação concluída no período.' },
  reabInst: { tit: 'Reabertura Instalações', fonte: 'reab', f: x => x.cat === 'reabInst', n: t => t.reabInst, ic: 'warn', vz: 'Nenhuma reabertura de instalação', vzp: 'Nenhuma instalação reaberta no período.' },
  reabPend: { tit: 'Reabertura Pendências', fonte: 'reab', f: x => x.cat === 'reabPend', n: t => t.reabPend, ic: 'warn', vz: 'Nenhuma reabertura de pendência', vzp: 'Nenhuma pendência reaberta no período.' },
  prio: { tit: 'Prioridades', fonte: 'aberta', f: x => !!x.prio, n: t => t.prioPend, ic: 'star', vz: 'Nenhuma prioridade na sua agenda', vzp: 'Nenhuma OS prioritária está no seu nome agora.' },
  remarc: { tit: 'Remarcações', fonte: 'aberta', f: ehRemarc, n: t => t.remarc, ic: 'redo', vz: 'Nenhuma remarcação', vzp: 'Nenhuma OS agendada com você está com status Remarcação.' }
};
function abrirListaTec(t, tipo, opener) {
  const cf = LISTA_TEC[tipo]; if (!cf) return;
  barraEnc($('dlgPlay'), null);
  const box = $('pLista'); box.innerHTML = '';
  $('pNome').textContent = tc(t.nome);
  const desenhar = l => {
    box.innerHTML = '';
    const nPr = l.filter(x => x.prio).length;
    $('pSub').textContent = cf.tit + ': ' + l.length + (tipo !== 'prio' && nPr ? ' · Prioridades: ' + nPr : '');
    if (cf.fonte === 'aberta') barraEnc($('dlgPlay'), l.length ? () => ({ grupos: [{ nome: t.nome, tel: t.tel, itens: l.map(p => osObjPlay(p, t)) }], titulo: cf.tit, opcoes: true }) : null);
    if (!l.length) {
      const v = el('div', 'pvazio'); v.innerHTML = ic(cf.ic);
      v.appendChild(el('b', '', cf.vz)); v.appendChild(el('p', '', cf.vzp)); box.appendChild(v); return;
    }
    l.forEach(p => box.appendChild(cf.fonte === 'concl' ? cartaoOS(p, 'Concluído', 'cc') : cf.fonte === 'reab' ? cartaoOS(p, 'Reaberta', 'rb') : p._play ? cartaoOS(p, 'Em execução') : cartaoOS(p, 'Agendado', 'ag')));
  };
  abrirDlg($('dlgPlay'), opener);
  const n = cf.n(t);
  if (n === 0) { desenhar([]); return; }
  $('pSub').textContent = cf.tit + ': carregando...';
  comCarregando(box, async ativo => {
    let l;
    if (cf.fonte === 'aberta') {
      const pl = t.play === 'play' ? await detalheLista(t, 'play') : [];
      const ag = (t.agenda || 0) > 0 || t.play === 'parado' ? await detalheLista(t, 'agenda') : [];
      l = pl.map(p => Object.assign({ _play: 1 }, p)).concat(ag);
    } else l = await detalheLista(t, cf.fonte);
    if (ativo()) desenhar(l.filter(cf.f));
  });
}
// painel "Demais informações" (só no técnico): Em Caixa, Prioridades, Remarcações · Reabertura Instalações, Reabertura Pendências
const TINFO_K = 'dp_tinfo_fechado';
function tecInfoDesenhar() {
  const box = $('tecInfo'); if (!box) return;
  const t = ehTec() ? tecAtual() : null;
  box.hidden = !t; box.innerHTML = ''; if (!t) return;
  const d = state.dados || {};
  let fechado = false; try { fechado = localStorage.getItem(TINFO_K) === '1'; } catch (_) {}
  box.classList.toggle('fechado', fechado);
  const h = el('button', 'ti-h'); h.type = 'button'; h.setAttribute('aria-expanded', String(!fechado)); h.setAttribute('aria-controls', 'tecInfoCorpo');
  h.innerHTML = ic('info'); h.appendChild(el('span', '', 'Demais informações')); h.insertAdjacentHTML('beforeend', ic('down'));
  h.onclick = () => { try { localStorage.setItem(TINFO_K, fechado ? '0' : '1'); } catch (_) {} tecInfoDesenhar(); };
  box.appendChild(h);
  const corpo = el('div', 'ti-corpo'); corpo.id = 'tecInfoCorpo'; corpo.hidden = fechado; box.appendChild(corpo);
  const semAg = t.play === 'na';
  const item = (cls, k, icone, rot, v, acao) => {
    const b = el('button', 'ti-it ' + cls); b.type = 'button'; b.dataset.k = k;
    const vv = v == null ? '–' : String(v);
    b.innerHTML = ic(icone); b.appendChild(el('span', 'ti-l', rot)); b.appendChild(el('b', 'ti-v', vv));
    b.title = 'Ver ' + rot.toLowerCase(); b.setAttribute('aria-label', rot + ': ' + vv + '. Ver as OS');
    if (v == null) { b.disabled = true; b.title = 'Sem dados'; } else b.onclick = () => acao(b);
    return b;
  };
  const top = el('div', 'ti-top');
  top.appendChild(item('cx', 'caixa', 'cal', 'Em Caixa', semAg ? null : (t.agenda || 0), b => abrirCaixa(t, b)));
  top.appendChild(item('pr', 'prio', 'star', 'Prioridades', d.prioOk === false || semAg ? null : (t.prioPend || 0), b => abrirListaTec(t, 'prio', b)));
  top.appendChild(item('rm', 'remarc', 'redo', 'Remarcações', semAg || t.remarc === undefined ? null : t.remarc, b => abrirListaTec(t, 'remarc', b)));
  corpo.appendChild(top);
  const bot = el('div', 'ti-bot');
  bot.appendChild(item('ri', 'reabInst', 'warn', 'Reabertura Instalações', t.reabInst || 0, b => abrirListaTec(t, 'reabInst', b)));
  bot.appendChild(item('rp', 'reabPend', 'warn', 'Reabertura Pendências', t.reabPend || 0, b => abrirListaTec(t, 'reabPend', b)));
  corpo.appendChild(bot);
}

/* ===== 5.7: supervisor pode ver a produção das outras equipes (opção no menu) ===== */
function outrasDesenhar() {
  // 8.15: virou o botão "Outras equipes" ao lado de Ranking (js/outras.js); aqui só repinta
  if (typeof outrasPintarTodos === 'function') outrasPintarTodos();
}
// 8.15: a escolha da Produção vira state.outras / state.sups (o resto da Produção continua igual)
function prodOutrasAplicar() {
  if (papel() !== 'supervisor') return;
  state.outras = outrasOn('prod');
  state.sups = state.outras ? outrasSups('prod') : supsPadrao();
  store.set(supKey(), state.sups);
}
// barra "Outras equipes" e Filtros > Equipes mudam state.sups: guarda como a escolha da Produção
function prodOutrasGuardar() {
  if (papel() !== 'supervisor' || !state.outras) return;
  const meu = outrasMeu(), outras = (state.sups || []).filter(k => k !== meu);
  outrasSalvar('prod', !state.sups.length ? '*' : outras);
  prodOutrasAplicar();
}
outrasRegistrar('prod', () => { prodOutrasAplicar(); outrasDesenhar(); outrasBarDesenhar(); carregar(); });
// 6.7: barra para escolher as outras equipes (o supervisor logado não aparece: a equipe dele sempre vem)
function outrasBarDesenhar() {
  const bar = $('outrasBar'); if (!bar) return;
  const on = papel() === 'supervisor' && !!state.outras && !!state.dados && !ehTec();
  bar.hidden = !on; if (!on) { bar.innerHTML = ''; return; }
  const meu = supsPadrao()[0] || '';
  const todos = (state.dados.supervisores || []).filter(n => nk(n) && nk(n) !== meu);
  const sel = new Set(state.sups.length ? state.sups : todos.map(nk).concat(meu ? [meu] : []));
  bar.innerHTML = '';
  const h = el('div', 'ob-h'); h.innerHTML = ic('users');
  const tt = el('div', 'ob-tt'); tt.appendChild(el('b', '', 'Outras equipes'));
  const nSel = todos.filter(n => sel.has(nk(n))).length;
  tt.appendChild(el('small', '', 'Sua equipe sempre aparece · ' + nSel + ' de ' + todos.length + ' selecionadas'));
  h.appendChild(tt);
  const acs = el('div', 'ob-acs');
  const bt = (txt, fn) => { const b = el('button', 'fbtn', txt); b.type = 'button'; b.onclick = fn; acs.appendChild(b); };
  const aplicar = s => {
    const ks = Array.from(s); if (meu && ks.indexOf(meu) < 0) ks.push(meu);
    state.sups = todos.every(n => ks.indexOf(nk(n)) >= 0) ? [] : ks;
    store.set(supKey(), state.sups); prodOutrasGuardar(); outrasDesenhar(); outrasBarDesenhar(); carregar();
  };
  bt('Todas', () => aplicar(new Set(todos.map(nk))));
  bt('Nenhuma', () => aplicar(new Set()));
  const algumFechado = Array.from(new Set(state.dados.tecnicos.map(t => nk(t.supervisor) || '_sem'))).some(k => state.grpFechado.has(k));
  bt(algumFechado ? 'Expandir equipes' : 'Recolher equipes', () => {
    const ks = Array.from(new Set(state.dados.tecnicos.map(t => nk(t.supervisor) || '_sem')));
    if (algumFechado) ks.forEach(k => state.grpFechado.delete(k)); else ks.forEach(k => state.grpFechado.add(k));
    render();
  });
  h.appendChild(acs); bar.appendChild(h);
  const ch = el('div', 'ob-chips');
  todos.forEach(n => {
    const k = nk(n), ativo = sel.has(k);
    const b = el('button', 'ob-chip' + (ativo ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(ativo));
    b.innerHTML = ic(ativo ? 'tick' : 'plus'); b.appendChild(document.createTextNode(tc(n)));
    b.title = ativo ? 'Tirar a equipe de ' + tc(n) : 'Ver a equipe de ' + tc(n);
    b.onclick = () => { const s = new Set(sel); if (s.has(k)) s.delete(k); else s.add(k); s.delete(meu); aplicar(s); };
    ch.appendChild(b);
  });
  if (!todos.length) ch.appendChild(el('span', 'ob-vz', 'Nenhuma outra equipe encontrada.'));
  bar.appendChild(ch);
}

/* ----- filtro de escala / extra (aba Escala) ----- */
const DIA_SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const rotEsc = iso => { const [y, m, d] = iso.split('-').map(Number); return DIA_SEM[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ' ' + pad2(d) + '/' + pad2(m); };
function escOpcoes() {
  const w = $('fEscWrap'), sel = $('fEsc'), l = state.dados && state.dados.escalaDatas;
  w.hidden = ehTec() || !Array.isArray(l) || !l.length;
  sel.innerHTML = ''; sel.appendChild(new Option('Todos os técnicos', ''));
  (l || []).forEach(x => sel.appendChild(new Option(rotEsc(x.iso) + (x.escala ? ' · ' + x.nEscala + ' escala' : ' · dia comum') + ' · ' + x.nExtra + ' extra', x.iso)));
  sel.value = state.escala && (l || []).some(x => x.iso === state.escala) ? state.escala : '';
}

/* ----- faixa de contexto ----- */
const NOME_P = { tudo: 'todo o período', ontem: 'ontem', ultimo: 'último dia com dados', '7d': 'últimos 7 dias', mes: 'mês atual', custom: 'período personalizado', cal: 'produção mensal' };
// Dados "além do esperado": a última carga passou de 2 intervalos de atualização (rede ruim, aba parada, TV travada)
function chipDefasado(ult) {
  if (!ult) return null;
  const min = (Date.now() - ult) / 60000;
  if (min <= 2 * intervaloMin()) return null;
  const c = el('span', 'stale'); c.setAttribute('role', 'img');
  c.innerHTML = ic('alert'); c.appendChild(document.createTextNode('Defasado há ' + fmtIdade(min)));
  c.setAttribute('aria-label', 'Dados defasados há ' + fmtIdade(min));
  return c;
}
function mostrarModo() {
  const m = $('modo'), p = state.periodo, hoje = p === 'hoje';
  if (hoje && !(state.escala && state.dados && state.dados.escala)) { m.innerHTML = ''; m.className = 'modo'; return; }
  // cor do alerta conforme a idade da última sincronização (Sincronismo!B2): até 30 min verde, 31–60 laranja, >60 vermelho
  const ms = state.dados && state.dados.hojeAtualizadoMs, idade = ms ? (Date.now() - Number(ms)) / 60000 : null;
  const nivel = idade == null || isNaN(idade) ? '' : idade <= 30 ? '' : idade <= 60 ? ' sync-warn' : ' sync-bad';
  m.innerHTML = ''; m.className = 'modo ' + (hoje ? 'hoje' : 'hist') + (hoje ? nivel : '');
  m.appendChild(el('span', 'dot'));
  const mi = el('span', 'mi'); mi.innerHTML = ic('calcheck'); m.appendChild(mi);
  const t = el('div', 'mt');
  const escI = state.escala && state.dados && state.dados.escala ? state.dados.escala : null;
  t.appendChild(el('b', '', escI ? 'Escala de ' + rotEsc(escI.data) + ' · ' + escI.nEscala + ' em escala · ' + escI.nExtra + ' extra' : hoje ? 'Produção de hoje' : 'Filtro: ' + (p === 'cal' && state.dados && state.dados.periodo ? state.dados.periodo.rotulo : (NOME_P[p] || p))));
  const dd = state.dados || {};
  const up = el('span', 'up');
  up.appendChild(document.createTextNode('Atualizado em '));
  up.appendChild(el('em', '', fmtStamp(dd.hojeAtualizadoMs || dd.hojeAtualizado) || dd.atualizado || '--'));
  t.appendChild(up);
  m.appendChild(t);
  const sd = chipDefasado(state.ultimaCarga); if (sd) m.appendChild(sd);
  if (hoje) { const v = el('span', 'live'); v.innerHTML = ic('refresh') + (idade != null && !isNaN(idade) ? 'há ' + (idade < 1 ? '<1' : idade < 60 ? Math.floor(idade) : Math.floor(idade / 60) + 'h' + String(Math.floor(idade % 60)).padStart(2, '0')) + (idade < 60 ? ' min' : '') : 'Ao vivo'); m.appendChild(v); return; }
  const b = el('button', '', 'Voltar para hoje'); b.type = 'button';
  b.onclick = () => { state.periodo = 'hoje'; state.ini = ''; state.fim = ''; state.escala = ''; salvarFiltros(); carregar(); };
  m.appendChild(b);
}

/* ----- desenho ----- */
// cores dos concluídos (produção diária): até 2 vermelho · 3 laranja · 4 e 5 verde · acima de 5 azul
// reserva para Code.gs ANTIGO (sem o campo "expediente"): o servidor novo já devolve o nível pronto
const nivelDiaReserva = c => c <= 2 ? 'atencao' : c === 3 ? 'obs' : c <= 5 ? 'normal' : 'acima';
function render() {
  const d = state.dados; if (!d) return;
  const diario = state.periodo === 'hoje' || state.periodo === 'ontem' || !!(d.periodo && d.periodo.ini && d.periodo.ini === d.periodo.fim);
  // nível (cor): regra única no servidor. Só recalcula aqui se o Code.gs ainda for o antigo.
  if (!d.expediente) (d.tecnicos || []).forEach(t => { if (t.nivelBase === undefined) t.nivelBase = t.nivel; t.nivel = t.metasTipo ? t.nivelBase : diario ? nivelDiaReserva(Number(t.concl) || 0) : t.nivelBase; });
  // data/hora = última alteração da base de encerrados de hoje (campo hojeAtualizado); cai para d.atualizado se o script ainda não envia
  $('subtitulo').textContent = d.periodo
    ? (d.periodo.ini === d.periodo.fim ? d.periodo.rotulo : d.periodo.rotulo + ' (' + d.periodo.iniBR + ' a ' + d.periodo.fimBR + ')')
    : '';

  // identificação de quem está logado (+ equipes em exibição, quando não for só a própria)
  if (state.user) {
    const existentes = (d.supervisores || []).map(nk);
    if (existentes.length) state.sups = state.sups.filter(k => existentes.includes(k));
    let sub = PAPEL_N[state.user.papel] + ': ' + tc(state.user.nome);
    if (papel() === 'controlador') sub += state.user.supervisor ? ' · Equipe ' + tc(state.user.supervisor) : '';
    else if (!ehTec()) {
      if (!state.sups.length) sub += ' · Todas as equipes';
      else if (!mesmoSet(state.sups, supsPadrao())) sub += ' · ' + supResumo(state.sups, d.supervisores);
    }
    $('subtitulo').textContent = sub;
  }

  mostrarModo();
  mostrarFrescor();
  tituloAba();

  if (d.baseVazia) aviso('A aba Encerramentos ainda não tem dados. Importe o relatório de encerrados.', 'info');
  else aviso('');

  escBarDesenhar();
  const lista = listaVisivel();
  const rows = $('rows'); rows.innerHTML = '';
  if (!lista.length) {
    const filtrado = state.busca || state.sups.length || state.q !== 'todos';
    const ocultos = escDiaAtivo() && !state.escTodos && d.tecnicos.some(t => t.escFora);
    const v = el('div', 'vazio', filtrado ? 'Nenhum técnico encontrado.' : state.escala ? 'Ninguém de escala ou extra nesta data.' : ocultos ? 'Nenhum técnico escalado neste dia.' : 'Nenhum técnico cadastrado.');
    if (filtrado) { const b = el('button', 'btn vz-btn', 'Limpar busca e filtros'); b.type = 'button'; b.onclick = limparBuscaFiltros; v.appendChild(b); }
    if (ocultos) { const b = el('button', 'btn vz-btn', 'Mostrar todos os técnicos'); b.type = 'button'; b.onclick = () => { state.escTodos = true; render(); }; v.appendChild(b); }
    rows.appendChild(v);
  }
  // linhas de equipe só na ordenação por supervisor (a padrão); recolher não altera os KPIs, que somam a lista inteira
  const agrupar = state.ordem === 'sup' && lista.length > 0 && !ehTec();
  const temMetaL = lista.some(t => t.metaPer !== undefined);
  let grpAtual = null;
  lista.forEach(t => {
    if (agrupar) {
      const gk = nk(t.supervisor) || '_sem';
      if (gk !== grpAtual) { grpAtual = gk; rows.appendChild(linhaEquipe(gk, lista.filter(o => (nk(o.supervisor) || '_sem') === gk), temMetaL, diario)); }
      if (state.grpFechado.has(gk)) return;
    }
    const r = el('div', 'grid row ' + t.nivel);
    r.setAttribute('role', 'row');
    r.setAttribute('aria-label', tc(t.nome) + ': ' + t.concl + ' concluídos, nível ' + (NIVEL_EXT[t.nivel] || t.nivel));
    const n = el('div', 'nome'); n.setAttribute('role', 'cell');
    const av = el('span', 'av2', iniciais(t.nome)); av.setAttribute('aria-hidden', 'true'); n.appendChild(av);
    const nbx = el('div', 'nbx'), nl = el('div', 'nl'); nbx.appendChild(nl); n.appendChild(nbx);
    const nb = el('button', 'tec-btn'); nb.type = 'button'; nb.setAttribute('aria-label', 'Abrir detalhes de ' + tc(t.nome));
    nb.addEventListener('click', e => { e.stopPropagation(); abrirTecnico(t, nb); });
    nb.appendChild(document.createTextNode(tc(t.nome)));
    nl.appendChild(nb);
    // selos (atraso, prioridade, escala/extra): no celular só 2 ficam visíveis e o resto vira "+N" (abre o detalhe)
    const selos = [];
    const nAtr = (t.playAtr || 0) + (t.agendaAtr || 0);
    if (nAtr > 0) { const ab = el('span', 'atr-bdg'); ab.innerHTML = ic('alert'); ab.appendChild(document.createTextNode(String(nAtr))); ab.title = nAtr + (nAtr === 1 ? ' OS em atraso na agenda' : ' OS em atraso na agenda'); ab.setAttribute('role', 'img'); ab.setAttribute('aria-label', ab.title); selos.push(ab); }
    if (t.prioPend > 0) {                         // prioridades que ainda estão na agenda do técnico
      const pb = el('span', 'pr-bdg'); pb.innerHTML = ic('star'); pb.appendChild(document.createTextNode(String(t.prioPend)));
      pb.title = t.prioPend + (t.prioPend === 1 ? ' prioridade pendente na agenda' : ' prioridades pendentes na agenda');
      pb.setAttribute('role', 'img'); pb.setAttribute('aria-label', pb.title);
      selos.push(pb);
    }
    if (t.escTipo) {                              // filtro de escala: distingue ESCALA de EXTRA
      const eb = el('span', 'esc-bdg ' + t.escTipo, t.escTipo === 'extra' ? 'EXTRA' : 'ESCALA'); eb.title = t.escCod || '';
      selos.push(eb);
    }
    if (ESC_SIT[t.escSit]) {                      // escala do dia: fora da escala (aparece com "Mostrar todos" ou quando trabalhou mesmo assim)
      const fb = el('span', 'esc-bdg fora', ESC_SIT[t.escSit]); fb.title = ESC_SIT_EXT[t.escSit] + ' na escala' + (t.escDiaCod ? ' (' + t.escDiaCod + ')' : '');
      selos.push(fb);
    }
    selos.forEach((b, i) => { if (i >= 2) b.classList.add('bdg-x'); nl.appendChild(b); });
    if (selos.length > 2) {
      const mais = el('button', 'bdg-mais', '+' + (selos.length - 2)); mais.type = 'button';
      mais.setAttribute('aria-label', 'Mais ' + (selos.length - 2) + ' selos de ' + tc(t.nome) + '. Abrir detalhes');
      mais.addEventListener('click', e => { e.stopPropagation(); abrirTecnico(t, mais); });
      nl.appendChild(mais);
    }
    nbx.appendChild(el('small', 'sub', t.semBase ? 'nome não aparece na base' : (PLAY_SUB[t.play] || '')));
    r.appendChild(n);
    r.appendChild(celulaProg(t));
    const cI = celula(t.reabInst, t.reabInst > 0 ? 'red' : ''); cI.dataset.c = 'ri'; r.appendChild(cI);
    const cP = celula(t.reabPend, t.reabPend > 0 ? 'red' : ''); cP.dataset.c = 'rp'; r.appendChild(cP);
    const cN = celula(t.inst); cN.dataset.c = 'inst'; r.appendChild(cN);
    const cD = celula(t.pend); cD.dataset.c = 'pend'; r.appendChild(cD);
    r.appendChild(celulaCaixa(t));
    const cc = celula('', t.nivel + ' clk');
    const cb = el('button', 'c-btn'); cb.type = 'button';
    cb.appendChild(document.createTextNode(String(t.concl)));
    // a cor não é a única pista: símbolo do nível (▼ atenção, ● observação, ✔ normal, ▲ acima) e nível por extenso para leitor de tela
    const sy = el('span', 'nv', NIVEL_SIM[t.nivel] || ''); sy.setAttribute('aria-hidden', 'true'); cb.appendChild(sy);
    cb.title = 'Ver OS concluídas · nível ' + (NIVEL_EXT[t.nivel] || t.nivel);
    cb.setAttribute('aria-label', tc(t.nome) + ': ' + t.concl + ' concluídos, nível ' + (NIVEL_EXT[t.nivel] || t.nivel) + '. Ver as OS concluídas');
    cb.addEventListener('click', e => { e.stopPropagation(); abrirConcluidos(t, cb); });
    cc.appendChild(cb);
    cc.dataset.c = 'concl'; r.appendChild(cc);
    r.appendChild(celulaMG(t));
    r.appendChild(celulaPlay(t));

    const cv = el('div', 'chev'); cv.setAttribute('aria-hidden', 'true'); cv.innerHTML = ic('chev'); r.appendChild(cv);
    // resumo recolhível (celular): Reabertura, Instalação e Pendência, que saíram da linha
    const rs = el('div', 'rs'); rs.hidden = true; rs.id = 'rs-' + hash36(t.nome);
    [['Reab. Inst.', t.reabInst], ['Reab. Pend.', t.reabPend], ['Instalação', t.inst], ['Pendência', t.pend]].concat(t.play === 'na' ? [] : [['Em caixa', t.agenda || 0]]).forEach(([k, v]) => { const x = el('span', v > 0 && k.indexOf('Reab') === 0 ? 'red' : ''); x.appendChild(document.createTextNode(k + ' ')); x.appendChild(el('b', '', String(v))); rs.appendChild(x); });
    const tg = el('button', 'rs-tg'); tg.type = 'button'; tg.setAttribute('aria-expanded', 'false'); tg.setAttribute('aria-controls', rs.id);
    tg.setAttribute('aria-label', 'Mostrar resumo de ' + tc(t.nome)); tg.innerHTML = ic('down');
    tg.addEventListener('click', e => { e.stopPropagation(); rs.hidden = !rs.hidden; tg.setAttribute('aria-expanded', String(!rs.hidden)); tg.classList.toggle('on', !rs.hidden); });
    n.appendChild(tg);
    r.appendChild(rs);
    r.addEventListener('click', () => abrirTecnico(t));          // clique na linha: para quem usa mouse; no teclado o controle é o nome do técnico
    rows.appendChild(r);
  });

  // cartões e detalhes (seguem busca e filtro)
  const s = lista.reduce((a, t) => {
    a.concl += t.concl; a.inst += t.inst; a.pend += t.pend; a.outros += t.outros;
    a.reabI += t.reabInst; a.reabP += t.reabPend; a.reabO += t.reabOutros;
    a.canc += t.cancel; a.atraso += t.atraso;
    a[t.nivel] = (a[t.nivel] || 0) + 1; return a;
  }, { concl: 0, inst: 0, pend: 0, outros: 0, reabI: 0, reabP: 0, reabO: 0, canc: 0, atraso: 0, atencao: 0, obs: 0, normal: 0, acima: 0 });

  // técnicos ativos: com OS agendada (Hoje) ou que já encerraram alguma OS; ausentes não entram na contagem nem na meta
  const nAtivos = lista.filter(t => t.ativo !== false).length;
  $('kTec').textContent = nAtivos;
  $('kPend').textContent = s.pend; $('kPend').closest('.kpi').classList.toggle('zero', !Number(s.pend));   // 7.1: sem cor de alerta quando é zero
  $('kInst').textContent = s.inst;
  // atividades em play agora (OS com em_play = Sim dos técnicos visíveis)
  $('kPlay').textContent = lista.reduce((a, t) => a + nPlay(t), 0);
  $('kConcl').textContent = s.concl;
  // Meta = soma da meta de cada técnico (Meta I..IV do Tipo x dias produzidos). Servidor antigo (sem metaPer): técnicos ativos x 5
  const temMeta = lista.some(t => t.metaPer !== undefined);
  const kc = $('kConcl').parentElement;
  const meta = temMeta ? lista.reduce((a, t) => a + (Number(t.metaPer) || 0), 0) : nAtivos * 5;
  const fmtN = n => (Math.round(n * 100) / 100).toString().replace('.', ',');
  kc.classList.toggle('prog', state.periodo === 'hoje');
  // Gap: começa em -meta vermelho cheio; esvazia para preto conforme os concluídos sobem; na meta = 0; acima = +excedente com troféu
  const gc = $('kGapCard'), gv = $('kGap');
  if ((diario || temMeta) && meta) {
    const g = Math.round((s.concl - meta) * 100) / 100;
    gv.textContent = g > 0 ? '+' + fmtN(g) : fmtN(g);
    gc.style.setProperty('--gf', Math.max(0, 100 - s.concl / meta * 100).toFixed(1) + '%');
    gc.classList.toggle('trofeu', g > 0);
    $('kGapIcon').innerHTML = '<use href="#i-' + (g > 0 ? 'trophy' : 'gap') + '"/>';
  } else {
    gv.textContent = '--'; gc.style.setProperty('--gf', '0%'); gc.classList.remove('trofeu');
    $('kGapIcon').innerHTML = '<use href="#i-gap"/>';
  }
  kc.style.setProperty('--fill', (meta ? Math.min(100, s.concl / meta * 100) : 0).toFixed(1) + '%');
  const comMeta = !!((diario || temMeta) && meta), pct = comMeta ? Math.round(s.concl / meta * 100) : null;
  $('kMetaTxt').textContent = comMeta ? 'de ' + fmtN(meta) + ' na meta' : 'sem meta no período';
  $('kPct').textContent = pct == null ? '--' : pct + '% da meta';
  $('kFalta').textContent = pct == null ? '' : s.concl >= meta ? 'meta atingida' : 'faltam ' + fmtN(Math.round((meta - s.concl) * 100) / 100);
  { const g = comMeta ? Math.round((s.concl - meta) * 100) / 100 : null; $('kGapTxt').textContent = g == null ? '' : g > 0 ? 'acima da meta' : g < 0 ? 'abaixo da meta' : 'na meta'; }
  segDesenhar();
  tecInfoDesenhar(); outrasDesenhar(); outrasBarDesenhar();
  if (typeof painelDesenhar === 'function') painelDesenhar(lista, meta, temMeta, diario);   // 5.8: visual novo

  desenharDetalhes(lista, s, nAtivos, temMeta, meta, fmtN, diario);

  $('filtroBtn').classList.toggle('on', state.periodo !== 'hoje' || !mesmoSet(state.sups, supsPadrao()) || state.ordem !== 'sup');
  pintarCabecalho();
  bnavAtualizar(); vChipsDesenhar(); alertaMetaDesenhar();
}

// quantas metas (0 a 4) o técnico alcançou, pela média por dia produzido (mesma conta do servidor)
const faixaTec = t => t.diasMeta ? t.metasTipo.map(Number).filter(m => (Number(t.media) || 0) + 1e-9 >= m).length : 0;

/* ----- Mais detalhes: visão individual (técnico) e visão da equipe (supervisor / coordenador / controlador) ----- */
// hoje no relógio de Fortaleza, em AAAA-MM-DD
const hojeISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
// o período mostrado ainda pode receber produção (termina hoje ou depois)? usado para "com mais 1 dia trabalhado"
function periodoAberto() {
  if (state.periodo === 'hoje') return true;
  if (state.periodo === 'ontem') return false;
  const f = state.dados && state.dados.periodo && state.dados.periodo.fimBR, m = String(f || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return !!m && (m[3] + '-' + m[2] + '-' + m[1]) >= hojeISO();
}
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
// o que falta para a próxima meta do técnico: { f: faixa atual (0 a 4), prox: 'Meta X' | null, falta, alvo, ant, mais1 (concluídos necessários em mais 1 dia) }
function proximaMeta(t) {
  const conc = Number(t.concl) || 0, dias = Math.max(1, t.diasMeta || 0);
  if (Array.isArray(t.metasTipo) && t.metasTipo.length) {
    const metas = t.metasTipo.map(Number), f = faixaTec(t);
    const r = { f: f, tipo: true, metas: metas, dias: dias, prox: null };
    if (f < metas.length) {
      r.prox = 'Meta ' + ROMANOS[f]; r.alvo = metas[f] * dias; r.ant = f ? metas[f - 1] * dias : 0;
      r.falta = Math.max(0, Math.ceil(r.alvo - conc - 1e-9));
      r.mais1 = Math.max(0, Math.ceil(metas[f] * (dias + 1) - conc - 1e-9));
    }
    return r;
  }
  if (t.metaPer !== undefined && t.metaRef) {     // sem Tipo na aba Metas: só a meta padrão
    const falta = Math.max(0, Math.ceil(t.metaPer - conc - 1e-9));
    return { f: falta ? 0 : 1, tipo: false, prox: falta ? 'Meta padrão' : null, alvo: t.metaPer, ant: 0, falta: falta, mais1: Math.max(0, Math.ceil(t.metaRef * (dias + 1) - conc - 1e-9)), dias: dias };
  }
  return null;
}
function desenharDetalhes(lista, s, nAtivos, temMeta, meta, fmtN, diario) {
  const dg = $('dgrid'); dg.innerHTML = ''; dg.className = 'dx';
  const d = state.dados || {};
  const sec = (titulo, cls) => { const b = el('section', 'dx-sec' + (cls ? ' ' + cls : '')); b.appendChild(el('h4', '', titulo)); dg.appendChild(b); return b; };
  const grade = b => { const g = el('div', 'dx-tiles'); b.appendChild(g); return g; };
  const tile = (g, rot, val, sub, cls) => {
    const x = el('div', 'dx-t' + (cls ? ' ' + cls : ''));
    x.appendChild(el('span', 'dx-l', rot)); x.appendChild(el('b', 'dx-v', String(val)));
    if (sub) x.appendChild(el('small', 'dx-s', sub));
    g.appendChild(x); return x;
  };
  const sinal = n => (n > 0 ? '+' : '') + fmtN(n);
  const rotPer = d.periodo && d.periodo.rotulo ? d.periodo.rotulo : '';
  const frT = fracExpediente();
  const gapCls = g => g > 0 ? 'ok' : g < 0 ? 'bad' : '';

  if (!lista.length) { dg.appendChild(el('p', 'dx-vazio', 'Sem dados para detalhar neste filtro.')); return; }

  /* ================= TÉCNICO: só os números dele ================= */
  if (ehTec()) {
    const t = lista[0], conc = Number(t.concl) || 0, dias = t.dias || [];
    const diasProd = t.diasProd !== undefined ? t.diasProd : dias.length;
    const media = t.media !== undefined ? Number(t.media) || 0 : (diasProd ? conc / diasProd : 0);
    const pm = proximaMeta(t);

    // 1) quanto produziu
    const a = sec('Sua produção' + (rotPer ? ' · ' + rotPer : '')), ga = grade(a);
    tile(ga, 'Dias produzidos', diasProd, diasProd ? (state.periodo === 'hoje' ? 'hoje' : (diasProd === 1 ? 'dia com concluídos' : 'dias com concluídos')) : 'nenhum dia ainda');
    tile(ga, 'Concluídos', conc, t.metaPer !== undefined ? 'meta do período: ' + fmtN(t.metaPer) : '', 'forte');
    tile(ga, 'Média por dia trabalhado', fmtN(media), t.metaRef ? 'meta diária: ' + fmtN(t.metaRef) : (diasProd ? conc + ' em ' + plural(diasProd, 'dia', 'dias') : ''));
    if (t.gap !== undefined) tile(ga, 'Gap do período', sinal(t.gap), t.gap > 0 ? 'acima da meta' : t.gap < 0 ? 'faltam ' + fmtN(-t.gap) + ' para a meta' : 'na meta', gapCls(t.gap));
    if (frT) {
      const pj = conc / frT;
      tile(ga, 'Projeção do dia', fmtProj(pj), 'estimativa linear pelo ritmo de hoje');
    }
    const melhor = dias.length ? dias.reduce((m, x) => x.concl > m.concl ? x : m, dias[0]) : null;
    if (melhor && dias.length > 1) tile(ga, 'Melhor dia', melhor.concl, melhor.d + (melhor.faixa > 0 ? ' · Meta ' + ROMANOS[melhor.faixa - 1] : ''));

    // 2) próxima meta
    if (pm) {
      const b = sec('Próxima meta', 'dx-prox'), c = el('div', 'dx-card ' + (pm.prox ? '' : 'ok'));
      if (!pm.prox) {
        c.appendChild(el('b', 'dx-big', '🏆 ' + (pm.tipo ? 'Todas as metas atingidas' : 'Meta do período atingida')));
        c.appendChild(el('p', 'dx-p', pm.tipo ? 'Você está na Meta ' + ROMANOS[pm.f - 1] + ' com ' + fmtN(media) + ' por dia trabalhado.' : 'Você já passou da meta do período (' + fmtN(t.metaPer) + ').'));
      } else {
        const atual = pm.f ? (pm.tipo ? 'Meta ' + ROMANOS[pm.f - 1] : '') : 'Abaixo da Meta I';
        c.appendChild(el('b', 'dx-big', pm.falta === 0 ? '✔ ' + pm.prox + ' atingida' : 'Faltam ' + plural(pm.falta, 'concluída', 'concluídas') + ' para a ' + pm.prox));
        const pct = pm.alvo > pm.ant ? Math.max(0, Math.min(100, (conc - pm.ant) / (pm.alvo - pm.ant) * 100)) : 100;
        const bar = el('div', 'dx-bar'); bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', conc + ' de ' + fmtN(pm.alvo) + ' concluídos para a ' + pm.prox + ' (' + Math.round(pct) + '%)');
        const fi = el('i', 'dx-fill'); fi.style.width = pct.toFixed(1) + '%'; bar.appendChild(fi); c.appendChild(bar);
        const lg = el('div', 'dx-barlg'); lg.appendChild(el('span', '', atual ? 'Agora: ' + atual : 'Agora: ' + conc)); lg.appendChild(el('span', '', conc + ' / ' + fmtN(pm.alvo))); c.appendChild(lg);
        const ls = el('ul', 'dx-ul');
        ls.appendChild(el('li', '', pm.tipo ? 'A ' + pm.prox + ' é ' + fmtN(pm.metas[pm.f]) + ' por dia trabalhado' + (pm.dias > 1 ? ' (' + fmtN(pm.alvo) + ' nos ' + pm.dias + ' dias)' : '') + '.' : 'Meta diária ' + fmtN(t.metaRef) + (pm.dias > 1 ? ' × ' + pm.dias + ' dias = ' + fmtN(pm.alvo) : '') + '.'));
        if (pm.falta > 0 && state.periodo !== 'hoje' && periodoAberto()) ls.appendChild(el('li', '', 'Trabalhando mais 1 dia, você precisa fazer ' + plural(pm.mais1, 'concluída', 'concluídas') + ' nele para fechar a ' + pm.prox + '.'));
        if (pm.falta > 0 && frT) {
          const pj = conc / frT;
          ls.appendChild(el('li', '', pj + 1e-9 >= pm.alvo ? 'No ritmo de hoje (projeção ' + fmtProj(pj) + ') você alcança a ' + pm.prox + '.' : 'No ritmo de hoje (projeção ' + fmtProj(pj) + ') ainda faltariam ' + fmtN(Math.max(0, Math.ceil(pm.alvo - pj - 1e-9))) + '.'));
        }
        if (pm.falta > 0 && state.periodo === 'hoje' && t.play !== 'na' && (t.agenda || 0) > 0) ls.appendChild(el('li', '', 'Você tem ' + plural(t.agenda, 'OS aberta', 'OS abertas') + ' na agenda' + (t.agenda >= pm.falta ? ': dá para chegar lá.' : ', menos do que o necessário.')));
        c.appendChild(ls);
      }
      b.appendChild(c);
    }

    // 3) escada de metas (barra e quanto falta em cada uma)
    const bm = blocoMetas(t); if (bm) { const b = sec('Todas as metas', 'dx-metas'); bm.removeChild(bm.firstChild); b.appendChild(bm); }

    // 4) regularidade: em que faixa foi cada dia
    if (dias.length > 1) {
      const b = sec('Regularidade nos dias trabalhados'), g = grade(b);
      if (dias.some(x => x.faixa !== null && x.faixa !== undefined)) {
        const cont = [0, 0, 0, 0, 0]; dias.forEach(x => { cont[Math.min(4, Math.max(0, x.faixa || 0))]++; });
        const bateu = dias.length - cont[0];
        tile(g, 'Dias na Meta I ou mais', bateu + ' de ' + dias.length, Math.round(bateu / dias.length * 100) + '% dos dias', bateu === dias.length ? 'ok' : '');
        const ch = el('div', 'dx-chips');
        ['Abaixo da Meta I', 'Meta I', 'Meta II', 'Meta III', 'Meta IV'].forEach((n, i) => { if (cont[i]) ch.appendChild(el('span', 'dx-chip f' + i, n + ': ' + plural(cont[i], 'dia', 'dias'))); });
        b.appendChild(ch);
      }
      const menor = dias.reduce((m, x) => x.concl < m.concl ? x : m, dias[0]);
      tile(g, 'Pior dia', menor.concl, menor.d);
    }

    // 5) o que produziu (tipos de OS)
    const p = sec('Tipos de OS'), gp = grade(p);
    [['Instalação', t.inst], ['Reab. Inst.', t.reabInst], ['Prest. de contas', t.outros], ['Reab. prest. contas', t.reabOutros], ['Cancelados', t.cancel]].forEach(([k, v]) => tile(gp, k, v || 0, '', v ? '' : 'zero'));
    tile(gp, 'Concluídos em atraso (SLA)', t.atraso || 0, '', t.atraso ? 'bad' : 'zero');

    // 6) agenda e prioridades
    const ag = sec('Agenda'), gg = grade(ag);
    const sit = { play: 'Em play agora', parado: 'Agendado, sem play', fim: 'Agenda concluída', vazio: 'Sem agenda e sem conclusão', na: '-' }[t.play] || '-';
    tile(gg, 'Situação', sit, t.play === 'play' ? plural(nPlay(t), 'OS em execução', 'OS em execução') : '');
    if (t.play !== 'na') {
      tile(gg, 'OS abertas na agenda', t.agenda || 0);
      if (t.playAtr !== undefined) tile(gg, 'Atrasadas (em play / fora)', (t.playAtr || 0) + ' / ' + (t.agendaAtr || 0), '', (t.playAtr || t.agendaAtr) ? 'bad' : 'zero');
    }
    if (d.prioOk) { tile(gg, 'Prioridades pendentes', t.prioPend || 0, 'na sua agenda', t.prioPend ? 'warn' : 'zero'); tile(gg, 'Prioridades atendidas', t.prioAtend || 0, 'no período'); }
    if (t.escTipo) tile(gg, 'Escala', t.escTipo === 'extra' ? 'Extra' : 'Escala', t.escCod || '');
    return;
  }

  /* ================= SUPERVISOR / COORDENADOR / CONTROLADOR: a equipe =================
     6.8: no padrão do bloco Remarcações do Backlog: cada bloco com cartões (ícone, nome, número, %, detalhe e barra);
     tocar num cartão abre logo abaixo a lista dos técnicos daquele grupo (tocar de novo fecha); tocar no técnico abre a ficha. */
  dg.classList.add('dx-g');
  const ativos = lista.filter(t => t.ativo !== false);
  const diasTot = lista.reduce((a, t) => a + (t.diasMeta || 0), 0);               // dias-técnico trabalhados
  const mediaDia = diasTot ? s.concl / diasTot : 0;
  const gapTot = Math.round((s.concl - meta) * 100) / 100;
  const pc = (v, de) => de ? Math.round(v / de * 100) : 0;
  const nm = t => tc(t.nome);
  // um bloco: cabeçalho com ícone, título e contagem; cartões; e a lista do cartão escolhido
  const bloco = (id, icone, h, titulo, cont) => {
    const b = el('section', 'dx-blk'); b.style.setProperty('--h', h);
    const hd = el('div', 'dx-bh'); const bi = el('span', 'dx-bi'); bi.innerHTML = ic(icone); hd.appendChild(bi);
    hd.appendChild(el('h4', '', titulo)); if (cont) hd.appendChild(el('small', '', cont)); b.appendChild(hd);
    const tiles = el('div', 'rm-tiles dx-rt'); b.appendChild(tiles); dg.appendChild(b);
    const obj = { b: b, tiles: tiles, listas: {} };
    obj.card = o => {                       // o = { k, h, i, lb, v, p, sub, itens: [{ t, txt, pct }] }
      const chave = id + ':' + o.k, on = state.dxSel === chave, outro = state.dxSel && state.dxSel.indexOf(id + ':') === 0 && !on;
      const x = el('button', 'rm-tile' + (on ? ' on' : '') + (outro ? ' dim' : '') + (o.zero ? ' zero' : '')); x.type = 'button'; x.style.setProperty('--h', o.h);
      const th = el('span', 'rm-th'); th.innerHTML = ic(o.i); th.appendChild(document.createTextNode(o.lb)); x.appendChild(th);
      const tn = el('span', 'rm-tn'); tn.appendChild(el('b', '', String(o.v))); if (o.p != null) tn.appendChild(el('small', '', o.p + '%')); x.appendChild(tn);
      if (o.sub) x.appendChild(el('span', 'rm-ts', o.sub));
      const pb = el('i', 'rm-pb'); const fi = el('i'); fi.style.width = Math.max(0, Math.min(100, o.p || 0)) + '%'; pb.appendChild(fi); x.appendChild(pb);
      if (o.itens && o.itens.length) {
        x.title = on ? 'Fechar a lista' : 'Ver os técnicos'; x.setAttribute('aria-expanded', String(on));
        x.onclick = () => { state.dxSel = on ? '' : chave; render(); };
        obj.listas[o.k] = o;
      } else { x.classList.add('sem-lista'); x.disabled = !o.itens; if (o.itens) x.title = 'Nenhum técnico neste grupo'; }
      tiles.appendChild(x); return x;
    };
    obj.fim = () => {
      const k = state.dxSel && state.dxSel.indexOf(id + ':') === 0 ? state.dxSel.slice(id.length + 1) : '';
      const o = k && obj.listas[k]; if (!o) return;
      const box = el('div', 'dx-sel'); box.style.setProperty('--h', o.h);
      const cap = el('div', 'rm-cap'); cap.appendChild(document.createTextNode(o.lb + ' · ' + plural(o.itens.length, 'técnico', 'técnicos')));
      const fx = el('button', 'dx-fx'); fx.type = 'button'; fx.innerHTML = ic('x'); fx.setAttribute('aria-label', 'Fechar a lista'); fx.onclick = () => { state.dxSel = ''; render(); }; cap.appendChild(fx);
      box.appendChild(cap);
      o.itens.forEach(it => box.appendChild(dxLinha(it.t, it.txt, it.pct, o.h)));
      b.appendChild(box);
    };
    obj.linhas = (titulo, itens, hh, vazio) => {      // lista fixa (ex.: mais perto da próxima meta)
      const box = el('div', 'dx-sel fixa'); box.style.setProperty('--h', hh);
      box.appendChild(el('div', 'rm-cap', titulo));
      if (!itens.length) box.appendChild(el('div', 'bempty', vazio || 'Ninguém neste grupo.'));
      itens.forEach(it => box.appendChild(dxLinha(it.t, it.txt, it.pct, hh)));
      b.appendChild(box);
    };
    return obj;
  };
  const dxLinha = (t, txt, pct, h) => {
    const r = el('button', 'brow dx-row'); r.type = 'button'; r.style.setProperty('--h', h);
    const bi = el('span', 'bi dx-av', iniciais(t.nome)); r.appendChild(bi);
    const bn = el('span', 'bn'); bn.appendChild(document.createTextNode(nm(t)));
    if (t.supervisor && (papel() !== 'supervisor' || state.outras)) bn.appendChild(el('small', '', 'Equipe ' + tc(t.supervisor)));
    r.appendChild(bn);
    const bv = el('span', 'bv'); bv.appendChild(el('b', 'dx-txt', txt)); r.appendChild(bv);
    const bb = el('span', 'bb'), u = el('u'); u.style.width = Math.max(pct > 0 ? 3 : 0, Math.min(100, pct || 0)).toFixed(1) + '%'; bb.appendChild(u); r.appendChild(bb);
    r.onclick = () => abrirTecnico(t, r);
    return r;
  };
  const pctMeta = t => t.metaPer ? Math.round((Number(t.concl) || 0) / t.metaPer * 100) : 0;
  const itensDe = (l, txt, pct) => l.map(t => ({ t: t, txt: txt(t), pct: pct ? pct(t) : pctMeta(t) }));
  const txtConcl = t => (Number(t.concl) || 0) + (t.metaPer !== undefined ? ' de ' + fmtN(t.metaPer) : '') + ' concl.';
  const porConcl = l => l.slice().sort((a, b) => (Number(b.concl) || 0) - (Number(a.concl) || 0) || nm(a).localeCompare(nm(b), 'pt-BR'));

  // 1) resultado da equipe
  const pMeta = meta ? pc(s.concl, meta) : null;
  const r1 = bloco('res', 'chart', 215, 'Resultado da equipe' + (rotPer ? ' · ' + rotPer : ''), meta ? 'meta ' + fmtN(meta) : '');
  r1.card({ k: 'concl', h: 145, i: 'tick', lb: 'Concluídos', v: s.concl, p: pMeta, sub: meta ? 'da meta do período (' + fmtN(meta) + ')' : 'no período', itens: itensDe(porConcl(lista.filter(t => t.concl > 0)), txtConcl) });
  if ((diario || temMeta) && meta) {
    const abx = ativos.filter(t => t.metaPer !== undefined && (Number(t.gap) || 0) < 0).sort((a, b) => (Number(a.gap) || 0) - (Number(b.gap) || 0));
    r1.card({ k: 'gap', h: gapTot >= 0 ? 145 : 0, i: gapTot >= 0 ? 'tick' : 'alert', lb: 'Gap do período', v: sinal(gapTot), p: Math.min(100, pMeta), sub: gapTot >= 0 ? 'meta batida' : 'faltam ' + fmtN(-gapTot) + ' para a meta', itens: itensDe(abx, t => 'gap ' + sinal(Math.round((Number(t.gap) || 0) * 100) / 100)) });
  }
  r1.card({ k: 'ativos', h: 200, i: 'users', lb: 'Técnicos ativos', v: nAtivos + ' / ' + lista.length, p: pc(nAtivos, lista.length), sub: lista.length - nAtivos ? plural(lista.length - nAtivos, 'inativo', 'inativos') + ' no filtro' : 'todos ativos', itens: itensDe(lista.filter(t => t.ativo === false), () => 'inativo', () => 0) });
  const metaTec = nAtivos && meta ? meta / nAtivos : 0, med = nAtivos ? s.concl / nAtivos : 0;
  r1.card({ k: 'media', h: 190, i: 'person', lb: 'Média por técnico', v: nAtivos ? fmtN(med) : '0', p: metaTec ? pc(med, metaTec) : null, sub: metaTec ? 'meta por técnico: ' + fmtN(Math.round(metaTec * 100) / 100) : 'concluídos ÷ técnicos ativos' });
  if (diasTot && diasTot !== nAtivos) r1.card({ k: 'mdia', h: 175, i: 'cal', lb: 'Média por dia trabalhado', v: fmtN(mediaDia), p: null, sub: plural(diasTot, 'dia-técnico', 'dias-técnico') + ' no período' });
  if (frT) { const pj = s.concl / frT; r1.card({ k: 'proj', h: 270, i: 'chart', lb: 'Projeção do dia', v: fmtProj(pj), p: meta ? pc(pj, meta) : null, sub: 'no ritmo atual' + (meta ? ' · ' + (pj >= meta ? 'bate a meta' : 'faltariam ' + fmtN(Math.ceil(meta - pj))) : '') }); }
  r1.fim();

  // 2) técnicos por meta
  if (temMeta) {
    const grupos = [[], [], [], [], []], semMeta = [];
    ativos.forEach(t => { if (Array.isArray(t.metasTipo)) grupos[faixaTec(t)].push(t); else semMeta.push(t); });
    const tot = grupos.reduce((x, g) => x + g.length, 0);
    const bm = bloco('meta', 'gap', 145, 'Técnicos por meta', plural(tot, 'técnico ativo', 'técnicos ativos'));
    if (tot) {
      const bar = el('div', 'dx-stack'); bar.setAttribute('role', 'img');
      const nomes = ['Abaixo da Meta I', 'Meta I', 'Meta II', 'Meta III', 'Meta IV'];
      bar.setAttribute('aria-label', nomes.map((n, i) => n + ': ' + grupos[i].length).join(', '));
      grupos.forEach((g, i) => { if (g.length) { const sg = el('i', 'f' + i); sg.style.flexGrow = g.length; sg.title = nomes[i] + ': ' + g.length; bar.appendChild(sg); } });
      bm.b.insertBefore(bar, bm.tiles);
    }
    [['Abaixo da Meta I', 0, 'alert'], ['Meta I', 38, 'bookmark'], ['Meta II', 145, 'bookmark'], ['Meta III', 215, 'bookmark'], ['Meta IV', 270, 'trophy']].forEach(([n, h, i], f) => {
      const g = grupos[f];
      bm.card({ k: 'f' + f, h: h, i: i, lb: n, v: g.length, p: pc(g.length, tot), sub: 'dos ativos', zero: !g.length,
        itens: itensDe(porConcl(g), t => { const pm = proximaMeta(t); return (Number(t.concl) || 0) + ' concl.' + (pm && pm.prox && pm.falta > 0 ? ' · faltam ' + pm.falta + ' p/ ' + pm.prox : ''); }) });
    });
    if (semMeta.length) bm.card({ k: 'sm', h: 215, i: 'dots', lb: 'Sem meta definida', v: semMeta.length, p: pc(semMeta.length, ativos.length), sub: 'usam a meta padrão', itens: itensDe(porConcl(semMeta), txtConcl) });
    bm.fim();
  }

  // 3) situação do dia
  const nv = k => lista.filter(t => t.nivel === k);
  const bs = bloco('sit', 'signal', 38, 'Situação do dia', plural(lista.length, 'técnico', 'técnicos'));
  [['atencao', 'Em atenção', 0, 'alert', 'precisam de ajuda'], ['obs', 'Em observação', 38, 'eye', 'acompanhar de perto'], ['normal', 'Normal', 145, 'tick', 'no ritmo'], ['acima', 'Acima', 215, 'trophy', 'acima do esperado']].forEach(([k, n, h, i, sub]) => {
    const g = nv(k); bs.card({ k: k, h: h, i: i, lb: n, v: g.length, p: pc(g.length, lista.length), sub: sub, zero: !g.length, itens: itensDe(porConcl(g), txtConcl) });
  });
  bs.fim();

  // 4) quem precisa de atenção
  const prox = ativos.map(t => ({ t: t, pm: proximaMeta(t) })).filter(x => x.pm && x.pm.prox && x.pm.falta > 0);
  const perto = prox.slice().sort((x, y) => x.pm.falta - y.pm.falta || (y.t.concl - x.t.concl)).slice(0, 6);
  const baixo = prox.filter(x => x.pm.f === 0 && (x.t.diasMeta || 0) > 0).sort((x, y) => y.pm.falta - x.pm.falta).slice(0, 6);
  const paradosL = lista.filter(t => t.play === 'vazio');
  const pAlvo = x => x.pm.alvo ? Math.round((Number(x.t.concl) || 0) / x.pm.alvo * 100) : 0;
  const ba = bloco('aten', 'bell', 0, 'Quem precisa de atenção', '');
  ba.card({ k: 'perto', h: 38, i: 'bookmark', lb: 'Perto da próxima meta', v: prox.filter(x => x.pm.falta <= 2).length, p: pc(prox.filter(x => x.pm.falta <= 2).length, ativos.length), sub: 'faltam até 2 OS', itens: prox.filter(x => x.pm.falta <= 2).sort((x, y) => x.pm.falta - y.pm.falta).map(x => ({ t: x.t, txt: 'faltam ' + x.pm.falta + ' p/ ' + x.pm.prox, pct: pAlvo(x) })) });
  ba.card({ k: 'baixo', h: 0, i: 'alert', lb: 'Abaixo da Meta I', v: prox.filter(x => x.pm.f === 0).length, p: pc(prox.filter(x => x.pm.f === 0).length, ativos.length), sub: 'dos técnicos ativos', itens: prox.filter(x => x.pm.f === 0).sort((x, y) => y.pm.falta - x.pm.falta).map(x => ({ t: x.t, txt: x.t.concl + ' feitas · faltam ' + x.pm.falta, pct: pAlvo(x) })) });
  ba.card({ k: 'vazio', h: 215, i: 'dots', lb: 'Sem agenda e sem conclusão', v: paradosL.length, p: pc(paradosL.length, lista.length), sub: 'sem produção', zero: !paradosL.length, itens: itensDe(paradosL, () => 'sem produção', () => 0) });
  ba.fim();
  if (!(state.dxSel || '').startsWith('aten:')) {
    ba.linhas('Mais perto da próxima meta', perto.map(x => ({ t: x.t, txt: 'faltam ' + x.pm.falta + ' p/ ' + x.pm.prox, pct: pAlvo(x) })), 38, 'Ninguém perto de uma nova meta.');
    if (baixo.length) ba.linhas('Abaixo da Meta I · maior distância', baixo.map(x => ({ t: x.t, txt: x.t.concl + ' feitas · faltam ' + x.pm.falta, pct: pAlvo(x) })), 0);
  }

  // 5) play e agenda
  const pl = k => lista.filter(t => t.play === k);
  const bo = bloco('play', 'playo', 145, 'Play e agenda', plural(lista.reduce((a, t) => a + nPlay(t), 0), 'OS em execução', 'OS em execução'));
  bo.card({ k: 'play', h: 145, i: 'play', lb: 'Em play agora', v: pl('play').length, p: pc(pl('play').length, lista.length), sub: 'técnicos executando', itens: itensDe(pl('play'), t => plural(nPlay(t), 'OS em play', 'OS em play'), () => 100) });
  bo.card({ k: 'parado', h: 38, i: 'hourglass', lb: 'Ociosos', v: pl('parado').length, p: pc(pl('parado').length, lista.length), sub: 'OS na caixa, sem play', zero: !pl('parado').length, itens: itensDe(pl('parado').sort((a, b) => (b.agenda || 0) - (a.agenda || 0)), t => plural(t.agenda || 0, 'OS na caixa', 'OS na caixa'), () => 0) });
  bo.card({ k: 'fim', h: 215, i: 'tick', lb: 'Agenda concluída', v: pl('fim').length, p: pc(pl('fim').length, lista.length), sub: 'sem OS pendente', zero: !pl('fim').length, itens: itensDe(pl('fim'), txtConcl) });
  bo.card({ k: 'vazio', h: 0, i: 'dots', lb: 'Sem OS', v: paradosL.length, p: pc(paradosL.length, lista.length), sub: 'nada agendado', zero: !paradosL.length, itens: itensDe(paradosL, () => 'sem produção', () => 0) });
  const comAtr = lista.filter(t => t.atraso > 0).sort((a, b) => b.atraso - a.atraso);
  bo.card({ k: 'sla', h: 0, i: 'clock', lb: 'Concluídos em atraso', v: s.atraso, p: pc(s.atraso, s.concl), sub: 'fora do prazo (SLA)', zero: !s.atraso, itens: itensDe(comAtr, t => plural(t.atraso, 'em atraso', 'em atraso'), t => pc(t.atraso, t.concl)) });
  bo.fim();

  // 6) produção por tipo (6.9: concluídos por tipo de OS; somam o total de Concluídos)
  const TPS = [['inst', 'Instalação', 200, 'wrench'], ['reativ', 'Reativação', 145, 'power'], ['manut', 'Manutenção', 38, 'gear'],
    ['transf', 'Transferência', 270, 'swap'], ['repet', 'Inst. repetidor', 175, 'wifi'], ['outros', 'Outros', 215, 'dots'], ['canc', 'Cancelados', 0, 'x']];
  // Cancelados = OS com status CANCELADO (campo cancel); os demais = concluídos por tipo
  const vTp = (t, k) => k === 'canc' ? Number(t.cancel) || 0 : t.tpProd ? Number(t.tpProd[k]) || 0 : (k === 'inst' ? Number(t.inst) || 0 : 0);
  const totTp = {}; TPS.forEach(([k]) => { totTp[k] = lista.reduce((a, t) => a + vTp(t, k), 0); });
  const totTipo = TPS.reduce((a, [k]) => a + totTp[k], 0);
  const bp = bloco('tipo', 'grid', 200, 'Produção por tipo', plural(s.concl, 'concluído', 'concluídos'));
  TPS.forEach(([k, n, h, i]) => {
    const v = totTp[k], g = lista.filter(t => vTp(t, k) > 0).sort((a, b) => vTp(b, k) - vTp(a, k));
    bp.card({ k: k, h: h, i: i, lb: n, v: v, p: pc(v, totTipo), sub: k === 'canc' ? 'status Cancelado' : 'dos concluídos', zero: !v, itens: g.map(t => ({ t: t, txt: String(vTp(t, k)), pct: pc(vTp(t, k), v) })) });
  });
  bp.fim();

  // 7) prioridades e escala
  if (d.prioOk) {
    const pend = lista.filter(t => (t.prioPend || 0) > 0).sort((a, b) => b.prioPend - a.prioPend), atd = lista.filter(t => (t.prioAtend || 0) > 0).sort((a, b) => b.prioAtend - a.prioAtend);
    const nP = lista.reduce((x, t) => x + (t.prioPend || 0), 0), nA = lista.reduce((x, t) => x + (t.prioAtend || 0), 0);
    const bq = bloco('prio', 'star', 270, 'Prioridades', plural(nP + nA, 'pedido', 'pedidos'));
    bq.card({ k: 'pend', h: 270, i: 'star', lb: 'Pendentes', v: nP, p: pc(nP, nP + nA), sub: 'na agenda dos técnicos', zero: !nP, itens: pend.map(t => ({ t: t, txt: plural(t.prioPend, 'pendente', 'pendentes'), pct: pc(t.prioPend, nP) })) });
    bq.card({ k: 'atend', h: 145, i: 'tick', lb: 'Atendidas', v: nA, p: pc(nA, nP + nA), sub: 'no período', zero: !nA, itens: atd.map(t => ({ t: t, txt: plural(t.prioAtend, 'atendida', 'atendidas'), pct: pc(t.prioAtend, nA) })) });
    bq.fim();
    const porDia = {}; lista.forEach(t => (t.dias || []).forEach(x => { if (x.prio) porDia[x.iso] = (porDia[x.iso] || 0) + x.prio; }));
    const ks = Object.keys(porDia).sort().slice(-7).reverse();
    if (ks.length > 1) {
      const mx = Math.max(1, ...ks.map(k => porDia[k])), box = el('div', 'dx-sel fixa'); box.appendChild(el('div', 'rm-cap', 'Atendidas por dia'));
      ks.forEach(k => box.appendChild(bRow({ h: 145, ic: 'check', nome: k.slice(8, 10) + '/' + k.slice(5, 7), n: porDia[k], a: 0, max: mx, on: false, dim: false, click: null })));
      bq.b.appendChild(box);
    }
  }
  if (d.escala && d.escala.ok) {
    const esc = lista.filter(t => t.escTipo === 'escala'), ext = lista.filter(t => t.escTipo === 'extra');
    const be = bloco('esc', 'cal', 175, 'Escala · ' + rotEsc(d.escala.data), '');
    be.card({ k: 'esc', h: 175, i: 'cal', lb: 'Em escala', v: esc.length, p: pc(esc.length, lista.length), sub: 'dos técnicos', zero: !esc.length, itens: itensDe(porConcl(esc), txtConcl) });
    be.card({ k: 'ext', h: 270, i: 'plus', lb: 'Em extra', v: ext.length, p: pc(ext.length, lista.length), sub: 'dos técnicos', zero: !ext.length, itens: itensDe(porConcl(ext), txtConcl) });
    be.fim();
  }
}

/* ----- projeção do dia (Etapa 13) ----- */
// projeção do dia por ritmo linear = concluídos / fração do expediente já passada. Só no filtro Hoje, depois de 1 hora de expediente e antes do fim.
function fracExpediente() {
  const d = state.dados;
  if (!d || state.periodo !== 'hoje' || !d.expediente) return null;
  const mm = s => { const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  const ini = mm(d.expediente.ini), fim = mm(d.expediente.fim);
  if (ini == null || fim == null || fim <= ini) return null;
  const p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).forEach(x => p[x.type] = x.value);
  const agora = (+p.hour) * 60 + (+p.minute);
  if (agora - ini < 60 || agora >= fim) return null;
  return (agora - ini) / (fim - ini);
}
const fmtProj = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');

/* ----- gráfico de evolução por dia (Etapa 12) ----- */
const NIVEL_COR = { atencao: 'atencao', obs: 'obs', normal: 'normal', acima: 'acima' };
function graficoDias(t, largura) {
  const dias = (t.dias || []).slice();
  if (dias.length < 2) return null;
  const NS = 'http://www.w3.org/2000/svg', Wd = Math.max(240, Math.round(largura || 320)), H = 160, pl = 6, pr = 22, pt = 18, pb = 20;
  const metas = Array.isArray(t.metasTipo) ? t.metasTipo.map(Number) : [];
  const maxV = Math.max.apply(null, [1].concat(dias.map(x => x.concl), metas)) * 1.12;
  const bw = (Wd - pl - pr) / dias.length, gp = Math.min(8, bw * .25);
  const y = v => pt + (H - pt - pb) * (1 - v / maxV);
  const mk = (n, at, txt) => { const e = document.createElementNS(NS, n); Object.keys(at || {}).forEach(k => e.setAttribute(k, at[k])); if (txt != null) e.textContent = txt; return e; };
  const svg = mk('svg', { viewBox: '0 0 ' + Wd + ' ' + H, width: '100%', height: H, class: 'gr-svg', role: 'img' });
  const melhor = dias.reduce((m, x) => x.concl > m.concl ? x : m, dias[0]);
  const media = dias.reduce((s, x) => s + x.concl, 0) / dias.length;
  svg.setAttribute('aria-label', 'Gráfico de barras: concluídos por dia, ' + dias.length + ' dias, de ' + dias[0].d + ' a ' + dias[dias.length - 1].d + '. Melhor dia ' + melhor.d + ' com ' + melhor.concl + '. Média ' + fmtN2(media) + ' por dia.' + (metas.length ? ' Metas: ' + metas.map(fmtN2).join(', ') + '.' : ''));
  const wrap = el('div', 'gr'); wrap.appendChild(el('h3', '', 'Evolução por dia'));
  const cap = el('div', 'gr-cap', 'Toque numa barra para ver o dia e o valor.'); cap.setAttribute('aria-live', 'polite');
  // linhas de meta (Meta I a IV)
  metas.forEach((m, i) => {
    svg.appendChild(mk('line', { x1: pl, x2: Wd - pr, y1: y(m), y2: y(m), class: 'gr-meta', 'stroke-dasharray': '3 4' }));
    svg.appendChild(mk('text', { x: Wd - pr + 3, y: y(m) + 3, class: 'gr-mt' }, ROMANOS[i] || ''));
  });
  const passo = Math.max(1, Math.ceil(30 / bw));
  dias.forEach((x, i) => {
    const bx = pl + i * bw + gp / 2, w = Math.max(2, bw - gp), top = y(x.concl);
    const g = mk('g', { class: 'gr-g', tabindex: '0', role: 'img', 'aria-label': x.d + ': ' + x.concl + (x.concl === 1 ? ' concluída' : ' concluídas') });
    g.appendChild(mk('title', {}, x.d + ': ' + x.concl + (x.concl === 1 ? ' concluída' : ' concluídas')));
    g.appendChild(mk('rect', { x: pl + i * bw, y: pt - 10, width: bw, height: H - pt - pb + 10, class: 'gr-hit' }));
    g.appendChild(mk('rect', { x: bx, y: top, width: w, height: Math.max(1, H - pb - top), rx: Math.min(4, w / 3), class: 'gr-b ' + (NIVEL_COR[x.nivel] || 'neutro') }));
    if (bw >= 18) g.appendChild(mk('text', { x: bx + w / 2, y: top - 4, class: 'gr-v', 'text-anchor': 'middle' }, String(x.concl)));
    if (i % passo === 0) g.appendChild(mk('text', { x: bx + w / 2, y: H - 5, class: 'gr-x', 'text-anchor': 'middle' }, String(x.d).slice(0, 5)));
    const mostrar = () => { cap.textContent = x.d + ' · ' + x.concl + (x.concl === 1 ? ' concluída' : ' concluídas') + (x.faixa > 0 ? ' (Meta ' + ROMANOS[x.faixa - 1] + ')' : ''); };
    g.addEventListener('click', mostrar); g.addEventListener('focus', mostrar);
    svg.appendChild(g);
  });
  wrap.appendChild(svg); wrap.appendChild(cap);
  return wrap;
}

/* ----- detalhe do técnico ----- */
const ROMANOS = ['I', 'II', 'III', 'IV'];
// Bloco "Metas": mostra TODAS as metas (atingidas ou não), quanto falta para cada uma e a barra de progresso
function blocoMetas(t) {
  const d = state.dados || {}, w = el('div', 'mt'), conc = Number(t.concl) || 0;
  w.appendChild(el('h3', '', 'Metas'));
  const diario = state.periodo === 'hoje' || state.periodo === 'ontem' || !!(d.periodo && d.periodo.ini && d.periodo.ini === d.periodo.fim);
  let alvos = [];                                 // [{ n: nome, v: texto da meta, alvo: concluídos necessários }]
  let resumo = '';
  if (Array.isArray(t.metasTipo) && t.metasTipo.length) {
    const metas = t.metasTipo.map(Number), dias = Math.max(1, t.diasMeta || 0), media = Number(t.media) || 0;
    metas.forEach((m, i) => alvos.push({ n: 'Meta ' + (ROMANOS[i] || i + 1), v: fmtN2(m) + '/dia' + (dias > 1 ? ' · ' + fmtN2(m * dias) + ' no período' : ''), alvo: m * dias }));
    const f = faixaTec(t);
    resumo = 'Faixa atual: ' + (f ? 'Meta ' + ROMANOS[f - 1] : 'abaixo da Meta I') + ' · Média por dia produzido: ' + fmtN2(media) +
      (f < metas.length ? ' · Próxima: Meta ' + ROMANOS[f] + ' (faltam ' + Math.max(0, Math.ceil(metas[f] * dias - conc - 1e-9)) + ')' : ' · Todas as metas atingidas');
  } else if (diario) {                            // sem Tipo / meta: regra de cores do dia
    alvos = [{ n: 'Observação', v: '3 concluídas', alvo: 3 }, { n: 'Normal', v: '4 concluídas', alvo: 4 }, { n: 'Acima', v: '6 concluídas', alvo: 6 }];
    resumo = 'Sem Tipo na aba Metas: vale a régua do dia (até 2 atenção · 3 observação · 4 e 5 normal · acima de 5 acima)';
  } else if (d.metas) {
    alvos = [{ n: 'Observação', v: fmtN2(Number(d.metas.obs) || 0) + ' no período', alvo: Number(d.metas.obs) || 0 }, { n: 'Normal', v: fmtN2(Number(d.metas.normal) || 0) + ' no período', alvo: Number(d.metas.normal) || 0 }];
    resumo = 'Sem Tipo na aba Metas: vale a meta Normal / Observação do período (aba Config)';
  }
  if (!alvos.length) return null;
  // barra: preenchimento = concluídos; marcas = cada meta
  const topo = Math.max(conc, alvos[alvos.length - 1].alvo) * 1.08 || 1;
  const bar = el('div', 'mt-bar'); bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', conc + ' concluídos. ' + alvos.map(a => a.n + ': ' + fmtN2(a.alvo)).join(', ') + '.');
  const fill = el('i', 'mt-fill ' + (t.nivel || '')); fill.style.width = Math.min(100, conc / topo * 100).toFixed(1) + '%'; bar.appendChild(fill);
  alvos.forEach((a, i) => { const k = el('u', 'mt-tick'); k.style.left = Math.min(100, a.alvo / topo * 100).toFixed(1) + '%'; k.title = a.n + ': ' + fmtN2(a.alvo); k.appendChild(el('s', '', alvos.length === 4 ? ROMANOS[i] : a.n.slice(0, 3))); bar.appendChild(k); });
  w.appendChild(bar);
  w.appendChild(el('p', 'mt-res', resumo));
  alvos.forEach(a => {
    const falta = Math.max(0, Math.ceil(a.alvo - conc - 1e-9)), r = el('div', 'mt-row' + (falta === 0 ? ' ok' : ''));
    r.appendChild(el('span', 'mt-n', a.n)); r.appendChild(el('span', 'mt-v', a.v));
    r.appendChild(el('b', 'mt-s', falta === 0 ? '✔ Atingida' : 'Faltam ' + falta));
    w.appendChild(r);
  });
  return w;
}
function abrirTecnico(t, opener) {
  $('tNome').textContent = tc(t.nome);
  $('tSup').textContent = t.supervisor ? 'Supervisor: ' + tc(t.supervisor) : '';
  const ch = $('tChip');
  ch.className = 'chip ' + t.nivel;
  ch.textContent = t.nivel === 'acima' ? 'Acima' : t.nivel === 'normal' ? 'Normal' : t.nivel === 'obs' ? 'Observação' : 'Atenção';
  const dl = $('tDet'); dl.innerHTML = '';
  if (t.escTipo) { dl.appendChild(el('dt', '', 'Escala')); dl.appendChild(el('dd', '', (t.escTipo === 'extra' ? 'Extra' : 'Escala') + (t.escCod ? ' (' + t.escCod + ')' : ''))); }
  else if (t.escSit) { dl.appendChild(el('dt', '', 'Escala do dia')); dl.appendChild(el('dd', '', t.escSit === 'sem' ? 'Sem registro na aba Escala' : (ESC_SIT_EXT[t.escSit] || (t.escSit === 'extra' ? 'Extra' : 'Trabalho')) + (t.escDiaCod ? ' (' + t.escDiaCod + ')' : ''))); }
  [['Concluídos', t.concl], ['Instalação', t.inst], ['Pendência', t.pend], ['Prest. de contas', t.outros],
   ['Reab. Instalação', t.reabInst], ['Reab. Pendência', t.reabPend], ['Reab. prest. contas', t.reabOutros],
   ['Cancelados', t.cancel], ['Concluídos em atraso', t.atraso],
   ['Na agenda (abertos)', t.play === 'na' ? '-' : (t.agenda || 0)]]
    .forEach(([k, v]) => { dl.appendChild(el('dt', '', k)); dl.appendChild(el('dd', '', String(v))); });
  if (t.play !== 'na') {                          // detalhe da agenda: play, atrasadas e prioridades
    const extra = [['Em play agora', nPlay(t)]];
    if (t.playAtr !== undefined) extra.push(['Atrasadas na agenda (em play / fora do play)', (t.playAtr || 0) + ' / ' + (t.agendaAtr || 0)]);
    if (state.dados && state.dados.prioOk) extra.push(['Prioridades pendentes na agenda', t.prioPend || 0], ['Prioridades atendidas (período)', t.prioAtend || 0]);
    extra.forEach(([k, v]) => { dl.appendChild(el('dt', '', k)); dl.appendChild(el('dd', '', String(v))); });
  }
  const fr = fracExpediente();
  if (fr) { dl.appendChild(el('dt', '', 'Projeção')); dl.appendChild(el('dd', '', fmtProj((Number(t.concl) || 0) / fr) + ' (estimativa linear)')); }
  const fN = n => (Math.round(n * 100) / 100).toString().replace('.', ',');
  const bx = $('tDias'); bx.innerHTML = '';
  const bm = blocoMetas(t); if (bm) bx.appendChild(bm);
  if (t.metasTipo) {
    [['Tipo', t.tipo || '-'],
     ['Metas I / II / III / IV', t.metasTipo.map(fN).join(' / ')],
     ['Dias produzidos', t.diasProd],
     ['Média por dia', fN(t.media || 0)],
     ['Meta do período (Meta ' + ROMANOS[((state.dados && state.dados.metaGap) || 1) - 1] + ')', fN(t.metaPer || 0)],
     ['Gap', (t.gap > 0 ? '+' : '') + fN(t.gap || 0)]]
      .forEach(([k, v]) => { dl.appendChild(el('dt', '', k)); dl.appendChild(el('dd', '', String(v))); });
    // produção dia a dia: cada dia produzido com a meta que alcançou
    if ((t.dias || []).length) {
      bx.appendChild(el('h3', '', 'Dias produzidos'));
      const ls = el('div', 'tdlist');
      t.dias.slice().reverse().forEach(x => {
        const r = el('div', 'tdia');
        r.appendChild(el('span', '', x.d));
        r.appendChild(el('b', '', x.concl + (x.concl === 1 ? ' concluída' : ' concluídas') + (x.prio ? ' · ★ ' + x.prio + (x.prio === 1 ? ' prioridade' : ' prioridades') : '')));
        const c = el('span', 'chip ' + x.nivel, x.faixa > 0 ? 'Meta ' + ROMANOS[x.faixa - 1] : 'Abaixo da meta');
        r.appendChild(c); ls.appendChild(r);
      });
      bx.appendChild(ls);
    }
  } else {
    dl.appendChild(el('dt', '', 'Tipo / meta'));
    dl.appendChild(el('dd', '', t.tipo ? t.tipo + ' (não está na aba Metas)' : 'Sem Tipo na aba Técnicos'));
    if (t.metaPer !== undefined) { dl.appendChild(el('dt', '', 'Meta do período (padrão)')); dl.appendChild(el('dd', '', fN(t.metaPer))); dl.appendChild(el('dt', '', 'Gap')); dl.appendChild(el('dd', '', (t.gap > 0 ? '+' : '') + fN(t.gap || 0))); }
  }
  abrirDlg($('dlgTec'), opener);
  const gr = graficoDias(t, bx.clientWidth);        // depois de abrir, para medir a largura real do diálogo
  if (gr) bx.insertBefore(gr, bm ? bm.nextSibling : bx.firstChild);
}
$('tFechar').onclick = () => $('dlgTec').close();

// 8.16: exportar e imprimir na própria tela (saíram do menu lateral)
$('tpCsv').onclick = () => { tpMenuFechar(true); $('mCsv').click(); };
$('tpPrint').onclick = () => { tpMenuFechar(false); $('mPrint').click(); };
