// Valombre — service worker : le jeu s'ouvre tout de suite même quand le serveur gratuit dort.
// Le réseau est essayé d'abord ; s'il ne répond pas en 2,5 s, la dernière version gardée est servie
// (et les fichiers du jeu suivent la même version pendant 30 s pour ne jamais mélanger deux versions).
const C = 'valombre-v2';
const FILES = ['/index.html', '/core.js', '/story.js', '/manifest.webmanifest', '/icon-192.png'];
let cacheUntil = 0;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).catch(() => {})); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/sw.js') return;
  const key = u.pathname === '/' ? '/index.html' : u.pathname, nav = e.request.mode === 'navigate';
  e.respondWith(caches.open(C).then(async c => {
    const hit = await c.match(key);
    if (hit && !nav && Date.now() < cacheUntil) return hit;
    const net = fetch(e.request).then(r => { if (r.ok) c.put(key, r.clone()); return r; });
    if (!hit) return net;
    const slow = new Promise(res => setTimeout(() => { if (nav) cacheUntil = Date.now() + 30000; res(hit); }, 2500));
    return Promise.race([net.catch(() => { if (nav) cacheUntil = Date.now() + 30000; return hit; }), slow]);
  }));
});
