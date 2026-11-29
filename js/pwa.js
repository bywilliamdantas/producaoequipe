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

/* ----- Atualizar versão (menu): busca a versão mais nova no servidor e ignora o cache do navegador e do atalho instalado -----
   1) baixa index.html, CSS, JS e sw.js direto da rede (cache: 'reload'); se falhar (sem internet), nada é apagado
   2) só então remove o service worker e os caches do app e recarrega. Login, filtros e preferências (localStorage) não são mexidos. */
function barraVersao(msg, erro) {
  let b = $('verBar');
  if (!msg) { if (b) b.remove(); return; }
  if (!b) { b = el('div', 'upd-bar'); b.id = 'verBar'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  b.innerHTML = ''; b.appendChild(el('span', '', msg));
  if (erro) setTimeout(() => { if ($('verBar') === b) b.remove(); }, 6000);
}
let atualizandoVersao = false;
async function atualizarVersao() {
  if (atualizandoVersao) return;
  atualizandoVersao = true;
  barraVersao('Buscando a versão mais recente...');
  try {
    if (location.protocol === 'file:') throw new Error('arquivo local');
    const raiz = new URL('./', location.href), pedir = u => fetch(u, { cache: 'reload' }).then(r => { if (!r.ok) throw new Error(u); return r; });
    const html = await (await pedir(new URL('index.html', raiz).href)).text();
    const doc = new DOMParser().parseFromString(html, 'text/html'), urls = new Set([new URL('sw.js', raiz).href, new URL('manifest.webmanifest', raiz).href]);
    doc.querySelectorAll('script[src], link[rel="stylesheet"][href], link[rel="manifest"][href]').forEach(n => {
      const u = new URL(n.getAttribute('src') || n.getAttribute('href'), raiz);
      if (u.origin === location.origin) urls.add(u.href);
    });
    await Promise.all(Array.from(urls).map(pedir));
    if ('serviceWorker' in navigator) { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.unregister())); }
    if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); }
    barraVersao('Atualizando...');
    location.reload();
  } catch (e) {
    atualizandoVersao = false;
    barraVersao('Não foi possível buscar a nova versão. Verifique a conexão e tente de novo.', true);
  }
}
document.querySelectorAll('.atualvbtn').forEach(b => b.addEventListener('click', atualizarVersao));
