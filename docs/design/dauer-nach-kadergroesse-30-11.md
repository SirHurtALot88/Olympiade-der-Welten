# Dauer beim vollen Kader (30.11.)

Chris, 30.11.: Jede Disziplin dauert beim **vollen Kader (6) 3 bis 5 Minuten, Ziel um 4**, bei natürlicher Abspielgeschwindigkeit: keine Zeitlupe, sondern mehr Inhalt.
**Korrektur am selben Tag:** mit weniger Spielern ist ein Spiel entsprechend kürzer und wird **nicht** gestreckt. Die Blockzahl ist deshalb für jedes k dieselbe
(die des vollen Kaders). `ANZEIGE_BREMSE` und `ZEIT_DEHNUNG` sind nicht angefasst. Ausgangslage: `docs/design/spieldauer-alle-formate-30-11.md`.
(Der erste Anlauf mit Blockzahl nach k, `DAUER_BLOECKE[d][k]`, ist verworfen; seine Messungen stehen nicht mehr in dieser Doku.)

## 1. Was gebaut ist

Mechanismus nach dem Muster `buehneInhalt` (29.11.): `DAUER_BLOECKE[disziplin]` im Motor (`public/mockups/battle-mode.engine.js`), gespiegelt in
`lib/resolve/dauer-nach-kadergroesse.ts` (Wächter-Test vergleicht beide). Jeder Block rechnet wie der bisherige Einzelblock, gewertet wird die Summe; das
Budget je Attribut bleibt gleich (Pp wie vorher), rho wächst über die Verlässlichkeit. Vor jedem neuen Block hält die Bühne an und zeigt die Zwischenstand-Tafel
(bestehende Block-Pause; `spielpauseHaelt()` aus #1812 ist die Leertasten-Pause und davon unabhängig).

| Disziplin | Blöcke (jedes k) | Block heißt | Sehen |
|---|---|---|---|
| Showcase | 4 | Runde | Runde 2ff.: Führende zuletzt, Jury-Urteil je Runde |
| Speed-Schach | 3 (unverändert) | Partie | eigene Zugfolge, Uhr 3:00 je Partie, Matchstand am Brett |
| Eiskunstlauf | 3 | Programm | je Programm Kurzprogramm, dann Kür |
| Fechten | 2 | Runde | Runde 1 auf allen Bahnen, dann Runde 2 (blockweise statt Bahn für Bahn) |
| Tennis | 3 × 4 Durchgänge | Runde | Runde 1 aller Plätze, dann Runde 2 |

Wettessen ist k-unabhängig und bleibt. **Nicht gebaut (offen, eigener Auftrag):** Breaking, I-Spy, TDM.

**Optik:** Die Zwischenstand-Tafel ist für Showcase, Eiskunstlauf, Fechten und Tennis eine kompakte Karte unten links (Titel, Stand in Heim-/Gastfarbe), damit sie weder Spieler
noch das Ereignis-Banner verdeckt; Speed-Schach und Wettessen behalten ihre Karte. Die Fußtexte bei Fechten und Tennis nennen die Blöcke („2 Runden zu je 9 Gängen (3 Perioden)“,
„3 Runden zu je 4 Ballwechseln je Platz“).

## 2. Stempel und Rückweg

- `seasonState.dauerRegel = { seasonId, regel }`, ein Stempel für die fünf Disziplinen (Lade-Migration, Buchung). **Vorgabe „neu“**: neues Spiel ab Saison 1, laufender Spielstand ab dem
  nächsten Saisonwechsel, gebuchte Spieltage bleiben. Abfrage nur `dauerRegelFuer()`. Rückweg `OLY_DAUER_REGEL=alt`, Notbremse `aus-sofort`, nur Server (compose, `.env.example`, Dockerfile, `oly-image.yml`).
- Kader-Umschlag `formatByDisciplineId.dauer`, Eingabe-Hash, `scripts/pruefe-saisonwechsel-stempel.ts`. Ein älterer Stempel `buehneInhalt = alt` gewinnt (ein Block).
- Messhebel `window.__arena.dauerBloecke("alt"|"neu"|null)`; `--dauer=` in `miss-alle-disziplinen.mjs` und `messe-arena-einfluss.mjs`, `--dauer-alt` im Fingerabdruck.

## 3. Anker (PP, C2, E1)

Die PP-Referenz, die C2- und die E1-Anker sind auf die Blockzahl der Ziehung gezogen (Showcase/Speed-Schach drei, die übrigen einer). Statt die Dateien neu zu ziehen,
wird der Roh-Wert der neuen Blockzahl über eine **gemessene Quantil-Abbildung** auf die Skala der Referenz zurückgeführt (gleiche Lage in der Verteilung, die engere Streuung der
Summe über mehr Blöcke bleibt erhalten): `data/generated/dauer-wert-faktor.json` (je Disziplin und k die Quantile p1..p99,5 unter alter und neuer Blockzahl, Kader-Familie, 48 Spiele,
Skript `scripts/miss-dauer-wert-faktor.mjs`). Die alte Regel ist „kein Faktor“ (entspricht `inhaltAlt`, die Dateien bleiben unverändert).
- PP: `ppFuerArenaBoxscoreEintrag(... dauerFaktor)` (Buchung `computeIndividualBoxscorePpsFromFixtureResults`, HUD-Erwartung `arenaPpsQuantile`) — gezeigt = gebucht.
- E1: Punkte-Marge (nur Showcase, Eiskunstlauf) durch das gemessene Margenverhältnis geteilt (`margeFaktor` in `ergebnis-skala-anwenden.ts`); Solo-Duelle und Brettpunkte bleiben bei 1.
- Prüfung `scripts/pruefe-dauer-anker.ts` (andere Saaten als die Messung): PP-Mittel und p90 alt gegen neu je Disziplin und k, alle 25 Zeilen innerhalb 0,05 PP (ohne Faktor wären die PP um das 2- bis 17000-fache verschoben). Ergebnis „ANKER STIMMEN“.
- E1-Marge ist nur über Medianverhältnisse abgeleitet, nicht gegen einen Ligalauf geprüft. Die Referenz-JSONs tragen weiter den alten `motorSha1`; `pps-referenz-frische` bleibt wie auf main (continue-on-error, jede Motoränderung macht alle Referenzen „veraltet“).

## 4. Dauer, rho, Pp (voller Kader, k=6)

| Disziplin | Dauer vorher → nachher (s) | rho je Spiel vorher → nachher | Pp (alt → neu A / B) |
|---|---|---|---|
| Showcase | 186 → 250 | 0,881 → 0,905 | 12,4 → 10,8 / 12,3 |
| Speed-Schach | 222 → 222 | 0,949 → 0,949 | 11,9 → 11,9 / 11,7 |
| Eiskunstlauf | 84 → 260 | 0,926 → 0,944 | 17,7 → 10,4 / 9,9 |
| Fechten | 98 → 200 | 0,870 → 0,917 | 14,2 → 11,9 / 13,0 |
| Tennis | 182 → 236 | 0,861 → 0,887 | 14,7 → 11,7 / 8,4 |

Dauer = Sechzigstel im gebuchten Format (`miss-spieldauer-gebucht.mjs`, Wand k=6: 248/222/259/199/235). Stichprobe k=2 (nicht gestreckt, kürzer): Showcase 90, Speed-Schach 74, Eiskunstlauf 92, Fechten 70, Tennis 90 s; rho k=2:
Showcase 0,848, Speed-Schach 0,967, Eiskunstlauf 0,950, Fechten 0,917, Tennis 0,942 (alle ≥ 0,75).

## 5. Fingerabdruck

| | Wert |
|---|---|
| GESAMT main (= `--dauer-alt`) | `4a6c6fb7e51f` |
| **GESAMT nachher** | **`8e4857a35a53`** (93 Einträge) |
| `DAUER-ALT` (30 Zeilen, außerhalb von GESAMT) | `b387ed1c799b` |

Bewegt sind nur `spiele showcase|eiskunstlauf|tennis|fechten` und `spieleBuehneDuell fechten|tennis`. Die übrigen Schutzsummen sind unverändert; `EIN-MASS-ALT`, `WERTUNGSMODUS-ANDERS/-HEUTE` rechnen im Skript mit `dauerBloecke("alt")`.

## 6. Abgleich: Bildfolge über das ganze Spiel (k=6, 1920×1080, Stichprobe 2560×1440)

`scripts/pruefe-dauer-bildfolge.mjs <disziplin>`: virtuelle Uhr, Tempo 1x, Anpfiff bis Ende, prüft automatisch Dauer, Zeitsprünge, Zeiger in der Tafel-Pause, Spieluhr in der Pause und Endstand gegen die Sonde
(gebuchte Rechnung, gleiche Saat und Kader). Berichte `bildfolge-*.json`, Tafel- und Endbilder (`*-tafel-*.jpg`, `*-ende.jpg`) liegen in `dauer-nach-kadergroesse-30-11/`.

| Disziplin | Dauer (s) | Band 180–300 | Zeitsprünge | Zeiger in Pause bewegt | Tafeln | Endstand = Sonde |
|---|---|---|---|---|---|---|
| Showcase | 244 (2560: 243) | ja | keine | 0 | 3 | 7814 : 6832 gleich |
| Speed-Schach | 215 | ja | keine | 0 | 6 (je Brett nach Partie 1, 2) | gleich |
| Eiskunstlauf | 254 | ja | keine | 0 | 2 | 10726 : 10480 gleich |
| Fechten | 196 | ja | keine | 0 | 1 | 1,5 : 4,5 gleich |
| Tennis | 232 | ja | keine | 0 | 2 | 2 : 3 gleich |

**Die Spieluhr zählt in der Tafel-Pause weiter** (alle fünf): die Bühne enthüllt nichts (Zeiger steht), die Uhr in der Kopfzeile läuft die 3 Sekunden mit. Das ist das alte Verhalten der Block-Pause; wer die Uhr anhalten will, ändert das gemeinsam für Showcase, Wettessen, Speed-Schach.

## 7. Offen / nicht gemacht

- **Abgleich in der echten Foundation-App nicht gemacht.** Der Dev-Server lief auf einer Kopie des Live-Abbilds (`/tmp`, nur lesend genutzt), aber der Spieltag 2 der Kopie verlangt Taktik von allen 32 Teams (Gewichtheben & Schach), bevor die Arena startet; einen Spieltag mit Tennis, Fechten, Eiskunstlauf oder Showcase auf k=2/6 dort herzustellen
  brauchte einen eigenen Auto-Run-Aufbau (Muster `scripts/screenshot-nach-dem-spieltag.ts`). Die Bildfolgen kommen von der Motor-Seite (`public/mockups/battle-mode.html`), die dieselbe Engine zeigt, ohne die App-Hülle.
- Bildfolge bei k=2 (Tennis) und die 2560-Stichprobe für Tennis fehlen (Budget). 2560 nur für Showcase.
- Breaking, I-Spy, TDM (eigener Auftrag).
- Zwei Tests sind auch auf main rot (geprüft an `origin/main`): `tests/arena-node-chromium-mathe.test.ts` (kein Chromium 1223 in dieser Umgebung; `tests/arena-node-runner-paritaet.test.ts` scheitert an derselben Ursache, dort nur auf dem Branch geprüft) sowie zwei `tsc`-Fehler in `tests/climbing-format.test.ts` und `lib/battle/arena-node-motor.mjs`.
