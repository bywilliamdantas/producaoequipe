/* ----- Modo TV -----
   Usa a sessão já aberta no aparelho. Sair: Esc, botão voltar do controle ou toque longo no canto superior direito.
   Pausar/retomar: Espaço, Enter/OK, play/pause do controle, clique ou toque curto. Atualização de dados segue o intervalo da aba Config (TV). */
const tv = { on: false, seg: 0, tick: null, raf: 0, y: 0, pausaAte: 0, fimCiclo: false, antes: null, ts: 0, pausado: false, dicaT: 0, inicio: 0 };
const relogio = () => { const p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).forEach(x => p[x.type] = x.value); return p.hour + ':' + p.minute + ':' + p.second; };
function tvPintar() {
  const bk = emBacklog(), d = bk ? bl.dados : state.dados, em = bk ? bl.dadosEm : state.dadosEm;
  $('tvTela').textContent = bk ? 'Backlog' : 'Produção Parcial';
  const quando = d && (d.atualizado || (em ? hhmm(em) : ''));
  $('tvAtual').textContent = quando ? 'Atualizado em ' + (em ? hhmm(em) : quando) : 'Carregando...';
  $('tvRelogio').textContent = relogio();
}
function tvProxPintar() {                              // indicador discreto do tempo até a próxima tela
  const e = $('tvProx');
  if (!TV_CFG.rotacao || tv.pausado) { e.textContent = ''; return; }
  const falta = Math.max(0, TV_CFG.segundosPorTela - tv.seg);
  e.textContent = falta > 0 ? 'próxima tela em ' + falta + ' s' : 'próxima tela ao fim da rolagem';
}
function tvPausar(v) {
  tv.pausado = v === undefined ? !tv.pausado : v;
  $('tvPausa').hidden = !tv.pausado; document.body.classList.toggle('tv-pausado', tv.pausado);
  tvProxPintar();
}
function tvTrocarTela() {
  if (emBacklog()) fecharBacklog(); else abrirBacklog();
  window.scrollTo(0, 0); tv.y = 0; tv.seg = 0; tv.fimCiclo = false; tv.pausaAte = performance.now() + TV_CFG.pausaTopoMs;
  tvPintar();
}
function tvQuadro(ts) {
  if (!tv.on) return;
  const dt = tv.ts ? Math.min(.25, (ts - tv.ts) / 1000) : 0; tv.ts = ts;
  if (tv.pausado) { tv.raf = requestAnimationFrame(tvQuadro); return; }
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (!emBacklog() && max > 8) {                       // lista maior que a tela: rola devagar e volta ao topo
    if (ts >= tv.pausaAte) {
      if (tv.y >= max - 1) { tv.y = 0; window.scrollTo(0, 0); tv.pausaAte = ts + TV_CFG.pausaTopoMs; tv.fimCiclo = true; }
      else { tv.y = Math.min(max, tv.y + TV_CFG.rolagemPxPorSegundo * dt); window.scrollTo(0, tv.y); if (tv.y >= max - 1) tv.pausaAte = ts + TV_CFG.pausaFimMs; }
    }
  } else tv.fimCiclo = true;
  tv.raf = requestAnimationFrame(tvQuadro);
}
function entrarTV() {
  if (tv.on || !state.cred || document.body.classList.contains('sem-login')) return;
  tv.on = true; tv.inicio = performance.now(); tv.antes = { blk: emBacklog(), y: window.scrollY }; tv.pausado = false;
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  document.body.classList.add('tv');
  if (!state.dados) carregar();
  if (!bl.dados) carregarBacklog();
  window.scrollTo(0, 0); tv.y = 0; tv.seg = 0; tv.fimCiclo = false; tv.ts = 0; tv.pausaAte = performance.now() + TV_CFG.pausaTopoMs;
  tvPintar(); tvPausar(false);
  $('tvDica').hidden = false; clearTimeout(tv.dicaT); tv.dicaT = setTimeout(() => { $('tvDica').hidden = true; }, 8000);   // dica nos primeiros 8 s
  try { const r = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => {}); } catch (_) {}
  tv.tick = setInterval(() => {
    $('tvRelogio').textContent = relogio();
    if (!tv.pausado) tv.seg++;
    tvProxPintar();
    if (tv.seg % 5 === 0) tvPintar();
    // mantém os dois conjuntos de dados em dia (a tela da vez também é atualizada pelo intervalo normal)
    if (Math.round(performance.now() / 1000) % 30 === 0) {
      const ms = intervaloMin() * 60000;
      if (emBacklog() && Date.now() - state.ultimaCarga > ms) carregar();
      if (!emBacklog() && bl.ultima && Date.now() - bl.ultima > ms) carregarBacklog();
    }
    if (!tv.pausado && TV_CFG.rotacao && tv.seg >= TV_CFG.segundosPorTela && tv.fimCiclo) tvTrocarTela();   // espera o fim da rolagem para não cortar a lista
  }, 1000);
  tv.raf = requestAnimationFrame(tvQuadro);
}
function sairTV() {
  if (!tv.on) return;
  tv.on = false; clearInterval(tv.tick); cancelAnimationFrame(tv.raf); clearTimeout(tv.dicaT);
  $('tvDica').hidden = true; $('tvPausa').hidden = true; document.body.classList.remove('tv', 'tv-pausado'); tv.pausado = false;
  try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (_) {}
  const a0 = tv.antes || { blk: false, y: 0 };
  if (a0.blk !== emBacklog()) { if (a0.blk) abrirBacklog(); else fecharBacklog(); }   // volta à tela de antes (os filtros não foram tocados)
  setTimeout(() => window.scrollTo(0, a0.y || 0), 60);
  tituloAba();
}
$('tvBtn').onclick = entrarTV; $('bTvBtn').onclick = entrarTV;
const TECLAS_SAIR_TV = ['Escape', 'GoBack', 'BrowserBack', 'XF86Back'], CODIGOS_SAIR_TV = [10009, 461, 27];   // 10009 Samsung/Tizen, 461 LG/webOS
document.addEventListener('keydown', e => {
  if (!tv.on) return;
  if (TECLAS_SAIR_TV.indexOf(e.key) >= 0 || CODIGOS_SAIR_TV.indexOf(e.keyCode) >= 0) { e.preventDefault(); sairTV(); return; }
  if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter' || ['MediaPlayPause', 'MediaPlay', 'MediaPause'].indexOf(e.key) >= 0 || [13, 179, 415, 19].indexOf(e.keyCode) >= 0) { e.preventDefault(); tvPausar(); }
});
document.addEventListener('click', e => { if (tv.on && !e.target.closest('#tvSair') && performance.now() - tv.inicio > 500) tvPausar(); });    // clique ou toque curto (ignora o clique que abriu a TV)
document.addEventListener('fullscreenchange', () => { if (tv.on && !document.fullscreenElement) sairTV(); });
(function () {                                           // toque longo no canto superior direito
  const z = $('tvSair'); let t = null;
  const cancela = () => { clearTimeout(t); t = null; };
  z.addEventListener('pointerdown', () => { cancela(); t = setTimeout(sairTV, 700); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => z.addEventListener(ev, cancela));
})();
