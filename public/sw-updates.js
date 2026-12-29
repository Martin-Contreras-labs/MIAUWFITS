/* Lo importa el service worker generado por vite-plugin-pwa (ver vite.config.ts). */
const META_CACHE = 'miauwfits-meta';
const INSTALLED_KEY = '/__installed';
let replacesOldVersion = false;

self.addEventListener('install', () => {
  replacesOldVersion = Boolean(self.registration.active);
});

self.addEventListener('activate', (event) => {
  // Mientras esto no termina, el navegador no abre la app: nunca puede fallar ni quedarse esperando.
  const limit = new Promise((resolve) => setTimeout(resolve, 2000));
  event.waitUntil(Promise.race([announceUpdate().catch(() => {}), limit]));
});

async function announceUpdate() {
  // La marca guardada cubre el caso en que el navegador reinicia este worker entre install y activate.
  const meta = await caches.open(META_CACHE);
  const isUpdate = replacesOldVersion || Boolean(await meta.match(INSTALLED_KEY));
  await meta.put(INSTALLED_KEY, new Response('1'));
  if (!isUpdate) return;

  // Con la app en pantalla, el aviso lo muestra la propia app (UpdateBanner).
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (windows.some((client) => client.visibilityState === 'visible')) return;
  if (!self.Notification || Notification.permission !== 'granted') return;
  await self.registration.showNotification('MIAUWFITS se actualizó', {
    body: 'Ya tienes la versión nueva. Toca para abrirla.',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    lang: 'es-CL',
    tag: 'miauwfits-update',
  });
}

// Android con la app instalada: Chrome despierta al worker cada cierto tiempo.
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'miauwfits-update') event.waitUntil(self.registration.update());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      return windows.length > 0 ? windows[0].focus() : self.clients.openWindow('/');
    }),
  );
});
