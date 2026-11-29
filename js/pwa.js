/* ----- PWA: service worker, aviso de nova versão e instalação ----- */
let instEvt = null;
const ehIOS = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEvt = e; document.querySelectorAll('.instbtn').forEach(b => { b.hidden = false; }); });
window.addEventListener('appinstalled', () => { instEvt = null; document.querySelectorAll('.instbtn').forEach(b => { b.hidden = true; }); });
if (ehIOS && !standalone()) document.querySelectorAll('.instbtn').forEach(b => { b.hidden = false; });
document.querySelectorAll('.instbtn').forEach(b => b.addEventListener('click', () => {
  if (instEvt) { instEvt.prompt(); instEvt.userChoice.finally(() => { instEvt = null; b.hidden = true; }); }
  else aviso('Para instalar no iPhone: toque em Compartilhar e depois em "Adicionar à Tela de Início".', 'info');
}));
function mostrarAtualizacao(reg) {
  if ($('updBar')) return;
  const b = el('div', 'upd-bar'); b.id = 'updBar'; b.setAttribute('role', 'status');
  b.appendChild(el('span', '', 'Nova versão disponível.'));
  const bt = el('button', 'btn pri', 'Atualizar'); bt.type = 'button';
  bt.onclick = () => { if (reg.waiting) reg.waiting.postMessage('SKIP_WAITING'); else location.reload(); };
  b.appendChild(bt); document.body.appendChild(b);
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then(reg => {
      if (reg.waiting && navigator.serviceWorker.controller) mostrarAtualizacao(reg);
      reg.addEventListener('updatefound', () => { const nw = reg.installing; if (nw) nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) mostrarAtualizacao(reg); }); });
    }).catch(() => {});
    let recarregou = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (recarregou) return; recarregou = true; location.reload(); });
  });
}
