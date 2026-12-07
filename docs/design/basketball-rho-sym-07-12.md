# Basketball: rho mit symmetrischer Aufstellung wieder über die Schranke (07.12.)

Auftrag der Projektleitung, 07.12., Folge von `docs/design/sonden-gast-symmetrie-07-12.md`: Mit `--gast-sortiert` (beide Seiten stellen ihre Besten, wie im echten Spiel) fiel rho in EINEM Spiel für Basketball von 0,840 auf **0,696**, unter die harte Schranke 0,75.

Ergebnis: neue Basketball-Regel **„rang“** (Stempel, Rückweg „defense“). rho je Spiel **0,696 → 0,769** (24×5) bzw. **0,770** (48×5), Saison 0,907 → 0,958, Star und Paartreue besser. Matrix und Rezept unverändert, kein neues Matrixgewicht, kein neuer `rr()`-Aufruf.

## 1. Ursache

Messung am Node-Motor mit einer Diagnose-Kopie der Engine (nur zusätzliche Zähler, Wertung bitgleich), Kader-Familie live-save, `--gast-sortiert`, 24×5 Spiele.

**Kein Paarungs-Effekt.** Anders als bei Tennis und I-Spy hängt der Basketball-Wert nicht am direkten Gegenspieler. Regression des Spielerwerts auf die eigene Eignung und die des Gegenspielers auf demselben Slot: eigene +0,421 je Punkt, Gegner +0,006. Auch die Team-Streuung ist klein (Teamvarianz 6,0 gegen 44,8 innerhalb des Teams). rho innerhalb eines Teams liegt bei 0,657.

**Das Problem ist Rauschen gegen ein schwaches Signal.** Je Spieler streut der Wert von Spiel zu Spiel fast so stark wie die Eignungsunterschiede selbst: Signalvarianz 26,8 gegen Rauschvarianz 25,6. Mit der alten (unsymmetrischen) Sonde verdeckte die breite Eignungsspanne (Heim im Mittel 18,7 Punkte stärker) dieses Rauschen.

Welche Hebel tragen? Einzelversuche, je 24×5 oder 48×5 Spiele, Mittel ± SE:

| Versuch | rho Median | rho Mittel | Befund |
|---|---|---|---|
| Basis (Regel „defense“) | 0,696 | 0,692 ± 0,013 | |
| Wertformel neu gewichtet (beste Suche über alle Bausteine, überangepasst) | 0,730 | 0,715 | Gewichte allein reichen nicht |
| Erwartungs-Buchung Rebounds und Assists (wie xp/xsteal) | 0,727 | 0,729 | +0,03, verworfen (s. unten) |
| Trefferkurve steiler (STEIL 18 / 24) | 0,698 / 0,692 | 0,691 / 0,700 | wirkungslos |
| Pass-Lotterie steiler (USAGE_KAPPA 3) | 0,695 | 0,702 | allein wirkungslos, der Boden hebt es auf |
| Rebound-Gerangel steiler (Exponent 5 statt 3) | 0,714 | 0,713 | +0,02 |
| Formkarten aus (nur Obergrenze, kein Vorschlag) | 0,756 | 0,741 | die Formkarten kosten rund 0,05 |
| Rollen aus / Defense-Regel aus / Puste aus (nur Diagnose) | 0,679 / 0,732 / 0,706 | | kein großer Hebel |
| **Beteiligungsboden aus** + Rebound 5 | 0,753 | 0,737 | **der Boden ist der Gleichmacher** |
| Boden nur nach 60 s ohne Anspiel + Rebound 5 (48×5, **gewählt**) | 0,770 | 0,741 ± 0,009 | |
| dazu Pass-Lotterie 3, Boden nach 30 s (48×5) | 0,776 | 0,760 ± 0,009 | Pp 31,5 (n=12), verworfen |

Der **Beteiligungsboden** (`passBoden` 0,5, Puste-Runde 22.11., Maru-Fall) gab jedem Anspielpartner pauschal die Hälfte des mittleren Passgewichts dazu. Damit wurden Würfe unabhängig vom Können verteilt, und die Wurfmenge ist der Kanal, über den die Eignung im Wert ankommt (Würfe gegen Eignung je Spieler 0,42, xp 0,62). Ein Versuch, Würfe nur nach Güte über dem Ligaschnitt zu buchen statt nach Menge, verschlechterte rho (0,695 → 0,634 bei Ligaschnitt 0,5): die Menge ist Signal, kein Rauschen.

## 2. Änderung: Regel „rang“

Zwei Stellschrauben, nur Basketball, beide hinter `bbRang` (gesetzt je Spiel in `bbNeuesSpiel`, `arena-engine/31-05-basketball-puste-defense.js`):

| Konstante | Wert | Wo | Wirkung |
|---|---|---|---|
| `rebKappa` | 5 (vorher `LOS_KAPPA` 3) | Rebound-Gerangel, `34-03` | Der bessere Rebounder (ZWEITCHANCE) setzt sich öfter durch. `REB_BOXOUT` (Anteil Defensiv-Rebounds) bleibt. |
| `bodenNach` | 60 s Spielzeit | Pass-Lotterie, `34-01` | Der Beteiligungsboden gilt nur noch für Mitspieler, die seit 60 s nicht mehr aus der Lotterie gezogen wurden. Er holt Zuschauer ins Spiel, statt die ganze Verteilung zu verflachen. Zeitpunkt des letzten Anspiels in einer WeakMap (`BB_ANGESPIELT`), kein Spielerfeld. |

Verworfen und im Code dokumentiert:
- Pass-Lotterie steiler (USAGE_KAPPA 3): hob rho weiter auf 0,776, kostete aber Pp (31,5 statt 20,4 in der Vorprüfung mit n=12; charisma −5,5, speed −6,1, torment +8,9).
- Erwartungs-Buchung von Rebounds/Assists: mit den zwei Stellschrauben kein Gewinn mehr (0,770 → 0,771). Sie hätte nur die Anzeige (gezeigt = gebucht) verkompliziert.

Messhebel: `window.__arena.basketballRang("aus"|"defense"|obj|null)`, `basketballRangKonstante()`. `basketballRang("aus")` spielt die Regel „defense“ **bitgleich** nach (24×5 Spiele, 8.332 Zeichen der Wertliste identisch zur unveränderten Engine).

### Stempel, Rückweg, Anker (Regel-Stempel-Muster)

- **Stempel** `seasonState.basketballRegel` (`lib/resolve/basketball-regel.ts`), neuer Wert `"rang"`, jetzt Vorgabe. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel. **Der aktive Spielstand auf dem Server** (`new-game-1795114260527-nzr0z9`, season-2, 1 Spieltag gebucht; Abbild `live-save` vom 07.12. 10:20) trägt in der Datenbank keinen `basketballRegel`-Stempel, nur `basketballPuste: neu` und `spielzeitRegel: alt`. Die Lade-Migration stempelt die begonnene Saison auf „puste“: Er rechnet diese Saison also mit **„puste“** (Umschlag „neu“, alte Spielzeit) und springt beim nächsten Saisonwechsel auf **„rang“** (sofern der Schalter leer bleibt). „defense“ hat er nie gespielt.
- **Umschlag** `formatByDisciplineId.basketball`: `"rang"` neu. Der Motor schaltet das Paket nur bei `"defense"` ab (`"alt"`/`"neu"`/`"puste"` schalten ohnehin die ganze Defense-Regel ab). Fehlt der Wert (Sonden), gilt „rang“.
- **Rückweg** `OLY_BASKETBALL_REGEL=defense` (neue Saisons). **Achtung, Bedeutungswechsel:** bis 07.12. hieß `defense` „neue Regel“, jetzt heißt es „Rückweg“. Damit „rang“ live geht, muss der Schalter auf dem Server **leer** bleiben (steht so auch in `deploy/hetzner/.env.example`). **Notbremse** `=defense-sofort` (ab dem nächsten gewerteten Spieltag). Die Notbremse wirkt nur rückwärts (nie von „puste“ nach „defense“). `puste`/`puste-sofort` bleiben wie bisher. Compose, `.env.example` und die Rückweg-Tabelle in `docs/regeln/abnahme-arena.md` sind nachgezogen. Neuer Wert eines bestehenden Schalters, also kein neuer Build-Arg.
- **Eingabe-Hash**: `basketballRegel: "rang"` nur bei der Regel „rang“. Ein Vorlauf mit „defense“ behält seinen Hash.
- **Anker**: die bisherigen Werte stehen unverändert unter `basketballRangAlt` (PP) und `duellRangAlt` (E1). Der Standard `basketball` bzw. `duell` ist aus dem Motor abgeleitet, wie am 28.11. Gewählt wird über `basketballFormatFuer`: „defense“ → `rangAlt`, „rang“ → Standard (`arena-pp-referenz.ts`, `legacy-matchday-resolve-engine.ts`, `ergebnis-skala.ts`, `pp-skala.ts`). **Die alte Spielzeit geht vor:** „defense“ mit alter Spielzeit bucht PP und E1 wie vor „rang“ mit den `spielzeitAlt`-Ankern (E1 über `basketballRangAltAnker` in `basketball-regel.ts`, Review-Fix S1; Test in `tests/basketball-rang-regel.test.ts`). Regel „rang“ mit alter Spielzeit nimmt ebenfalls die `spielzeitAlt`-Anker (Näherung; die Kombination entsteht nur über eine Notbremse).

| PP-Anker (`miss-basketball-anker-proxy.mjs 48 400 4,5,6 --rang`, `OLY_FORM_MODUS=echt`) | 4 je Seite | 5 | 6 | Disziplin-weit |
|---|---|---|---|---|
| rTop im Motor defense → rang | 6,80 → 8,14 (+19,7 %) | 6,04 → 6,84 (+13,2 %) | 5,54 → 6,38 (+15,2 %) | ×1,166 (nach Zellen) |
| rMed im Motor | 1,13 → 1,09 | 1,24 → 1,31 | 1,32 → 1,33 | ×1,004 |
| Anker rTop alt → neu | 4,86 → 5,82 | 14,04 → 15,90 | 5,30 → 6,10 | 5,55 → 6,47 (faktor 0,9009 → 0,7728) |

| E1-Margen (`miss-basketball-marge.mjs 48 4,5,6 --rang`) | 4 | 5 | 6 |
|---|---|---|---|
| Siegmarge Median defense → rang | 30 → 34 | 27 → 32 | 21 → 22 |
| Knoten-Faktor | ×1,133 | ×1,185 | ×1,048 (Disziplin-weit ×1,110) |
| Punkte je Spiel | 71,5 → 74,2 | 74,8 → 78,9 | 75,6 → 79,9 |

Die Stars holen mehr Wert (rTop +13 bis +20 %); ohne neue Anker wären ihre PP gestiegen. Leistungs-Anker lP5/lP50/lP95 bleiben, die PPS-Referenz (`basketball-pps-referenz.json`) bleibt.

## 3. Vorher → nachher

Alle Zahlen Node-Motor, Kader-Familie live-save, `--gast-sortiert`.

| Größe | vorher (Regel „defense“) | nachher (Regel „rang“) |
|---|---|---|
| **rho je Spiel**, Median über 5 Paarungen, 24×5 | **0,696** (Spannweite 0,166) | **0,769** (Spannweite 0,115) |
| rho je Spiel, Mittel ± SE, 24×5 | 0,692 ± 0,013 | 0,750 ± 0,011 |
| rho je Spiel, Median, 48×5 | – | **0,770** (Spannweite 0,085) |
| rho Saison, Median | 0,907 | 0,958 |
| Star auf Rang 1 / in den ersten zwei | 33 % / 47 % | 38 % / 62 % |
| Paartreue ab 15 Eignungspunkten | 91,5 % | 93,7 % |
| Pp, n=48, zwei Saatstämme (0 / 10.000.000) | 16,3 / 16,9 | **16,3 / 19,9** (Pflicht ≤ 25 erfüllt, Optimum < 15 nicht) |
| Spieldauer k=6 (`miss-spieldauer-gebucht.mjs basketball --k=6`) | Wand 243 s, 60stel 242 s | Wand 262 s, 60stel 236 s (Saaten 256/230/236) |
| Geist (≤ 3 Aktionen) bei 4 je Seite | 0,0 % | 0,1 % |
| Geist bei 6 je Seite / Schwächster ist Geist | 3,5 % / 20 % | 5,6 % / 38 % |

Werkzeuge: `miss-alle-disziplinen.mjs 24|48 basketball --node --gast-sortiert`, `miss-sonden-gast-symmetrie.mjs 24 basketball --bedingungen=sym` (Star, Paartreue), Beteiligung mit `disziplinProbe({beteiligungDiag})` und `basketballRang("aus"|null)` (Definition wie `miss-basketball-beteiligung.mjs`).

### 3b. Gegenprobe außerhalb der Stichprobe (Review K6, 07.12.)

`rebKappa` und `bodenNach` wurden an der Kader-Familie live-save (5 Paarungen, Spielstand 31.10.) ausgewählt. Gegenprobe mit der Regel „rang“, unveränderte Engine, `--node --ohne-cache`, 48 Spiele je Paarung:

| Sonde | Kader-Familie | Paarungen | rho je Spiel (Median) | Spannweite | rho Saison |
|---|---|---|---|---|---|
| `--gast-sortiert` (Auswahl-Stichprobe, s. oben) | live-save 31.10. | 5 | 0,770 | 0,085 | 0,958 |
| **`--gast-sortiert`, andere Familie** (`OLY_KADER_FAMILIE=data/generated/kaderfamilie-arena-erweitert.json`) | anderer Spielstand (19.08.), alle 32 Teams disjunkt | 16 | **0,791** | 0,291 | 0,944 |
| `--gast-sortiert`, synthetische Familie (`OLY_KADER_FAMILIE` auf eine fehlende Datei) | synthetisch | 5 | 0,861 | 0,050 | 0,944 |
| **Standardsonde ohne `--gast-sortiert`** | live-save 31.10. | 5 | **0,850** | 0,163 | 0,930 |

Die Auswahl ist nicht überangepasst: Auf der unabhängigen Familie liegt rho sogar etwas höher (0,791). Die Spannweite ist dort breit (16 Paarungen, auch sehr ungleiche Kader), der Median liegt klar über der Schranke. Die Standardsonde (bisheriger Abnahmestandard) besteht mit 0,850 (vor „rang“: 0,840).

Spieldauer bleibt im Rahmen 3 bis 5 Minuten (rund 4 bis 4,4), keine Zeitlupe.

**Preis:** Bei 6 je Seite gibt es wieder etwas mehr Zuschauer (5,6 % der Einsätze, der Stand direkt nach dem Boden vom 22.11.). Im Maru-Fall (4 je Seite) bleibt es bei praktisch null. Wer mehr Beteiligung will, dreht `bodenNach` herunter (30 s ohne die Rebound-Stellschraube: rho 0,715 bei 24×5, Geist 3,7 %), verliert aber rho.

### 3a. Pp

Basis (Regel „defense“), `messe-arena-einfluss.mjs basketball 48 --node --saat-versatz=0|10000000`: **16,3 / 16,9 Pp** (größte Abweichungen stamina +2,6/+3,4, intelligence −2,9/−1,8, speed −2,9/−1,6).

Regel „rang“, gleiche Messung: **16,3 / 19,9 Pp**. Strom 0: stamina +3,1, spirit −2,1, power +2,1, speed −2,0. Strom 10.000.000: torment +5,0, awareness −4,0, dexterity −3,0, stamina +2,6. Der Rebound-Kanal (ZWEITCHANCE: torment 20, intelligence 24, spirit 23, awareness 22) zieht torment etwas über die Matrix. Beide Ströme liegen unter der Pflichtschranke 25. Das Optimum < 15 erreicht auch die Basis nicht. (Vorprüfung n=12: 20,4.)

## 4. Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`: **GESAMT `7149de1b9551` → `4d715e0e0437`** (93 Einträge). Neue Schutzsumme **BASKETBALL-RANG-ALT `636baebe474f`** (drei Zeilen `spiele basketball/rang-alt <saat>` unter `basketballRang("aus")`, bitgleich zu den Werten vor „rang“). **SPIELZEIT-ALT bleibt `adac32a8d9b9`** (wie main): seit dem Review-Fix S2 rechnen ihre Basketball-Zeilen mit `basketballRang("aus")`, schützen also wieder die echte Altkombination „defense“ plus alte Spielzeit.

Es bewegen sich nur diese drei Zeilen; die neuen `rang-alt`-Zeilen tragen genau die alten Werte:

| Zeile | soll (alt) | ist (neu) |
|---|---|---|
| `spiele basketball 1` | 958c1504c74c | ea7611d60e8f |
| `spiele basketball 7` | 74bc5c503454 | 2f88474265c5 |
| `spiele basketball 42` | 2129ca6a3ebe | 6586a572f3c5 |
| `spiele basketball/rang-alt 1` (neu) | – | 958c1504c74c |
| `spiele basketball/rang-alt 7` (neu) | – | 74bc5c503454 |
| `spiele basketball/rang-alt 42` (neu) | – | 2129ca6a3ebe |

Die Zeilen `spiele basketball/spielzeit-alt 1|7|42` bleiben a62d94a20e86 / 27d3c5a79b5f / 051918eb90a5.

Alle anderen Disziplinen, die Zeilen `basketball/defense-alt` und alle übrigen Schutzsummen bleiben gleich (Feldspiel-Chassis-Module `34-01`/`34-03` geändert, Hockey und Football unberührt: `bbRang` ist außerhalb von Basketball immer null).

## 5. Dateien

- Engine: `arena-engine/31-05-basketball-puste-defense.js` (BB_RANG, bbRangAn, BB_ANGESPIELT), `34-01-feldspiel-live-ballaktion-wurf.js` (Boden), `34-03-feldspiel-live-bewegung-schritt.js` (Rebound), `32-02-basketball-dreier-shootout.js` (Messhebel), zusammengesetzt nach `public/mockups/battle-mode.engine.js`; Sondenliste `tests/fixtures/arena-sonden-schluessel.json`.
- Regel: `lib/resolve/basketball-regel.ts`, `lib/data/olyDataTypes.ts`, `lib/battle/arena-eingabe-hash.ts`, Typen in `lib/battle/arena-headless-runner.ts`, `arena-node-runner.ts`, `arena-node-motor.mjs`.
- Anker: `lib/resolve/pp-skala.ts`, `ergebnis-skala.ts`, `arena-pp-referenz.ts`, `legacy-matchday-resolve-engine.ts`, `battle-mode-arena-team-points.ts`, `app/foundation/battle-arena/ArenaHudErlebnis.tsx`; Daten `data/generated/pp-skala-kalibrierung.json`, `ergebnis-skala-kalibrierung.json`.
- Anzeige Regelstand: `lib/game/neues-spiel-regelstand.ts`.
- Mess-Skripte: `--rang` in `scripts/miss-basketball-anker-proxy.mjs` und `scripts/miss-basketball-marge.mjs`.
- Tests: `tests/basketball-rang-regel.test.ts` (neu), `tests/basketball-regel-format.test.ts` (Vorgabe jetzt „rang“).
- Betrieb: `deploy/hetzner/docker-compose.yml`, `deploy/hetzner/.env.example`, `docs/regeln/abnahme-arena.md`.

## 6. Offen

- **Abnahme: besteht (≥ 0,75), Ziel 0,80 verfehlt** (0,77 an der Auswahl-Familie, 0,79 an der Gegenprobe). Der nächste Hebel wäre die steilere Pass-Lotterie (0,776 bis 0,79), dann aber mit einem Pp-Ausgleich im Rezept (charisma, speed); oder ein Blick auf den Formkanal (ohne Formkarten 0,756 statt 0,696; laut `docs/design/basketball-formkanal-07-12.md` reagiert Basketball je Eignungspunkt nur etwa halb so stark wie Hockey, die Formkarte zählt in `eig` aber voll).
- `stand-aller-disziplinen.md` und `pruefe-rangtreue-schranke.mjs` messen noch ohne `--gast-sortiert`; der Wechsel des Standards ist ein Beschluss der Projektleitung (siehe Sonden-Doku).
