/* ===== 5.8: Produção no visual novo (supervisor, controlador e coordenador) =====
   Cards do topo (Técnicos Ativos, OS Concluídas, Em Andamento, Prioridades, Produtividade) e o painel "Técnicos"
   com as abas Visão Geral · Detalhes · Ranking. O técnico continua com a tela dele (cards + Demais informações).
   A tabela antiga segue no HTML (escondida) só para a impressão. */
const TP_K = 'dp_tp';
const tp = Object.assign({ tab: 'geral', ord: '', dir: -1, oc: [] }, (() => { try { return JSON.parse(localStorage.getItem(TP_K) || '{}'); } catch (_) { return {}; } })());
const tpSalvar = () => { try { localStorage.setItem(TP_K, JSON.stringify({ tab: tp.tab, ord: tp.ord, dir: tp.dir, oc: tp.oc })); } catch (_) {} };

// 6.5: status = Em Play (iniciou alguma OS) · Ocioso (tem OS na caixa, mas não está executando nenhuma) · Sem OS (nada agendado).
// Folga, day off, férias e afastado continuam vindo da escala do dia. "Sem base" não aparece mais.
function tpStatus(t) {
  if (t.escFora || ESC_SIT[t.escSit]) return [ESC_SIT_EXT[t.escSit] || 'Fora da escala', 'roxo', 'Fora da escala do dia'];
  if (t.play === 'play' || nPlay(t) > 0) return ['Em Play', 'ok', 'Iniciou uma OS (em execução agora)'];
  if ((Number(t.agenda) || 0) > 0) return ['Ocioso', 'warn', 'Tem OS na caixa, mas não está executando nenhuma'];
  return ['Sem OS', 'cinza', 'Nada agendado'];
}
const tpAberto = t => t.play === 'na' ? null : (Number(t.agenda) || 0);
const tpProd = t => (Number(t.metaPer) > 0 ? Math.round((Number(t.concl) || 0) / Number(t.metaPer) * 100) : null);
const tpOsHoje = t => (Number(t.concl) || 0) + (tpAberto(t) || 0);
const tpTend = t => (state.periodo === 'hoje' && t.cmpOntem !== undefined ? (Number(t.concl) || 0) - (Number(t.cmpOntem) || 0) : null);
const tpTempo = m => m == null ? '–' : m < 60 ? m + ' min' : Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'min';
const tpCorProd = p => p == null ? 'cinza' : p >= 90 ? 'ok' : p >= 70 ? 'info' : p >= 50 ? 'warn' : 'bad';
const tpHue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

// anel de produtividade (SVG)
function tpAnel(p, grande) {
  const r = 22, c = 2 * Math.PI * r, f = p == null ? 0 : Math.max(0, Math.min(100, p));
  const w = el('span', 'tp-anel ' + tpCorProd(p) + (grande ? ' g' : ''));
  w.innerHTML = '<svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="' + r + '" class="tr"/><circle cx="28" cy="28" r="' + r + '" class="vl" stroke-dasharray="' + (c * f / 100).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 28 28)"/></svg>';
  w.appendChild(el('b', '', p == null ? '–' : p + '%'));
  w.setAttribute('role', 'img'); w.setAttribute('aria-label', p == null ? 'Produtividade sem meta' : 'Produtividade ' + p + '%');
  return w;
}
function tpAvatar(t) {
  const a = el('span', 'tp-av', iniciais(t.nome)); a.style.setProperty('--h', tpHue(t.nome)); a.setAttribute('aria-hidden', 'true');
  return a;
}
const TP_COLS = [   // 8.9: ordem nova; sai Ações e OS Hoje (vira GPS, localização atual do carro do técnico)
  ['nome', 'Técnico'], ['gps', 'GPS'], ['play', 'Status'], ['concl', 'Concluídas'], ['agenda', 'Em Aberto'], ['remarc', 'Remarcações'], ['prod', 'Produtividade']
];
const TP_VAL = { nome: t => t.nome, play: t => ({ play: 0, parado: 1, fim: 2, vazio: 3, na: 4 }[t.play] ?? 5), oshoje: tpOsHoje, concl: t => Number(t.concl) || 0, agenda: t => tpAberto(t) ?? -1, prod: t => tpProd(t) ?? -1, tm: t => t.tmMed ?? 1e9, remarc: t => t.remarc ?? -1 };
if (tp.ord === 'tm') tp.ord = '';   // 6.3: a coluna Tempo Médio saiu do computador
// 8.0: para gestores com o GPS (ZUQ) configurado, a coluna OS Hoje dá lugar à coluna GPS
const tpCols = () => TP_COLS;
TP_VAL.gps = t => { const g = typeof gpsDe === 'function' ? gpsDe(t) : null; return g && (g.bairro || g.cidade) ? (g.bairro || '') + ' ' + (g.cidade || '') : '~'; };
/* 8.1: ocultar colunas da Visão Geral (só gestores e controlador; o Técnico fica sempre). Guardado neste aparelho. */
const TP_LARG = { nome: 'minmax(210px,2.4fr)', play: 'minmax(130px,1.3fr)', oshoje: 'minmax(80px,.9fr)', gps: 'minmax(130px,1.5fr)', concl: 'minmax(90px,.9fr)', agenda: 'minmax(90px,.9fr)', prod: 'minmax(110px,1fr)', remarc: 'minmax(110px,1fr)', acoes: 'minmax(90px,.8fr)' };
const tpChave = k => k || 'acoes';
function tpColunasAplicar() {
  const gest = !!state.cred && !ehTec();
  const cols = tpCols().map(c => tpChave(c[0]));
  const oc = gest ? (tp.oc || []).filter(k => k !== 'nome' && cols.includes(k)) : [];
  let st = $('tpColCss'); if (!st) { st = document.createElement('style'); st.id = 'tpColCss'; document.head.appendChild(st); }
  st.textContent = oc.length ? oc.map(k => '#tecPanel .tp-c-' + k + '{display:none!important}').join('') +
    '@media (min-width:1081px){#tecPanel .tp-grid{grid-template-columns:' + cols.filter(k => !oc.includes(k)).map(k => TP_LARG[k]).join(' ') + '!important}}' : '';
  $('tpColW').hidden = !gest || tp.tab !== 'geral';
  $('tpColN').hidden = !oc.length; $('tpColN').textContent = oc.length ? String(oc.length) : '';
  $('tpColBtn').title = oc.length ? oc.length + (oc.length === 1 ? ' coluna oculta' : ' colunas ocultas') + ' · mostrar ou ocultar colunas' : 'Mostrar ou ocultar colunas';
  if (!$('tpColPop').hidden) tpColPintar();
  tpMenuPintar();
}
function tpColPintar() {
  const pop = $('tpColPop'); pop.innerHTML = '';
  pop.appendChild(el('p', 'tp-colt', 'Colunas visíveis'));
  tpCols().forEach(([k, n]) => {
    const key = tpChave(k), fixo = key === 'nome';
    const lb = el('label', 'tp-colop' + (fixo ? ' fixo' : ''));
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = fixo || !(tp.oc || []).includes(key); cb.disabled = fixo;
    cb.onchange = () => { const s = new Set(tp.oc || []); if (cb.checked) s.delete(key); else s.add(key); tp.oc = Array.from(s); tpSalvar(); tpColunasAplicar(); };
    lb.appendChild(cb); lb.appendChild(el('span', '', n + (fixo ? ' (sempre)' : '')));
    pop.appendChild(lb);
  });
  const todas = el('button', 'tp-coltodas', 'Mostrar todas'); todas.type = 'button'; todas.disabled = !(tp.oc || []).length;
  todas.onclick = () => { tp.oc = []; tpSalvar(); tpColunasAplicar(); };
  pop.appendChild(todas);
}
function tpColFechar() { const pop = $('tpColPop'); if (pop.hidden) return; pop.hidden = true; $('tpColBtn').setAttribute('aria-expanded', 'false'); }
$('tpColBtn').addEventListener('click', e => {
  e.stopPropagation();
  const pop = $('tpColPop'), abrir = pop.hidden;
  if (abrir) { tpColPintar(); pop.hidden = false; $('tpColBtn').setAttribute('aria-expanded', 'true'); tpMenuCaber(); const f = pop.querySelector('input:not([disabled])'); if (f) f.focus({ preventScroll: true }); }
  else tpColFechar();
});
$('tpColPop').addEventListener('click', e => e.stopPropagation());
/* 8.21.2: menu ☰ do painel Técnicos: Mostrar todos, Outras equipes, Colunas, CSV e Imprimir.
   O número no ☰ diz quantas opções estão mudando a lista, para ninguém esquecer um filtro ligado. */
function tpMenuPintar() {
  const l = [], oc = (tp.oc || []).filter(k => k !== 'nome').length;
  if (state.todos) l.push('mostrando todos');
  if (typeof outrasOn === 'function' && outrasOn('prod')) l.push('vendo outras equipes');
  if (oc && tp.tab === 'geral') l.push(oc + (oc === 1 ? ' coluna oculta' : ' colunas ocultas'));
  $('tpMenuW').hidden = !state.cred || ehTec();
  $('tpMenuN').hidden = !l.length; $('tpMenuN').textContent = l.length || '';
  const tx = 'Opções da lista' + (l.length ? ': ' + l.join(', ') : '');
  $('tpMenuBtn').title = tx; $('tpMenuBtn').setAttribute('aria-label', tx);
}
// se o menu passar do fim da tela (ou ficar atrás da barra de baixo do celular), a página rola o que faltar
function tpMenuCaber() {
  const r = $('tpMenu').getBoundingClientRect(), fim = window.innerHeight - (window.matchMedia('(max-width: 760px)').matches ? 90 : 12);
  const falta = Math.min(r.bottom - fim, r.top - 70); if (falta > 0) window.scrollBy({ top: falta, behavior: 'smooth' });
}
function tpMenuFechar(foco) {
  if ($('tpMenu').hidden) return;
  tpColFechar(); $('tpMenu').hidden = true; $('tecPanel').classList.remove('tpm-aberto'); $('tpMenuBtn').setAttribute('aria-expanded', 'false');
  if (foco) $('tpMenuBtn').focus({ preventScroll: true });
}
$('tpMenuBtn').addEventListener('click', e => {
  e.stopPropagation();
  if (!$('tpMenu').hidden) { tpMenuFechar(true); return; }
  if (typeof outrasFechar === 'function') outrasFechar(false);
  $('tpMenu').hidden = false; $('tecPanel').classList.add('tpm-aberto'); $('tpMenuBtn').setAttribute('aria-expanded', 'true'); tpMenuCaber();
});
$('tpMenu').addEventListener('click', e => e.stopPropagation());
document.addEventListener('click', () => tpMenuFechar(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape') tpMenuFechar(true); });
function tpCabecalho() {
  const h = $('tpHead'); h.innerHTML = '';
  document.body.classList.toggle('gps-on', !!state.cred && !ehTec());
  tpCols().forEach(([k, n]) => {
    const c = el('div', 'tp-c tp-c-' + (k || 'acoes')); c.setAttribute('role', 'columnheader');
    if (!k) { c.appendChild(el('span', '', n)); h.appendChild(c); return; }
    const b = el('button', 'tp-th' + (tp.ord === k ? ' on' : ''), k === 'oshoje' && state.periodo !== 'hoje' ? 'OS no período' : n); b.type = 'button';
    if (tp.ord === k) b.appendChild(el('i', 'tp-dir', tp.dir > 0 ? '↑' : '↓'));
    b.title = tp.ord === k ? 'Ordenado. Clique para inverter (ou duas vezes para voltar à ordem padrão).' : 'Ordenar por ' + n;
    b.setAttribute('aria-sort', tp.ord === k ? (tp.dir > 0 ? 'ascending' : 'descending') : 'none');
    b.onclick = () => {
      if (tp.ord !== k) { tp.ord = k; tp.dir = k === 'nome' || k === 'play' || k === 'tm' ? 1 : -1; }
      else if (tp.dir === (k === 'nome' || k === 'play' || k === 'tm' ? 1 : -1)) tp.dir = -tp.dir;
      else tp.ord = '';
      tpSalvar(); render();
    };
    c.appendChild(b); h.appendChild(c);
  });
  tpColunasAplicar();                              // 8.1: a coluna GPS pode ter entrado ou saído
}
function tpOrdenar(l) {
  if (!tp.ord || !TP_VAL[tp.ord]) return l;
  const f = TP_VAL[tp.ord];
  return l.slice().sort((a, b) => { const x = f(a), y = f(b); const r = typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y; return (r * tp.dir) || a.nome.localeCompare(b.nome, 'pt-BR'); });
}
function tpLinha(t) {
  const r = el('div', 'tp-grid tp-row'); r.setAttribute('role', 'row');
  r.setAttribute('aria-label', tc(t.nome));
  // técnico
  const c1 = el('div', 'tp-c tp-c-nome'); c1.setAttribute('role', 'cell');
  c1.appendChild(tpAvatar(t));
  const nb = el('div', 'tp-nb');
  const nm = el('button', 'tp-nm', tc(t.nome)); nm.type = 'button'; nm.title = 'Abrir detalhes de ' + tc(t.nome);
  nm.onclick = e => { e.stopPropagation(); abrirTecnico(t, nm); };
  nb.appendChild(nm);
  // 8.1: embaixo do nome: função (com o selo Escala/Extra ao lado) e, na linha de baixo, os alertas com texto (atraso, prioridade)
  const tipo = el('small', 'tp-tipo'); tipo.appendChild(el('span', '', t.tipo ? tc(t.tipo) : (t.supervisor ? 'Equipe ' + tc(t.supervisor) : '')));
  if (t.escTipo) { const e = el('span', 'tp-selo esc', t.escTipo === 'extra' ? 'Extra' : 'Escala'); e.title = t.escTipo === 'extra' ? 'Trabalhando como extra hoje' : 'Na escala de hoje'; tipo.appendChild(e); }
  if (t.inativo) { const e = el('span', 'tp-selo off', 'Desativado'); e.title = 'Técnico desativado na aba Técnicos (aparece por causa do "Mostrar todos")'; tipo.appendChild(e); }   // 8.15
  nb.appendChild(tipo);
  const selos = el('span', 'tp-selos');
  const nAtr = (t.playAtr || 0) + (t.agendaAtr || 0);
  if (nAtr) { const a = el('span', 'tp-selo bad'); a.innerHTML = ic('alert'); a.appendChild(document.createTextNode(nAtr + (nAtr === 1 ? ' atraso' : ' atrasos'))); a.title = nAtr + ' OS em atraso na agenda'; selos.appendChild(a); }
  const pd = tpParado(t);
  if (pd) { const a = el('span', 'tp-selo parado'); a.innerHTML = ic('clock'); a.appendChild(document.createTextNode('Parado há ' + tpTempoMin(pd))); a.title = 'Tem OS na agenda, não está em Play e não encerra OS há ' + tpTempoMin(pd) + (t.ultEnc ? ' (último encerramento às ' + new Date(t.ultEnc).toTimeString().slice(0, 5) + ')' : ' (nenhum encerramento hoje)') + '. Depende da última atualização da base de encerradas.'; selos.appendChild(a); }
  if (t.prioPend) { const p = el('span', 'tp-selo pr'); p.innerHTML = ic('star'); p.appendChild(document.createTextNode(t.prioPend + (t.prioPend === 1 ? ' prioridade' : ' prioridades'))); p.title = t.prioPend + ' prioridade(s) na agenda'; selos.appendChild(p); }
  if (selos.childNodes.length) nb.appendChild(selos);
  c1.appendChild(nb); r.appendChild(c1);
  // status
  const [stN, stC, stT] = tpStatus(t);
  const c2 = el('div', 'tp-c tp-c-play'); c2.setAttribute('role', 'cell');
  const sb = el('button', 'tp-st ' + stC); sb.type = 'button'; sb.title = stT + ' · ver as OS';
  sb.appendChild(el('i', 'dot')); const sx = el('span', ''); sx.appendChild(el('b', '', stN)); sb.appendChild(sx);
  sb.setAttribute('aria-label', 'Status: ' + stN + '. Ver as OS');
  sb.onclick = e => { e.stopPropagation(); abrirPlay(t); };
  c2.appendChild(sb); r.appendChild(c2);
  // 8.0: GPS (gestores com a ZUQ configurada) no lugar de OS hoje
  if (typeof gpsCelula === 'function' && !ehTec()) r.appendChild(gpsCelula(t)); else {
  // OS hoje
  const c3 = el('div', 'tp-c tp-c-oshoje'); c3.setAttribute('role', 'cell');
  c3.appendChild(el('b', 'tp-num', String(tpOsHoje(t))));
  const td = tpTend(t);
  if (td != null) { const tv = el('small', 'tp-tend ' + (td > 0 ? 'up' : td < 0 ? 'down' : ''), (td < 0 ? '↓ ' : td > 0 ? '↑ +' : '= ') + Math.abs(td)); tv.appendChild(el('span', 'vs', ' vs ontem')); tv.title = 'Concluídas hoje comparado com ontem até a mesma hora'; c3.appendChild(tv); }
  c3.appendChild(el('span', 'tp-ml', state.periodo === 'hoje' ? 'OS hoje' : 'OS'));
  r.appendChild(c3);
  }
  // concluídas
  const c4 = el('div', 'tp-c tp-c-concl'); c4.setAttribute('role', 'cell');
  const cb = el('button', 'tp-num tp-lk', String(t.concl)); cb.type = 'button'; cb.title = 'Ver as OS concluídas'; cb.onclick = e => { e.stopPropagation(); abrirConcluidos(t, cb); };
  c4.appendChild(cb);
  // 8.19: quanto falta para a meta (um dia só)
  if (state.periodo === 'hoje' && Number(t.metaPer) > 0 && t.ativo !== false) {
    const f = Math.ceil(Number(t.metaPer) - (Number(t.concl) || 0));
    const fx = el('small', 'tp-falta' + (f <= 0 ? ' ok' : ''), f <= 0 ? 'meta ✓' : 'faltam ' + f); fx.title = 'Meta do dia: ' + fmtN2(t.metaPer) + ' concluídas'; c4.appendChild(fx);
  }
  c4.appendChild(el('span', 'tp-ml', 'Concluídas')); r.appendChild(c4);
  // em aberto
  const c5 = el('div', 'tp-c tp-c-agenda'); c5.setAttribute('role', 'cell');
  const ab = tpAberto(t);
  if (ab == null) c5.appendChild(el('b', 'tp-num', '–'));
  else { const b = el('button', 'tp-num tp-lk', String(ab)); b.type = 'button'; b.title = 'Ver as OS em aberto (em caixa)'; b.onclick = e => { e.stopPropagation(); abrirCaixa(t, b); }; c5.appendChild(b); }
  c5.appendChild(el('span', 'tp-ml', 'Em aberto')); r.appendChild(c5);
  // produtividade
  const c6 = el('div', 'tp-c tp-c-prod'); c6.setAttribute('role', 'cell');
  const p = tpProd(t); c6.appendChild(tpAnel(p));
  c6.title = t.metaPer !== undefined ? t.concl + ' de ' + fmtN2(t.metaPer) + ' na meta' + (t.gap !== undefined ? ' · Gap ' + (t.gap > 0 ? '+' : '') + fmtN2(t.gap) : '') : 'Sem meta';
  r.appendChild(c6);
  // tempo médio
  const c7 = el('div', 'tp-c tp-c-tm'); c7.setAttribute('role', 'cell');
  const tm = el('span', 'tp-tm'); tm.innerHTML = ic('clock'); tm.appendChild(document.createTextNode(tpTempo(t.tmMed)));
  tm.title = t.tmMed == null ? 'Tempo médio: precisa de 2 encerramentos com horário no mesmo dia' : 'Tempo médio entre um encerramento e o próximo';
  c7.appendChild(tm); c7.appendChild(el('span', 'tp-ml', 'Tempo médio')); r.appendChild(c7);
  // 6.3: remarcações (coluna do computador; no celular segue o tempo médio)
  const c7r = el('div', 'tp-c tp-c-remarc'); c7r.setAttribute('role', 'cell');
  if (t.remarc === undefined || t.play === 'na') c7r.appendChild(el('b', 'tp-num', '–'));
  else { const rb = el('button', 'tp-num tp-lk', String(t.remarc)); rb.type = 'button'; rb.title = 'Ver as OS com status Remarcação'; rb.onclick = e => { e.stopPropagation(); abrirListaTec(t, 'remarc', rb); }; c7r.appendChild(rb); }
  c7r.appendChild(el('span', 'tp-ml', 'Remarcações')); r.appendChild(c7r);
  // 8.9: sem a coluna Ações; células na ordem Técnico, GPS, Status, Concluídas, Em Aberto, Remarcações, Produtividade
  ['nome', 'gps', 'oshoje', 'play', 'concl', 'agenda', 'remarc', 'prod', 'tm'].forEach(k => { const c = r.querySelector(':scope > .tp-c-' + k); if (c) r.appendChild(c); });
  r.addEventListener('click', () => abrirTecnico(t));
  return r;
}
function tpEquipe(gk, membros) {
  const fechado = state.grpFechado.has(gk);
  const b = el('button', 'tp-eq' + (fechado ? ' fechado' : '')); b.type = 'button'; b.setAttribute('aria-expanded', String(!fechado));
  const conc = membros.reduce((a, t) => a + (Number(t.concl) || 0), 0), meta = membros.reduce((a, t) => a + (Number(t.metaPer) || 0), 0);
  const atv = membros.filter(t => t.ativo !== false).length;
  b.innerHTML = ic('down');
  b.appendChild(el('b', '', gk === '_sem' ? 'Sem supervisor' : 'Equipe ' + tc(membros[0].supervisor)));
  b.appendChild(el('span', '', atv + (atv === 1 ? ' ativo · ' : ' ativos · ') + conc + (conc === 1 ? ' concluída' : ' concluídas') + (meta ? ' · ' + Math.round(conc / meta * 100) + '% da meta' : '')));
  b.onclick = () => { if (fechado) state.grpFechado.delete(gk); else state.grpFechado.add(gk); render(); };
  return b;
}
function tpRanking(box, l) {
  const r = l.slice().sort((a, b) => (b.concl - a.concl) || ((tpProd(b) ?? -1) - (tpProd(a) ?? -1)) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const max = Math.max(1, ...r.map(t => Number(t.concl) || 0));
  r.forEach((t, i) => {
    const row = el('div', 'tp-rk' + (i < 3 ? ' top' + (i + 1) : ''));
    const pos = el('span', 'tp-pos'); if (i < 3) pos.innerHTML = ic('trophy'); pos.appendChild(el('b', '', (i + 1) + 'º')); row.appendChild(pos);
    row.appendChild(tpAvatar(t));
    const nb = el('div', 'tp-nb'); nb.appendChild(el('b', 'tp-nm', tc(t.nome))); nb.appendChild(el('small', 'tp-tipo', (t.tipo ? tc(t.tipo) : '') + (t.inativo ? (t.tipo ? ' · ' : '') + 'Desativado' : '')));
    const bar = el('i', 'tp-bar'); const fi = el('i'); fi.style.width = Math.round((Number(t.concl) || 0) / max * 100) + '%'; bar.appendChild(fi); nb.appendChild(bar);
    row.appendChild(nb);
    const cv = el('div', 'tp-rkv'); cv.appendChild(el('b', '', String(t.concl))); cv.appendChild(el('small', '', 'concluídas')); row.appendChild(cv);
    row.appendChild(tpAnel(tpProd(t)));
    row.title = 'Abrir detalhes de ' + tc(t.nome); row.tabIndex = 0; row.setAttribute('role', 'button');
    row.onclick = () => abrirTecnico(t, row); row.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirTecnico(t, row); } };
    box.appendChild(row);
  });
}
// cards do topo: contam a equipe visível (busca e escala), sem o filtro do próprio card, para não zerar os outros
function kvDesenhar(base, meta, temMeta, diario, equipe) {
  // total = equipe inteira (inclui quem está de folga, day off, férias ou afastado): ex. 15 / 19
  const total = (equipe || base).length, atv = base.filter(t => t.ativo !== false).length;
  const conc = base.reduce((a, t) => a + (Number(t.concl) || 0), 0);
  const and = base.reduce((a, t) => a + nPlay(t), 0), agd = base.reduce((a, t) => a + (Number(t.agenda) || 0), 0);
  const prio = base.reduce((a, t) => a + (Number(t.prioPend) || 0), 0);
  const d = state.dados || {};
  $('vAtv').textContent = atv; $('vAtvTot').textContent = '/ ' + total;
  const ten = (n, txt, cls) => { const s = el('span', cls || ''); s.textContent = n; const w = document.createDocumentFragment(); w.appendChild(s); if (txt) w.appendChild(document.createTextNode(' ' + txt)); return w; };
  const pinta = (id, frag) => { const x = $(id); x.innerHTML = ''; x.appendChild(frag); };
  pinta('vAtvT', ten((total ? Math.round(atv / total * 100) : 0) + '%', 'do time', 'neu'));   // 7.1: sem seta (não é tendência)
  $('vConc').textContent = conc;
  const ont = state.periodo === 'hoje' && base.some(t => t.cmpOntem !== undefined) ? base.reduce((a, t) => a + (Number(t.cmpOntem) || 0), 0) : null;
  if (ont != null && ont > 0) { const v = Math.round((conc - ont) / ont * 100); pinta('vConcT', ten((v >= 0 ? '↑ +' : '↓ ') + v + '%', 'vs ontem', v >= 0 ? 'up' : 'down')); }
  else if (ont === 0) pinta('vConcT', ten(conc ? '↑ +' + conc : '+0', 'vs ontem', conc ? 'up' : ''));
  else pinta('vConcT', ten(state.periodo === 'hoje' ? 'hoje' : 'no período', '', ''));
  $('vAnd').textContent = and;
  const agE = Math.max(0, agd - and); pinta('vAndT', ten(String(agE), agE === 1 ? 'agendada' : 'agendadas', 'neu'));
  $('vPrio').textContent = d.prioOk === false ? '–' : prio;
  pinta('vPrioT', ten(prio === 1 ? 'pendente na agenda' : 'pendentes na agenda', '', 'neu'));
  // 7.1: sem a aba Prioridades o card some (antes mostrava um aviso de configuração para todos)
  const kvPrio = document.querySelector('#kpisV .kv[data-q="prio"]'); if (kvPrio) kvPrio.hidden = d.prioOk === false;
  $('kpisV').classList.toggle('sem-prio', d.prioOk === false);
  const comMeta = !!((diario || temMeta) && meta);
  const pct = comMeta ? Math.round(conc / meta * 100) : null;
  $('vProd').textContent = pct == null ? '--' : pct + '%';
  if (pct == null) pinta('vProdT', ten('sem meta no período', '', 'neu'));
  else { const g = Math.round((conc - meta) * 100) / 100; pinta('vProdT', ten((g >= 0 ? '↑ +' : '↓ ') + fmtN2(g), g >= 0 ? 'acima da meta' : 'Gap da meta', g >= 0 ? 'up' : 'down')); }
  // 6.4: Remarcações (OS remarcadas na agenda dos técnicos), separadas por motivo
  const rmTot = base.reduce((a, t) => a + nRemarc(t), 0), rmInf = base.reduce((a, t) => a + (Number(t.remInfra) || 0), 0);
  $('vRem').textContent = d.abertosOk === false ? '–' : rmTot;
  if (d.abertosOk === false) pinta('vRemT', ten('sem a base de abertos', '', 'neu'));
  else if (base.some(t => t.remInfra !== undefined)) pinta('vRemT', ten(String(rmInf), 'infra · ' + (rmTot - rmInf) + ' demais', 'neu'));
  else pinta('vRemT', ten('na agenda', '', 'neu'));
  document.querySelectorAll('#kpisV .kv').forEach(b => {
    const on = state.q === b.dataset.q;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    const n = b.querySelector('.kv-h').textContent, v = b.querySelector('.kv-n').textContent;
    b.setAttribute('aria-label', n + ': ' + v + '. ' + (on ? 'Voltar a todos os técnicos' : 'Mostrar só estes técnicos'));
    b.title = on ? 'Voltar a todos os técnicos' : 'Mostrar só estes técnicos';
  });
}
document.querySelectorAll('#kpisV .kv').forEach(b => b.addEventListener('click', () => { state.q = state.q === b.dataset.q ? 'todos' : b.dataset.q; render(); }));

function painelDesenhar(lista, meta, temMeta, diario) {
  const pn = $('tecPanel'); if (!pn) return;
  const tec = ehTec();
  setTimeout(serieCarregar, 0);                    // 7.1: minigráficos reais (com cache de 15 min)
  if (typeof gpsCarregar === 'function') setTimeout(gpsCarregar, 0);     // 8.0: posições da frota (ZUQ), cache de 1 min
  if (typeof proxDesenhar === 'function') setTimeout(proxDesenhar, 0);   // 7.1: Próxima OS (técnico)
  pn.hidden = tec; $('kpisV').hidden = tec;
  if (tec && $('metaDia')) $('metaDia').hidden = true;
  const det = $('detalhes'), mais = $('maisBtn');
  if (tec) {                                       // técnico: "Mais detalhes" volta para baixo do painel dele
    if (det.parentElement !== mais.parentElement) mais.after(det);
    return;
  }
  const d = state.dados; if (!d) return;
  const b = semAcento(state.busca).trim();
  const base = d.tecnicos.filter(t => (!b || semAcento(t.nome).includes(b)) && !escOculto(t));
  kvDesenhar(base, meta, temMeta, diario, d.tecnicos.filter(t => !b || semAcento(t.nome).includes(b)));
  metaDiaDesenhar(base);                           // 8.19
  // abas
  pn.querySelectorAll('.tp-tabs [data-tab]').forEach(x => { const on = x.dataset.tab === tp.tab; x.setAttribute('aria-selected', String(on)); x.classList.toggle('on', on); x.tabIndex = on ? 0 : -1; });
  pn.dataset.aba = tp.tab;
  tpColunasAplicar();                              // 8.1: colunas ocultas
  const nAtv = lista.filter(t => t.ativo !== false).length;
  $('tpSub').textContent = tp.tab === 'rank' ? 'Quem mais concluiu ' + (state.periodo === 'hoje' ? 'hoje' : 'no período') : tp.tab === 'det' ? 'Números da equipe ' + (state.periodo === 'hoje' ? 'de hoje' : 'do período') : 'Acompanhamento individual da equipe · ' + nAtv + (nAtv === 1 ? ' ativo' : ' ativos');
  const rows = $('tpRows'); rows.innerHTML = '';
  $('tpDet').hidden = tp.tab !== 'det'; $('tpHead').hidden = tp.tab !== 'geral'; rows.hidden = tp.tab === 'det';
  if (det.parentElement !== $('tpDet')) $('tpDet').appendChild(det);
  det.hidden = false;
  if (tp.tab === 'det') { curvaCarregar((diario || temMeta) && meta ? meta : 0); return; }
  $('curvaBox').hidden = true;
  if (!lista.length) { rows.appendChild(el('div', 'tp-vazio', state.busca || state.q !== 'todos' ? 'Nenhum técnico encontrado com esse filtro.' : 'Nenhum técnico para mostrar.')); return; }
  if (tp.tab === 'rank') { tpRanking(rows, lista); return; }
  tpCabecalho();
  let l = tpOrdenar(lista);
  // 6.7: supervisor vendo outras equipes: sempre em blocos por supervisor (a equipe dele primeiro), mesmo ordenando por coluna
  const porSup = papel() === 'supervisor' && !!state.outras;
  if (porSup) {
    const meu = supsPadrao()[0] || '', gk = t => nk(t.supervisor) || '_sem', nome = t => tc(t.supervisor || 'zzz');
    l = l.map((t, i) => [t, i]).sort((a, b) => (gk(b[0]) === meu) - (gk(a[0]) === meu) || (gk(a[0]) === '_sem') - (gk(b[0]) === '_sem') || nome(a[0]).localeCompare(nome(b[0]), 'pt-BR') || a[1] - b[1]).map(x => x[0]);
  }
  const agrupar = (porSup || (!tp.ord && state.ordem === 'sup')) && new Set(l.map(t => nk(t.supervisor) || '_sem')).size > 1;
  let g = null;
  l.forEach(t => {
    if (agrupar) {
      const gk = nk(t.supervisor) || '_sem';
      if (gk !== g) { g = gk; rows.appendChild(tpEquipe(gk, l.filter(o => (nk(o.supervisor) || '_sem') === gk))); }
      if (state.grpFechado.has(gk)) return;
    }
    rows.appendChild(tpLinha(t));
  });
}
document.querySelectorAll('#tecPanel .tp-tabs [data-tab]').forEach(x => {
  // 5.9: tocar de novo em Detalhes ou Ranking volta para a Visão Geral
  x.addEventListener('click', () => { tp.tab = tp.tab === x.dataset.tab && x.dataset.tab !== 'geral' ? 'geral' : x.dataset.tab; tpSalvar(); render(); });
  x.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const bs = Array.from(document.querySelectorAll('#tecPanel .tp-tabs [data-tab]')), i = bs.indexOf(x);
    const n = bs[(i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length]; n.click(); n.focus();
  });
});

/* ----- tela cheia (computador) ----- */
document.querySelectorAll('.fs-btn').forEach(b => b.addEventListener('click', () => {
  try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (_) {}
}));
document.addEventListener('fullscreenchange', () => {
  const on = !!document.fullscreenElement;
  document.querySelectorAll('.fs-btn').forEach(b => { b.querySelector('use').setAttribute('href', on ? '#i-shrink' : '#i-expand'); const t = on ? 'Sair da tela cheia' : 'Tela cheia'; b.title = t; b.setAttribute('aria-label', t); });
});

/* ----- 7.1: minigráficos com dados reais (últimos 7 dias) -----
   Usa a mesma ação do Histórico ('tendencia', 7 dias), no escopo do usuário. Guardado por 15 min no aparelho (memória).
   c = concluídas por dia · n = técnicos que concluíram no dia · p = média de concluídas por técnico. A última barra é hoje. */
const serie = { k: '', t: 0, dias: null, busy: false };
const serieChave = () => (state.cred ? state.cred.login : '') + '|' + (papel() === 'coordenador' ? state.sups.join('|') : '');
function serieDesenhar() {
  const ok = state.periodo === 'hoje' && Array.isArray(serie.dias) && serie.dias.length >= 2;
  document.querySelectorAll('.spark.serie[data-serie]').forEach(sp => {
    if (!ok) { sp.hidden = true; return; }
    const f = sp.dataset.serie;
    const vals = serie.dias.map(x => f === 'n' ? (Number(x.n) || 0) : f === 'p' ? (x.n ? (Number(x.c) || 0) / x.n : 0) : (Number(x.c) || 0));
    sp.innerHTML = serieSvg(vals) + serieCurvaSvg(vals); sp.hidden = false;   // 8.4: barras (visual claro) + curva (visual novo)
    const rot = f === 'n' ? 'técnicos com conclusão' : f === 'p' ? 'média por técnico' : 'concluídas';
    const card = sp.closest('.kv, .kpi');
    if (card) card.dataset.serieTit = 'Últimos ' + vals.length + ' dias (' + rot + '): ' + serie.dias.map((x, i) => x.d.slice(8, 10) + '/' + x.d.slice(5, 7) + ' ' + fmtN2(Math.round(vals[i] * 10) / 10)).join(' · ') + ' (hoje parcial)';
    if (card) card.title = String(card.title || '').split('\n')[0] + (card.title ? '\n' : '') + card.dataset.serieTit;
  });
}
async function serieCarregar() {
  if (!state.cred || state.periodo !== 'hoje') { serieDesenhar(); return; }
  const k = serieChave();
  if (serie.k === k && Date.now() - serie.t < 15 * 60000) { serieDesenhar(); return; }
  if (serie.busy) return;
  serie.busy = true;
  try {
    const q = qAuth(new URLSearchParams({ acao: 'tendencia', dias: '7' }));
    if (papel() === 'coordenador' && state.sups.length) q.set('sups', state.sups.join('|'));
    const j = await buscarServidor(q, 30000);
    serie.dias = Array.isArray(j.dias) ? j.dias.slice(-7) : null;
  } catch (_) { serie.dias = null; }
  serie.k = k; serie.t = Date.now(); serie.busy = false;
  serieDesenhar();
}

/* ----- 7.1: curva do dia (aba Detalhes · gestores e controlador) -----
   Concluídas acumuladas hora a hora hoje × a média dos últimos dias do mesmo tipo, com a linha da meta da equipe. */
const curva = { k: '', t: 0, d: null, busy: false, meta: 0 };
async function curvaCarregar(meta) {
  const box = $('curvaBox'); if (!box) return;
  curva.meta = meta || 0;
  if (ehTec() || state.periodo !== 'hoje') { box.hidden = true; return; }
  const k = serieChave();
  if (curva.k === k && curva.d && Date.now() - curva.t < 5 * 60000) { curvaDesenhar(); return; }
  if (curva.busy) return;
  curva.busy = true;
  if (!curva.d) { box.hidden = false; box.innerHTML = ''; box.appendChild(el('div', 'skelb curva-skel')); }
  try {
    const q = qAuth(new URLSearchParams({ acao: 'curvaDia' }));
    if (papel() === 'coordenador' && state.sups.length) q.set('sups', state.sups.join('|'));
    curva.d = await buscarServidor(q, 30000); curva.k = k; curva.t = Date.now();
  } catch (_) { curva.d = null; }
  curva.busy = false;
  curvaDesenhar();
}
function curvaDesenhar() {
  const box = $('curvaBox'), d = curva.d;
  if (!d || !Array.isArray(d.hoje)) { box.hidden = true; return; }
  box.hidden = false; box.innerHTML = '';
  const hIni = Math.max(0, Math.min((parseInt(String(d.ini || '08'), 10) || 8) - 1, d.hora)), hFim = Math.min(23, Math.max((parseInt(String(d.fim || '18'), 10) || 18) + 1, d.hora));   // depois do expediente a curva vai até a hora atual
  const hrs = []; for (let h = hIni; h <= hFim; h++) hrs.push(h);
  const agoraH = Math.min(d.hora, hFim), hojeV = hrs.filter(h => h <= agoraH).map(h => d.hoje[h]), medV = d.media ? hrs.map(h => d.media[h]) : null;
  const meta = curva.meta || 0, max = Math.max(1, meta, ...hojeV, ...(medV || [0])) * 1.1;
  const W = 640, H = 200, L = 34, R = 12, T = 12, B = 26, x = i => L + i * (W - L - R) / (hrs.length - 1), y = v => T + (H - T - B) * (1 - v / max);
  const ns = 'http://www.w3.org/2000/svg', mk = (t, at, tx) => { const e = document.createElementNS(ns, t); Object.keys(at).forEach(k => e.setAttribute(k, at[k])); if (tx != null) e.textContent = tx; return e; };
  const hd = el('div', 'curva-h'); hd.innerHTML = ic('gap'); hd.appendChild(el('b', '', 'Curva do dia'));
  const legenda = el('span', 'curva-leg');
  legenda.appendChild(el('i', 'lg-hj')); legenda.appendChild(document.createTextNode('Hoje'));
  if (medV) { legenda.appendChild(el('i', 'lg-md')); legenda.appendChild(document.createTextNode('Média de ' + d.diasMedia + (d.diasMedia === 1 ? ' dia' : ' dias') + (d.util ? ' úteis' : ''))); }
  if (meta) { legenda.appendChild(el('i', 'lg-mt')); legenda.appendChild(document.createTextNode('Meta')); }
  hd.appendChild(legenda); box.appendChild(hd);
  const sv = mk('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'curva-svg', role: 'img' });
  const passo = max > 40 ? 10 : max > 16 ? 5 : max > 6 ? 2 : 1;
  for (let v = 0; v <= max; v += passo) { sv.appendChild(mk('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'cg' })); sv.appendChild(mk('text', { x: L - 6, y: y(v) + 4, class: 'ct', 'text-anchor': 'end' }, String(v))); }
  hrs.forEach((h, i) => { if ((h - hIni) % 2 === 0) sv.appendChild(mk('text', { x: x(i), y: H - 8, class: 'ct', 'text-anchor': 'middle' }, h + 'h')); });
  if (meta) sv.appendChild(mk('line', { x1: L, x2: W - R, y1: y(meta), y2: y(meta), class: 'cmeta' }));
  const linha = (vals, cls) => sv.appendChild(mk('polyline', { points: vals.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' '), class: cls }));
  if (medV) linha(medV, 'cmed');
  if (hojeV.length) { linha(hojeV, 'chj'); const i = hojeV.length - 1; sv.appendChild(mk('circle', { cx: x(i), cy: y(hojeV[i]), r: 4, class: 'cdot' })); }
  const ate = hojeV.length ? hojeV[hojeV.length - 1] : 0, mAte = medV && hojeV.length ? medV[hojeV.length - 1] : null;
  let txt = 'Até as ' + agoraH + 'h: ' + ate + (ate === 1 ? ' concluída' : ' concluídas');
  if (mAte != null) { const df = mAte ? Math.round((ate - mAte) / mAte * 100) : null; txt += ' · média ' + fmtN2(mAte) + (df != null ? ' (' + (df >= 0 ? '+' : '') + df + '%)' : ''); }
  if (medV && mAte) { const fim = medV[medV.length - 1], proj = Math.round(ate / mAte * fim); txt += ' · no ritmo de hoje, o dia fecha perto de ' + proj + (meta ? ' (meta ' + fmtN2(meta) + ')' : ''); }
  sv.setAttribute('aria-label', 'Curva do dia. ' + txt);
  box.appendChild(sv);
  box.appendChild(el('p', 'curva-cap', txt));
  if (!medV) box.appendChild(el('p', 'curva-cap', 'Ainda não há dias anteriores com horário de conclusão para comparar.'));
}

/* ===== 8.19: técnico parado e meta do dia ===== */
const tpTempoMin = m => m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '') : m + ' min';
// minutos sem encerrar OS (hoje, no expediente), para quem tem OS na agenda e não está em Play; null = não está parado
function tpParado(t) {
  const d = state.dados;
  if (!d || ehTec() || state.periodo !== 'hoje' || !d.expediente || t.ativo === false || t.inativo || (typeof escOculto === 'function' && escOculto(t))) return null;
  if (!(Number(t.agenda) > 0) || t.play === 'play' || t.play === 'na') return null;
  const mm = s => { const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  const ini = mm(d.expediente.ini), fim = mm(d.expediente.fim), agora = minutosAgora();
  if (ini == null || fim == null || agora < ini || agora >= fim) return null;
  let desde = ini;
  if (t.ultEnc) { const u = new Date(t.ultEnc); if (u.toDateString() === new Date().toDateString()) desde = Math.max(ini, u.getHours() * 60 + u.getMinutes()); }
  const m = agora - desde, lim = Number(d.parado) || 90;
  return m >= lim ? m : null;
}
function metaDiaDesenhar(base) {
  const box = $('metaDia'); if (!box) return;
  const d = state.dados;
  const l = (base || []).filter(t => t.ativo !== false && !t.inativo && Number(t.metaPer) > 0);
  if (!d || ehTec() || !l.length) { box.hidden = true; return; }
  const conc = l.reduce((a, t) => a + (Number(t.concl) || 0), 0), meta = l.reduce((a, t) => a + Number(t.metaPer), 0);
  const pct = Math.round(conc / meta * 100), falta = Math.max(0, Math.ceil(meta - conc)), hoje = state.periodo === 'hoje';
  const fr = hoje && typeof fracExpediente === 'function' ? fracExpediente() : null;
  const proj = fr ? Math.round(conc / fr) : null;
  const naMeta = l.filter(t => (Number(t.concl) || 0) >= Number(t.metaPer)).length;
  const parados = l.filter(t => tpParado(t)).length;
  box.hidden = false; box.innerHTML = '';
  box.className = 'meta-dia ' + (pct >= 100 ? 'ok' : pct >= 70 ? 'mid' : 'low');
  const h = el('div', 'md-h');
  const tt = el('div', 'md-tt'); tt.appendChild(el('span', 'md-k', hoje ? 'Meta do dia' : 'Meta do período'));
  const n = el('b', 'md-n'); n.appendChild(document.createTextNode(conc + ' ')); n.appendChild(el('small', '', 'de ' + Math.round(meta) + ' concluídas')); tt.appendChild(n); h.appendChild(tt);
  const st = el('div', 'md-st');
  st.appendChild(el('span', 'md-pct', pct + '%'));
  st.appendChild(el('span', 'md-ch', falta ? 'faltam ' + falta : 'meta batida ✓'));
  if (proj != null) { const p = el('span', 'md-ch' + (proj >= meta ? ' ok' : ' bad'), 'projeção ' + proj); p.title = 'Se o ritmo atual seguir até o fim do expediente (' + d.expediente.fim + ')'; st.appendChild(p); }
  st.appendChild(el('span', 'md-ch', naMeta + ' de ' + l.length + ' na meta'));
  if (parados) { const p = el('span', 'md-ch bad', parados + (parados === 1 ? ' parado' : ' parados')); p.title = 'Técnicos com OS na agenda, fora do Play e sem encerrar há ' + (d.parado || 90) + ' min ou mais'; st.appendChild(p); }
  h.appendChild(st); box.appendChild(h);
  const bar = el('div', 'md-bar'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', String(Math.min(100, pct))); bar.setAttribute('aria-label', 'Meta: ' + pct + '%');
  const fi = el('i'); fi.style.width = Math.min(100, pct) + '%'; bar.appendChild(fi);
  if (proj != null && proj > conc) { const pj = el('i', 'md-proj'); pj.style.width = Math.min(100, Math.round(proj / meta * 100)) + '%'; bar.appendChild(pj); }
  box.appendChild(bar);
}
