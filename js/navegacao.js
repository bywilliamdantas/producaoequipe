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

/* ----- 5.7: zoom de volta ao normal (celular) -----
   Trava o zoom por um instante (maximum-scale=1) e solta de novo: o navegador volta à escala 1 e o usuário continua podendo ampliar. */
function zoomNormal() {
  const vv = window.visualViewport, m = document.querySelector('meta[name="viewport"]');
  if (!m || (vv && Math.abs(vv.scale - 1) < 0.01 && Math.abs(vv.offsetLeft) < 1)) return;
  const orig = 'width=device-width, initial-scale=1, viewport-fit=cover';
  m.setAttribute('content', orig + ', maximum-scale=1');
  setTimeout(() => { m.setAttribute('content', orig); window.scrollTo(0, window.scrollY); }, 350);
}
// puxar para atualizar: atualiza a tela aberta agora e marca as outras para recarregar ao abrir (o Backlog também, por causa do sino)
function atualizarTudo() {
  zoomNormal();
  if (emRot()) rtCarregar(); else if (emBacklog()) carregarBacklog(); else carregar();
  if (!emRot() && rt.dados) rt.ultima = 0;
  if (emRot() || !emBacklog()) { if (bl.dados) carregarBacklog(); else bl.ultima = 0; }
  if (emBacklog() || emRot()) state.ultimaCarga = 0;
}
// zoom com os dedos e soltou perto do normal: encaixa de volta em 100% (evita a tela "torta", menor que a largura do celular)
if (window.visualViewport) {
  let tz = null;
  window.visualViewport.addEventListener('resize', () => {
    clearTimeout(tz);
    tz = setTimeout(() => { const s = window.visualViewport.scale; if (s < 1.08 && Math.abs(s - 1) > 0.01) zoomNormal(); }, 400);
  });
}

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
    if (vai) atualizarTudo();
  }, { passive: true });
})();
