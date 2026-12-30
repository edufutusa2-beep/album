self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()));
self.addEventListener('push', (e) => {
  const d = e.data.json();
  e.waitUntil(registration.showNotification(d.title, { body: d.body, icon: 'icon-192.png', data: d.photo }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [w] = await clients.matchAll({ type: 'window' });
    if (w) { w.postMessage({ photo: e.notification.data }); return w.focus(); }
    return clients.openWindow('./?foto=' + e.notification.data);
  })());
});
