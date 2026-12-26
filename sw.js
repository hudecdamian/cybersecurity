// Runs in the background. The "push" part is used in the next step.
self.addEventListener("push", event => {
  const data = event.data ? event.data.json() : { title: "HomeLab alert", body: "" };
  event.waitUntil(self.registration.showNotification(data.title, { body: data.body, icon: "icon-192.png" }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.openWindow("./"));
});
