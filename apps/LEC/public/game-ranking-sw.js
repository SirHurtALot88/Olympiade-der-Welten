/* Service Worker der Game-Ranking-App (Chris 06.12.2026: als App aufs Handy). Macht die Seite installierbar,
   speichert nichts zwischen: Jede Anfrage geht direkt an den Server, damit immer der aktuelle Stand zu sehen ist. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
