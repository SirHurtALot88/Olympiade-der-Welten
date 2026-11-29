# Spieldauer angleichen (29.11.)

Chris, 29.11., wörtlich: „beim Zeitfahren kannst du auf 3 Sekunden Abstand gehen. Und nein, Spurt, Staffel und Takeshi sollen nicht
unbedingt kürzer werden. Die sollen ja weiterhin wenigstens irgendwo zwischen 3 und 5 Minuten liegen. Oder 6 Minuten, ich weiß jetzt
gerade nicht. Basketball ist ja unser Benchmark, wie lang das ist. Und ungefähr sollten die anderen ja auch so in einem Rahmen sein.“

## 1. Messung

**Neues Werkzeug `scripts/miss-spieldauer.mjs`.** Es misst die Anzeige-Dauer bei Tempo 1×, also die Wandzeit, die ein Zuschauer bei
60 Bildern/s sieht. Es hängt nicht von der Last des Messrechners ab:

    Anzeige-Dauer = Sechzigstel bis vorbei() / 60 × ANZEIGE_BREMSE

`window.__arena.sondenLauf(n)` ruft je Sechzigstel genau das, was `loop()` ruft (`anzeigeSechzigstel(zeitFaktor())`, also mit
`ZEIT_DEHNUNG`). Die `ANZEIGE_BREMSE` wirkt nur in `loop()`; das Skript liest sie aus der Engine-Quelle. Nicht enthalten sind die
festen Zuschläge, die für alle gleich sind: Anpfiff-Countdown 1,5–3 s, Endstand-Nachlauf 3,5 s, Figuren-Warten bis 4 s, Einlauf.

- **Gegenprobe `--uhr`:** dieselbe Seite unter der Playwright-Uhr (`page.clock`). `requestAnimationFrame`, `setTimeout` und
  `performance.now` sind dort virtuell, je Bild 16 ms. So zählt auch alles mit, was nicht über Sim-Ticks läuft. Ergebnis (Uhr / Sechzigstel):
  Tennis 180 / 182 s, I-Spy 182 / 186 s, Takeshi-Duell 194 / 192 s, Showcase 60 / 60 s. Die Uhr prüft in 2-s-Schritten.
- **Pods (`--pods`):** Staffel, Takeshi und Battlefield als Vierer-Pod mit der Kader-Familie (`data/generated/kaderfamilie-live-save.json`).
  So zeigt die App diese drei an einem Spieltag.
- **Zeitfahren (`--zf-bild`):** zählt je Sechzigstel, wie viele fahrende Fahrer im Kamera-Ausschnitt stehen (Sonde `zfProbe`).
- **Saaten 1, 7, 42**, Beispielkader der Motor-Seite. Bühnen und Feldspiele haben eine feste Struktur; ihre Dauer hängt nicht an der Saat.
- **Rohdaten:** `data/generated/tempo-je-disziplin.json` (Stand 29.11.).

**Die frühere Messung war unter Last zu lang.** `miss-tempo-je-disziplin.mjs` (#1785) maß in Echtzeit und rechnete lange Spiele von
Tempo 4× hoch. Unter Last fehlten Bilder:

| Disziplin | 28.11. (Echtzeit) | tatsächlich |
|---|---:|---:|
| Showcase | 160 s | 60 s |
| Eiskunstlauf | 110 s | 84 s |
| I-Spy | 141 s | 128 s |
| Fechten | 111 s | 98 s |
| Breaking | 155 s | 118 s |

Für Basketball (567 / 574 s) und Spurt stimmten beide Wege überein.

## 2. Benchmark Basketball und Zielband

**Basketball dauert bei Tempo 1× 574 s, also 9:34** (Saaten 1/7/42: 572 / 574 / 586 s).
- Das ist die Spielzeit 4 × 90 Sim-s mal `ZEIT_DEHNUNG.basketball = 1,5`, dazu die angehaltene Uhr bei Freiwürfen und Pausen.
- Die Dehnung 1,5 gilt seit 18.11. (Chris: „läuft von den Spielzügen … zu schnell schon auf 1×“). Vorher waren es 6:08.
- Bei Tempo 2× sind es 4:47.

Das passt nicht zu „3 bis 5, oder 6 Minuten“. Vermutlich hat Chris Basketball zuletzt auf 2× gesehen, oder er erinnert die Dauer vor
dem 18.11. **Für Chris zu klären:** Soll Basketball bei 1× kürzer werden (Dehnung 1,0 → etwa 6:08)? Oder gilt das Band nur für die
anderen Disziplinen? Basketball ist hier unverändert.

**Zielband (aus Chris' Worten): mindestens 180 s, Kern 180–300 s, höchstens 360 s.**
- Die Untergrenze ist hart. Spurt, Staffel, Takeshi und das Zeitfahren liegen ohne Ausnahme darüber, auch als Pod (Wächter
  `tests/tempo-je-disziplin.test.ts`).
- Die Laufgeschwindigkeit bleibt Nebenbedingung: etwa 1–3 Figurenhöhen/s im Lauf (`miss-tempo-je-disziplin.mjs`). Wo eine Dehnung sie
  darunter drückte, wird nicht gedehnt, sondern Inhalt vorgeschlagen (Abschnitt 5).

## 3. Alle zwanzig Disziplinen (Tempo 1×, Median der Saaten)

- „vorher“ = main `c17a5c6d1`, „nachher“ = dieser Stand.
- Lauf = Figurenhöhen/s, angegeben als Mittel der Fenster über 1,0 / Median der bewegten Figuren. Gemessen im 40-s-Fenster bei 1× mit
  `miss-tempo-je-disziplin.mjs`. „(28.11.)“ = Wert aus #1785, nicht neu gemessen.

| Disziplin | Chassis | vorher | nachher | Band | Lauf vorher → nachher | Ursache, wenn zu kurz / Eingriff |
|---|---|---:|---:|---|---|---|
| TDM | Kampf | 62 s (52–74) | 62 s | zu kurz | Figuren stehen und schießen | **Inhalt:** ein Gefecht bis zum Ende dauert eine Minute. Vorschlag 5.1 |
| Mini-DM | Kampf / Rundenshow | Duell 74 s, Rundenshow 48 s | gleich | zu kurz | 2,2 (28.11.) | **Inhalt:** die App zeigt die Rundenshow (vorab entschieden, über `setTimeout` offenbart). Vorschlag 5.2 |
| Battlefield | Kampf | Duell 162 s, **Pod 452 s** (332–452) | gleich | Pod **zu lang** | 2,4 (28.11.) | Die App zeigt den Vierer-Pod: 7:32, Ziel war 3:30 (E2). Vorschlag 5.10 |
| Basketball | Feldspiel | **574 s** (572–586) | gleich | **zu lang** | 2,6 (28.11.) | Benchmark, Chris-Vorgabe Dehnung 1,5 (18.11.). Frage an Chris, Abschnitt 2 |
| Football | Feldspiel | 284 s | gleich | im Band | 4,2 (28.11.) | – |
| Hockey | Feldspiel | 484 s | gleich | zu lang | 2,1 (28.11.) | Chris-Vorgabe (Dehnung 2) |
| Gewichtheben | Bühne | 442 s | gleich | zu lang | Figuren stehen | Chris-Vorgabe (4–8 s je Versuch) |
| Showcase | Bühne | 60 s | gleich | zu kurz | 5,4 / 2,3 | **Inhalt:** 5 Auftritte zu 1 Sim-s je Spieler. Vorschlag 5.3 |
| Eiskunstlauf | Bühne | 84 s | gleich | zu kurz | 3,2 / 2,7 | **Inhalt:** 12 Elemente, rund 7 s je Läufer. Vorschlag 5.4 |
| Breaking | Bühne | 118 s (116–134) | gleich | zu kurz | Figuren stehen | **Inhalt:** ein Umlauf. Vorschlag 5.5 |
| Wettessen | Bühne | 62 s | gleich | zu kurz | Figuren stehen | **Inhalt:** 60 Sim-s Esszeit. Vorschlag 5.6 |
| Speed-Schach | Bühne | 62 s | gleich | zu kurz | Figuren stehen | **Inhalt:** 10 Züge je Partie. Vorschlag 5.7 |
| I-Spy | Bühne | 128 s | **186 s** | **im Band** | 4,9 / 2,8 → 3,8 / 2,1 | **Anzeige zu schnell:** `ZEIT_DEHNUNG` 2,1 → 3,0 |
| Tennis | Bühne | 62 s | **182 s** | **im Band** | Sprints p95 9,7 → 0,9 | **Anzeige zu schnell:** ein Ballwechsel in 0,5 s; `ZEIT_DEHNUNG` neu 3,0 |
| Fechten | Bühne | 98 s | gleich | zu kurz | 2,0 / 0,95 | **Inhalt:** 9 Gänge; auf 3 min gedehnt läge der Median bei 0,5 (Zeitlupe). Vorschlag 5.8 |
| Spurt (klassisch) | Bahn | 161 s (161–168) | **214 s** (214–224) | **im Band** | 1,47 / 0,55 → 1,42 / 0,66 | Raffer 0,75 vom 28.11. zurückgenommen |
| Zeitfahren | Bahn | 202 s | **219 s** | **im Band** | 1,62 / 0,71 → 1,74 / 0,72 | Startabstand 2,6 → 3,0 (Wertung, Abschnitt 6). Kader-Familie 186 → 205 s |
| Climbing (Canyon) | Bahn | 88 s (88–92) | gleich | zu kurz | 1,6 (28.11.) | **Inhalt:** eine Wand; auf 3 min gedehnt läge der Lauf bei 0,8. Vorschlag 5.9 |
| Staffel | Bahn | Duell 212 s, Pod 206 s | gleich | im Band | 1,9 (28.11.) | – |
| Takeshi | Bahn | Duell 120 s, Pod 112 s | **Duell 198 s, Pod 185 s** | **im Band** | 1,19 / 0,62 → 1,13 / 0,44 | `ANZEIGE_BREMSE` 2 → 3,3. **Lauf unter dem Band**, s. Abschnitt 4 |

**Bilanz:**
- Im Band waren vorher nur Football, Staffel und das Zeitfahren.
- Nachher sind es zusätzlich Spurt, Takeshi, I-Spy und Tennis: **7 von 20**.
- Neun Disziplinen sind zu kurz und brauchen mehr Inhalt (Abschnitt 5).
- Vier sind zu lang: Basketball, Hockey, Gewichtheben, Battlefield-Pod.

## 4. Was angepasst ist

Alles in `public/mockups/battle-mode.engine.js`. Bis auf das Zeitfahren (Abschnitt 6) ist es reine Anzeige.

| | vorher | nachher | Wirkung |
|---|---|---|---|
| `ANZEIGE_BREMSE.spurt` | 0,75 (Raffer) | **entfällt** | Spurt klassisch 161 → 214 s. Chris: Spurt soll nicht kürzer werden. |
| `ANZEIGE_BREMSE["takeshis-castle"]` | 2 | **3,3** | Pod 112 → 185 s, Duell 120 → 198 s. 3,2 gab im Pod nur 179 s. |
| `ZEIT_DEHNUNG["i-spy"]` | 2,1 | **3,0** | 128 → 186 s, Lauf 4,9 → 3,8 (lesbarer; das Band 1–3 ist noch nicht ganz erreicht) |
| `ZEIT_DEHNUNG.tennis` | – (1) | **3,0** | 62 → 182 s; ein Ballwechsel dauert jetzt etwa 1,5 s statt 0,5 s |

- **Warum Dehnung bei I-Spy und Tennis:** Beide sind Bühnen ohne Render-Interpolation. Eine Bremse gäbe dort Ticks nur in manchen
  Bildern. Die Dehnung verkleinert stattdessen den Zeitschritt jedes Ticks, gleichmäßig. Gebucht wird weiter mit festem 1/60.
- **Gezeigt = gebucht:** `scripts/miss-anzeige-treue-rest.mjs i-spy tennis --saaten=12` vergleicht Sieger und Rangfolge, gezeigt gegen
  gebucht. Ergebnis: **I-Spy 12/12 und Tennis 12/12 übereinstimmend**. Tennis ist dafür neu in der Zielliste des Skripts.
- **Takeshi, ehrlich:** Chris will mindestens 3 Minuten. Mit der Anzeige allein geht das nur über die Bremse.
  - Die Figuren laufen dann im Median mit 0,44 Figurenhöhen/s (vorher 0,62), die schnellsten 5 % mit 0,71 (vorher 1,13). Das liegt
    **unter dem Band 1–3**.
  - Die HUD-Phase zeigt „Zeitlupe ×0,3“, die Rennuhr läuft mit 0,3 der Wandzeit.
  - In der Bildfolge stehen die Figuren an der Falle („Springende Steine · Aufstehen“) über 3,5 s fast still.
  - Das erfüllt die Dauer-Vorgabe, wirkt aber wie Zeitlupe. **Der saubere Weg ist mehr Inhalt (Vorschlag 5.11):** ein längerer Kurs mit
    mehr Fallen, dann die Bremse zurück auf 2. Entscheidung bei Chris.
- **Spurt:** Ohne Raffer laufen die Spurter wieder so schnell wie vor dem 28.11. (Median 0,55–0,66 Figurenhöhen/s je nach Fenster,
  Messrauschen etwa ±15 %). Das HUD zeigt kein „Raffer“-Wort mehr.
- Die Format-Weiche für den Spurt in `anzeigeBremse()` bleibt; ohne Eintrag in der Tabelle greift sie ins Leere.

## 5. Vorschläge: wo der Inhalt zu kurz ist

Bei diesen Disziplinen ergäbe eine Dehnung auf 3 Minuten nur Zeitlupe: Die Figuren würden kriechen, oder sie stehen ohnehin und jede
Geste würde zäh. Länger werden sie nur durch mehr Inhalt. Nichts davon ist gebaut, weil keiner der Fälle klein ist.

**Was jeder Vorschlag braucht (Wertungsänderung):**
- eine Regel im Spielstand mit eigenem Stempel nach Muster `seasonState.zeitfahrenStrecke` (neues Spiel ab Saison 1, laufender Spielstand
  ab dem nächsten Saisonwechsel, Rückweg, Notbremse),
- Fingerabdruck-Zeilen der alten Regel außerhalb von GESAMT,
- neue Anker für PP (C2) und E1, weil Rohwerte und Margen mit der Rundenzahl wachsen,
- rho- und Pp-Abnahme und eine Sichtprüfung.

**Wirkung auf rho, Abschätzung.** Mehr Ereignisse heben nur die Verlässlichkeit. Rechnung nach Spearman-Brown:

    V' = n·V / (1 + (n−1)·V),   V = (rho Spiel / rho Saison)²,   rho' = rho Saison · Wurzel(V')

- n = neue Dauer / alte Dauer, Ausgangswerte aus `data/generated/disziplin-abnahme.json`.
- Das ist eine **Obergrenze**. Bei Hockey brachte die doppelte Spielzeit gemessen nichts (CLAUDE.md, „Mehr Ereignisse helfen fast nie“).
- **Pp:** Läuft jede Runde nach demselben Rezept, ändert sich das Budget je Attribut nicht. Erwartet ist eine Pp-Abweichung wie heute.
  Neu messen ist trotzdem Pflicht.

| # | Disziplin | heute | Vorschlag | Dauer danach | rho je Spiel (Obergrenze) |
|---|---|---:|---|---:|---|
| 5.1 | TDM | 62 s | **Best of 3**: drei Gefechte je Begegnung mit Seitenwechsel, gewertet nach gewonnenen Gefechten, bei Gleichstand nach Ausgeschalteten | ~190 s | 0,910 → ≤ 0,933 |
| 5.2 | Mini-DM (Rundenshow) | 48 s | die Runden als echte Arena-Gefechte zeigen statt als Offenbarung, oder mehr Runden je Pod | offen | Rundenshow-Wertung, nicht über rho je Spiel messbar |
| 5.3 | Showcase | 60 s | **drei Auftrittsrunden** (rundenN 5 → 15), gewertet als Summe | ~180 s | 0,812 → ≤ 0,910 |
| 5.4 | Eiskunstlauf | 84 s | **Kurzprogramm und Kür**: zwei Durchgänge (rundenN 12 → 24), dazu Dehnung 1,35 → 1,5 (Lauf bleibt um 2,9) | ~185 s | 0,926 → ≤ 0,952 |
| 5.5 | Breaking | 118 s | ein **zweiter Umlauf**: jeder kommt zweimal dran | ~180–235 s | 0,915 → ≤ 0,929 |
| 5.6 | Wettessen | 62 s | **drei Gänge** (Vorspeise, Hauptgang, Nachtisch) statt eines, rundenN 10 → 30 | ~185 s | 0,921 → ≤ 0,951 |
| 5.7 | Speed-Schach | 62 s | **Best of 3 Partien** je Brett (rundenN 10 → 30) | ~185 s | 0,918 → ≤ 0,959 |
| 5.8 | Fechten | 98 s | **längere Gänge** (rundenN 9 → 18, also bis zur doppelten Trefferzahl) | ~195 s | 0,870 → ≤ 0,912 |
| 5.9 | Climbing (Canyon) | 88 s | **zwei Wände** bzw. eine doppelt so hohe Canyon-Wand | ~180 s | 0,815 → ≤ 0,867 |
| 5.10 | Battlefield-Pod | 452 s (zu lang) | das Pod-Ziel 3:30 wiederherstellen: Punkteziel der Domination senken oder ein Zeitdeckel | ~210–300 s | rho im Pod neu messen |
| 5.11 | Takeshi | Pod 112 s bei Bremse 2 | **längerer Kurs** (14 → 20–22 Fallen), dann die Bremse zurück auf 2 | ~180 s | 0,844 → ≤ 0,90 |

**Reihenfolge, Empfehlung:**
1. Showcase (5.3), Speed-Schach (5.7) und Wettessen (5.6): nur `rundenN` und die Anker; Showcase hat den größten rho-Gewinn.
2. TDM (5.1, Gefecht-Schleife), Eiskunstlauf (5.4) und Fechten (5.8).
3. Climbing, Takeshi und Mini-DM brauchen Kurs- bzw. Format-Arbeit.

## 6. Zeitfahren: Startabstand 3,0 s

Chris: „beim Zeitfahren kannst du auf 3 Sekunden Abstand gehen.“ Der Startabstand der Regel „lang“ ist **2,6 → 3,0 Sim-s**
(`ZF_STRECKE_KONSTANTE.lang` im Motor, `ZEITFAHREN_STRECKE_PARAMETER.lang` in `lib/resolve/zeitfahren-strecke.ts`; ein Wächter vergleicht
beide). Er bleibt **innerhalb von „lang“**, ohne neue Regel-Stufe: Der Server hat seit dem 23.11. nichts ausgerollt, kein Spielstand
trägt den Stempel „lang“. Rückweg und Notbremse sind unverändert (`OLY_ZEITFAHREN_STRECKE=alt` / `=aus-sofort`).

| | 2,6 s | 3,0 s |
|---|---|---|
| Rennende, Kader-Familie (Node-Motor, Median, Sim-s) | 42,6 | 46,9 |
| Anzeige bei 1×, Kader-Familie | 186 s | **205 s** |
| Anzeige bei 1×, Beispielkader der Motor-Seite (`miss-spieldauer.mjs`) | 202 s | **219 s** |
| Fahrende im Bild, Kader-Familie (1 / 2 / 3 / 4+) | 13 / 57 / 24 / 6 % | **21 / 60 / 17 / 1 %** |
| Fahrende im Bild, Motor-Seite, echte Kamera (1 / 2 / 3 / 4+) | 30 / 38 / 14 / 19 % | **36 / 41 / 10 / 13 %** |
| Lauf (Figurenhöhen/s, Mittel / Median) | 1,62 / 0,71 | 1,74 / 0,72 |
| rho je Spiel (`OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs --node 24 time-trial`) | 0,933 (0,046) | **0,932** (0,047) |
| rho Saison | 0,937 | 0,937 |
| Pp-Abweichung (`messe-arena-einfluss.mjs time-trial 48 --node`, Strom 0 / 10 Mio.) | 12,1 / 12,6 | **12,0 / 12,5** |

- **Kader-Familie:** dieselbe Zählung wie in `docs/design/zeitfahren-laenger-28-11.md` Abschnitt 2 (Fahrt je Fahrer linear genähert). Für
  2,6 s weicht sie heute leicht von der dortigen Tabelle ab (21/50/23/6 %), weil die Kader-Familie seither neu gezogen ist.
- **Motor-Seite, echte Kamera:** zählt je Sechzigstel die fahrenden Fahrer im Ausschnitt der Folgekamera (`zfProbe`, Beispielkader).
- **Meist einer, höchstens zwei im Bild: 81 % der Zeit** (Kader-Familie, vorher 70 %). Vier und mehr nur noch 1 %.
- Größte Pp-Einzelabweichung (Strom 0): power −3,1, stamina +2,7, intelligence +2,1. Das Profil ist dasselbe wie vorher.
- **Anker:** Der Startabstand verschiebt nur die Tick-Quantisierung am Startgatter. Die Wertung (Punktesumme aus Rang und relativer Marge)
  hängt nicht daran. Beim Schritt 0,8 → 2,6 waren Rohwert- und Margenverteilung gemessen gleich (1,000–1,001). Die Anker bleiben deshalb
  die bisherigen. Nach der ersten Saison mit „lang“ neu ziehen (war schon offen).

**Fingerabdruck** (`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`):

| Summe | main | nachher |
|---|---|---|
| GESAMT (93) | `e27ce647f22b` | **`eef83f8b7a61`** |
| `spiele time-trial 1/7/42` | a094ba51097b / 915cb50be52d / 5c31b9eb07e5 | 4dcf77e1fa29 / 8ddc19a08378 / e5f12eb84286 |
| `spieleBahn time-trial 1/7/42` | 0881fee5a302 / 19fb0727ddfa / 4941b9711b95 | 994f2adfd3a1 / 3ce15d3bd187 / 4d8f1fde9067 |
| WERTUNGSMODUS-ANDERS (30) | `0682b9ff9172` | `75a7e829778f` (nur die drei `time-trial/modus-anders`) |
| ZEITFAHREN-STRECKE-ALT (6) | `0fd5c9948bfe` | `0fd5c9948bfe` (gleich) |
| EIN-MASS-ALT (18) | `452d4b4e64e0` | `452d4b4e64e0` (gleich) |

Alle anderen Zeilen und Schutzsummen sind byte-gleich. Die Anzeige-Änderungen (Spurt, Takeshi, I-Spy, Tennis) bewegen keine Zeile; der
Fingerabdruck wurde nach allen Änderungen gefahren.

## 7. Sichtprüfung (Motor-Seite, kein Dev-Server)

Bildfolgen bei Tempo 1×, 1920×1080, Motor-Seite `public/mockups/battle-mode.html`, unter `flock /tmp/oly-aufnahme.lock`:
`node scripts/screenshot-tempo-folge.mjs <disziplin> <ordner> --start=15 --abstand=700 --bilder=6 [--engine-alt=<main-engine>]`.
Sechs Bilder im Abstand 0,7 s, ab 15 s nach dem Anpfiff, je vorher (main) und nachher, unter `spieldauer-angleichen-29-11/vorher|nachher/`:

- **Spurt** (`spurt-00..05.jpg`): Das Feld läuft gleichmäßig über die Hürden, die Kamera folgt ohne Sprung. Keine Doppelbilder.
- **Takeshi** (`takeshis-castle-00..05.jpg`): vorher Rennuhr 0:07 → 0:08 in 3,5 s, nachher 0:04 → 0:05.
  - Kein Sprung. Das Feld drängt sich an „Springende Steine“, wie es die Falle ohnehin zeigt.
  - **Befund: wirkt langsam.** Die Figuren stehen an der Falle über die ganze Folge fast still. Mit der Anzeige nicht zu beheben,
    s. Abschnitt 4 und Vorschlag 5.11.
- **I-Spy** (`i-spy-00..05.jpg`): nachher Zug 3 → 4 in 3,5 s. Die Laufwege zwischen Truhen und Fundorten sind in jedem Bild als Strecke
  lesbar, keine Teleports.
- **Tennis** (`tennis-00..05.jpg`): vorher Ballwechsel 6/10 → 8/10 in 3,5 s, nachher einer. Der Ball steht in den Bildern an
  verschiedenen Stellen seiner Flugbahn (mit Spur), die Spieler bewegen sich nicht ruckartig. Wirkt wie ein normaler Ballwechsel,
  nicht wie Zeitlupe.
- **Zeitfahren** (`zeitfahren/`, `screenshot-zeitfahren-laenger.mjs` an festen Rennzeiten 8, 20 und 34 Sim-s):
  - Bei 20 s nachher (`nachher-1920-t20-0..2.jpg`, `nachher-2560-t20-0..1.jpg`): Fokus Lava Golem mit einem Verfolger, 2 im Bild.
    Vorher (`vorher-1920-t20-0.jpg`): 3 im Bild.
  - Bei 34 s nachher 2–3 im Bild (die Stärkeren holen die Schwächeren ein), vorher 4.
  - In der Folge `nachher-1920-t20-0..2` bleibt der Fokus an seiner Stelle, die Strecke läuft gleichmäßig durch.
  - Die Sonden stehen als JSON daneben (`*-1920.json`, `*-2560.json`).

**Korrekturschleife:**
- Erste Runde Takeshi mit Bremse 3,2: im Pod 179 s, also unter 3 Minuten. Korrigiert auf 3,3 und nachgemessen (Pod 185 s). Die
  Bildfolge ist mit 3,3 aufgenommen.
- Die Langsamkeit selbst lässt sich mit der Anzeige nicht beheben (s. oben).

**Nicht geprüft:**
- 2560×1440 für Spurt, Takeshi, I-Spy und Tennis (nur das Zeitfahren in beiden Größen). Bremse und Dehnung skalieren nichts im Bild,
  nur die Zeit.
- Die echte App (kein Dev-Server).

## 8. Prüfungen

- `npx tsc --noEmit -p tsconfig.next.json`: ohne Fehler.
- `npx tsx scripts/fahre-quelltext-waechter.ts`: 180 Dateien, 2292 Tests grün nach dem Nachziehen der HUD-Rangtreue; rot bleibt lokal nur `arena-kulisse-motor.test.ts` (Chromium-Umgebung: fehlende headless-shell 1223), wie erwartet.
- `tests/tempo-je-disziplin.test.ts`:
  - Zielband 180–360 s, Ausnahmen begründet.
  - Spurt, Staffel, Takeshi (auch als Pod) und das Zeitfahren ohne Ausnahme bei mindestens 180 s.
  - Keine Bremse unter 1; die Faktoren der Messung stehen in der Engine.
- `tests/zeitfahren-strecke-28-11.test.ts`: Startabstand „lang“ 3,0, alte Strecke unverändert, Rückweg bit-identisch.
- `tests/arena-hud-erlebnis.test.ts`: Rangtreue-Tabelle des HUD nachgezogen (Zeitfahren 0,932).
- `data/generated/tempo-je-disziplin.json`: neue Messung (Dauer per Sechzigstel, Pods, Lauf), Stand 29.11.
- `data/generated/disziplin-abnahme.json`: Zeitfahren rho 0,932 (0,047) / 0,937, Pp 12,0 / 12,5.
- `miss-anzeige-treue-rest.mjs` und `miss-sendedauer.mjs` suchten nur den alten Chromium-Pfad (1194) und starteten hier nicht. Sie nehmen
  jetzt den ersten vorhandenen (1243 oder 1194), wie die übrigen Skripte.

## 9. Offen / für Chris

**Nachtrag Runde 2 (29.11., Chris: „bau das, alles mit deinen Empfehlungen“):** Basketball 5:56 (Dehnung 0,93), Takeshi als langer Kurs mit
Stempel (Bremse zurück auf 2, Duell 200 s, Pod 192 s), Battlefield-Pod 3:32 (eigene Pod-Dehnung). Messung, Abnahme und Bilder:
`docs/design/spieldauer-runde2-29-11.md`. Die Punkte unten zu Basketball, Takeshi und Battlefield sind damit erledigt.

- **Basketball 9:34 bei 1×.** Chris nennt Basketball den Maßstab und meint 3–6 Minuten. Soll Basketball kürzer werden (Dehnung 1,5 → 1,0
  ergäbe etwa 6:08), oder gilt das Band nur für die anderen?
- **Takeshi:** Bremse 3,3 erfüllt „mindestens 3 Minuten“, wirkt aber wie Zeitlupe (Lauf unter dem Band). Mehr Inhalt (5.11) oder so lassen?
- **Neun Disziplinen zu kurz** (Abschnitt 5): welche zuerst? Empfehlung: Showcase, Speed-Schach, Wettessen.
- **Battlefield-Pod 7:32** statt 3:30: kürzen (5.10)?
- Hockey (8:04) und Gewichtheben (7:22) liegen über 6 Minuten, beides Chris-Vorgaben. Bleiben sie so?
- I-Spy läuft mit Lauf 3,8 noch etwas über dem Band. Weiter dehnen hieße über 3:30 Dauer; erst nach Chris' Antwort zum Band.
