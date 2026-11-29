# Zeitfahren länger, Fahrer einzeln im Bild (28.11.)

Chris, 27.11., wörtlich: „beim time trial könnten die strecken noch was länger werden und die zeitabstände wo die spieler starten
damit man mehr fokus auf einzelne hat“ und „wir wollen ja ein ganzes spielerlebnis drumherum bauen — TT ist schon eins der besseren
aber da geht noch mehr! es muss auch klarer werden wer gerade gut performt und wer nicht“.

## 1. Was sich ändert

| | alt (bis 28.11.) | lang (neu) |
|---|---|---|
| Streckenlänge | 1 | **1,4** (dasselbe Höhenprofil, jede Zone mitgestreckt) |
| Startabstand (Sim-s) | 0,8 | **2,6** |
| Anzeige-Bremse | Raffer 0,7 (#1785) | **keine** (Faktor 1) |
| Rennende, echte Kader (Median, Sim-s) | 19,0 | 42,6 |
| Anzeige bei Tempo 1× | 83 s (mit Raffer 58 s) | **186 s** (Beispielkader der Motor-Seite 202 s) |
| Fahrende im Kamera-Ausschnitt | 83 % der Zeit 4 und mehr | 1: 21 %, 2: 50 %, 3: 23 %, 4+: 6 % |

- **Kein Raffer mehr.** PR #1785 hatte das Zeitfahren auf 72 s gerafft (`ANZEIGE_BREMSE["time-trial"] = 0,7`). Das lief Chris' Wunsch
  entgegen und ist zurückgenommen. Das Zeitfahren hat keinen Faktor unter 1 mehr (Wächter im Test, Tempo-Doku nachgetragen).
- **Mechanik je Meter wie vorher.** Damit rho und Pp gleich bleiben, rechnet der Motor auf der langen Strecke in Strecke statt in
  Rennsekunden: Der Antritt trägt dieselbe Wegstrecke (3,2 s × 1,4), Puste-Verbrauch und -Erholung je Sekunde sind durch 1,4
  geteilt. Die Zeiten werden um genau den Faktor länger (12,6 statt 9,0 s usw.), die Punkte (Rang + relative Marge) bleiben.
- **Ausschnitt in Metern gleich.** Die Folgekamera zeigt denselben Bildausschnitt in Metern wie vorher (Ausschnitt / 1,4, Zoom × 1,4),
  Hügel wachsen nur mit dem Bildzoom. Figuren, Hügel und Tempo in Pixeln sind wie vor #1785 (Lauf 1,76 Figurenhöhen/s, Band 1–3).
  Bäume, Leitpfosten, Mittellinie, Curbs und Abfahrtspfeile stehen je Meter so dicht wie vorher; das Panorama kachelt gespiegelt
  und läuft beliebig weit (keine Kachel-Brüche, siehe Bildfolge unten).
- **Fokus weiter links.** Auf der langen Strecke sitzt der Fokus-Fahrer weiter links im Bild (hinten 0,025, vorn 0,22 statt
  0,07 / 0,17). Der Auto-Fokus ist der Frühestgestartete, hinter ihm kommt das Feld. So stehen meist nur er und höchstens ein
  Verfolger im Bild.

## 2. Startabstand und Bildinhalt (Messung)

**Nachtrag 29.11.:** Chris: „beim Zeitfahren kannst du auf 3 Sekunden Abstand gehen.“ Der Startabstand der Regel „lang“ ist jetzt **3,0 Sim-s**
(innerhalb von „lang“, weil noch kein Spielstand den Stempel trägt). Messung, Fingerabdruck und Bilder: `docs/design/spieldauer-angleichen-29-11.md`.

Gezählt über die Kader-Familie (5 Paarungen × 6 Rennen, Node-Motor, Fahrt je Fahrer linear genähert), wie viele fahrende Fahrer im
Kamera-Ausschnitt der Folgekamera stehen (Skript im Scratchpad, Werte hier festgehalten):

| Startabstand | Faktor | 1 im Bild | 2 | 3 | 4+ | Anzeige |
|---|---|---|---|---|---|---|
| 0,8 (alt) | 1,0 | 5 % | 7 % | 5 % | 83 % | 83 s |
| 2,2 | 1,4 | 14 % | 48 % | 22 % | 16 % | 168 s |
| **2,6** | **1,4** | **21 %** | **50 %** | **23 %** | **6 %** | **186 s** |
| 3,0 | 1,4 | 29 % | 53 % | 17 % | 1 % | 205 s |

2,6 ist der Kompromiss aus „meist einer, höchstens zwei“ (71 % der Zeit) und der Ziel-Dauer (120–180 s, Leitplanke 50–300 s). Drei
Fahrer stehen vor allem dann im Bild, wenn die stärkeren (später gestarteten) Fahrer die schwächeren einholen. Das ist die
Startfolge „Favorit zuletzt“ (Chris, 14.10.) und bleibt so.

**Berührt der Startabstand die Wertung?** Gemessen ja, minimal. Gewertet wird die Punktesumme (`docs/design/wertung-ein-mass-28-11.md`),
und kein Fahrer liest einen anderen. Aber der Start liegt je Fahrer auf einem anderen Tick der Rennuhr, deshalb verschiebt sich die
Tick-Quantisierung am Startgatter: Zeiten ändern sich um bis zu 1/60 s, in einer von drei Saaten ein Seitenstand um 0,1. Damit ist
es eine Wertungsänderung und läuft mit der Strecke unter demselben Stempel.

## 3. Stempel, Rückweg, Anker

- Stempel `seasonState.zeitfahrenStrecke = { seasonId, regel: "alt" | "lang" }` (`lib/resolve/zeitfahren-strecke.ts`). Abfrage nur über
  `zeitfahrenStreckeFuer(gameState)`.
- Ab wann: neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel.
- Rückweg `OLY_ZEITFAHREN_STRECKE=alt` (neue Saisons), Notbremse `OLY_ZEITFAHREN_STRECKE=aus-sofort`. Im Browser
  `NEXT_PUBLIC_OLY_ZEITFAHREN_STRECKE`. Nicht in compose eingetragen (wie die Kampf-Regel).
- Stempelkette: `save-repository.ts` und `legacy-matchday-result-apply-service.ts`, je eine `)` mehr (nach dem Merge mit #1786).
- Reise zum Motor: Kader-Umschlag `formatByDisciplineId.zeitfahrenStrecke` (`arenaFormatByDisciplineId`, Zeitfahren und „alle“),
  Chromium- und Node-Runner reichen ihn durch. Der Wert steht im Eingabe-Hash (`berechneArenaEingabeHash`, nur Zeitfahren). Gewählt
  wird einmal je Rennen in `bauSpurt()` (`bahnZfStrecke`, mit `M.sichern()` / `M.zurueck()` gesichert).
- Messhebel `window.__arena.zeitfahrenStrecke("alt" | "lang" | {faktor, startAbstand} | null)`, Sonde `zeitfahrenStreckeStand()`.
  Mess-Schalter `--zeitfahren-strecke=` in `miss-alle-disziplinen.mjs` und `messe-arena-einfluss.mjs`.
- Anker je Regel (Variante `streckeAlt`):
  - Gemessen auf der Kader-Familie (Node-Motor, `OLY_FORM_MODUS=echt`, 5 × 40 Saaten, 2400 Spielerwerte je Regel):
    - Rohwert (`bahnTeamstand().punkte`), p10 bis p99,5, neu/alt: 1,000–1,001.
    - Siegmarge, p10 bis p99,5: 0,997–1,000.
  - Die Anker der langen Strecke sind deshalb die bisherigen.
  - Für Spieltage auf der alten Strecke gibt es Kopien:
    - `time-trialStreckeAlt` in `pp-skala-kalibrierung.json`,
    - `duellStreckeAlt` in `ergebnis-skala-kalibrierung.json`,
    - `feldgroessenAlt` in `time-trial-pps-referenz.json`.
  - Abnehmer, die die Regel lesen:
    - `ppFuerArenaBoxscoreEintrag` (Buchung und HUD),
    - `runBattleModeArenaMatchday`,
    - `legacy-matchday-resolve-engine` (E1-Variante, nach Modus/Ein-Maß),
    - `ArenaHudErlebnis`.

## 4. Wer gerade performt (HUD)

Die Leinwand zeigt das schon gut: Blase am Fokus mit Abstand zum Hot Seat, Kopfzeile mit Rang/Prognose/Team, Rampenuhr, Hot Seat,
Profilstreifen. Die Spielerkarten des Arena-HUD (#1779, `ArenaHudErlebnis.tsx`) zeigten beim Zeitfahren dagegen nur „xx % der
Strecke“. Geschlossen, ohne Neugestaltung:

- Die Motor-Sonde `hudErlebnis()` liefert je Zeitfahrer zusätzlich:
  - Live-Platz (dieselbe Reihe wie die Punkte),
  - Rampe / fahrend / Kamera-Fokus und die Startuhr,
  - Prognose der Zielzeit (Hochrechnung),
  - Abstand zum Hot Seat bzw. zur Bestzeit (`zfLuecke`, wie die Blase),
  - die letzte Zwischenzeit.
- Karte des Fahrenden: „**3.** · **−1,4 s** Hot Seat · ~1:09,0“, mit Abstand grün (vorn) oder rot (hinten). Im Ziel steht „**2.** ·
  **1:06,9** · trägt 18 %“, auf der Rampe „Rampe · Start in 0:09,6“ (Karte gedimmt).
- Wem die Kamera folgt, bekommt den Goldrand (`dran`) und bei 5–6 Fahrern je Seite die große Karte seiner Seite.

## 5. Abnahme

| | alt | lang |
|---|---|---|
| rho je Spiel (Median, `OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs --node 24 time-trial`) | 0,930 (Spannweite 0,047) | **0,933** (0,046) |
| rho Saison | 0,937 | 0,937 |
| Pp-Abweichung (`messe-arena-einfluss.mjs time-trial 48 --node`, Strom 0 / 10 Mio.) | 12 / 11,6 (15.11.) | **12,1 / 12,6** |

Größte Einzelabweichung (lang, Strom 0): power −3,5, stamina +2,8, intelligence +2,1. Das Profil ist dasselbe wie vorher.

**Fingerabdruck** (`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`, nach dem Merge mit #1786):

| Summe | vorher (main) | nachher |
|---|---|---|
| GESAMT (93) | `aaad43ff834a` | **`e27ce647f22b`** |
| `spiele time-trial 1/7/42` | 3e4f295714f9 / 8f88661bc7dd / 766f2579f2f4 | a094ba51097b / 915cb50be52d / 5c31b9eb07e5 |
| `spieleBahn time-trial 1/7/42` | 9cc29d3532d1 / 8a7186082fda / ccdd297bfa76 | 0881fee5a302 / 19fb0727ddfa / 4941b9711b95 |
| ZEITFAHREN-STRECKE-ALT (6, neu, außerhalb) | – | **`0fd5c9948bfe`** (je Zeile genau die alten Werte) |
| EIN-MASS-ALT (18) | `452d4b4e64e0` | `452d4b4e64e0` (Zeitfahren-Zeilen auf der alten Strecke) |
| WERTUNGSMODUS-ANDERS (30) | `ad9614a0d5fd` | `0682b9ff9172` (nur die drei `time-trial/modus-anders`) |

Alle anderen Zeilen und Schutzsummen sind byte-gleich. EIN-MASS-ALT rechnet seine Zeitfahren-Zeilen auf der alten Strecke, weil ein
noch nach der alten Ein-Maß-Regel gebuchter Spieltag in einer Saison vor dem 28.11. liegt.

## 6. Sichtprüfung (Motor-Seite, kein Dev-Server)

`flock /tmp/oly-aufnahme.lock node scripts/screenshot-zeitfahren-laenger.mjs <ordner> <präfix> --viewport=1920x1080|2560x1440
[--engine-alt=<main-engine>]`. Das Skript nimmt Bildfolgen an festen Rennzeiten auf (Tempo 1×, 0,7 s Abstand) und schreibt je Bild
die Kamera- und HUD-Sonde als JSON daneben. Bilder in `docs/design/zeitfahren-laenger-28-11/`:

- `vorher-1920-t10.jpg`, `vorher-2560-t10.jpg`: alter Stand (Raffer ×1,43), 7–8 Fahrer auf einem Haufen im Ausschnitt.
- `nachher-1920-t04.jpg`: der Erste allein auf der Strecke, die Wüstenkulisse läuft ohne Bruch.
- `nachher-1920-t16.jpg`, `nachher-2560-t16.jpg`: Fokus mit einem Verfolger dicht dahinter.
- `nachher-1920-t30-folge0..2.jpg`: Bildfolge über 1,4 s. Der Fokus bleibt an seiner Stelle, die Strecke läuft gleichmäßig durch
  (Kamera 3,22×). Kein Sprung, kein Teleport, kein Stapeln.
- `nachher-1920-t40.jpg`, `nachher-2560-t40.jpg`: kurz vor dem Ziel, Zielraum mit den Eingelaufenen. Die Kamera klemmt am
  Streckenende, der Fokus steht deshalb rechts und die Bauchbinde links.
- In allen Nachher-Bildern zeigen alle zwölf Kaderkarten ihre Figur, auch für Fahrer im Ziel, auf der Rampe oder außerhalb des
  Kamerabilds (z. B. `nachher-2560-t30.jpg`: Lava Golem und Krag'Zul im Ziel, Krolach bei 92 %).
- `*.json`: die Sonden der Aufnahmen. Beispiel t = 30 s: Fokus Johanna, 2 im Bild, HUD Platz 8, −1,4 s zum Hot Seat, Prognose 69 s.

**Korrekturschleife.** Die mittige Bauchbinde („Positionskampf …“, „Zwischenzeit …“) lag auf einer Kuppe genau über dem
Namensschild des Fokus (`nachher-2560-t16-bauchbinde-mittig.jpg`, auch vorher schon so). Behoben: In der Zeitfahren-Seitenansicht
steht sie jetzt rechts oben vor dem Fokus (`.bbugcallout.zfrechts` in `battle-mode.css`, `positioniereCallout`). Danach ist das Schild
frei (`nachher-2560-t16.jpg`, `nachher-1920-t30-folge*.jpg`). Zweite Runde: Kurz vor dem Ziel klemmt die Kamera am Streckenende,
der Fokus wandert nach rechts, und die Bauchbinde rechts deckte nun sein Schild. Sie steht deshalb auf der Seite gegenüber dem Fokus,
rechts oder links (`.zfrechts` / `.zflinks`), je nachdem, wo der Fokus beim Einblenden steht (`nachher-1920-t40.jpg`).

**Leere Kaderkarten (Befund der Koordination, 29.11.).** In der ersten Nachher-Aufnahme bei 2560 und 30 s waren die Kaderkarten
von Lava Golem, Krag'Zul und Krolach ohne Figur. Ursache: `figur()` (Kaderkarte, `kaderFigur()`) zeichnete die Figur nur beim Bau
der Karte und nach 300 und 1200 ms. Die Leinwand wird danach zwischengespeichert. Kam die PixelLab-Frontpose später an (viele
Figuren laden zugleich, die Aufnahme lief neben Messläufen), blieb die Karte für das ganze Spiel beim Baukasten. Bei
Vollbild-Kreaturen ohne geladenes LPC-Blatt war sie leer. Mit dem Kamerabild hat das nichts zu tun: Auch die Arena zeichnete
Lava Golem zu der Zeit schon als PixelLab-Figur. Der größere Startabstand macht es nur sichtbarer, weil die Karten länger stehen.
- **Behoben (nur Anzeige):** `figur()` hält eine Nachhol-Kette, alle 500 ms, höchstens 30 s, bis die Frontpose bereit ist. Ist die
  Grundpose endgültig fehlgeschlagen, bleibt der Baukasten. Fingerabdruck danach unverändert (GESAMT `e27ce647f22b`, alle
  Schutzsummen gleich).
- **Nachgestellt** mit `scripts/pruefe-kaderkarten-figuren.mjs` (`VERZOEG=3000` verzögert jedes Figurenbild um 3 s). Vorher blieben
  in Zeitfahren, Spurt, Staffel und Climbing die Karten auch nach 20 s beim Baukasten (gleiche Pixelzahl 937 für Lava Golem, Krolach,
  Krag'Zul). Nachher zeigen in allen vier nach 20 s alle Karten dieselbe Figur wie ohne Verzögerung. Die Funktion ist für alle
  Chassis dieselbe, die Behebung gilt also überall.
- **Wächter:** `tests/zeitfahren-strecke-28-11.test.ts` („Kaderkarten zeigen die Figur auch bei spätem Laden“).

**Nicht geprüft.** Die Spielerkarten aus Abschnitt 4 rendert nur die App, die Motor-Seite hat sie nicht. Geprüft sind die Sonde
(JSON) und Typen bzw. Tests, nicht das Bild der Karten.

## 7. Offen

- Die HUD-Karten aus Abschnitt 4 einmal in der echten App ansehen (1920 / 2560). Ohne Dev-Server ging das hier nicht.
- Stehen drei Fahrer im Bild (23 % der Zeit), liegt das an der Startfolge schwach → stark (Einholen). Mit Startabstand 3,0 wären es
  17 %, das Rennen dauert dann aber 205 s. Entscheidung bei Chris, falls ihm 186 s noch zu kurz oder schon zu lang sind.
- Die Referenzen der langen Strecke sind die alten (gemessen gleich), nicht neu gegen einen Ligaspielstand gezogen. Nach der ersten
  Saison mit „lang“ neu ziehen (`ziehe-buehne-pps-referenz.ts time-trial`).
- Der Live-Spielstand fährt seine laufende Saison auf der alten Strecke zu Ende. Die lange Strecke gilt ab dem nächsten
  Saisonwechsel.
