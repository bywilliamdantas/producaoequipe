/* ===================== 8.15: "Ver outras equipes" como botão em cada página =====================
   Era um interruptor no menu (Exibição) que valia para todas as telas. Agora cada página tem o seu botão
   (Produção, Backlog, Roteirizador, Escala, GPS Frota, Premiação, Saldo BH e Buscar protocolo) e guarda as
   próprias equipes: ligar numa página não muda as outras. O botão abre a lista para escolher quais equipes ver
   (a do supervisor sempre aparece). Só para o supervisor (o coordenador já escolhe as equipes em Filtros).
   No Backlog o botão abre o filtro de Equipes que o Backlog já tem. */
const OUTRAS_K = () => 'dp_outraspg_' + nk(state.cred ? state.cred.login : '');
const OUTRAS_ACAO = {};                                  // pg -> o que fazer quando as equipes da página mudam
function outrasMapa() { const m = store.get(OUTRAS_K(), {}); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; }
// '*' = todas as equipes; [chaves] = as escolhidas (sem a do supervisor); [] = só a minha
function outrasSel(pg) { const v = outrasMapa()[pg]; return v === '*' ? '*' : Array.isArray(v) ? v : []; }
function outrasOn(pg) { if (papel() !== 'supervisor') return false; const v = outrasSel(pg); return v === '*' || v.length > 0; }
function outrasMeu() { return supsPadrao()[0] || ''; }
// equipes que vão no pedido (a minha sempre junto); [] = todas
function outrasSups(pg) {
  const v = outrasSel(pg); if (!outrasOn(pg) || v === '*') return [];
  const meu = outrasMeu(); return meu && v.indexOf(meu) < 0 ? [meu].concat(v) : v.slice();
}
function outrasQ(q, pg) {
  if (!outrasOn(pg)) return q;
  q.set('outras', '1');
  const s = outrasSups(pg); if (s.length) q.set('sups', s.join('|'));
  return q;
}
const outrasSig = pg => outrasOn(pg) ? JSON.stringify(outrasSel(pg)) : '';
function outrasSalvar(pg, v) {
  const m = outrasMapa();
  if (v === '*' || (Array.isArray(v) && v.length)) m[pg] = v; else delete m[pg];
  store.set(OUTRAS_K(), m);
}
function outrasRegistrar(pg, fn) { OUTRAS_ACAO[pg] = fn; }
function equipesTodas() {
  const d = state.dados && state.dados.equipesTodas;
  if (Array.isArray(d) && d.length) state.equipesTodas = d;
  return state.equipesTodas || (state.dados && state.dados.supervisores) || [];
}

/* ----- botão ----- */
function outrasPintar(b) {
  const pg = b.dataset.obPg, sup = papel() === 'supervisor';
  b.hidden = !sup;
  if (!sup) return;
  let on, n, dica;
  if (pg === 'blk') {                                   // Backlog: o filtro de Equipes do próprio Backlog
    const f = typeof bl !== 'undefined' && bl.f && bl.f.sup ? (Array.isArray(bl.f.sup) ? bl.f.sup : [bl.f.sup]) : [];
    on = f.length > 0; n = on ? String(f.length) : '';
    dica = on ? 'Equipes no Backlog: ' + supResumo(f, typeof blSupervisores === 'function' ? blSupervisores() : []) : 'Escolher as equipes do Backlog (todas aparecem)';
  } else {
    const v = outrasSel(pg); on = outrasOn(pg);
    n = !on ? '' : v === '*' ? 'Todas' : String(v.length);
    dica = on ? 'Vendo também ' + (v === '*' ? 'todas as equipes' : supResumo(v, equipesTodas())) + ' (só nesta página)' : 'Ver outras equipes nesta página';
  }
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-haspopup', 'dialog');
  b.setAttribute('aria-label', 'Ver outras equipes' + (on ? ', ' + (n === 'Todas' ? 'todas' : n + ' selecionada' + (n === '1' ? '' : 's')) : ''));
  b.title = dica;
  b.innerHTML = ic('users') + '<span class="tg-l">Outras equipes</span><span class="tg-c">Equipes</span>' + (n ? '<b class="ob-n">' + n + '</b>' : '');
}
function outrasPintarTodos() { document.querySelectorAll('.ob-btn').forEach(outrasPintar); if (typeof tpMenuPintar === 'function') tpMenuPintar(); }
document.querySelectorAll('.ob-btn').forEach(b => b.addEventListener('click', e => {
  e.stopPropagation();
  if (b.dataset.obPg === 'blk') { $('bFiltBtn').click(); return; }
  const noMenu = !!b.closest('#tpMenu');                   // 8.21.2: na Produção o botão fica no ☰; a lista abre a partir dele
  if (noMenu) tpMenuFechar(false);
  outrasAbrir(b.dataset.obPg, noMenu ? $('tpMenuBtn') : b);
}));

/* ----- lista de equipes ----- */
let obAberto = null;
function outrasFechar(foco) {
  const p = $('obPop'); if (p.hidden) return;
  p.hidden = true; p.innerHTML = '';
  if (foco && obAberto && obAberto.btn) { try { obAberto.btn.focus({ preventScroll: true }); } catch (_) {} }
  obAberto = null;
}
function outrasAbrir(pg, btn) {
  if (obAberto && obAberto.pg === pg && obAberto.btn === btn) { outrasFechar(true); return; }
  outrasFechar(false);
  const meu = outrasMeu();
  const todos = equipesTodas().filter(n => nk(n) && nk(n) !== meu);
  const v = outrasSel(pg);
  const sel = new Set(v === '*' ? todos.map(nk) : v);
  obAberto = { pg, btn };
  const p = $('obPop'); p.innerHTML = '';
  const h = el('div', 'ob-ph');
  const tt = el('div', 'ob-ptt'); const t = el('b', '', 'Ver outras equipes'); t.id = 'obTit'; tt.appendChild(t);
  tt.appendChild(el('small', '', 'Só nesta página' + (meu ? ' · a sua equipe sempre aparece' : '')));
  h.appendChild(tt);
  const x = el('button', 'icon-btn ob-x'); x.type = 'button'; x.setAttribute('aria-label', 'Fechar'); x.innerHTML = ic('close'); x.onclick = () => outrasFechar(true);
  h.appendChild(x); p.appendChild(h);
  const lista = el('div', 'ob-plista'); lista.setAttribute('role', 'group'); lista.setAttribute('aria-label', 'Equipes');
  const cont = el('small', 'ob-pcont');
  const contar = () => { cont.textContent = sel.size + ' de ' + todos.length + ' selecionada' + (todos.length === 1 ? '' : 's'); };
  if (!todos.length) lista.appendChild(el('p', 'ob-vz', 'Nenhuma outra equipe encontrada. Atualize a Produção e tente de novo.'));
  todos.forEach(n => {
    const k = nk(n);
    const l = el('label', 'ob-it');
    const c = el('input'); c.type = 'checkbox'; c.checked = sel.has(k);
    c.onchange = () => { if (c.checked) sel.add(k); else sel.delete(k); contar(); };
    l.appendChild(c); l.appendChild(el('span', '', tc(n)));
    lista.appendChild(l);
  });
  p.appendChild(lista);
  const pe = el('div', 'ob-pe');
  pe.appendChild(cont); contar();
  const bt = (txt, cls, fn) => { const b = el('button', 'fbtn' + (cls ? ' ' + cls : ''), txt); b.type = 'button'; b.onclick = fn; pe.appendChild(b); return b; };
  bt('Todas', '', () => { lista.querySelectorAll('input').forEach(c => { c.checked = true; }); todos.forEach(n => sel.add(nk(n))); contar(); });
  bt('Só a minha', '', () => { lista.querySelectorAll('input').forEach(c => { c.checked = false; }); sel.clear(); contar(); });
  bt('Aplicar', 'go', () => {
    const ks = todos.map(nk).filter(k => sel.has(k));
    outrasSalvar(pg, ks.length && ks.length === todos.length ? '*' : ks);
    outrasFechar(true); outrasPintarTodos();
    if (OUTRAS_ACAO[pg]) OUTRAS_ACAO[pg]();
  });
  p.appendChild(pe);
  p.hidden = false;
  // posição: abaixo do botão (computador) ou como folha acima da barra de baixo (celular)
  const cel = window.matchMedia('(max-width: 520px)').matches;
  p.classList.toggle('ob-folha', cel);
  if (!cel) {
    const r = btn.getBoundingClientRect(), w = p.offsetWidth || 320, vw = document.documentElement.clientWidth;
    let left = Math.min(Math.max(8, r.right - w), vw - w - 8);
    let top = r.bottom + 8; const hgt = p.offsetHeight || 360;
    if (top + hgt > window.innerHeight - 8) top = Math.max(8, r.top - hgt - 8);
    p.style.left = left + 'px'; p.style.top = top + 'px';
  } else { p.style.left = ''; p.style.top = ''; }
  const f = lista.querySelector('input') || p.querySelector('.go'); if (f) f.focus({ preventScroll: true });
}
document.addEventListener('click', e => { if (obAberto && !e.target.closest('#obPop') && !e.target.closest('.ob-btn')) outrasFechar(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && obAberto) { e.stopPropagation(); outrasFechar(true); } }, true);
window.addEventListener('resize', () => outrasFechar(false));
