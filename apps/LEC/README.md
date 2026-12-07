# LEC Cockpit

Shop-Analytics fuer **Lord Enterich Cards** (Yu-Gi-Oh!-Kartenhandel). Eigenstaendige
Next.js-App im Oly-Repo (`apps/LEC/`), komplett getrennt von der Olympiade — eigenes
`package.json`, eigenes `Dockerfile`, eigene SQLite-DB, eigener Zugangsschutz.

Das fachliche Konzept (Datenmodell, Ingestion, Matching, Preis-Engine, KI-Klassifikation,
Roadmap) steht in [`docs/enterich-cards/KONZEPT.md`](../../docs/enterich-cards/KONZEPT.md).
Der abgenommene visuelle Referenz-Mockup liegt in [`design-reference.html`](./design-reference.html).

## Setup

```bash
cd apps/LEC
npm install
cp .env.example .env      # lokale Defaults, Login bleibt in Dev standardmaessig aus
npm run db:push           # SQLite-Schema anlegen (alternativ: npm run db:migrate)
npm run dev                # http://localhost:3000
```

Tests / Build:

```bash
npm test        # Vitest (Unit-Tests, keine echten Geschaeftsdaten)
npm run build   # next build
```

## Tech-Stack

- Next.js (App Router) + TypeScript
- Prisma + SQLite (`prisma/schema.prisma`, siehe KONZEPT §5.4)
- Vitest fuer Unit-Tests
- `exceljs` fuer Billbee-.xlsx-Importe, `csv-parse` fuer den eBay-CSV-Export

## Umgebungsvariablen (`LEC_`-Prefix)

Siehe [`.env.example`](./.env.example) fuer die vollstaendige Liste inkl. Kommentare:

- `LEC_SQLITE_PATH` — Pfad zur SQLite-Datei zur Laufzeit.
- `LEC_DOMAIN` — produktive Domain (`leccards.duckdns.org`), nur informativ.
- `LEC_AUTH_ENABLED`, `LEC_PASSWORD`, `LEC_AUTH_SECRET` — Zugangsschutz (siehe unten).

**Wichtig:** `DATABASE_URL` (nur fuer die Prisma-CLI) und `LEC_SQLITE_PATH` (App-Runtime)
muessen auf dieselbe Datei zeigen. Die `db:*`-npm-Skripte laufen deshalb ueber
`scripts/with-db-env.ts`, das `DATABASE_URL` immer konsistent (absoluter Pfad) aus
`LEC_SQLITE_PATH` ableitet — Prisma wuerde eine relative `file:`-URL sonst relativ zum
`prisma/`-Ordner statt zum Arbeitsverzeichnis aufloesen.

## Game Ranking (Reiter „Game Ranking“)

Chris' Spiele-Rangliste als eigene Seite unter `/game-ranking` (statisch in `public/game-ranking/index.html`),
erreichbar auch über `game-rankings.duckdns.org` (Caddy leitet `/` dorthin um). Gespeichert wird in der Tabelle
`RankingDoc` über `POST /api/ranking/db` (`src/lib/ranking/store.ts`), hinter demselben Login wie LEC.
`public/game-ranking/daten.json` liefert Steam-Daten und Claude-Vorschläge nach: steigt dort `version`, übernimmt
die Seite beim nächsten Öffnen neue Spiele und die Claude-Felder (Steam-Daten, Merkmale, fehlende Vorschläge);
Chris' eigene Werte bleiben unberührt.

**Empfehlungen und Game Forecast:** Reiter „Empfehlungen“ filtert die eigene Liste nach Genre, Untergenre, Merkmalen
und Steam-Tags. „Game Forecast“ holt über `GET /api/ranking/forecast?steam=<Profil>` (`src/lib/ranking/forecast.ts`)
beliebte neue, bald erscheinende und meistgewünschte Steam-Spiele sowie die öffentliche Steam-Wishlist (Steam-Profil im
Profil-Dokument `steamId`); Daten aus Steam-Suche, `IStoreBrowseService/GetItems` und `IWishlistService/GetWishlist`,
ohne Schlüssel, 6 Stunden im Speicher zwischengespeichert.

**Key-Preise:** `GET /api/ranking/keypreis?name=<Steam-Name>&voll=1` (`src/lib/ranking/keypreis.ts`) fragt die
Katalog-Schnittstelle von KeyForSteam/Allkeyshop (bestes Key-Angebot, Gutschein, Tiefstpreis) und mit `voll=1` die
Produktseite (schema.org-Angebote: Loaded, Steam, Instant Gaming). loaded.com selbst blockt Abrufe. Nur auf Anforderung,
12 Stunden im Speicher; im Spiel-Report automatisch, in Empfehlungen und Forecast per Knopf. Ergebnis steht am Spiel als
`keypreis`.

**Link für Claude:** Im Reiter „Dein Profil“ erzeugt Chris einen geheimen Link
(`/api/ranking/claude?t=…`, Schlüssel in `meta/zugang`, Verwaltung über `/api/ranking/zugang` hinter dem Login).
Der Pfad ist in der Middleware öffentlich und nur durch den Schlüssel geschützt. Über den Link kann Claude lesen
(GET) und ausschließlich Claude-Felder schreiben (POST `{updates:[{id, claude?, report?, merkmale?, steam?, …}]}`,
Liste in `src/lib/ranking/zugang.ts`). Neu erzeugen macht den alten Link ungültig, „Abschalten“ löscht ihn.

**Handy-App, Widget und Meldungen:** Die Seite ist als App installierbar (`public/game-ranking/manifest.webmanifest`,
Service Worker `public/game-ranking-sw.js` mit Scope `/game-ranking`). Im Reiter „Handy & Widget“ erzeugt Chris einen
eigenen Widget-Schlüssel (`meta/widget-zugang`, Verwaltung `/api/ranking/zugang?art=widget`). Damit liefert
`GET /api/ranking/widget/bild?t=…&g=halb|ganz` das Widget als PNG (`src/lib/ranking/widgetBild.tsx`, `next/og`,
388 × 420 bzw. 388 × 820 dp in dreifacher Auflösung, Schriften aus `assets/fonts`), `GET /api/ranking/widget?t=…`
dieselben Daten als JSON. Inhalt (`src/lib/ranking/widget.ts`): nächste Releases der Steam-Wishlist mit Datum (ohne im
Forecast Abgelehntes) und Wishlist-Key-Deals ab 40 % unter Steam. Die Key-Preise holt ein Hintergrundlauf
(`rankingJobs` in `src/instrumentation-node.ts`) alle 12 Stunden nach `cache/deals`; derselbe Lauf meldet alle 2 Stunden
(8 bis 23 Uhr) per Push, wenn ein Wishlist-Spiel erschienen ist (einmal je Spiel, `meta/widget.gemeldet`).
Push-Anmeldungen tragen einen Kanal (`PushSubscription.kanal`: `lec` oder `ranking`), damit LEC-Meldungen und
Game-Ranking-Meldungen getrennt bleiben. Ausblenden für 7 Tage schreibt die Seite nach `meta/widget.ausgeblendet`
(`r:<appid>` Release, `d:<appid>` Deal → bis-Zeitpunkt); Ausgeblendetes fehlt im Widget und in den Meldungen.
Die Android-App (`apps/game-ranking-android`) liest dieselben Daten über `GET /api/ranking/widget?t=…` und blendet über
`POST /api/ranking/widget/ausblenden?t=…` aus (nur `meta/widget.ausgeblendet`/`namen`). `…/game-ranking#app=<appid>`
öffnet das Spiel im Ranking oder, wenn es dort fehlt, den Forecast nur mit diesem Spiel.

**Angebote:** Reiter „Angebote“ zeigt Top-Deals aus der Steam-Wishlist und aus Hype-Spielen (Steam-Topseller und
„Beliebt, neu erschienen“ mit Hype ab 55, mindestens 200 Reviews und 70 % positiv, nicht im Ranking, nicht im Forecast
abgelehnt). Derselbe Hintergrundlauf wie fürs Widget (`src/lib/ranking/angebote.ts`, alle 12 Stunden, höchstens 60
Wishlist- und 50 Hype-Spiele) legt je Spiel Steam-Preis, Steam-Normalpreis, bestes Key-Angebot und Key-Tiefstpreis unter
`cache/deals` ab. Bester Preis ist der günstigere aus Key und Steam, der Rabatt zählt gegen den Steam-Normalpreis.
`GET /api/ranking/angebote` liefert die Liste ohne Ausgeblendetes (`d:<appid>`, gilt auch fürs Widget), `POST` stößt den
Lauf sofort an (höchstens alle 30 Minuten). Die Seite sortiert nach Top-Deal (halb Tipp aus Passt und Hype, halb Rabatt,
Wishlist +10); „Kein Interesse“ schreibt `forecast/<appid>` als abgelehnt. Das Widget nimmt weiter nur Wishlist-Keys ab
40 %; die Überschrift „Key-Deals“ im Widget öffnet `#tab=angebote`.

## Zugangsschutz

Single-User-Login ("Chris"), kein OAuth/Nutzerverwaltung — analog zum `OLY_AUTH`-Muster
der Oly:

- In Produktion (`NODE_ENV=production`) ist der Login **immer an**.
- In Dev/Test standardmaessig **aus**, testweise aktivierbar mit `LEC_AUTH_ENABLED=1`.
- Ist der Login an, aber `LEC_PASSWORD`/`LEC_AUTH_SECRET` fehlen, sperrt sich die App
  komplett (503, fail closed) — kein unsicherer Default.
- Session: signiertes, `HttpOnly`-Cookie (`lec_session`, HMAC-SHA256 via Web Crypto,
  bewusst langlebig: 365 Tage — einmal pro Gerät einloggen, danach dauerhaft
  angemeldet bleiben, kein "Angemeldet bleiben"-Häkchen nötig). Middleware
  (`src/middleware.ts`) schuetzt alle Seiten (Redirect zu
  `/login`) und alle API-Routen (401 JSON) ausser `/login`, `/api/auth/login`,
  `/api/health`.
- Die App setzt zusaetzlich `X-Robots-Tag: noindex, nofollow` (Header + `public/robots.txt`),
  damit die Subdomain nicht indexiert wird.

## Datenimport (Billbee + eBay)

- `src/lib/importers/billbee.ts` — Billbee "Verkaeufe nach Artikel" (.xlsx), Vorspann
  ueberspringen, Fenster **immer** aus dem `Zeitraum`-Feld lesen (nie aus dem Dateinamen).
- `src/lib/importers/ebay.ts` — eBay "Listings Sales Report" (.csv), Gebuehren-Felder je
  Angebot.
- `src/lib/matching/engine.ts` — Matching ueber den normalisierten Artikelnamen (primaer),
  Set-Code (sekundaer), gelernte Aliasse.
- `src/lib/pipeline/importPlan.ts` — reine Planungslogik (Artikel-Katalog, Fenster-
  Snapshots inkl. DB I/II, Review-Liste); `persist.ts` schreibt das Ergebnis nach Prisma.
- `scripts/import-local-fixtures.ts` — **nur lokal**: importiert die echten Dateien aus
  `.local-fixtures/` (gitignored, echte Geschaeftsdaten) zur manuellen Verifikation:
  `npx tsx scripts/import-local-fixtures.ts`. Laeuft nicht in CI/Tests.

Alle Tests laufen gegen kleine synthetische Fixtures (frei erfunden), niemals gegen
echte Geschaeftsdaten.

## Deploy (Hetzner, siehe KONZEPT §4.2)

`Dockerfile` baut ein produktionsfertiges Image (Node 22, Prisma-Migrationen laufen
beim Start via `scripts/start-hosted.sh` gegen `LEC_SQLITE_PATH`). `/api/health` liefert
`200 {"status":"ok"}` fuer Monitoring/Healthcheck. Das Caddy-/`docker-compose`-Wiring fuer
die Subdomain (`LEC_DOMAIN=leccards.duckdns.org`) folgt in `deploy/hetzner/`.

## Status / offene Punkte

**Fertig (Phase 0/1/2, getestet):**
- Next.js+TS+Prisma/SQLite-Gerüst, Dockerfile, Zugangsschutz, `/api/health`.
- Zahlen-/Datums-Parser, Set-Code-Extraktor, Namens-Normalisierer, Privatverkauf-Filter.
- Billbee-/eBay-Importer, Matching-Engine (≈99% exakte Treffer an den echten Fixtures),
  Preis-Engine (HK/eBay-Gebuehren/VK-Korridor), Import-Pipeline mit DB I/II-Neuberechnung.
- Regelbasiertes KI-Scoring (§8 Stufe 1: Champion/Solide/Beobachten/Fällt ab/
  Low-Runner/Ladenhüter).
- Dashboard-UI (`/`) — Port von `design-reference.html` auf echte importierte Daten:
  KPI-Reihe mit Fenster-Umschalter, "Läuft gut/schlecht"-Panels, Sortiment-Tabelle
  mit Velocity + Preis-Korridor, Betriebs-Quoten, KI-Empfehlungen. Cardmarket-Check
  als klar markierter Provider-B-Platzhalter (`MarketPriceProvider`-Interface
  vorbereitet, keine API, keine erfundenen Zahlen). Per Screenshot gegen echte
  Fixture-Daten verifiziert.

**Noch offen (Phase 3, siehe KONZEPT §10):**
- Upload-UI fuer Billbee/eBay-Dateien + Review-Liste-UI fuer Ungematchtes (der
  Import selbst funktioniert bereits, aber nur per CLI-Skript/direktem Prisma-
  Zugriff, noch keine Web-Oberflaeche dafuer).
- Manuelle Preiseingabe-UI fuer den `MarketPriceProvider` (Cardmarket-Check zeigt
  aktuell nur den Platzhalter-Hinweis).
- LLM-Empfehlungs-Layer (§8 Stufe 2, Klartext-Begründung hinter Feature-Flag).
- "Totes Kapital" ist aktuell eine Naeherung ueber die Verkaufshistorie (Lebenszeit-
  Verkaeufe, aber 0 in 365T) statt echtem Lagerbestand -- Billbee "Verkaeufe nach
  Artikel" liefert keinen Bestand; dafuer waere der separate Billbee-Artikelstamm-
  Export noetig (siehe KONZEPT §1.3 "Billbee Artikel").
- Alt-Migrations-Importer aus `Yu Gi Oh Verkäufe.xlsx`.
- Caddy-/`docker-compose`-Eintrag fuer die Subdomain in `deploy/hetzner/` (folgt
  laut Chris separat, sobald das Gerüst inkl. Dockerfile steht).
- Bekannte Vereinfachung: eBay-Gebuehren werden pro Artikel als Gebuehr/Stueck aus dem
  eBay-Report ermittelt und per Stueckzahl auf die Billbee-Fenster verteilt (die
  Berichtszeitraeume sind nicht exakt deckungsgleich) — siehe Kommentar in
  `src/lib/pipeline/importPlan.ts`.
