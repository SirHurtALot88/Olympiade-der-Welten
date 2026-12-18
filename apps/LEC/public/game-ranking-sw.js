/* Service Worker der Game-Ranking-App (Chris 06.12.2026: als App aufs Handy). Macht die Seite installierbar,
   speichert nichts zwischen: Jede Anfrage geht direkt an den Server, damit immer der aktuelle Stand zu sehen ist.
   Dazu Handy-Meldungen, wenn ein Spiel von der Wishlist erscheint (Kanal "ranking", src/lib/ranking/widget.ts). */
/* 18.12.2026: Das Gerüst der Seite (HTML, Schrift, Symbole) wird nach jedem erfolgreichen Abruf zwischengespeichert und nur
   gezeigt, wenn das Netz fehlt. Daten (/api/...) gehen immer direkt an den Server; den zuletzt gesehenen Stand hält die Seite
   selbst in IndexedDB. So startet die installierte App auch ohne Netz. */
const CACHE = "game-ranking-geruest-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith("game-ranking-geruest-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
);
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith("/game-ranking")) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.type === "basic" && !res.redirected) {
          const kopie = res.clone();
          caches.open(CACHE).then((c) => c.put(req, kopie)).catch(() => undefined);
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || Response.error()))
  );
});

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
