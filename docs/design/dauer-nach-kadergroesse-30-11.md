# Dauer nach Kadergröße (30.11.)

Chris, 30.11.: Jede Disziplin dauert unabhängig von der Kadergröße k = 2..6 **3 bis 5 Minuten, Ziel um 4, höchstens 5** (das ersetzt die Obergrenze 6),
bei gleicher, natürlicher Abspielgeschwindigkeit: keine Zeitlupe, sondern mehr Inhalt. `ANZEIGE_BREMSE` und `ZEIT_DEHNUNG` sind nicht angefasst.
Ausgangslage: `docs/design/spieldauer-alle-formate-30-11.md` (Dauer wächst fast linear mit k, kleines k viel zu kurz).

## 1. Was gebaut ist

Ein gemeinsamer Mechanismus nach dem Muster `buehneInhalt` (29.11.): `DAUER_BLOECKE[disziplin][k]` im Motor
(`public/mockups/battle-mode.engine.js`), gespiegelt in `lib/resolve/dauer-nach-kadergroesse.ts` (Wächter-Test vergleicht beide). Jeder Block rechnet wie der
bisherige Einzelblock (Ermüdung, Uhr, Mauer block-lokal), gewertet wird die Summe. Das Budget je Attribut bleibt also gleich (Pp wie vorher), und rho
wächst über die Verlässlichkeit. Vor jedem neuen Block hält die Bühne an und zeigt die Zwischenstand-Tafel (bestehende Pause der Bühnenblöcke,
`buehneBlockGrenzen`; nicht gedoppelt, `spielpauseHaelt()` aus #1812 ist die Leertasten-Pause und davon unabhängig).

Die Blockzahl hängt an der **wirklichen** Kadergröße (gesetzte Spieler je Seite in `bauBuehne`), nicht an der Konstante `art.jeSeite`.

| Disziplin | k=2 | k=3 | k=4 | k=5 | k=6 | Block heißt | Sehen |
|---|---|---|---|---|---|---|---|
| Showcase | 11 | 7 | 6 | 5 | 4 | Runde | Runde 2ff.: Führende zuletzt, Jury-Urteil je Runde |
| Speed-Schach | 10 | 7 | 5 | 4 | 3 | Partie | eigene Zugfolge, Uhr 3:00 je Partie, Matchstand am Brett |
| Eiskunstlauf | 9 | 6 | 4 | 3 | 3 | Programm | je Programm Kurzprogramm, dann Kür (Reihenfolge nach Kurz-Zwischenstand) |
| Fechten | 8 | 5 | 4 | 3 | 2 | Runde | Runde 1 auf allen Bahnen, dann Runde 2 (blockweise statt Bahn für Bahn) |
| Tennis | 3 | 2 | 2×8 | 2×7 | 3×4 | Runde | Runde 1 aller Plätze, dann Runde 2; Block gekürzt (Durchgänge je Block), wo eine glatte Zahl über 300 s käme |

`k×n` = Blöcke × Durchgänge je Block (statt 10). Wettessen ist k-unabhängig (alle essen gleichzeitig, 188 s) und bleibt.

**Nicht gebaut (offen):** Breaking (Tag-Team läuft im eigenen Protokoll `stepTagTeam`, Geräte-Eskalation weiterzählen ist eine eigene Mechanik),
I-Spy (eigener `stepSchatzsuche`, andere Hallen brauchen Kulissen-Wahl), TDM (Best of 3 in der Gefechtslogik, Pod-/Takt-Protokoll). Die anderen Disziplinen
liegen schon im Band (Football, Wettessen, Spurt klassisch, HYROX, Staffel-Pod) oder gehören anderen Aufträgen (Climbing, Takeshi, Hockey, Gewichtheben).

## 2. Stempel und Rückweg

- `seasonState.dauerRegel = { seasonId, regel: "alt" | "neu" }`, ein Stempel für alle fünf Disziplinen, gesetzt beim Anlegen eines Spiels und beim
  Saisonwechsel (Lade-Migration `save-repository.ts`, Buchung `legacy-matchday-result-apply-service.ts`, `stempleDauerRegel`). Neues Spiel ab Saison 1,
  laufender Spielstand ab dem nächsten Saisonwechsel, gebuchte Spieltage bleiben.
- Abfrage nur über `dauerRegelFuer(gameState, matchdayId)`. Rückweg `OLY_DAUER_REGEL=alt`, Notbremse `aus-sofort`, nur Server (`deploy/hetzner/docker-compose.yml`,
  `.env.example`, Dockerfile und `oly-image.yml` für den Browser-Build).
- Reist im Kader-Umschlag als `formatByDisciplineId.dauer` (für die fünf Disziplinen und „alle“) zu Host, Chromium-Runner und Node-Motor und steht im
  Eingabe-Hash (`arena-eingabe-hash.ts`, nur diese Disziplinen).
- Ältere Stempel gewinnen: steht für Showcase oder Speed-Schach der Stempel `buehneInhalt` auf „alt“, bleibt es beim Einzelblock.
- Messhebel `window.__arena.dauerBloecke("alt"|"neu"|null)`; `--dauer=alt|neu` in `miss-alle-disziplinen.mjs` und `messe-arena-einfluss.mjs`,
  `--dauer-alt` im Fingerabdruck.
- **Vorgabe ohne Schalter ist „alt“** (`DAUER_REGEL_VORGABE`), solange die Anker offen sind (Abschnitt 6). Mit `OLY_DAUER_REGEL=neu` ist die Regel
  für neue Saisons scharf.

## 3. Dauer vorher und nachher (Sekunden, gebuchtes Format; Sechzigstel × Faktoren, Saaten 1/7/42 identisch, Wand = Playwright-Uhr)

Vorher aus `spieldauer-alle-formate-30-11.md`. Rohdaten: `dauer-nach-kadergroesse-30-11/mess-dauer-neu.json`, Werkzeug `scripts/miss-spieldauer-gebucht.mjs`.

| Disziplin | vorher k=2 / 3 / 4 / 5 / 6 | nachher k=2 / 3 / 4 / 5 / 6 | Wand nachher k=2 / k=6 |
|---|---|---|---|
| Showcase | 66 / 96 / 126 / 156 / 186 | **250 / 228 / 256 / 262 / 250** | 245 / 244 |
| Speed-Schach | 74 / 112 / 148 / 186 / 222 | **262 / 272 / 256 / 252 / 222** | 254 / 221 |
| Eiskunstlauf | 28 / 42 / 56 / 70 / 84 | **284 / 272 / 236 / 218 / 260** | 283 / 259 |
| Fechten | 32 / 48 / 64 / 82 / 98 | **294 / 262 / 274 / 252 / 200** | 292 / 198 |
| Tennis | 60 / 90 / 120 / 152 / 182 | **200 / 190 / 202 / 220 / 236** | 198 / 235 |

Alle 25 Zellen liegen in 180 bis 300 s (190 bis 294). Das Ziel „nah an 240“ ist bei Fechten k=2 (294) und Tennis k=3 (190) am Rand; die Blockgröße lässt
dort keine glattere Zahl zu, ohne den anderen Rand zu reißen.

## 4. Rangtreue je Spiel (Median Kader-Familie, 24 Spiele, `OLY_FORM_MODUS=echt`, `--node --je-seite=k`)

Mehr Blöcke heben rho wie erwartet. alt = Stand vor dem 30.11. (Showcase und Speed-Schach alt = drei Blöcke), neu = diese Regel. Schranke 0,75, Ziel > 0,80.

| Disziplin | k=2 alt → neu | k=3 | k=4 | k=5 | k=6 |
|---|---|---|---|---|---|
| Showcase | 0,817 → **0,900** | 0,821 → **0,900** | 0,873 → **0,934** | 0,898 → **0,940** | 0,881 → **0,905** |
| Speed-Schach | 0,967 → **0,983** | 0,960 → **0,967** | 0,937 → **0,953** | 0,947 → **0,945** | 0,949 → **0,949** |
| Eiskunstlauf | 0,925 → **0,975** | 0,921 → **0,967** | 0,924 → **0,962** | 0,929 → **0,942** | 0,926 → **0,944** |
| Fechten | 0,867 → **0,950** | 0,862 → **0,921** | 0,866 → **0,929** | 0,852 → **0,905** | 0,870 → **0,917** |
| Tennis | 0,956 → **0,950** | 0,926 → **0,933** | 0,875 → **0,913** | 0,894 → **0,888** | 0,861 → **0,887** |

Alle 25 Werte ≥ 0,887. Die zwei Zellen mit Rückgang (Speed-Schach k=5 −0,002, Tennis k=2/k=5 −0,006) liegen weit unter der Kader-Spannweite (0,04 bis 0,12).

## 5. Pp-Abweichung zur Matrix (`messe-arena-einfluss.mjs <d> 6 --node`, Ziel ≤ 25, angestrebt < 15)

| Disziplin | alt | neu, Saatstamm A | neu, Saatstamm B (`--saat-versatz=10000000`) |
|---|---|---|---|
| Showcase | 12,4 | 10,8 | 12,3 |
| Speed-Schach | 11,9 | 11,9 | 11,7 |
| Eiskunstlauf | 17,7 | 10,4 | 9,9 |
| Fechten | 14,2 | 11,9 | 13,0 |
| Tennis | 14,7 | 11,7 | 8,4 |

Alle unter 15, nirgends schlechter als vorher. Einschränkung: der Einflusslauf liest `--je-seite` bei Bühnen offenbar nicht (die k=2-Läufe sind zahlengleich zu k=6);
die Pp stehen deshalb für den Standard (k=6 mit der Blockzahl aus der Tabelle). Da jeder Block dasselbe Rezept rechnet, ist für kleines k keine andere Verteilung zu erwarten.

## 6. Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`

| | Wert |
|---|---|
| GESAMT vorher (`--dauer-alt`, = main) | `14f05085891d` (93 Einträge) |
| **GESAMT nachher** | **`11d3f4334011`** (93 Einträge) |
| `DAUER-ALT` (30 Zeilen, außerhalb von GESAMT) | `b387ed1c799b` |
| übrige Schutzsummen (Climbing, Battlefield, Hockey, Basketball, Breaking, EIN-MASS-ALT, WERTUNGSMODUS-*, TDM, Mini-DM, Zeitfahren, Takeshi, BUEHNE-INHALT-ALT) | unverändert |

Bewegt sind nur `spiele showcase|eiskunstlauf|tennis|fechten` und `spieleBuehneDuell fechten|tennis`. Speed-Schach bleibt bei k=6 gleich (drei Partien).
`EIN-MASS-ALT`, `WERTUNGSMODUS-ANDERS` und `-HEUTE` rechnen im Fingerabdruck mit `dauerBloecke("alt")` und behalten ihre Werte.

**Offen (bewusst nicht erledigt):** Die PP-Referenz (`<d>-pps-referenz.json`, je Feldgröße), die C2-Anker (`pp-skala-kalibrierung.json`) und die E1-Anker
(`ergebnis-skala-kalibrierung.json`) kennen die neuen Blockzahlen nicht. Die Roh-Summe eines Spiels wächst ungefähr linear mit der Blockzahl (Median ×b/3 bei Showcase,
×b sonst). Rezept: je Feldgröße die Quantile mit b(k)/b(Referenz) skalieren und als Variante `dauerAlt` neben der bisherigen führen (Muster `inhaltAlt` in
`lib/resolve/buehne-inhalt.ts`, `ladeReferenzAltWennDa`, `ergebnis-skala.ts`), dann `ziehe-buehne-pps-referenz.ts` gegen einen echten Saisonlauf prüfen.
Bis dahin ist `OLY_DAUER_REGEL=neu` nicht zu setzen: PP und Ergebnisskala wären für diese fünf Disziplinen verschoben.

## 7. Abgleich im Spiel (Motor-Seite `public/mockups/battle-mode.html`, Bilder unter `docs/design/dauer-nach-kadergroesse-30-11/`)

Aufnahmen mit `scripts/screenshot-buehne-mehr-inhalt.mjs <ordner> <präfix> <disziplin> --k=2` bei 1920×1080 (Showcase k=4 zusätzlich bei 2560×1440): Block 1, Zwischenstand-Tafel
(`*-wechsel-0/1.jpg`), Beginn des nächsten Blocks, Endstand (`*-ende.jpg`, Showcase, Eiskunstlauf, Fechten, Speed-Schach, Tennis). Selbst angesehen:

| Punkt | Befund |
|---|---|
| Tafel „Zwischenstand nach Runde 1 von 11“ (Showcase k=2), „nach Programm 1 von 9“ (Eiskunstlauf), „Runde 1 von 8“ (Fechten), „Runde 1 von 3“ (Tennis), „Brett 1 · nach Partie 1 von 10“ (Speed-Schach) | drin, Stand und „Gleich: …“ stimmen mit dem Ticker überein |
| Kopfzeile „11 Runden à 5“, „9 Programme à 12“ | drin (Fechten und Tennis zeigen darunter noch den alten Fußtext „3 Perioden zu je 3 Gängen“ bzw. „30 Ballwechsel je Platz“: angepasst fehlt, kosmetisch) |
| Überlappung der Tafel mit der Szene | **offen:** bei Tennis liegt die Karte über den Spielern, bei Eiskunstlauf über dem „Patzer“-Banner (Karte sitzt für diese Bühnen bei 56 % der Höhe). Kein Textverlust, aber nicht schön |
| Abgleich in der echten App (Next-Dev-Server auf Spielstand-Kopie) | **nicht gemacht**; Bilder kommen von der Motor-Seite, die dieselbe Engine zeigt |

## 8. Werkzeuge und Tests

- `tests/dauer-nach-kadergroesse-30-11.test.ts`: Tabelle Motor = TS, Stempel (neues Spiel, laufende Saison, Saisonwechsel, Schalter, Notbremse), Umschlag, alle Blöcke gespielt mit Pause, Rückweg „alt“.
- Angepasst: `buehne-inhalt-29-11`, `wertung-ein-mass`, `wertungsmodus-team-solo` (Dauer „alt“ für die Altstand-Prüfungen, Umschlag per `toMatchObject`).
- `scripts/miss-spieldauer-gebucht.mjs` (aus `claude/spieldauer-alle-formate-30-11`) liegt jetzt im Repo.
