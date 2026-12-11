/* ----- navegação entre as telas ----- */
function abrirBacklog() {
  sairPagina();
  document.body.classList.remove('v-rot'); document.body.classList.add('v-blk'); store.set(K.view, 'blk');
  window.scrollTo(0, 0);
  if (bl.dados) blRender();
  if (!bl.dados || Date.now() - bl.ultima > 60000) carregarBacklog();
  bnavAtualizar();
}
function fecharBacklog() {
  sairPagina();
  document.body.classList.remove('v-blk', 'v-rot'); store.set(K.view, '');
  window.scrollTo(0, 0);
  if (state.dados) { render(); if (!state.ultimaCarga) carregar(); }   // 7.0: marcada pelo "Atualizar" de outra tela: recarrega já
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
// 7.0: "Atualizar" (botões da Produção, Backlog e Roteirizador, e puxar para atualizar) sincroniza TUDO com a planilha:
// o servidor relê as abas (fresco=1), a tela aberta recarrega na hora (se já estava carregando, recarrega de novo ao terminar,
// para não ficar com o dado antigo), o Backlog também (por causa do sino) e as outras telas e a Escala recarregam ao abrir.
const esperarLivre = async ocupado => { const t0 = Date.now(); while (ocupado() && Date.now() - t0 < 60000) await new Promise(r => setTimeout(r, 150)); };
const recarregarJa = (ocupado, fn) => esperarLivre(ocupado).then(() => fn());
function atualizarTudo() {
  zoomNormal();
  pedirFresco();
  const ps = [];
  const prod = () => recarregarJa(() => carregando, carregar), blk = () => recarregarJa(() => bl.carregando, carregarBacklog), rot = () => recarregarJa(() => rt.carregando, rtCarregar);
  if (emRot()) ps.push(rot()); else if (emBacklog()) ps.push(blk()); else ps.push(prod());
  if (!emRot() && rt.dados) rt.ultima = 0;
  if (emRot() || !emBacklog()) { if (bl.dados) ps.push(blk()); else bl.ultima = 0; }
  if (emBacklog() || emRot()) state.ultimaCarga = 0;
  if (typeof escInvalidar === 'function') escInvalidar();
  return Promise.all(ps.map(p => Promise.resolve(p).catch(() => {})));
}
// zoom com os dedos e soltou perto do normal: encaixa de volta em 100% (evita a tela "torta", menor que a largura do celular)
if (window.visualViewport) {
  let tz = null;
  window.visualViewport.addEventListener('resize', () => {
    clearTimeout(tz);
    tz = setTimeout(() => { const s = window.visualViewport.scale; if (s < 1.08 && Math.abs(s - 1) > 0.01) zoomNormal(); }, 400);
  });
}

/* ----- puxar para atualizar (celular, só com a página no topo) -----
   6.5: em vez da frase aparece o símbolo de atualizar, que gira conforme o dedo desce; ao soltar ele fica girando
   até os dados chegarem e então some, e a página volta ao normal. */
(function () {
  const ptr = $('ptr'), toque = window.matchMedia('(pointer: coarse)');
  let y0 = null, dy = 0, ocupado = false;
  const reduz = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  ptr.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-refresh"/></svg>';
  const ico = ptr.firstChild;
  const esconder = () => { ptr.className = 'ptr'; ptr.style.transform = ''; ico.style.transform = ''; };
  window.addEventListener('touchstart', e => {
    if (ocupado || !toque.matches || e.touches.length !== 1 || window.scrollY > 0 || document.body.classList.contains('sem-login') || document.querySelector('dialog[open]')) { y0 = null; return; }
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
    ico.style.transform = 'rotate(' + Math.round(Math.min(dy, 140) * 2.6) + 'deg)';      // gira junto com o dedo
  }, { passive: true });
  window.addEventListener('touchend', async () => {
    const vai = y0 != null && dy > 70;
    y0 = null; dy = 0;
    if (!vai) { esconder(); return; }
    ocupado = true;
    ptr.className = 'ptr on pronto girando' + (reduz() ? ' sem-mov' : '');
    ptr.style.transform = 'translate(-50%, 44px)'; ico.style.transform = '';
    try {
      await atualizarTudo();
      // espera também uma carga que já estava em andamento (o pedido novo é ignorado enquanto ela não termina)
      const t0 = Date.now();
      while (document.body.classList.contains('loading') && Date.now() - t0 < 60000) await new Promise(r => setTimeout(r, 150));
    } finally {
      ptr.className = 'ptr saindo'; ptr.style.transform = '';
      setTimeout(() => { esconder(); ocupado = false; }, 220);
    }
  }, { passive: true });
})();
