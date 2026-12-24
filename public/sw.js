// Guarda o aplicativo e os dados das linhas para abrir rápido e sem internet.
// A previsão ao vivo e o mapa sempre vêm da internet.
const VERSAO = `ta-vindo-${new URL(location).searchParams.get('v')}`;
const BASE = ['./', './index.html', './manifest.webmanifest', './arquivos/index.js', './arquivos/index.css', './dados/linhas.json', './dados/paradas.json', './dados/ruas.json', './dados/estacoes.json', './arquivos/archivo.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(nomes => Promise.all(nomes.filter(n => n.startsWith('ta-vindo-') && n !== VERSAO).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const guardar = r => {
    if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); }
    return r;
  };
  // Dados mudam pouco: usa o guardado. O resto tenta a internet primeiro.
  if (url.pathname.includes('/dados/')) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(guardar)));
  } else {
    e.respondWith(fetch(e.request).then(guardar).catch(() =>
      caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
  }
});
