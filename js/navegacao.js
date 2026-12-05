/* ----- navegação entre as telas ----- */
function abrirBacklog() {
  document.body.classList.remove('v-rot'); document.body.classList.add('v-blk'); store.set(K.view, 'blk');
  window.scrollTo(0, 0);
  if (bl.dados) blRender();
  if (!bl.dados || Date.now() - bl.ultima > 60000) carregarBacklog();
  bnavAtualizar();
}
function fecharBacklog() {
  document.body.classList.remove('v-blk', 'v-rot'); store.set(K.view, '');
  window.scrollTo(0, 0);
  if (state.dados) render();
  else carregar();
  bnavAtualizar();
}
$('blkBtn').onclick = abrirBacklog;
$('bHome').onclick = fecharBacklog;

setInterval(() => { bl.now = Date.now(); if (state.dados && !emBacklog()) { mostrarModo(); mostrarFrescor(); } if (bl.dados && emBacklog()) { blModo(); blFrescor(); } tituloAba(); if (bl.dados) notificarVencimentos(); }, 30000);

/* ----- atualização automática -----
   Intervalo por perfil e para o Modo TV vem da aba Config (resposta: intervalos). Pausa com a aba oculta e atualiza na hora ao voltar. */
function intervaloMin() {
  const d = (emBacklog() ? bl.dados : state.dados) || state.dados || bl.dados || {}, iv = d.intervalos || {};
  const k = tv.on ? 'tv' : (papel() || 'supervisor');
  let v = Number(iv[k]); if (!(v > 0)) v = AUTO_MIN;
  return Math.min(k === 'tv' ? 15 : 30, Math.max(1, v));
}
setInterval(() => {
  if (document.hidden || document.body.classList.contains('sem-login')) return;
  const ms = intervaloMin() * 60000;
  if (emRot()) { if (Date.now() - rt.ultima > ms) rtCarregar(); }
  else if (emBacklog()) { if (Date.now() - bl.ultima > ms) carregarBacklog(); }
  else if (Date.now() - state.ultimaCarga > ms) carregar();
}, 15000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden || document.body.classList.contains('sem-login')) return;
  if (emRot()) { if (rt.ultima && Date.now() - rt.ultima > 20000) rtCarregar(); }
  else if (emBacklog()) { if (bl.ultima && Date.now() - bl.ultima > 20000) carregarBacklog(); }          // volta à aba: atualização imediata
  else if (state.ultimaCarga && Date.now() - state.ultimaCarga > 20000) carregar();
});

/* ----- puxar para atualizar (celular, só com a página no topo) ----- */
(function () {
  const ptr = $('ptr'), toque = window.matchMedia('(pointer: coarse)');
  let y0 = null, dy = 0;
  const reduz = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esconder = () => { ptr.className = 'ptr'; ptr.style.transform = ''; };
  window.addEventListener('touchstart', e => {
    if (!toque.matches || e.touches.length !== 1 || window.scrollY > 0 || document.body.classList.contains('sem-login') || document.querySelector('dialog[open]')) { y0 = null; return; }
    y0 = e.touches[0].clientY; dy = 0;
  }, { passive: true });
  window.addEventListener('touchmove', e => {
    if (y0 == null) return;
    if (window.scrollY > 0) { y0 = null; esconder(); return; }
    dy = e.touches[0].clientY - y0;
    if (dy < 12) { esconder(); return; }
    const d = Math.min(dy, 110);
    ptr.className = 'ptr on' + (dy > 70 ? ' pronto' : '') + (reduz() ? ' sem-mov' : '');
    ptr.style.transform = 'translate(-50%, ' + Math.round(d * .55) + 'px)';
    ptr.textContent = dy > 70 ? 'Solte para atualizar' : 'Puxe para atualizar';
  }, { passive: true });
  window.addEventListener('touchend', () => {
    const vai = y0 != null && dy > 70;
    y0 = null; dy = 0; esconder();
    if (vai) { if (emRot()) rtCarregar(); else if (emBacklog()) carregarBacklog(); else carregar(); }
  }, { passive: true });
})();
