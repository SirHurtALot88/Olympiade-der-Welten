# Spieldauer aller Formate, wie die Liga sie zeigt (30.11.)

Auftrag: für jede der 20 Disziplinen im **gebuchten** Format und jede Format-Variante die Dauer bei 1x messen (Anpfiff bis Endstand, mit
Zwischenpausen und Rafern, ohne Vorstellung/Vorlauf), außerhalb des Bands (Chris 29.11.: mindestens 3 Minuten, etwa 3 bis 5, höchstens 6, also
180 bis 360 s) Vorschläge machen. Nur gemessen und dokumentiert; der Motor ist unverändert, der Fingerabdruck bleibt `GESAMT 14f05085891d`.

**Neue Vorgaben von Chris (30.11.), eingearbeitet:** (1) Abspielgeschwindigkeit in allen Disziplinen gleich, Faktoren, die eine Disziplin auf
natürliche Geschwindigkeit bringen, dürfen bleiben (I-Spy und Eiskunstlauf etwas langsamer, Spurt und Zeitfahren etwas schneller), **verboten
ist die Zeitlupe, die Dauer füllt: Takeshi Bremse 2 und Climbing Bremse 1,7**. (2) Wer zu kurz ist, bekommt mehr Inhalt, keine Bremse. Maßstab
für „natürlich“ ist die Figurenbewegung in Figurenhöhen je Sekunde (`scripts/miss-tempo-je-disziplin.mjs`). Pausen (Leertaste, Viertelpausen)
prüft ein anderer Agent und fehlen hier.

## 0. Kurzfassung

- **Die Messung des Vorgängers stimmt für sich, bildet aber die Liga nicht ab.** Drei Gründe: (a) Mini-DM läuft in der Liga als Vierer-FFA mit
  Rundenshow (setTimeout, `done` wird nie gesetzt); die 74 s von `miss-spieldauer.mjs` waren das ausgeblendete alte Zwei-Seiten-Chassis,
  die echte Show dauert **24 bis 71 s**. (b) Die Beispielkader der Motor-Seite sind nicht die echten Kader: TDM 57 bis 62 s mit Beispielkader,
  **64 bis 96 s** mit den Live-Kadern. (c) Die Kadergröße **k = 2..6 wechselt je Spiel** (jede Disziplin bekommt je Saison zweimal ein anderes k,
  `season-discipline-schedule.ts`, über alle Spiele gleichverteilt). Die Dauer hängt bei fast allen Bühnen- und Kampf-Disziplinen **linear an k**
  (Showcase 66 bis 186 s, Eiskunstlauf 28 bis 84 s). Wer nur bei k=6 misst, sieht den besten Fall.
- **Im Band bei jedem k (±10 s):** Football (284), Wettessen (188), Spurt klassisch (208 bis 234), HYROX (216 bis 226), Staffel-Pod (168 bis 206,
  knapp). Takeshi liegt ohne Bremse bei 85 bis 101 s. Variante im Band: Hockey-Shootout, Basketball-Dreier, Gewichtheben-Schicht, Football-Goal-Line.
- **Zu kurz (bei k=6 und erst recht bei kleinem k):** TDM, Mini-DM, Eiskunstlauf, Fechten, Breaking, Tennis, I-Spy, Showcase, Speed-Schach,
  Climbing, Takeshi (ohne Bremse), Zeitfahren (kleines k), Gewichtheben (kleines k), Battlefield-Pod (knapp), Breaking-Gauntlet, Hatz (k=2).
- **Zu lang:** Hockey (484 s, alle k), Gewichtheben k=5/6 (368/442), Spurt-Hatz ab k=3 (302 bis 804 s), Basketball knapp (k=2: 370).
- **Messfalle:** `miss-spieldauer.mjs spurt` ohne Format-Hebel nimmt das Spurt-Format aus der Saat (Hash); Saat 1 ergibt Hatz (134 bis 804 s statt
  ~220). Der Host setzt das Format ausdrücklich. Das neue Skript setzt `spurtFormat: klassisch`.

## 1. Alle heute wirksamen Abspiel-Faktoren (Engine `public/mockups/battle-mode.engine.js`)

Wirkungsart: **A** = nur Anzeige (die Wiedergabe tickt mit (1/60)/Faktor, der zählende Lauf mit 1/60; Fingerabdruck und `wert()` unberührt),
**Z** = geht in Zeitspalten ein (Uhr, Zielzeiten, Zwischenzeiten, Respawn-/Strafsekunden = Sim-s × Faktor; gebucht wird in Sim-s),
**W** = Wertung/Inhalt. Beleg: `zeitFaktor()` Zeile 63369, `anzeigeBremse()` Zeile 63354, `bahnRestRaffer()` Zeile 63464.

| Faktor | Wert | gilt für | Art | Anmerkung |
|---|---|---|---|---|
| `ANZEIGE_BREMSE` Takeshi | 2 | Takeshi (Duell und Pod) | A | **Zeitlupe, Grund war „zu kurz“: verboten.** Wirkt nur in `loop()`; HUD „Zeitlupe ×2“ |
| `ANZEIGE_BREMSE` Climbing | 1,7 | Climbing Canyon (Standard-Wand: 1) | A | **verboten (Grund „zu kurz“)** |
| `bahnRestRaffer` | 3 (nach 4 s Zuschauzeit seit dem ersten Ziel) | nur Climbing | A | Raffer; macht die Wanduhr 25 bis 50 % kürzer als die Sechzigstel (60 bis 81 s statt 88 bis 139 s) |
| `ZEIT_DEHNUNG` | tdm 1,88; mini-dm 2,86 (nur altes Chassis, die FFA-Show läuft über `ms()`); fechten 1,62; battlefield 5,00 (Duell); spurt 11,14; staffel 14,65; time-trial 4,38; climbing 4,38 (Standard-Wand); takeshis-castle 2,17; basketball 0,93; hockey 2; gewichtheben 4; i-spy 3,0; eiskunstlauf 1,35; tennis 3,0 | je Disziplin | A + Z | Sim-Sekunden zu Zuschauer-Sekunden. Spurt, Staffel, Zeitfahren, Climbing, Takeshi, I-Spy, Eiskunstlauf sind der **Umrechner von Simulation auf natürliche Figurengeschwindigkeit** (Sim-Strecken sind in Zeit stark gestaucht); sie bleiben nach der neuen Regel. Basketball 0,93 ist ein Raffer (Dehnung unter 1, eingeführt 29.11., um 384 auf 356 s zu bringen): Grenzfall, siehe 4.3 |
| `CANYON_ZEIT_DEHNUNG` | 1,6 | Climbing Canyon (löst 4,38 ab) | A + Z | Umrechner wie oben |
| `BF_POD_ZEIT_DEHNUNG` | 2,4 | Battlefield im Vierer-Pod (Duell: 5,0) | A + Z | eigene Pod-Dehnung, 29.11. |
| `zeitFaktor()` Sonderfälle | 1 | Hockey-Shootout, Sandsack-Parallel-Szene | A | |
| `STAFFEL_ZEIT_DEHNUNG` (TS) | 14,65 | `lib/foundation/ergebnis-anzeige.ts`: gezeigte Staffel-Zielzeit der App | Z | Spiegel der Engine-Zahl, Test `tests/ergebnis-anzeige.test.ts` hält ihn |
| Anzeige-Takt TDM | `TDM_GEFECHT.taktSek` 1,7 s je Takt (Sim-Takt `wertung.takt` 0,5) | TDM-Gefecht | A | Wiedergabe-Takt des fertigen Protokolls, 3,4-fach gestreckt |
| Anzeige-Takt Battlefield-Pod | `BF_D5.taktSek` 2 s, `replayTempo` Weltpixel je Sim-s | Battlefield-Pod | A | |
| Mini-DM-Rundenshow | `ms(250)` je Takt, `ms(550)` je Platz, `ms(1500/1600)` Pausen, Tempo-Knopf 1×/2× | Mini-DM | A | Choreografie, nicht über Sim-Ticks |
| Zeitfahren-Startabstand | 3,0 Sim-s | Zeitfahren | **W** (Stempel `zeitfahrenStrecke`) | Inhalt, kein Anzeige-Faktor |
| Nutzer-Tempo | `speed` 1×/2×/4×, `finaleDrosseltJetzt`, `schnelldurchAktiv` | alle | A | Wahl des Zuschauers, kein Disziplin-Faktor |
| Raffer/Bremse aus #1785 | I-Spy 2,1 (heute 3,0), Eiskunstlauf 1,35, Spurt-Bremse 0,75 und Zeitfahren-Raffer 0,7 | | | I-Spy und Eiskunstlauf als Dehnung geblieben; Spurt-0,75 (29.11.) und Zeitfahren-0,7 (28.11.) zurückgenommen, stehen nicht mehr in der Engine |

**Einschränkung „nur Anzeige“.** `arena-spieltag-ansicht.ts` (Z. 247) vermerkt: Auf der Bahn weicht der gezeigte Endstand wegen der
anderen Tickgröße in Einzelfällen vom gebuchten ab (gemessen 1 von 12 Saaten bei Climbing); Bühnen sind bitgleich. Die Wertung bleibt die
gebuchte. Ein Wegfall der Dehnung hieße also nicht nur andere Zeitspalten, sondern auch weniger Abweichungen.

## 2. Neues Messwerkzeug

`scripts/miss-spieldauer-gebucht.mjs` (nur Messung, im Motor nichts geändert). Fälle: gebuchtes Format je Disziplin plus Varianten
(`--liste`). Je Fall und je Kadergröße k (Standard 2,3,4,5,6; Saaten 1,7,42):

- **Wand**: Playwright-Uhr (`page.clock`, 60 Bilder/s virtuell), vom Anpfiff (erster Tick, bei Mini-DM Klick auf „Start“ der Rundenshow) bis
  `done` bzw. bis die Endstand-Tafel der Rundenshow steht. Enthält setTimeout-Shows, Zwischenstand-Pausen, Raffer, Bremse.
  Standard nur für k=6 (`--uhr-k`), Mini-DM immer für alle k.
- **60stel**: Sechzigstel bis `vorbei()` / 60 × Bremse (`sondenLauf`), für alle k und Saaten.
- Kader-Umschlag wie der Host: vier echte Kader der Kader-Familie (`kaderfamilie-live-save.json`) als `heim`/`gast` auf k gekürzt,
  `miniDmFfaTeams`/`miniDmFfaK`/`miniDmFfaSaat` für die FFA-Show, `bahnPodAnzeigen`/`battlefieldPodAnzeigen` für Pods.
- `--engine=datei` misst eine andere Engine-Fassung (Variantenzweige `origin/claude/format-varianten-fundament-29-11` und
  `origin/claude/football-goalline-30-11`; dort liegen Basketball-Dreier, Gewichtheben-Schicht und Football-Goal-Line).
- **Gegenprobe Wand gegen 60stel (k=6, außer wo vermerkt):** TDM 95 / 96 s, Battlefield-Pod 216 / 218 s (k=2: 182 / 178, k=4: 192 / 154, Spreizung
  je Saat 146 bis 232 s), Mini-DM nur Wand (siehe 3), Hockey 484 / 484, Basketball 354 / 358, Staffel-Pod 203 / 206, Breaking 117 / 122. Abweichung
  höchstens 2 %, außer Climbing (Raffer) und Battlefield-Pod bei einzelnen Saaten (Streuung des Kampfs).
- Roh-JSON dieser Messung: `docs/design/spieldauer-alle-formate-30-11/` (`mess-*.json`; `mess-main.json` enthält für `spurt` den Saat-1-Hatz-Fehler,
  gültig ist `mess-spurt.json`).

## 3. Tabelle: gebuchtes Format, Dauer bei 1x (heutiger Stand; Median der Saaten, in s)

Spalten k=2 / 3 / 4 / 5 / 6 = Sechzigstel × Bremse (bei Climbing und Takeshi mit entfernter Bremse, siehe 5); **Wand k=6** = Wanduhr.
Band = 180 bis 360 s; „Anteil“ = wie viele der fünf Kadergrößen im Band liegen. Da k je Spiel gleichverteilt gezogen wird, ist der Anteil
die Wahrscheinlichkeit, dass ein Spiel im Band liegt.

| Disziplin | Format (gebucht) | k=2 / 3 / 4 / 5 / 6 | Wand k=6 | Mittel | Anteil im Band | Ursache, wenn außerhalb |
|---|---|---|---:|---:|:---:|---|
| TDM | Gefecht bis zum Ende (`spieleTdmGefecht`) | 76 / 64 / 76 / 80 / 96 | 95 | 78 | 0/5 | ein Gefecht, 23 Takte à 1,7 s; Inhalt zu kurz |
| Mini-DM | Vierer-FFA, Rundenshow | 24 / 37 / 48 / 59 / 71 | 71 | 48 | 0/5 | vier Rollenrunden, ~12 s je Spieler und Runde |
| Battlefield | Vierer-Pod, Fünf Punkte frei | 178 / 174 / 154 / 164 / 218 | 216 | 178 | 1/5 | knapp unter 180, Kampf streut (146 bis 232 s je Saat) |
| Basketball | Mannschaftsspiel (Dehnung 0,93) | 370 / 360 / 366 / 350 / 358 | 354 | 361 | 3/5 | knapp über 360 bei k=2 und 4; Dehnung unter 1 trägt es |
| Football | Mannschaftsspiel | 284 / 284 / 284 / 284 / 284 | 283 | 284 | 5/5 | im Band |
| Hockey | Feldspiel, Rollen, Torwart | 484 (alle k) | 484 | 484 | 0/5 | **zu lang**: 3 × 80 Sim-s × Dehnung 2 |
| Gewichtheben | Hantel-Duell | 144 / 218 / 294 / 368 / 442 | 441 | 293 | 2/5 | **linear in k**, 73 s je Heber |
| Showcase | Auftritt, drei Runden | 66 / 96 / 126 / 156 / 186 | 185 | 126 | 1/5 | 31 s je Spieler und drei Runden |
| Eiskunstlauf | Auftritt | 28 / 42 / 56 / 70 / 84 | 84 | 56 | 0/5 | 14 s je Spieler (Dehnung 1,35) |
| Breaking | Tag-Team | 34 / 64 / 88 / 104 / 122 | 117 | 82 | 0/5 | ~20 s je Spieler |
| Wettessen | Auftritt, drei Gänge | 188 (alle k) | 187 | 188 | 5/5 | im Band, k-unabhängig (alle gleichzeitig) |
| Speed-Schach | drei Partien je Brett | 74 / 112 / 148 / 186 / 222 | 222 | 148 | 2/5 | 37 s je Brett |
| I-Spy | Schatzsuche (Dehnung 3,0) | 62 / 94 / 124 / 156 / 186 | 185 | 124 | 1/5 | 31 s je Spieler |
| Tennis | Duell (Dehnung 3,0) | 60 / 90 / 120 / 152 / 182 | 181 | 121 | 1/5 | 30 s je Platz |
| Fechten | Duell nach Bahnen | 32 / 48 / 64 / 82 / 98 | 97 | 65 | 0/5 | 16 s je Bahn |
| Spurt | Hürdenlauf (klassisch) | 222 / 226 / 220 / 220 / 208 | 225 | 219 | 5/5 | im Band |
| Zeitfahren | lange Strecke, Startabstand 3,0 | 132 / 142 / 168 / 184 / 208 | 207 | 167 | 2/5 | Startabstand × Fahrer, kleines k kurz |
| Climbing | Canyon, **ohne Bremse 1,7** | 60 / 78 / 54 / 82 / 66 (Wand 48 / 41 / 35 / 41 / 37) | 37 | 68 | 0/5 | eine Wand, 31 Sim-s × 1,6; mit Raffer 35 bis 48 s |
| Staffel | Vierer-Pod | 174 / 168 / 184 / 190 / 206 | 203 | 184 | 3/5 | knapp unter 180 bei k=2 und 3 |
| Takeshi | Vierer-Pod, langer Kurs, **ohne Bremse 2** | 86 / 98 / 96 / 98 / 96 (Wand 85 / 97 / 99 / 96 / 101) | 101 | 95 | 0/5 | 24 Fallen; mit Bremse 2 waren es 172 bis 196 |

Die Referenzen **Battlefield-Duell** (80 / 102 / 148 / 110 / 146) und **Staffel-/Takeshi-Duell** (252 bis 266 bzw. ohne Bremse 54 bis 101) zeigt die Liga
nicht (Vierer-Pods, `VIERER_POD_DISCIPLINE_IDS`), sie stehen im Roh-JSON.

### 3.1 Format-Varianten (Registry `format-varianten.ts`: Standard + Variante je Disziplin, je Spiel gezogen)

| Variante | k=2 / 3 / 4 / 5 / 6 | Wand k=6 | Anteil im Band | Befund |
|---|---|---:|:---:|---|
| Hockey-Shootout (`hockeyModus`) | 192 / 202 / 294 / 198 / 252 | 250 | 5/5 | im Band (k=4 Wand 291 gegengeprüft: nicht monoton, vermutlich Verlängerung/Stechen) |
| Basketball-Dreier-Shootout | 218 / 218 / 288 / 182 / 218 | 217 | 5/5 | im Band |
| Gewichtheben „Die Schicht“ | 182 (alle k) | 180 | 5/5 | im Band, k-unabhängig (150 Sim-s plus Pause) |
| Football Goal-Line-Stand | 206 / 226 / 220 / 226 / 188 | 225 | 5/5 | im Band |
| Breaking-Gauntlet | 32 / 56 / 74 / 90 / 106 | 107 | 0/5 | zu kurz, ~18 s je Spieler |
| Spurt-Hatz | 134 / 302 / 470 / 636 / 804 | 796 | 1/5 | **zu lang ab k=3**: eine Welle = 15 Sim-s × 11,14 = 167 s, Wellenzahl wächst mit k |
| Spurt-HYROX | 226 / 224 / 222 / 222 / 216 | 223 | 5/5 | im Band |
| Climbing Standard-Wand | 76 / 82 / 82 / 72 / 78 (Wand 59 / 47 / 44 / 43 / 45) | 45 | 0/5 | zu kurz; als Variante nur mit Inhalt, siehe 4 |

## 4. Messung mit allen Anzeige-Faktoren auf 1 und „natürliche Geschwindigkeit“

Engine-Kopie mit `ZEIT_DEHNUNG` alle 1, `CANYON_ZEIT_DEHNUNG` 1, `BF_POD_ZEIT_DEHNUNG` 1, `ANZEIGE_BREMSE` leer, `BAHN_RESTRAFFER` 1 (nur Messkopie in
der Scratch-Ablage, nichts im Repo). Das ist die reine **Simulationsdauer**. k = 2 / 4 / 6, Sechzigstel; Wand bei k=6 in Klammern.

| Disziplin | Faktor 1 | heute (Faktoren drin), k=6 | Figurentempo heute [Fh/s] | Figurentempo bei Faktor 1 (hochgerechnet) |
|---|---|---:|---:|---:|
| TDM | 42 / 42 / 52 (51) | 96 | Figuren stehen | – |
| Mini-DM (FFA, `ms()` bleibt) | 24 / 48 / 71 | 71 | – | – |
| Battlefield-Pod | 76 / 66 / 92 (90) | 218 | ~1,2 | ~3 |
| Basketball | 398 / 392 / 386 (380) | 358 | 3,9 | 3,6 |
| Football | 284 (283) | 284 | 4,2 | 4,2 |
| Hockey | 242 (242) | 484 | 2,1 | 4,2 |
| Gewichtheben | 38 / 74 / 112 (111) | 442 | Figuren stehen | – |
| Showcase | 66 / 126 / 186 | 186 | 6,3 | 6,3 |
| Eiskunstlauf | 22 / 42 / 62 | 84 | 3,5 | 4,8 |
| Breaking | 34 / 88 / 122 | 122 | steht | – |
| Wettessen / Speed-Schach | 188 / 74 bis 222 | wie heute | steht | – |
| I-Spy | 22 / 44 / 64 | 186 | 3,8 | 11,3 |
| Tennis | 22 / 42 / 62 | 182 | steht | – |
| Fechten | 20 / 42 / 62 | 98 | 2,9 | 4,8 |
| Spurt klassisch | 20 / 20 / 20 | 208 | 1,4 | **15,8** |
| Zeitfahren | 30 / 40 / 48 | 208 | 1,7 | 7,6 |
| Climbing (Canyon) | 38 / 34 / 42 (41, Raffer 1) | 66 | 1,6 | 4,4 |
| Staffel-Pod | 12 / 14 / 16 | 206 | 1,9 | **27,7** |
| Takeshi-Pod | 40 / 44 / 46 (47) | 96 | 0,8 (Median, mit Bremse 2) | 1,6 bis 1,8 (gemessen ohne Bremse, Dehnung 2,17 drin) |
| Hockey-Shootout, Dreier, Schicht, Goal-Line | unverändert | | | |
| Gauntlet | 32 / 74 / 106 | 106 | | |
| Hatz | 12 / 44 / 74 | 804 | | |
| HYROX | 22 / 20 / 20 | 216 | | |
| Climbing Standard-Wand | 18 / 20 / 18 | 78 | | |

Figurentempo „hochgerechnet“ = Lauf × Dehnung × Bremse aus `data/generated/tempo-je-disziplin.json` (bei k=6), nicht gemessen; die Bremse wirkt
exakt proportional auf die Zahl der Sechzigstel je Wandsekunde. **Folge für die neue Regel:** Dehnung und Bremse sind bei Spurt (11,14), Staffel (14,65),
Zeitfahren (4,38), I-Spy (3,0) und Climbing (4,38 bzw. 1,6) keine Zeitlupe, sondern die Umrechnung der Sim-Strecke auf Figurentempo; mit Faktor 1 liefen
die Figuren 4- bis 28-mal schneller, und die Simulation dauerte 14 bis 64 s. Diese Faktoren bleiben darum richtigerweise, die Dauer muss aus
Inhalt kommen (Abschnitt 5 und 6). **Für Takeshi und Climbing** gilt: Bremse entfernen (Takeshi 2, Climbing 1,7); die Dehnung (Takeshi 2,17, Climbing 1,6) ist
der Umrechner und bleibt.

### 4.1 Takeshi und Climbing ohne Bremse (Messung)

| | Dauer ohne Bremse k=2 / 3 / 4 / 5 / 6 | Wand k=6 | Figurentempo [Fh/s] |
|---|---|---:|---|
| Takeshi-Pod | 86 / 98 / 96 / 98 / 96 | 101 | **Lauf 1,62 bis 1,76, Median 1,1, p95 2,3 bis 2,6** (mit Bremse 2: Median 0,82, also kriechend) |
| Takeshi-Duell | 54 / 88 / 94 / 90 / 100 | 101 | Lauf 1,71 bis 1,86, p95 2,4 bis 2,75 |
| Climbing Canyon (Sechzigstel, ohne Raffer) | 60 / 78 / 54 / 82 / 66 | 37 (mit Raffer 3×) | Lauf 1,61 × 1,7 = ~2,7 hochgerechnet, p95 ~3,9 (der Messhaken fand im kurzen Lauf keine Figuren) |

Die natürliche Geschwindigkeit liegt bei Takeshi **im Band 1 bis 3**, ohne Bremse läuft der Kurs aber nur 85 bis 101 s. Climbing liegt ohne Bremse
am oberen Bandrand (~2,7; Spitzen knapp darüber), der Raffer ×3 nach dem ersten Ziel verkürzt zusätzlich auf 35 bis 48 s und ist ebenfalls ein Raffer, der
zu streichen oder durch längere Inhalte überflüssig wird. Beide brauchen etwa das Zwei- bis Dreifache an Inhalt.

## 5. Vorschläge, nur Inhalt (keine Anzeigebremse)

Grundlage: Dauer im Band 180 bis 360 s **bei jedem k**. Ausgangsdauer D(k) aus Abschnitt 3 (Faktoren, die natürliche Geschwindigkeit herstellen, bleiben).
**Wirkung auf rho** nach dem Muster aus `spieldauer-angleichen-29-11.md` Abschnitt 5 (Spearman-Brown-**Obergrenze**, `rho' = rhoSaison · √(n V / (1 + (n−1) V))`,
V = (rho Spiel / rho Saison)², n = neue Dauer / alte Dauer; Eingaben aus `data/generated/disziplin-abnahme.json`). Mehr Ereignisse heben nur die Verlässlichkeit; gemessen kam bei Hockey und
Bühne etwa die Hälfte bis zwei Drittel der Obergrenze an. **Wirkung auf Pp:** läuft jeder Block mit demselben Rezept, bleibt das Attributbudget gleich, erwartet ist die
heutige Pp-Abweichung (jeweils neu messen, Pflicht, Schranke 25). Jede Wertungsänderung braucht den Stempel nach Muster `buehneInhalt` (neues Spiel ab Saison 1,
laufender Spielstand ab nächstem Saisonwechsel, Rückweg `…=alt`, Fingerabdruck-Zeilen der alten Regel außerhalb von `GESAMT`, neue C2-/E1-Anker).

### 5.1 Ein gemeinsamer Mechanismus für alle k-abhängigen Disziplinen: Blockzahl nach k

Die meisten Disziplinen sind kurz, weil ein Block (ein Satz, ein Gefecht, eine Partie, eine Auftrittsrunde) je Spieler abläuft und die Dauer bei kleinem k
entsprechend schrumpft. Regel: **Blockzahl d(k) = ⌈180 / D(k)⌉**, die Punkte aller Blöcke werden summiert (Zwischenstand-Pause 3 Sim-s wie bei „Bühne mehr Inhalt“).
Für D(k) ≥ 180 bleibt es bei einem Block, sonst liegt das Ergebnis zwischen 180 und 360 s. Ergebnis je Disziplin (d für k = 2 / 3 / 4 / 5 / 6, Dauer danach):

| Disziplin | Block | d(k) | Dauer danach | rho je Spiel (heute → Obergrenze) | Aufwand |
|---|---|---|---|---|:---:|
| TDM | Gefecht, Best of 3, Seitenwechsel, gewertet nach Siegen/Ausgeschalteten | 3 / 3 / 3 / 3 / 2 | 228 / 192 / 228 / 240 / 192 | 0,91 → 0,927 bis 0,933 | M |
| Showcase | Auftrittsrunde (heute 3 Runden) | Runden 9 / 6 / 5 / 4 / 3 | 198 / 192 / 210 / 208 / 186 | 0,881 → 0,885 bis 0,926 | M |
| Eiskunstlauf | Programm (Kurzprogramm, Kür, Schaulauf …) | 7 / 5 / 4 / 3 / 3 | 196 / 210 / 224 / 210 / 252 | 0,926 → 0,952 bis 0,965 | M |
| Breaking | Umlauf (jeder kommt dran) | 6 / 3 / 3 / 2 / 2 | 204 / 192 / 264 / 208 / 244 | 0,915 → 0,929 bis 0,945 | M |
| Speed-Schach | Partie (heute 3 je Brett) | 3 / 2 / 2 / 1 / 1 | 222 / 224 / 296 / 186 / 222 | 0,949 → 0,946 bis 0,968 | S |
| I-Spy | Runde/Halle | 3 / 2 / 2 / 2 / 1 | 186 / 188 / 248 / 312 / 186 | 0,831 → 0,838 bis 0,913 | M |
| Tennis | Satz | 3 / 2 / 2 / 2 / 1 | 180 / 180 / 240 / 304 / 182 | 0,861 → 0,869 bis 0,930 | M |
| Fechten | Gefecht (Bahnen) | 6 / 4 / 3 / 3 / 2 | 192 / 192 / 192 / 246 / 196 | 0,870 → 0,912 bis 0,942 | M |
| Breaking-Gauntlet | Kette | 6 / 4 / 3 / 2 / 2 | 192 / 224 / 222 / 180 / 212 | 0,856 → ≈0,90 | M |

Hinweise: Bei Showcase gilt „Runden 9/6/5/4/3“ wegen Zeitbudget je Auftritt (~10 s, Budget ~18 Auftritte). Bei kleinem k sind d = 6 bis 7 viele Wiederholungen
(Eiskunstlauf, Fechten, Breaking): sinnvoller sind dort **verschiedene** Blöcke statt Wiederholung (Eiskunstlauf Kurz/Kür/Schau mit eigenem Rezept je Programm; Fechten steigende Trefferzahl
je Gefecht; Breaking Waffenstufen je Umlauf wie die Geräte-Eskalation es heute kennt). Die rho-Obergrenze ist die Spanne k=2 bis k=6 (n = Zieldauer 200 s / D(k)).
Alle Zahlen liegen ≥ 0,75 und oberhalb der heutigen; kein rho-Risiko, Pp-Risiko nur bei neuen Rezepten je Block.

### 5.2 Weitere Disziplinen, einzeln

| Disziplin | Heute | Vorschlag (Inhalt) | Dauer danach | rho / Pp | Aufwand |
|---|---|---|---|---|:---:|
| **Mini-DM** | 24 bis 71 s (Rundenshow ~6 s je Runde bei k=2) | Mehr Show reicht nicht (bei k=2 wären es 8 Wiederholungen). Die vier Rollenrunden werden **echte Live-Gefechte** (je Runde ~45 s im TDM-Chassis, Vier-Ecken-Anzeige, Takt-Protokoll steht schon im Ergebnis), danach Finale der besten zwei. `docs/design/spieldauer-angleichen-29-11.md` 5.2 | ~190 bis 240 s | Rundenwertung unverändert (Protokoll), Eventplatz-Rho 0,865 bis 0,872 bleibt; neue Messung nötig | **L** |
| **Gewichtheben** (Hantel) | 144 bis 442 s | **Versuche je Heber nach k** statt fest 3: 5 / 3 / 2 / 2 / 2 (Budget ~9 Versuche je Seite à ~24 s) | 244 / 219 / 196 / 245 / 293 | rho 0,887 bei k=6 mit 2 Versuchen ≈ 0,87 (n 0,7), bei k=2 ≈ 0,90; Pp 7,9/5,2 unverändert erwartet | S bis M |
| **Hockey** (Feldspiel) | 484 s (3 × 80 Sim-s, Dehnung 2 bleibt) | **2 Perioden × 80 Sim-s** (oder 3 × 55) | 320 s | Spielzeit −33 %; Hockey zeigte bei doppelter Zeit keinen rho-Gewinn (CLAUDE.md), also ≈ 0,80 bis 0,81 statt 0,815 (Obergrenze nach unten 0,77, gemessene Flachheit spricht für ~0,80); Pp 17,3/19,9 neu messen | S |
| **Basketball** (nur falls 0,93 als Raffer gelten soll) | 350 bis 370 s mit Dehnung 0,93; mit 1,0 380 bis 398 s | Viertel 90 → 82 Sim-s | ~350 s mit Dehnung 1,0 | Spielzeit −9 %, rho 0,853 praktisch unverändert (±0,003) | S |
| **Battlefield-Pod** | 154 bis 218 s (Mittel 178; Streuung je Saat 146 bis 232 s) | Punkteziel der Domination 160 → 190 (+19 %) | ~190 bis 260 s | rho je Kampf 0,882 bis 0,936 flach bis leicht besser, Pp 6,0 bis 11,8 neu messen | S |
| **Staffel-Pod** | 168 bis 206 s | Strecke je Bein +8 % | ~182 bis 222 s | rho 0,958 → ≥ 0,96, Pp 14/17,3 | S |
| **Zeitfahren** | 132 bis 208 s | Strecke weiter verlängern (heute ×1,4 gegenüber der alten Strecke, Stempel `zeitfahrenStrecke`; Startabstand 3,0 bleibt), für k=2 etwa ×1,8 der alten Strecke | 150 bis 235 s (k=2: ~185 s mit ×1,8 nötig) | rho 0,932 → 0,934 (flach), Pp 12/12,5 | M |
| **Climbing** (Canyon, ohne Bremse) | 54 bis 82 s (Wand 35 bis 48 s mit Raffer) | **dreimal so lange Route in drei Gebieten** (Chris: doppelt so lang, die Kamera folgt wie beim Zeitfahren; gemessen reicht ×2 nur auf 108 bis 164 s, also ×3: Wand, Überhang/Kamin, Gipfelgrat), Raffer ×3 entfällt (ein Gebiet je Etappe, Zwischenzeit je Gebiet) | ~162 bis 246 s (k=4: ~162 s: ×3,4 oder ein Finalanstieg) | rho 0,815 → ≤ 0,88 bis 0,885, realistisch 0,84 bis 0,86; **Pp 16,3/23,8 liegt am Limit 25**, je Gebiet dasselbe Rezept, sonst Rezept je Gebiet gegen den Matrixbezug prüfen | **L** |
| **Climbing Standard-Wand** (Variante) | 43 bis 59 s Wand | nur mit Variante „drei Wände“ (wie oben) freigeben, sonst nicht ziehen | ~130 bis 250 s | wie Climbing | M (gemeinsam) |
| **Takeshi** (ohne Bremse 2) | Pod 85 bis 101 s, Duell 54 bis 101 s | **mehr Hindernisse und Stationen**: zweiter Kursabschnitt (Burghof-Innenhof, Rückweg), 24 → ~50 Fallen (×2,1); Nervenkosten und Burgpunkte-Faktor neu nach dem Muster 29.11. (0,75 → ≈ 0,4; 14/24 → 14/50) | ~190 bis 215 s (natürliches Tempo 1,6 bis 1,8 Fh/s bleibt) | rho 0,869 → ≤ 0,909, Ausscheidequote bei k=4 auf ~26 % halten; **Pp 21/24,1 ist der schlechteste Wert der Liga**, ohne Neuabnahme kein Merge | **L** |
| **Spurt-Hatz** (Variante) | 134 / 302 / 470 / 636 / 804 s | **höchstens eine Zwischenwelle**: erste Welle scheidet N−4 aus (statt 2), danach Finale der Vier; bei k=2 (N=4) zweite Finalwelle (Stechen) | 301 s (k≥3), ~290 s (k=2) | die erste Welle entscheidet mehrere Ränge auf einmal: nichtFinale-Rauschen 0,25 → ~0,12 halten, sonst fällt rho; Spurt-Mischung rho 0,87/0,951, Pp 17,7/22 neu messen; **Risiko mittel** | M |
| **Wettessen, Football, Spurt klassisch, HYROX, Schicht, Dreier, Goal-Line, Shootout** | im Band | nichts | | | – |

### 5.3 Reihenfolge, Empfehlung

1. **S, sofort, geringes Risiko:** Hockey 2 Perioden, Gewichtheben Versuche nach k, Battlefield-Pod-Punkteziel, Staffel-Pod +8 %, Basketball-Viertel (optional).
2. **M, ein Muster („Blockzahl nach k“) in einer PR:** TDM, Showcase, Speed-Schach, Tennis, I-Spy, Fechten, Eiskunstlauf, Breaking (+ Gauntlet) mit gemeinsamem Stempel (`blockZahl`), gemeinsamer Anker-Neuberechnung.
3. **L, eigene Aufträge:** Climbing (Route ×3, drei Gebiete, Kamera), Takeshi (zweiter Kursabschnitt), Mini-DM (Live-Gefechte), dazu Hatz (M) und Zeitfahren (M).
4. **Mit der Variantenregistry abstimmen:** Climbing Standard-Wand, Breaking-Gauntlet und Hatz sollten erst in die Ziehung, wenn sie im Band liegen.

## 6. Offene Fragen, Grenzen der Messung

- k wird per Kader-Umschlag auf die ersten k der Kader-Familie gekürzt (nicht die Einsatzliste); Kampf-Disziplinen streuen deshalb je Saat (Battlefield 146 bis 232 s).
- Wand nur für k=6 (und Climbing/Takeshi/Mini-DM/TDM k=2,4, Battlefield-Pod k=2,4, Hockey-Shootout k=2,4 für alle k oder als Gegenprobe); die übrigen k nur als Sechzigstel. Beide stimmen innerhalb von 2 % überein.
- Figurentempo bei k<6 ist nicht gemessen; der Messhaken von `miss-tempo-je-disziplin.mjs` fand beim kurzen Climbing-Lauf ohne Bremse keine Figuren, der Wert 2,7 ist hochgerechnet.
- Pausen (Leertaste, Viertelpausen) und Vorstellung/Countdown/Endstand-Nachlauf sind nicht enthalten.
- Hockey-Shootout k=4 (294 s) fällt aus der Reihe (192 bis 252 bei k=2,3,5,6); vermutlich Stechen. Ein Blick in den Shootout-Ablauf lohnt, ob 294 s regulär sind.
- Die rho-Obergrenzen sind Rechnung, keine Messung (Formel in 5, Eingaben aus `data/generated/disziplin-abnahme.json`); jede Umsetzung braucht die echte Abnahme.

## 7. Reproduzieren

    flock /tmp/oly-aufnahme.lock node scripts/miss-spieldauer-gebucht.mjs --k=2,3,4,5,6 --saaten=1,7,42 --uhr-k=6 --json=ausgabe.json
    flock /tmp/oly-aufnahme.lock node scripts/miss-spieldauer-gebucht.mjs basketball-dreier gewichtheben-schicht --engine=<Engine des Zweigs format-varianten-fundament-29-11>
    flock /tmp/oly-aufnahme.lock node scripts/miss-spieldauer-gebucht.mjs football-goalline --engine=<Engine des Zweigs football-goalline-30-11>
    flock /tmp/oly-aufnahme.lock node scripts/miss-spieldauer-gebucht.mjs --liste
