/* Service Worker der Game-Ranking-App (Chris 06.12.2026: als App aufs Handy). Macht die Seite installierbar,
   speichert nichts zwischen: Jede Anfrage geht direkt an den Server, damit immer der aktuelle Stand zu sehen ist.
   Dazu Handy-Meldungen, wenn ein Spiel von der Wishlist erscheint (Kanal "ranking", src/lib/ranking/widget.ts). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});

self.addEventListener("push", (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch (e) {
    d = { title: "Game Ranking", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(d.title || "Game Ranking", {
      body: d.body || "",
      tag: d.tag || undefined,
      icon: "/game-ranking/icons/icon-192.png",
      badge: "/game-ranking/icons/icon-192.png",
      data: { url: d.url || "/game-ranking" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const ziel = (event.notification.data && event.notification.data.url) || "/game-ranking";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((liste) => {
      for (const c of liste) {
        if (c.url.includes("/game-ranking") && "focus" in c) {
          c.navigate(ziel).catch(() => undefined);
          return c.focus();
        }
      }
      return self.clients.openWindow(ziel);
    })
  );
});
