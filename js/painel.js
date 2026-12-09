/* ===== 5.8: Produção no visual novo (supervisor, controlador e coordenador) =====
   Cards do topo (Técnicos Ativos, OS Concluídas, Em Andamento, Prioridades, Produtividade) e o painel "Técnicos"
   com as abas Visão Geral · Detalhes · Ranking. O técnico continua com a tela dele (cards + Demais informações).
   A tabela antiga segue no HTML (escondida) só para a impressão. */
const TP_K = 'dp_tp';
const tp = Object.assign({ tab: 'geral', ord: '', dir: -1 }, (() => { try { return JSON.parse(localStorage.getItem(TP_K) || '{}'); } catch (_) { return {}; } })());
const tpSalvar = () => { try { localStorage.setItem(TP_K, JSON.stringify({ tab: tp.tab, ord: tp.ord, dir: tp.dir })); } catch (_) {} };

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
const TP_COLS = [
  ['nome', 'Técnico'], ['play', 'Status'], ['oshoje', 'OS Hoje'], ['concl', 'Concluídas'], ['agenda', 'Em Aberto'], ['prod', 'Produtividade'], ['remarc', 'Remarcações'], ['', 'Ações']   // 6.3: Remarcações no lugar de Tempo Médio (computador)
];
const TP_VAL = { nome: t => t.nome, play: t => ({ play: 0, parado: 1, fim: 2, vazio: 3, na: 4 }[t.play] ?? 5), oshoje: tpOsHoje, concl: t => Number(t.concl) || 0, agenda: t => tpAberto(t) ?? -1, prod: t => tpProd(t) ?? -1, tm: t => t.tmMed ?? 1e9, remarc: t => t.remarc ?? -1 };
if (tp.ord === 'tm') tp.ord = '';   // 6.3: a coluna Tempo Médio saiu do computador
function tpCabecalho() {
  const h = $('tpHead'); h.innerHTML = '';
  TP_COLS.forEach(([k, n]) => {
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
  const sub = el('small', 'tp-tipo', t.tipo ? tc(t.tipo) : (t.supervisor ? 'Equipe ' + tc(t.supervisor) : ''));
  const nAtr = (t.playAtr || 0) + (t.agendaAtr || 0);
  if (nAtr) { const a = el('span', 'tp-selo bad'); a.innerHTML = ic('alert'); a.appendChild(document.createTextNode(String(nAtr))); a.title = nAtr + ' OS em atraso na agenda'; sub.appendChild(a); }
  if (t.prioPend) { const p = el('span', 'tp-selo pr'); p.innerHTML = ic('star'); p.appendChild(document.createTextNode(String(t.prioPend))); p.title = t.prioPend + ' prioridade(s) na agenda'; sub.appendChild(p); }
  if (t.escTipo) sub.appendChild(el('span', 'tp-selo esc', t.escTipo === 'extra' ? 'EXTRA' : 'ESCALA'));
  nb.appendChild(sub); c1.appendChild(nb); r.appendChild(c1);
  // status
  const [stN, stC, stT] = tpStatus(t);
  const c2 = el('div', 'tp-c tp-c-play'); c2.setAttribute('role', 'cell');
  const sb = el('button', 'tp-st ' + stC); sb.type = 'button'; sb.title = stT + ' · ver as OS';
  sb.appendChild(el('i', 'dot')); const sx = el('span', ''); sx.appendChild(el('b', '', stN)); sb.appendChild(sx);
  sb.setAttribute('aria-label', 'Status: ' + stN + '. Ver as OS');
  sb.onclick = e => { e.stopPropagation(); abrirPlay(t); };
  c2.appendChild(sb); r.appendChild(c2);
  // OS hoje
  const c3 = el('div', 'tp-c tp-c-oshoje'); c3.setAttribute('role', 'cell');
  c3.appendChild(el('b', 'tp-num', String(tpOsHoje(t))));
  const td = tpTend(t);
  if (td != null) { const tv = el('small', 'tp-tend ' + (td > 0 ? 'up' : td < 0 ? 'down' : ''), (td < 0 ? '↓' : '↑') + (td > 0 ? '+' : '') + td); tv.title = 'Concluídas hoje comparado com ontem até a mesma hora'; c3.appendChild(tv); }
  c3.appendChild(el('span', 'tp-ml', state.periodo === 'hoje' ? 'OS hoje' : 'OS'));
  r.appendChild(c3);
  // concluídas
  const c4 = el('div', 'tp-c tp-c-concl'); c4.setAttribute('role', 'cell');
  const cb = el('button', 'tp-num tp-lk', String(t.concl)); cb.type = 'button'; cb.title = 'Ver as OS concluídas'; cb.onclick = e => { e.stopPropagation(); abrirConcluidos(t, cb); };
  c4.appendChild(cb); c4.appendChild(el('span', 'tp-ml', 'Concluídas')); r.appendChild(c4);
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
  // ações
  const c8 = el('div', 'tp-c tp-c-acoes'); c8.setAttribute('role', 'cell');
  const a1 = el('button', 'tp-ac'); a1.type = 'button'; a1.innerHTML = ic('bars'); a1.title = 'Desempenho de ' + tc(t.nome); a1.setAttribute('aria-label', a1.title);
  a1.onclick = e => { e.stopPropagation(); abrirTecnico(t, a1); };
  const a2 = el('button', 'tp-go'); a2.type = 'button'; a2.innerHTML = ic('chev'); a2.title = 'OS de ' + tc(t.nome) + ' (play e agenda)'; a2.setAttribute('aria-label', a2.title);
  a2.onclick = e => { e.stopPropagation(); abrirPlay(t); };
  c8.appendChild(a1); c8.appendChild(a2); r.appendChild(c8);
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
  b.appendChild(el('span', '', atv + ' ativos · ' + conc + ' concluídas' + (meta ? ' · ' + Math.round(conc / meta * 100) + '% da meta' : '')));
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
    const nb = el('div', 'tp-nb'); nb.appendChild(el('b', 'tp-nm', tc(t.nome))); nb.appendChild(el('small', 'tp-tipo', t.tipo ? tc(t.tipo) : ''));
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
  pinta('vAtvT', ten('↑ ' + (total ? Math.round(atv / total * 100) : 0) + '%', 'do time', 'up'));
  $('vConc').textContent = conc;
  const ont = state.periodo === 'hoje' && base.some(t => t.cmpOntem !== undefined) ? base.reduce((a, t) => a + (Number(t.cmpOntem) || 0), 0) : null;
  if (ont != null && ont > 0) { const v = Math.round((conc - ont) / ont * 100); pinta('vConcT', ten((v >= 0 ? '↑ +' : '↓ ') + v + '%', 'vs ontem', v >= 0 ? 'up' : 'down')); }
  else if (ont === 0) pinta('vConcT', ten(conc ? '↑ +' + conc : '+0', 'vs ontem', conc ? 'up' : ''));
  else pinta('vConcT', ten(state.periodo === 'hoje' ? 'hoje' : 'no período', '', ''));
  $('vAnd').textContent = and;
  pinta('vAndT', ten(String(Math.max(0, agd - and)), 'agendadas', 'neu'));
  $('vPrio').textContent = d.prioOk === false ? '–' : prio;
  pinta('vPrioT', ten(d.prioOk === false ? 'sem a aba Prioridades' : 'pendentes na agenda', '', 'neu'));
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
  pn.hidden = tec; $('kpisV').hidden = tec;
  const det = $('detalhes'), mais = $('maisBtn');
  if (tec) {                                       // técnico: "Mais detalhes" volta para baixo do painel dele
    if (det.parentElement !== mais.parentElement) mais.after(det);
    return;
  }
  const d = state.dados; if (!d) return;
  const b = semAcento(state.busca).trim();
  const base = d.tecnicos.filter(t => (!b || semAcento(t.nome).includes(b)) && !escOculto(t));
  kvDesenhar(base, meta, temMeta, diario, d.tecnicos.filter(t => !b || semAcento(t.nome).includes(b)));
  // abas
  pn.querySelectorAll('.tp-tabs [data-tab]').forEach(x => { const on = x.dataset.tab === tp.tab; x.setAttribute('aria-selected', String(on)); x.classList.toggle('on', on); x.tabIndex = on ? 0 : -1; });
  pn.dataset.aba = tp.tab;
  const nAtv = lista.filter(t => t.ativo !== false).length;
  $('tpSub').textContent = tp.tab === 'rank' ? 'Quem mais concluiu ' + (state.periodo === 'hoje' ? 'hoje' : 'no período') : tp.tab === 'det' ? 'Números da equipe ' + (state.periodo === 'hoje' ? 'de hoje' : 'do período') : 'Acompanhamento individual da equipe · ' + nAtv + (nAtv === 1 ? ' ativo' : ' ativos');
  const rows = $('tpRows'); rows.innerHTML = '';
  $('tpDet').hidden = tp.tab !== 'det'; $('tpHead').hidden = tp.tab !== 'geral'; rows.hidden = tp.tab === 'det';
  if (det.parentElement !== $('tpDet')) $('tpDet').appendChild(det);
  det.hidden = false;
  if (tp.tab === 'det') return;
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
