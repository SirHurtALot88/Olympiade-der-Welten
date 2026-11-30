# Climbing: lange Route in drei Gebieten, keine Zeitlupe (30.11.)

Auftrag (Chris, 30.11., wörtlich): „Du sollst Sachen nicht zwanghaft langsamer abspielen! Die Geschwindigkeit vom Abspielen soll überall gleich sein, das
Klettern muss dann länger gehen … du könntest es dann einfach doppelt so lang machen. Bei Time Trial haben wir doch auch mehrere Gebiete und folgen einfach
den Leuten.“ Zielband der Spieldauer (neu am 30.11.): **3 bis 5 Minuten, Ziel etwa 4**, jede Kadergröße k = 2..6 zwischen 180 und 300 s.

Messbefund davor (`docs/design/spieldauer-alle-formate-30-11.md`): die Canyon-Wand dauert ohne Bremse nur 54 bis 82 s (mit der verbotenen Zeitlupe 1,7
und dem Raffer ×3 nach dem ersten Ziel: 88 s Sechzigstel, 35 bis 48 s Wanduhr). Eine doppelt so lange Route reicht nur bis 108 bis 164 s.

## 1. Was gebaut ist

| Teil | Stand |
|---|---|
| **Zeitlupe raus** | `climbing:1.7` aus `ANZEIGE_BREMSE` entfernt; der Raffer ×3 nach dem ersten Ziel (`bahnRestRaffer`) ist aus, man sieht allen bis oben zu. `CANYON_ZEIT_DEHNUNG` bleibt 1,6 (Umrechner Welt-Sekunden -> Zuschauer, Figurentempo im Band, s. 4). |
| **Route ×4 in drei Gebieten** | Canyon (die bisherige Wand), **Eisfall**, **Halle**. Zwischen den Gebieten: eine **Seilbrücke** oben über die Lücke (Gleichgewichtsprobe), dann **Abseilen** an der linken Kante des nächsten Gebiets (erholt die Puste), dann der Anlauf zur eigenen Linie. Jedes Gebiet hat Einstieg (Wand oder Kamin), Band mit Rastpunkten und Überholbuchten, Engstelle, Gabelung in drei Wege (Kraft / Technik / Ausdauer) und Grat. Die Seilschaft bleibt auf ihrem Weg. Die Glocke hängt am Grat der Halle. |
| **Kamera** | folgt der Spitze (Regie: nur wer nahe beim Führenden ist, Zoom mindestens 1,0), Totale zeigt alle drei Gebiete, Folgen wie bisher; das Routen-Inset zeigt die drei Wände mit allen Wegen. |
| **Stempel** | `seasonState.climbingRoute = { seasonId, regel: "lang" \| "kurz" }`, `lib/resolve/climbing-route.ts` (Muster `takeshi-kurs.ts`). Neues Spiel ab Saison 1 „lang“, ein laufender Spielstand ab dem nächsten Saisonwechsel, gebuchte Spieltage einer begonnenen Saison behalten ihre Route (Stempel gilt je Saison). Rückweg `OLY_CLIMBING_ROUTE=kurz`, Notbremse `aus-sofort` (compose, Dockerfile, `oly-image.yml`, `.env.example`; nur Server bzw. Build-Arg wie bei den anderen Stempeln). |
| **Gezeigt = gebucht** | die Route reist im Kader-Umschlag (`formatByDisciplineId.climbingRoute`) zu Host, Chromium-Runner und Node-Motor und steht im Eingabe-Hash des Vorlaufs (`arena-eingabe-hash.ts`); Lade-Migration und Buchung stempeln (`save-repository.ts`, `legacy-matchday-result-apply-service.ts`); `pruefe-saisonwechsel-stempel.ts` kennt die Zeile. |
| **Anker** | Climbing bucht Rangpunkte N..1, deshalb sind Spielerwerte, C2 und PP-Referenz auf beiden Routen dieselben (gemessen, s. 5). Die E1-Siegmargen sind auf der langen Route um das 1,09-fache größer: `duell` trägt die alten Knoten ×1,09, `duellRouteKurz` die unveränderten alten (Variante `routeKurz`, `legacy-matchday-resolve-engine.ts`). |

### Motor im Einzelnen (`public/mockups/battle-mode.engine.js`)

* Gebiet g liegt in der Motor-Welt um `g * CANYON_LANG.DX` (1700) nach rechts, im Bild um `g * IX` (892 = Wand 792 + Lücke 100). Dieselbe Ankertabelle gilt je
  Gebiet (`canyonBildPunkt`), die drei Wände haben dasselbe Gelände (Eisfall und Halle sind die vorhandenen PixelLab-Varianten der Canyon-Wand).
* `canyonKopf(K, g, weg)` und `canyonSchwanzG(weg, g)` erzeugen die Kanten je Gebiet, `canyonUebergang()` Brücke und Abseilen, `canyonSchwanz(weg, K)` setzt sie zusammen.
  Gebiet 1 und 2 tragen keine Gabel-Kennung (der Wegwechsel an der Gabel gilt nur im Canyon), die Engstelle ist je Gebiet eine eigene (`eng: g+1`).
* Neuer Kantentyp **`abstieg`** (Abseilen, Tempo-Stelle ohne Stau, `zehr < 0`: Erholung). Brücken und Abseilen sind staufrei (`ueb`), die Brückenprobe wird je Übergang
  neu gewürfelt (`reset`). Rastpunkte (`canyonRastListe`) und Überholbuchten gelten in jedem Gebiet.
* `tempoG` 1,2: Kanten der Gebiete 2 und 3 laufen 20 % schneller (Gelände und Seilschaften sind eingespielt, und der Mittelwert kommt so auf 4 Minuten).
* `bahnMaxT()` und der Sicherheitsdeckel rechnen ×4 für die lange Route (Messschleifen und Hochrechnung).
* Messhebel `window.__arena.climbingRoute("kurz" | "lang" | null)`; `bahnCanyonLang` wird je Rennen gewählt und mit der Anzeige gesichert.

## 2. Messung

Kader-Familie (`kaderfamilie-live-save.json`), Saaten 1/7/42, Node-Motor bzw. Chromium; Rohdaten `climbing-lange-route-30-11/mess-*.json`.

| Größe | kurze Wand (Rückweg) | lange Route |
|---|---:|---:|
| Dauer k=2 / 3 / 4 / 5 / 6 (s, Sechzigstel, ohne Bremse) | 60 / 78 / 54 / 82 / 66 | **218 / 258 / 210 / 268 / 214** |
| Wanduhr (Playwright-Uhr) k=2 / k=6 | 56 / 62 | **212 / 205** |
| Mittel über k | 68 | **234** (Band 180 bis 300, Ziel 240: alle fünf im Band) |
| rho je Spiel (n=48, Formkarten echt, Kader-Familie) | 0,815 | **0,894** (Spannweite 0,084, Saison 0,944) |
| Pp-Abweichung n=96, zwei Saatstämme | 16,3 / 23,8 | **12,4 / 15,0** |
| Sieger gezeigt = gebucht (16 Saaten, Rangfolge aus den Zielzeiten) | 16/16 | 16/16 |

Pp je Attribut (Strom 0 / Strom 1, Differenz zur Matrix): stamina +0,7 / +1,7, determination -0,2 / -1,5, dexterity +2,6 / +3,0, speed +0,9 / +0,5, awareness +1,7 / +2,3,
will +0,3 / -0,1, power -1,3 / -0,9, health -4,7 / -5,0. Pflichtschranke 25 und angestrebtes Optimum 15 sind erfüllt; rho liegt über dem Ziel 0,85.
Mehr Gebiete mitteln Tagesform, Fehlgriffe und Stürze aus; die Mechanik je Gebiet ist die kalibrierte des Canyons. Verlauf je Kletterer (Sim-s, Beispielkader): Canyon-Grat bei
rund 20, Abseilen ins zweite Gebiet bei 31, ins dritte bei 59 bis 68, Glocke bei 85 bis 110; k=3 und k=5 dauern länger, weil dort Dreier-Seilschaften auf einem Weg hintereinander laufen.

## 3. Bilder (echte Engine, Leinwand je Zeitpunkt, k = 6, Saat 1)

Die echte Engine-Datei (`battle-mode.engine.js`, Chromium, 1920x1080 und 2560x1440) mit `scripts/screenshot-climbing-lange-route.mjs`. Je Zeitpunkt zwei Dateien:
`lang-k6-<breite>-<s>s.jpg` (Seite mit HUD, Kopfleiste zeigt Gebiet und Phase, etwa „Halle · Quergang am Band“) und `…-leinwand.jpg` (die Leinwand allein, Welt und Kamera).
Gesehen und beurteilt: **Anfang** (001 s), **Canyon** (012 bis 026 s), **Seilbrücke und Abseilen** (026 bis 046 s: Brücke oben, Strickleiter links am Eisfall), **Eisfall**
(046 bis 100 s), **Halle** (100 bis 150 s), **Ziel** (175 bis 214 s: alle zwölf stehen am Grat der Halle bei der Glocke, 214 s = Rennende). Die Kamera folgt der Spitze und danach den Letzten;
das Routen-Inset unten rechts zeigt die drei Wände mit Wegen und Kamerarahmen. Korrekturen aus der Sichtung: Seilspur nur ab dem Fuß des aktuellen Gebiets (vorher Diagonale quer durchs Bild),
Seil zwischen Seilschaftspartnern nur unter 340 px (Partner in verschiedenen Gebieten).
Hinweis: der Mockup `battle-mode.html` zeigt die Leinwand mit fester Größe 1240x470; in der App füllt sie das Fenster, Gebietsgrenzen und Inset skalieren mit.

## 4. Figurentempo

`scripts/miss-tempo-je-disziplin.mjs climbing --fenster=150`: bewegte Figuren im Mittel **2,25 Figurenhöhen/s** (Median 1,5, p95 6,05, Abseilen am oberen Rand), `laufMittel` 3,1
(das Band 1 bis 3 wird knapp überschritten; vorher mit Bremse 1,61). Die Gebiete 2 und 3 laufen mit `tempoG` 1,2. `CANYON_ZEIT_DEHNUNG` 1,6 bleibt: die Figurenbewegung ist natürlich, keine Zeitlupe.
Mit Tempo 2x/4x läuft die Route wie jede andere Bahn schneller.

## 5. Anker und Fingerabdruck

**Fingerabdruck** `node scripts/pruefe-wertung-fingerabdruck.mjs --node`: GESAMT `14f05085891d` -> `112e24640cf2` (93 Einträge). Es bewegen sich NUR `spiele climbing 1|7|42`
(`310b216c1cc8`/`727f3c3d16ef`/`8f7923e36b5e` -> `abcc98fe2cd5`/`26b60787d351`/`d2786dfe8790`) sowie die `climbing/modus-...`-Zeilen außerhalb von GESAMT
(`WERTUNGSMODUS-ANDERS e61a20af68eb` -> `26933cad807a`, `WERTUNGSMODUS-HEUTE c60fd628636c` -> `e8cb9770da46`). Gegen `origin/main` (Stand c51bb49bb) gemessen. Die kurze Wand steht als
**`CLIMBING-ROUTE-KURZ ebaad59f0229`** (3 Zeilen `spiele climbing/route-kurz 1|7|42`, bit-identisch zu den früheren Zeilen) außerhalb von GESAMT; der Wächtertest `tests/climbing-route-30-11.test.ts` hält das.

**PP / E1:** Climbing bucht Rangpunkte N..1 ohne Margenanteil. Gemessen (500 Saaten, Node-Motor): Spielerwerte p50 6 und p99,5 12 auf beiden Routen, deshalb bleiben C2 (rTop, rMed) und PP-Referenz
unverändert. Die relative Siegmarge ist auf der langen Route im Median um das 1,09-fache größer (kurz 0,205 0,205 0,205 0,231 0,256 0,256 0,282 0,308 0,308 gegen lang 0,205 0,231 0,231 0,256 0,256 0,282 0,308 0,333 0,333 an den Lagen 0,3 bis 0,975);
`ergebnis-skala-kalibrierung.json`: `climbing.duell` = alte Knoten x 1,09, `duellRouteKurz` = unveränderte Kopie (Variante `routeKurz`). Das ist ein Proxy (Beispielkader k=6), keine Neuziehung aus Spielständen.

## 6. Offene Punkte

* **Eigene Gebiets-Kulissen** (nur Wunsch, keine Bestellung, PixelLab-Guthaben abgelaufen): Eisfall und Halle sind die vorhandenen Varianten der Canyon-Wand mit demselben Gelände; ein eigenes Gelände je Gebiet
  (anderer Wandschnitt, Eisfall mit Kamin in der Mitte, Halle mit Boulderblock-Passage) und eigene Brücken-/Abseil-Sprites wären der nächste Schritt. Die Geometrie der Gebiete 2 und 3 wiederholt den Aufbau des Canyons.
* **Wegwahl nur im Canyon:** der Wegwechsel an der Gabel (Schlüsselstelle belegt) gilt nur im ersten Gebiet; in Eisfall und Halle bleibt die Seilschaft auf ihrem Weg.
* **Figurentempo** `laufMittel` 3,1 knapp über dem Band; bei Bedarf `tempoG` senken und dafür die Route verlängern.
* **Neuziehung der E1-Anker** aus echten Spielständen statt des Proxy-Faktors 1,09, sobald Climbing-Spieltage auf der langen Route gebucht sind.
* **Abgleich in der laufenden App** (Dev-Server mit Spielstand-Kopie, Login): nicht gelaufen (Maschine stark ausgelastet, kein Login); geprüft wurde dieselbe Engine-Datei in Chromium. Host und Umschlag sind verdrahtet (`arenaFormatByDisciplineId(..., "alle")`).
* `scripts/miss-spieldauer-gebucht.mjs` stammt vom Messbranch `claude/spieldauer-alle-formate-30-11` (Fälle `climbing`, `climbing-kurz` ergänzt).
* Tests: `tests/arena-node-runner-paritaet.test.ts` (Chromium-Teil) und `tests/bahn-climbing-gezeigt-gleich-gebucht.test.ts` laufen hier nicht (kein Chromium im vorgesehenen Pfad).
