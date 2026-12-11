// Service worker for Hjelpe(h)ånd: viser varsler på låst skjerm (web push), og husker appen
// så den kan åpnes uten nett (gjennomgang 10. des).
// Varselet kommer fra varseltjenesten (push/), kryptert, med { title, body, tag }.

const CACHE = 'hjelpehand-app-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name !== CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  ),
);

/**
 * Sletter gamle appfiler, så lageret ikke vokser: for hver fil (entry, index, _layout …) beholdes
 * bare den sist lagrede versjonen. Lageret holder rekkefølgen filene ble lagt inn i.
 */
async function prune() {
  const cache = await caches.open(CACHE);
  const newest = new Map();
  const reqs = await cache.keys();
  for (const req of reqs) {
    const name = new URL(req.url).pathname;
    if (!name.startsWith('/_expo/static/js/')) continue;
    newest.set(name.replace(/-[0-9a-f]{16,}\.js$/, ''), req.url);
  }
  const keep = new Set(newest.values());
  for (const req of reqs) {
    const name = new URL(req.url).pathname;
    if (name.startsWith('/_expo/static/js/') && !keep.has(req.url)) await cache.delete(req);
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/__/')) return;

  // Selve siden: alltid nyeste fra nettet; uten nett den sist lagrede.
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          if (res.ok) {
            const copy = res.clone();
            event.waitUntil(caches.open(CACHE).then((c) => c.put('/', copy)).catch(() => {}));
          }
          return res;
        } catch {
          return (await caches.match('/')) || Response.error();
        }
      })(),
    );
    return;
  }

  // Appfiler med fast navn (endres aldri), skrift, ikoner og påskeeggets lydklipp: fra lageret først.
  // Et lydklipp som endres, må få nytt filnavn.
  const p = url.pathname;
  if (p.startsWith('/_expo/static/') || p.startsWith('/fonts/') || /\.(png|ico|ttf|woff2?|mp3)$/.test(p)) {
    event.respondWith(
      (async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) {
          const copy = res.clone();
          event.waitUntil(
            caches
              .open(CACHE)
              .then((c) => c.put(req, copy))
              .then(prune)
              .catch(() => {}),
          );
        }
        return res;
      })(),
    );
  }
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'Hjelpe(h)ånd', body: event.data ? event.data.text() : '' };
  }
  // iPhone krever at hvert push viser et varsel, ellers kan abonnementet bli slått av.
  event.waitUntil(
    self.registration.showNotification(data.title || 'Hjelpe(h)ånd', {
      body: data.body || 'Åpne appen for å se mer.',
      tag: data.tag || 'hjelpehand',
      renotify: true,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { url: '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of all) {
        if ('focus' in c) return c.focus();
      }
      return self.clients.openWindow('/');
    })(),
  );
});
