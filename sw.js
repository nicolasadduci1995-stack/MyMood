// Service worker de MyMood: hace que la app se pueda instalar y abra rápido.
// - La app (index.html) se pide siempre primero a internet, así cada cambio se ve enseguida;
//   la copia guardada se usa solo si no hay conexión.
// - Íconos y librerías externas con versión fija se guardan para no bajarlos cada vez.
// - Nunca guarda las consultas a /api (Claude, TMDb) ni la analítica.
// Si se cambia este archivo, subir VERSION para que los celulares tomen la nueva.
const VERSION = 'mymood-v1';
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon.svg'];
const CACHEABLE_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_vercel/')) return;
    if (req.mode === 'navigate') {
      // Primero internet; sin conexión, la última copia
      event.respondWith(
        fetch(req).then(res => {
          if (res.ok) {
            const copy = res.clone();
            const key = url.pathname === '/' ? '/' : req;
            caches.open(VERSION).then(c => c.put(key, copy));
          }
          return res;
        }).catch(() => caches.match(req).then(r => r || caches.match('/')))
      );
      return;
    }
    if (url.pathname.startsWith('/icons/') || url.pathname === '/manifest.webmanifest') {
      event.respondWith(cacheFirst(req));
    }
    return;
  }

  if (CACHEABLE_HOSTS.includes(url.hostname)) event.respondWith(cacheFirst(req));
});

function cacheFirst(req) {
  return caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(req, copy));
    }
    return res;
  }));
}
