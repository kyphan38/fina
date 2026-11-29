// fina service worker: settings for the shared core (public/sw-core.js, from
// _shared/modules/pwa). Change `version` when caching rules change.

self.SW = {
  "version": "fina-v4",
  "pages": [
    "/log",
    "/history",
    "/summary",
    "/insights",
    "/salary",
    "/import",
    "/guide",
    "/settings",
    "/settings/restore",
    "/login"
  ],
  "assets": [],
  "staticPrefixes": [
    "/_next/static/"
  ],
  "skipPrefixes": [
    "/api/",
    "/__/"
  ],
  "stripSlash": false,
  "fallback": null
};

importScripts('/sw-core.js');

// --- Push --------------------------------------------------
//
// The function sends data-only. Adding a `notification` payload makes iOS show
// TWO notifications for one reminder.

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const payload = data.data ?? data;

  event.waitUntil(
    // title carries the message: iOS already shows the app name above it.
    self.registration.showNotification(payload.title || 'fina', {
      body: payload.body || undefined,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: payload.tag || 'fina-reminder',
      data: { url: payload.url || '/log' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.url || '/log';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.includes(target) && 'focus' in client) return client.focus();
      }
      return self.clients.openWindow(target);
    }),
  );
});
