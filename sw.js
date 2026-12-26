/* Service worker do Produção Parcial.
 * - Arquivos estáticos: cache primeiro, com versionamento. A CADA PUBLICAÇÃO troque VERSAO abaixo (é o que dispara o aviso "Nova versão disponível").
 * - Apps Script: as chamadas são POST para outro domínio e passam direto pela rede (o Cache API não guarda POST).
 *   Offline, o app abre o último dado salvo no próprio aparelho (cache local do app.js, por usuário) e mostra "Sem conexão".
 */
const VERSAO = 'pp-2026-12-26-108';
const ESTATICOS = ['./', 'index.html', 'styles.css', 'manifest.webmanifest',
  'js/config.js', 'js/estado.js', 'js/tema.js', 'js/util.js', 'js/api.js', 'js/producao.js', 'js/painel.js', 'js/escala.js', 'js/rastreio.js', 'js/filtros.js', 'js/login.js', 'js/acessos.js', 'js/gestao.js',
  'js/backlog.js', 'js/roteirizador.js', 'js/gps.js', 'js/premio.js', 'js/bh.js', 'js/importar.js', 'js/importar-leitor.js', 'js/mensagens.js', 'js/avisos.js', 'js/outras.js', 'js/barra.js', 'js/tv.js', 'js/navegacao.js', 'js/visoes.js', 'js/manual-dados.js', 'js/manual.js', 'js/alertas.js', 'js/pwa.js', 'js/visual.js', 'js/notificacoes.js', 'js/main.js',
  'icons/curujito-192.webp', 'icons/curujito-96.webp', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'icons/curujito-roxo-96.webp', 'icons/curujito-roxo-192.webp', 'icons/curujito-rosa-96.webp', 'icons/curujito-rosa-192.webp', 'icons/curujito-laranja-96.webp', 'icons/curujito-laranja-192.webp', 'icons/curujito-verde-96.webp', 'icons/curujito-verde-192.webp', 'icons/icon-roxo-192.png', 'icons/icon-rosa-192.png', 'icons/icon-laranja-192.png', 'icons/icon-verde-192.png', 'icons/curujito-grafite-96.webp', 'icons/curujito-grafite-192.webp', 'icons/icon-grafite-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ESTATICOS)));   // não chama skipWaiting: o usuário escolhe quando atualizar
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;          // Apps Script, fontes e tudo de fora: rede normal
  if (r.cache === 'reload' || r.cache === 'no-store') return;                     // botão "Atualizar versão": pedido que ignora o cache vai direto à rede
  // 8.9.1: config.js (URL do servidor) vem sempre da rede quando há internet: trocar a URL no GitHub vale na hora, sem nova versão do app
  if (u.pathname.endsWith('/js/config.js')) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(VERSAO).then(k => k.put(r, c)); } return res; }).catch(() => caches.match(r, { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).catch(() => r.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
