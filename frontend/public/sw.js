// Solo avisos de pedidos: no guarda páginas ni datos, así la tienda siempre muestra lo último.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function show({ title, body, tag }, panel) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  windows.forEach(client => client.postMessage({ type: 'new-order' }));
  await self.registration.showNotification(title || 'Pedido nuevo', {
    body: body || 'Entrá al panel para verlo.',
    tag: tag || 'pedido',
    icon: 'favicon.png',
    lang: 'es',
    requireInteraction: true,
    data: { panel }
  });
}

self.addEventListener('push', event => {
  let message = {};
  try { message = event.data?.json() ?? {}; } catch { /* aviso sin datos: se muestra el texto general */ }
  event.waitUntil(show(message, 'admin/orders'));
});

self.addEventListener('message', event => {
  if (event.data?.type === 'demo-order') event.waitUntil(show(event.data, 'demo/admin/orders'));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(event.notification.data?.panel ?? 'admin/orders', self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Si Pedidos ya está abierto, va ahí; no toca otras pantallas para no perder algo a medio cargar.
    const open = windows.find(client => client.url === url);
    return open ? open.focus() : self.clients.openWindow(url);
  })());
});
