// Guarda o aplicativo e os dados das linhas para abrir rápido e sem internet.
// A previsão ao vivo e o mapa sempre vêm da internet.
const VERSAO = `ta-vindo-${new URL(location).searchParams.get('v')}`;
const BASE = ['./', './index.html', './manifest.webmanifest', './arquivos/index.js', './arquivos/index.css', './dados/linhas.json', './dados/paradas.json', './dados/trilhos.json', './dados/pois_sp.json', './dados/ruas.json', './dados/estacoes.json', './arquivos/archivo.woff2', './arquivos/maplibre-gl-worker.mjs', './icones/onibus.png', './icones/icone-192.png', './icones/icone-512.png', './icones/selo.png', './icones/icone.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(nomes => Promise.all(nomes.filter(n => n.startsWith('ta-vindo-') && n !== VERSAO).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
// Mapa já visto fica guardado, com limite, para ajudar quando a internet falha
const MAPA = 'mapa-1', LIMITE = 700;
async function doMapa(pedido) {
  const c = await caches.open(MAPA), velho = await c.match(pedido);
  const indice = new URL(pedido.url).pathname === '/planet';
  if (velho && !indice) return velho;
  try {
    const r = await fetch(pedido);
    if (r.ok) {
      await c.put(pedido, r.clone());
      if (Math.random() < 0.05) { const k = await c.keys(); await Promise.all(k.slice(0, Math.max(0, k.length - LIMITE)).map(x => c.delete(x))); }
    }
    return r;
  } catch (erro) { if (velho) return velho; throw erro; }
}

// Aviso fixo da viagem
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(([c]) => {
    if (!c) return self.clients.openWindow(`./${e.notification.data ?? ''}`);
    c.postMessage({ ir: e.notification.data });
    return c.focus();
  }));
});
self.addEventListener('notificationclose', e => {
  if (e.notification.tag === 'viagem') e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.forEach(c => c.postMessage('aviso-fechado'))));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && (['tiles.openfreemap.org', 'raster.geosampa.prefeitura.sp.gov.br', 'tiles.maps.eox.at'].includes(url.host) || url.pathname.startsWith('/elevation-tiles-prod/'))) return e.respondWith(doMapa(e.request));
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (url.pathname.endsWith('/versao.json')) return; // sempre da internet
  const guardar = r => {
    if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); }
    return r;
  };
  // Dados mudam pouco: usa o guardado. O resto tenta a internet primeiro.
  if (url.pathname.includes('/dados/')) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(guardar)));
  } else {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(guardar).catch(() =>
      caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
  }
});
