/* Project Kochi Service Worker — Mobile & Desktop Push, App Icon Badge & Sound Alerts */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {
    title: "Project Kochi",
    body: "You have a new alert in Project Kochi.",
    url: "/notifications",
    tag: "project-kochi-alert",
    badgeCount: 1,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = {
        title: parsed.title || data.title,
        body: parsed.body || data.body,
        url: parsed.url || data.url,
        tag: parsed.tag || data.tag,
        badgeCount:
          typeof parsed.badgeCount === "number" && parsed.badgeCount > 0
            ? parsed.badgeCount
            : 1,
      };
    } catch {
      data.body = event.data.text() || data.body;
    }
  }

  const options = {
    body: data.body,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: data.tag,
    renotify: true,
    silent: false, // Request OS notification sound on iPhone, Android & Desktop
    requireInteraction: true,
    vibrate: [250, 100, 250],
    data: { url: data.url, badgeCount: data.badgeCount },
  };

  const tasks = [self.registration.showNotification(data.title, options)];

  // Update the red number badge on the phone's Home Screen app shortcut icon even before opening the app
  if (self.navigator && "setAppBadge" in self.navigator) {
    tasks.push(
      self.navigator.setAppBadge(data.badgeCount).catch(() => {
        // Ignore on browsers that restrict badging
      })
    );
  }

  // Also notify any open Project Kochi tabs so they chime immediately
  tasks.push(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          client.postMessage({
            type: "PROJECT_KOCHI_PUSH",
            payload: data,
          });
        }
      })
      .catch(() => {})
  );

  event.waitUntil(Promise.all(tasks));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification && event.notification.data && event.notification.data.url) ||
    "/notifications";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            client.focus();
            if ("navigate" in client) {
              return client.navigate(targetUrl);
            }
            return client;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
