// Service worker for Hjelpe(h)ånd: viser varsler på låst skjerm (web push).
// Varselet kommer fra varseltjenesten (push/), kryptert, med { title, body, tag }.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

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
