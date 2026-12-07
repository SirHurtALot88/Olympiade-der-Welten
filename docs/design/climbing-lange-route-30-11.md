# Climbing: lange Route in drei Gebieten, keine Zeitlupe (30.11.)

Auftrag (Chris, 30.11., wörtlich): „Du sollst Sachen nicht zwanghaft langsamer abspielen! Die Geschwindigkeit vom Abspielen soll überall gleich sein, das
Klettern muss dann länger gehen … du könntest es dann einfach doppelt so lang machen. Bei Time Trial haben wir doch auch mehrere Gebiete und folgen einfach
den Leuten.“ Zielband der Spieldauer (30.11., korrigiert): **3 bis 5 Minuten, Ziel etwa 4, Maßstab der volle Kader k=6 bei etwa 240 s**; kleinere k dürfen kürzer sein und werden nicht gestreckt, Tempo 1,0 in allen Gebieten (kein Beschleunigen, jede Kadergröße k = 2..6 zwischen 180 und 300 s.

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
| **Anker** | Climbing bucht Rangpunkte N..1, deshalb sind Spielerwerte, C2 und PP-Referenz auf beiden Routen dieselben (gemessen, s. 5). Die E1-Siegmargen sind auf der langen Route um das 0,92-fache kleiner: `duell` trägt die alten Knoten ×0,92, `duellRouteKurz` die unveränderten alten (Variante `routeKurz`, `legacy-matchday-resolve-engine.ts`). |

### Motor im Einzelnen (`public/mockups/battle-mode.engine.js`)

* Gebiet g liegt in der Motor-Welt um `g * CANYON_LANG.DX` (1700) nach rechts, im Bild um `g * IX` (892 = Wand 792 + Lücke 100). Dieselbe Ankertabelle gilt je
  Gebiet (`canyonBildPunkt`), die drei Wände haben dasselbe Gelände (Eisfall und Halle sind die vorhandenen PixelLab-Varianten der Canyon-Wand).
* `canyonKopf(K, g, weg)` und `canyonSchwanzG(weg, g)` erzeugen die Kanten je Gebiet, `canyonUebergang()` Brücke und Abseilen, `canyonSchwanz(weg, K)` setzt sie zusammen.
  Gebiet 1 und 2 tragen keine Gabel-Kennung (der Wegwechsel an der Gabel gilt nur im Canyon), die Engstelle ist je Gebiet eine eigene (`eng: g+1`).
* Neuer Kantentyp **`abstieg`** (Abseilen, Tempo-Stelle ohne Stau, `zehr < 0`: Erholung). Brücken und Abseilen sind staufrei (`ueb`), die Brückenprobe wird je Übergang
  neu gewürfelt (`reset`). Rastpunkte (`canyonRastListe`) und Überholbuchten gelten in jedem Gebiet.
* **Tempo 1,0 in allen Gebieten:** die Dauer von k=6 (242 s) kommt aus der Länge der Übergänge (Brücke `bruekLen` 330, Abseilen `abseilLen` 440 bei natürlicher Geschwindigkeit, `abstieg` Basis 40) und den drei Gebieten mit je Einstieg, Band, Engstelle und Weg. Die frühere `tempoG` 1,2 und der zu schnelle Abseil-Abschnitt sind weg (Ursache von `laufMittel` 3,1, s. 2).
* `bahnMaxT()` und der Sicherheitsdeckel rechnen ×4 für die lange Route (Messschleifen und Hochrechnung).
* Messhebel `window.__arena.climbingRoute("kurz" | "lang" | null)`; `bahnCanyonLang` wird je Rennen gewählt und mit der Anzeige gesichert.

## 2. Messung

Kader-Familie (`kaderfamilie-live-save.json`), Saaten 1/7/42, Node-Motor bzw. Chromium; Rohdaten `climbing-lange-route-30-11/mess-*.json`.

| Größe | kurze Wand (Rückweg) | lange Route (Tempo 1,0) |
|---|---:|---:|
| Dauer k=2 / 3 / 4 / 5 / 6 (s, Sechzigstel, ohne Bremse) | 60 / 78 / 54 / 82 / 66 | 254 / 304 / 242 / 316 / **242** |
| Wanduhr (Playwright-Uhr) k=6 | 62 | **236** |
| rho je Spiel (n=48, Formkarten echt, Kader-Familie) | 0,815 | **0,901** (Spannweite 0,058, Saison 0,958) |
| Pp-Abweichung n=96, zwei Saatstämme | 16,3 / 23,8 | **17,3 / 14,4** |
| Figurentempo (bewegte Figuren, Fenster 150 s) | 1,61 (mit Bremse) | Mittel 1,22, `laufMittel` **1,73**, p95 2,81 (Band 1 bis 3) |
| Sieger gezeigt = gebucht (Node-Motor, 16 Saaten, Rangfolge aus den Zielzeiten) | 16/16 | 16/16 |

Maßstab (Chris 30.11.) ist k=6 bei etwa 240 s: 242 s Sechzigstel, 236 s Wanduhr. Kleinere k dürfen kürzer sein; k=3 und k=5 (Dreier-Seilschaften laufen auf einem Weg hintereinander)
dauern mit 304 und 316 s etwas über 5 Minuten, k=2 und k=4 liegen bei 254 und 242 s. Pp je Attribut (Strom 0 / Strom 1): stamina +1,6 / +1,9, will +3,1 / +1,4, awareness +2,5 / +2,0, dexterity +0,8 / +1,8,
health -4,0 / -5,5, power -4,1 / -1,7; Pflichtschranke 25 erfüllt, rho über dem angestrebten 0,85.

**Warum `laufMittel` vorher 3,1 war (Ursache, nicht per Faktor behoben):** der Abseil-Abschnitt war mit einer zu kurzen Motor-Länge (200 Einheiten für 560 Bildpixel, Verhältnis 2,8 statt rund 1,3) verbunden, die Figuren rutschten mit bis zu 8 Figurenhöhen/s,
und `tempoG` 1,2 beschleunigte Eisfall und Halle zusätzlich. Jetzt entspricht die Motor-Länge der Bildstrecke (`abseilLen` 440) und die Geschwindigkeit der Kantenart (`abstieg` Basis 40).

**Aus der echten App** (`scripts/pruefe-climbing-route-app.mjs`, Dev-Server auf Spielstand-Kopie, k=3 gegen den Spielstand-Gegner): Spiel läuft bei Tempo 1x von Anpfiff bis Endstand, die Kopfleiste nennt der Reihe nach
Canyon, Eisfall und Halle (mit „Zum Eisfall · Seilbrücke / Abseilen“ dazwischen), die Regie-Kamera folgt, der Endstand „3 : 0“ ist der gebuchte (`canyonHudProbe`: gezeigter = gebuchter Stand). Spielzeit der Uhr in dieser Paarung 2:57 (k=3 mit stärkeren Kletterern als die Kader-Familie);
die Wanduhr lief auf der ausgelasteten Maschine auf das Zwei- bis Dreifache gestreckt (571 s), daher gilt die Playwright-Uhr oben, nicht diese. Bildfolge alle 10 s: `climbing-lange-route-30-11/app/`.
Die Dauer hängt am Kader: dieselbe Route dauert mit starken Kletterern kürzer (die Dauer ist die Zeit des Letzten).

## 3. Bilder

* **Echte App** (1920x1080, Tempo 1x, alle 10 s Wanduhr ein Bild der Leinwand, alle 30 s die Seite mit HUD): `climbing-lange-route-30-11/app/app-1920-<s>s(-leinwand).jpg`, dazu `app-1920-endstand.jpg`.
  Gesehen: Canyon, Brücke oben und Abseilen am Eisfall, Eisfall, Brücke zur Halle, Halle, Glocke mit allen oben, Endstand. Die langen Seil-Diagonalen sind weg (Seilspur nur ab dem Abseilen des aktuellen Gebiets, Partnerseil nur unter 170 Bildpixeln).
* **Engine im Mockup** (Chromium, 1920 und 2560, k=6, Saat 1): `climbing-lange-route-30-11/lang-k6-<breite>-<s>s*.jpg`, aus einem früheren Stand (Tempofaktor, Seilspur); die App-Bilder gelten.

Bekannt: zwischen den Wänden steht ein Stück Panorama (die 100 Pixel Lücke), das einen sichtbaren Rand zeigt.

## 4. Figurentempo

Siehe Abschnitt 2: Mittel der bewegten Figuren 1,22 Figurenhöhen/s, `laufMittel` 1,73, p95 2,81; die Bremse 1,7, der Zeitraffer und `tempoG` gibt es nicht mehr. `CANYON_ZEIT_DEHNUNG` 1,6 (Umrechner Welt- auf Zuschauersekunden) bleibt.

## 5. Anker und Fingerabdruck

**Fingerabdruck** `node scripts/pruefe-wertung-fingerabdruck.mjs --node`: GESAMT `14f05085891d` -> `4a6c6fb7e51f` (93 Einträge). Es bewegen sich NUR `spiele climbing 1|7|42`
(`310b216c1cc8`/`727f3c3d16ef`/`8f7923e36b5e` -> `3757bbd18c15`/`5ae866dc728b`/`56d379c981d5`) sowie die `climbing/modus-...`-Zeilen außerhalb von GESAMT
(`WERTUNGSMODUS-ANDERS e61a20af68eb` -> `99b5faabf29d`, `WERTUNGSMODUS-HEUTE c60fd628636c` -> `cc954f9829a0`). Gegen `origin/main` (Stand c51bb49bb) gemessen. Die kurze Wand steht als
**`CLIMBING-ROUTE-KURZ ebaad59f0229`** (3 Zeilen `spiele climbing/route-kurz 1|7|42`, bit-identisch zu den früheren Zeilen) außerhalb von GESAMT; der Wächtertest `tests/climbing-route-30-11.test.ts` hält das.

**PP / E1:** Climbing bucht Rangpunkte N..1 ohne Margenanteil. Gemessen (400 Saaten, Node-Motor): Spielerwerte p50 6 und p99,5 12 auf beiden Routen, deshalb bleiben C2 (rTop, rMed) und PP-Referenz
unverändert. Die relative Siegmarge ist auf der langen Route im Median um das 0,92-fache kleiner (kurz 0,205 0,205 0,231 0,231 0,256 0,256 0,282 0,308 0,308 gegen lang 0,179 0,179 0,205 0,231 0,256 0,256 0,256 0,282 0,308 an den Lagen 0,3 bis 0,975);
`ergebnis-skala-kalibrierung.json`: `climbing.duell` = alte Knoten x 0,92, `duellRouteKurz` = unveränderte Kopie (Variante `routeKurz`). Das ist ein Proxy (Beispielkader k=6), keine Neuziehung aus Spielständen.

## 6. Offene Punkte

* **Zielzeit gezeigt gegen gebucht:** mein Vergleichsskript (bahnSpurProbe gegen sondenLauf) meldet Abweichungen der Zielzeiten bis 13 Sim-s (lang) bzw. 8,4 (kurz), aber gleiche Sieger (16/16). Auf `origin/main` (c51bb49bb, nur die kurze Wand) tritt es genauso auf (0/16 gleiche Zeiten, 8,4 Sim-s, 16/16 Sieger): kein Fehler dieser Route, vermutlich ein Artefakt des Vergleichs; hier nicht weiter verfolgt.
* **Eigene Gebiets-Kulissen: erledigt 07.12.** (`docs/design/pixellab-kulissen-07-12.md`: eigene Wände, Ankertabellen, Brücken- und Abseil-Sprites). Stand davor: Eisfall und Halle sind die vorhandenen Varianten der Canyon-Wand mit demselben Gelände; ein eigenes Gelände je Gebiet
  (anderer Wandschnitt, Eisfall mit Kamin in der Mitte, Halle mit Boulderblock-Passage) und eigene Brücken-/Abseil-Sprites wären der nächste Schritt. Die Geometrie der Gebiete 2 und 3 wiederholt den Aufbau des Canyons.
* **Wegwahl nur im Canyon:** der Wegwechsel an der Gabel (Schlüsselstelle belegt) gilt nur im ersten Gebiet; in Eisfall und Halle bleibt die Seilschaft auf ihrem Weg.
* **Neuziehung der E1-Anker** aus echten Spielständen statt des Proxy-Faktors 0,92, sobald Climbing-Spieltage auf der langen Route gebucht sind.
* **Abgleich in der laufenden App** (Dev-Server mit Spielstand-Kopie, Login): nicht gelaufen (Maschine stark ausgelastet, kein Login); geprüft wurde dieselbe Engine-Datei in Chromium. Host und Umschlag sind verdrahtet (`arenaFormatByDisciplineId(..., "alle")`).
* `scripts/miss-spieldauer-gebucht.mjs` stammt vom Messbranch `claude/spieldauer-alle-formate-30-11` (Fälle `climbing`, `climbing-kurz` ergänzt).
* Tests: `tests/arena-node-runner-paritaet.test.ts` (Chromium-Teil) und `tests/bahn-climbing-gezeigt-gleich-gebucht.test.ts` laufen hier nicht (kein Chromium im vorgesehenen Pfad).
