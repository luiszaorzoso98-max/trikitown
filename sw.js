// Service worker de TrikiTown: SOLO recibe avisos y pone el globo del icono (SPEC 3.12).
// No guarda copias de la app ni intercepta peticiones: sin evento fetch, a propósito (DECISIONS.md).

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (ev) => ev.waitUntil(self.clients.claim()));

self.addEventListener('push', (ev) => {
  let d = {};
  try {
    d = ev.data ? ev.data.json() : {};
  } catch {
    d = { texto: ev.data ? ev.data.text() : '' };
  }
  ev.waitUntil((async () => {
    // Un aviso por grupo: el nuevo sustituye al anterior del mismo grupo.
    // Prueba (0.7.6): sin título y con el grupo en la primera línea, para ver si iPhone deja de añadir
    // «from TrikiTown» debajo del título (DECISIONS.md).
    const cuerpo = [d.titulo, d.texto].filter(Boolean).join('\n');
    await self.registration.showNotification('', {
      body: cuerpo,
      icon: 'iconos/icono-192.png',
      tag: d.grupo || 'trikitown',
      renotify: true,
      lang: 'es',
      data: { grupo: d.grupo || null },
    });
    const n = (await self.registration.getNotifications()).length;
    if (self.navigator.setAppBadge) await self.navigator.setAppBadge(n).catch(() => {});
  })());
});

// Tocar el aviso abre la app en ese grupo (o la trae delante si ya estaba abierta).
self.addEventListener('notificationclick', (ev) => {
  ev.notification.close();
  const grupo = ev.notification.data && ev.notification.data.grupo;
  const destino = new URL(grupo ? `./?abre=${encodeURIComponent(grupo)}` : './', self.registration.scope).href;
  ev.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const abierta = ventanas.find((c) => c.url.startsWith(self.registration.scope));
    if (abierta) {
      await abierta.focus();
      if (grupo) abierta.postMessage({ abre: grupo });
      return;
    }
    await self.clients.openWindow(destino);
  })());
});
