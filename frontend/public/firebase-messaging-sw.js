/* Firebase Cloud Messaging Background Service Worker */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.notification?.title || data.title || 'WeatherGPT Weather Alarm';
  const body = data.notification?.body || data.body || 'Weather risk update available.';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon.svg',
      data: data.data || { route: '/alarms' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const route = event.notification.data?.route || '/alarms';
  event.waitUntil(self.clients.openWindow(route));
});
