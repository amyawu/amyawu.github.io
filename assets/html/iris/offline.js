// Only the game's own static files. No location requests, street tiles or room data.
const cacheName = `iris-shell-v2:${self.registration.scope}`;
const files = ['laboratory.js','anatomy.js','moon.js','profile.js','decorate.js','studio.js','forage.js','cultural-studies.js','regional.js','world-flora.js','cultural-links.js','study-browser.js','botanical.js','listening.js','herbarium.js','growth.js','cutting-motion.js','cottage.js','cottage-art.js','index.html','paper.css','game.js','atlas.js','walk.js','live-trail.js',
  'street-map.js','sketch-growth.js','iris-icon.svg','plants.js','save.js','sketch.html','sketch.js',
  'field-guide.js','flora.js','flora-feed.js','heritage.js','illustrations.js','game-ui.css','iris.svg'];
const urls = new Set(files.map(file => new URL(file, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([...urls])));
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = url.hash = '';
  if (url.href === self.registration.scope) url.pathname += 'index.html';
  if (!urls.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(request, {signal:AbortSignal.timeout(4500)});
      if (response.ok) await cache.put(url.href, response.clone()).catch(() => {});
      return response;
    } catch {
      return (await cache.match(url.href)) || Response.error();
    }
  })());
});
