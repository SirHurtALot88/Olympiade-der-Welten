# Paketgrößen je Seite und Spielerdaten aus dem Browser-Paket (06.12.)

Backlog Stufe 4, Punkte #18 (messen) und #17 (Spielerdaten aus dem Browser-Paket). Branch `claude/bundle-spielerdaten-06-12`.

## Messen (#18)

- **Next 16 gibt keine First-Load-Tabelle mehr aus.** `node scripts/miss-bundle-groessen.mjs [--json]` rechnet sie nach einem `npm run build` aus `.next` nach: je Seite alle Wurzel-Dateien plus alle Chunks aus der Client-Referenzliste der Seite (`page_client-reference-manifest.js`), roh und gzip.
- **Treemap:** `ANALYZE=1 npm run build` (`@next/bundle-analyzer`, Entwicklungsabhängigkeit, standardmäßig aus, in `next.config.ts`) schreibt `.next/analyze/client.html`, `nodejs.html`, `edge.html`.
- Build für die Messung: `NODE_OPTIONS=--max-old-space-size=6144 OLY_BUILD_OHNE_TYPPRUEFUNG=1 npm run build` (Webpack, wie im Dockerfile). Bei einem Fehler `ENOTEMPTY ... .next/server`: `.next` löschen und neu bauen.

## Ergebnis vorher/nachher

| Seite | vorher roh (KB) | vorher gzip (KB) | nachher roh (KB) | nachher gzip (KB) | Ersparnis roh |
|---|---|---|---|---|---|
| `/foundation/legacy-resolve-lab` | 10806 | 2126 | 4928 | 1286 | -5878 KB (54 %) |
| `/foundation/transfermarkt-lab` | 10796 | 2124 | 4918 | 1284 | -5878 KB (54 %) |
| `/foundation/legacy-lineup-lab` | 10782 | 2120 | 4903 | 1280 | -5879 KB (54 %) |
| `/foundation/legacy-lineup-lab-v2` | 10782 | 2120 | 4903 | 1280 | -5879 KB (54 %) |
| `/foundation` | 10781 | 2120 | 4903 | 1280 | -5878 KB (54 %) |
| `/dev-arena` | 2818 | 484 | 1165 | 272 | -1653 KB (58 %) |
| `/login` | 2678 | 445 | 1025 | 233 | -1653 KB (61 %) |
| `/_not-found` | 2676 | 444 | 1023 | 232 | -1653 KB (61 %) |
| `/` | 2676 | 444 | 1023 | 232 | -1653 KB (61 %) |
| `/room/[roomCode]` | 2676 | 444 | 1023 | 232 | -1653 KB (61 %) |

Roh = unkomprimierte JS-Bytes, die eine Seite beim ersten Laden braucht; gzip = so, wie Next sie ausliefert.

### Vorher (Stand `origin/main` c10bc3d9a)

| Seite | First Load JS roh (KB) | gzip (KB) | größte Brocken (roh KB) |
|---|---|---|---|
| /foundation/legacy-resolve-lab | 10806 | 2126 | 9419-f7fcf1110c9fd70b.js 5325, 2996-5061560cd5013a20.js 2124, page-5883d2635ba424ed.js 965 |
| /foundation/transfermarkt-lab | 10796 | 2124 | 9419-f7fcf1110c9fd70b.js 5325, 2996-5061560cd5013a20.js 2124, page-5883d2635ba424ed.js 965 |
| /foundation/legacy-lineup-lab | 10782 | 2120 | 9419-f7fcf1110c9fd70b.js 5325, 2996-5061560cd5013a20.js 2124, page-5883d2635ba424ed.js 965 |
| /foundation/legacy-lineup-lab-v2 | 10782 | 2120 | 9419-f7fcf1110c9fd70b.js 5325, 2996-5061560cd5013a20.js 2124, page-5883d2635ba424ed.js 965 |
| /foundation | 10781 | 2120 | 9419-f7fcf1110c9fd70b.js 5325, 2996-5061560cd5013a20.js 2124, page-5883d2635ba424ed.js 965 |
| /dev-arena | 2818 | 484 | 2996-5061560cd5013a20.js 2124, 1858-e666b48a48dc67d0.js 218, 0937d497-33e2049988b7c22e.js 195 |
| /login | 2678 | 445 | 2996-5061560cd5013a20.js 2124, 1858-e666b48a48dc67d0.js 218, 0937d497-33e2049988b7c22e.js 195 |
| /_not-found | 2676 | 444 | 2996-5061560cd5013a20.js 2124, 1858-e666b48a48dc67d0.js 218, 0937d497-33e2049988b7c22e.js 195 |
| / | 2676 | 444 | 2996-5061560cd5013a20.js 2124, 1858-e666b48a48dc67d0.js 218, 0937d497-33e2049988b7c22e.js 195 |
| /room/[roomCode] | 2676 | 444 | 2996-5061560cd5013a20.js 2124, 1858-e666b48a48dc67d0.js 218, 0937d497-33e2049988b7c22e.js 195 |

### Nachher

| Seite | First Load JS roh (KB) | gzip (KB) | größte Brocken (roh KB) |
|---|---|---|---|
| /foundation/legacy-resolve-lab | 4928 | 1286 | 4786-1a075449122e75c3.js 1098, page-2f209a18770b0160.js 965, 6268-f8fa830c16d91b5b.js 471 |
| /foundation/transfermarkt-lab | 4918 | 1284 | 4786-1a075449122e75c3.js 1098, page-2f209a18770b0160.js 965, 6268-f8fa830c16d91b5b.js 471 |
| /foundation/legacy-lineup-lab | 4903 | 1280 | 4786-1a075449122e75c3.js 1098, page-2f209a18770b0160.js 965, 6268-f8fa830c16d91b5b.js 471 |
| /foundation/legacy-lineup-lab-v2 | 4903 | 1280 | 4786-1a075449122e75c3.js 1098, page-2f209a18770b0160.js 965, 6268-f8fa830c16d91b5b.js 471 |
| /foundation | 4903 | 1280 | 4786-1a075449122e75c3.js 1098, page-2f209a18770b0160.js 965, 6268-f8fa830c16d91b5b.js 471 |
| /dev-arena | 1165 | 272 | 6268-f8fa830c16d91b5b.js 471, 3794-331cc44a47f3f7ef.js 218, 4bd1b696-e356ca5ba0218e27.js 195 |
| /login | 1025 | 233 | 6268-f8fa830c16d91b5b.js 471, 3794-331cc44a47f3f7ef.js 218, 4bd1b696-e356ca5ba0218e27.js 195 |
| /_not-found | 1023 | 232 | 6268-f8fa830c16d91b5b.js 471, 3794-331cc44a47f3f7ef.js 218, 4bd1b696-e356ca5ba0218e27.js 195 |
| / | 1023 | 232 | 6268-f8fa830c16d91b5b.js 471, 3794-331cc44a47f3f7ef.js 218, 4bd1b696-e356ca5ba0218e27.js 195 |
| /room/[roomCode] | 1023 | 232 | 6268-f8fa830c16d91b5b.js 471, 3794-331cc44a47f3f7ef.js 218, 4bd1b696-e356ca5ba0218e27.js 195 |

## Befund (#17)

Zwei Datenblöcke steckten im Browser-Paket:

1. `oly-player-attributes.json` (1,9 MB) in einem Chunk, der **auf jeder Seite** geladen wurde, auch auf `/login`: `mediaAssets.ts` (von rund 70 Client-Dateien importiert) enthielt `hydrateGameStateMedia`, und das zieht die Attributtabelle.
2. `oly-player-stats.json` (6,8 MB Spielerkatalog) im großen Foundation-Chunk (5,3 MB): `discipline-rating-engine.ts` und zwei weitere Client-Module importierten nur `foundationSeedDisciplines` aus `dataAdapter.ts`, und der `dataAdapter` lädt die ganze Spielerliste samt Seed-Daten.

## Änderung

- `lib/data/mediaHydration.ts` (neu): `hydrateGameStateMedia` (Attributtabelle, Import-Reparaturen). Nur `dataAdapter.ts` und `save-repository.ts` brauchen es; beide sind Server-/Seed-Pfad. `mediaAssets.ts` enthält jetzt nur noch Pfad-, URL- und Kürzelfunktionen.
- `lib/data/foundationSeedDisciplines.ts` (neu): die 20 Disziplin-Stammdaten, unverändert aus `dataAdapter.ts` verschoben; `dataAdapter.ts` exportiert sie weiter (Rückwärtsverträglichkeit). Die drei Client-nahen Importeure (`trainings-vorlieben`, `erholungskorridor-simulation`, `discipline-rating-engine`) lesen jetzt direkt aus dem kleinen Modul.
- Verhalten unverändert: gleiche Funktionen, gleiche Werte, Wertung nicht berührt. Die Disziplinliste ist Zeile für Zeile verschoben.
- Im fertigen Paket kommen weder `heightIsEstimate` (Attributtabelle) noch der Spielerkatalog (`Fallen Angel`-Traits) in Client-Chunks vor.

## Restposten (Plan, nicht gebaut)

- `player-portrait-map.json` (0,4 MB, ~420 KB roh; Werte sind alte Mac-Pfade) steckt weiter in `mediaAssets.ts`/Chunk 6268 (471 KB). Der Browser braucht nur, **ob** eine Spieler-Id in der Karte steht (dann `/api/media/player-portrait/<id>`). Idee: ein Skript erzeugt nur die Id-Liste (ca. 100 KB), der Server behält die volle Karte (`attachPlayerPortraitPath`, `/api/media/...`).
- `/foundation` liegt bei etwa 4,9 MB roh: `page-*.js` (FoundationPageClient, 965 KB) und ein gemeinsamer Chunk (1,1 MB). Die Treemap (`ANALYZE=1`) zeigt, was darin steckt; Kandidaten sind die Tab-Seiten, die per `next/dynamic` erst beim Öffnen laden.
- `oly-player-groesse.json` (über `playerSizeData.ts`, Arena-Adapter) wurde nicht gemessen.

## Sichtprüfung (Produktions-Build auf einer Kopie des Live-Spielstands `new-game-1795114260527-nzr0z9`, 1920×1080)

`start-1920.png`, `kader-1920.png`, `transfermarkt-1920.png`, `spieler-1920.png`, `spielerprofil-1920.png`, `einsatzliste-1920.png` in `docs/design/bundle-spielerdaten-06-12/`. Porträts und Werte sichtbar (Kader, Spielerliste, Profil mit zwölf Attributen, Transfermarkt, Einsatzliste), keine defekten Bilder (`naturalWidth == 0`: 0), **keine Konsolenfehler**.
