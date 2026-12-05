# Hockey kürzer: 3 × 40 Sim-s, Validität statt Uhr (01.12.)

Auftrag (Chris): jedes Match dauert beim vollen Kader (k=6) 3 bis 5 Minuten, Ziel 4; das Abspieltempo bleibt natürlich und gleich (keine Zeitlupe,
kein Raffer). Hockey dauerte 484 s (3 Drittel zu 80 Sim-s); der Hebel `hockeyDauer` der Spielzeit-Regel „kurz“ stand noch auf 80, weil kürzere Drittel
rho je Spiel unter die Mindestschranke drückten (`lange-disziplinen-kuerzen-30-11.md` Abschnitt 4). Ziel: k=6 auf 220 bis 280 s, weiter drei Drittel,
rho je Spiel ≥ 0,80 (mindestens 0,75), Pp ≤ 25 — über die **Validität**, nicht über die Uhr.

**Ergebnis:** 3 × 40 Sim-s, **k=6 245 s** (Wanduhr, Tempo 1×; vorher 484 s). **rho je Spiel 0,813** (miss-alle n=24; n=48: 0,808; nur gekürzt 0,715; heute bei
80 Sim-s 0,815), Saison 0,923, jede Feldgröße über 0,75 (2 je Seite 0,778, 3–5 je Seite 0,84–0,88). Pp: Abschnitt 4. Matrix und `battle-mode.rezepte.js`
unverändert, kein Override.

## 1. Was gebaut ist

Alles hängt an der bestehenden Spielzeit-Regel (`seasonState.spielzeitRegel`, `lib/resolve/spielzeit-regel.ts`); Hockey war schon Teil des Stempels,
des Umschlags (`formatByDisciplineId.spielzeit`) und des Eingabe-Hashs. Neu ist nur der Inhalt der Regel „kurz“ für Hockey (Motor `SPIELZEIT_KONSTANTE.kurz`,
`hockeyDauer` und das Paket `hk`):

| Baustein | Konstante | Wirkung |
|---|---|---|
| Drittel | `hockeyDauer` 80 → **40** | drei Drittel bleiben, die Drittelpausen bleiben (die Pause hält das Spiel an) |
| **Zweikampf-Schärfe** | `hk.schaerfe` 2 um `mitte` 55, Grenzen 1 / 115, nur auf `nur` = ABSCHLUSS, SCHUSS_FERN, TEAMGEIST, ABWEHR, AUFBAU | diese fünf Teilwerte des Spiels werden in `bauFeldspiel` um 55 doppelt gespreizt (65 → 75, 45 → 35). Zweikampf am Puck (Stockcheck, Check, Kontest, Block: ABWEHR gegen AUFBAU/TEAMGEIST), Passweg (AUFBAU, TEAMGEIST) und Abschluss (ABSCHLUSS, SCHUSS_FERN) entscheiden sich im kurzen Spiel deutlicher nach dem Abstand der Teilwerte. Die Teilwerte kommen weiter aus den Matrix-Attributen über das Rezept der Regel „rollen“; nur ihre Wirkung ist steiler. Nicht geschärft: LAUFTEMPO und AUSDAUER (Figurentempo und Puste bleiben), ZWEITCHANCE, SCHUSS_NAH, PARADE, TECHNIK (health- und awareness-lastig, Abschnitt 4) |
| Spielerwert | `hk.wert`: Tore 0,75 / xG 2,25 (vorher 1,5 / 1,5), erwartete Vorlagen ×1,5, Schussvolumen 0,2 (vorher 0,3), Abpraller 0,2 | Tore ¼, xG ¾ wie im Shootout (Tore sind der lauteste Einzelposten: ICC je Spiel 0,23 gegen 0,48 für xG); Vorlagen schwerer, weil der Playmaker 10 Eignungspunkte unter dem Scorer lag (Abschnitt 3); das bloße Schussvolumen leichter |
| Torwart-Basis | `hk.twBasisJe` 2 Feldspieler: 18 (vorher 30), 3: 14 (vorher 17,5); 4 und 5 unverändert | im kürzeren Spiel wächst der Feldspieler-Wert langsamer; bei 3 und 4 je Seite stand der Torwart sonst strukturell oben (3 je Seite 0,777 → 0,837 im Offline-Raster) |

**Nur im Feldspiel der Regel „rollen“** (`hkK` je Spiel in `bauFeldspiel`): Torwart-alt, Rollen-alt und der Shootout spielen unverändert, auch mit
80-s-Dritteln — kurze Drittel ohne das Paket fielen auf 0,715. Keine neuen Felder an Spielerobjekten (Fingerabdruck); die Schärfe ändert nur die Teilwerte,
die `bauSpieler` ohnehin setzt. Messhebel: `window.__arena.spielzeit({hockeyDauer, hk:{schaerfe, nur, oben, wert:{…}, twBasisJe:{…}}})`; die Rohposten je
Spieler kommen über `disziplinProbe(…, {hockeyRollenDiag:true})` (`hk.roh`, nur Diagnose).

Gezeigt = gebucht: Boxscore O/D/Abzüge und Spielerwert rechnen dieselbe Funktion `hkWertTeile` mit denselben Gewichten (Test
`tests/hockey-kuerzer-01-12.test.ts`); die Regel reist wie bisher im Umschlag zu Host, Chromium-Runner und Node-Motor.

## 2. Die rho-Zerlegung vorher und nachher

rho(ein Spiel) = Validität × Wurzel(Verlässlichkeit); Validität = rho Saison. Kader-Familie live-save, `OLY_FORM_MODUS=echt`, Node-Motor, n=48 je Paarung,
Median über fünf Paarungen (`disziplinProbe` mit Rollen-Diagnose, dieselbe Rechnung wie `miss-alle-disziplinen.mjs`).

| Stand | Drittel | rho je Spiel | Validität (Saison) | Verlässlichkeit (rho/Validität)² | nur Feldspieler je Spiel / Saison |
|---|---:|---:|---:|---:|---|
| heute (main) | 80 | 0,795 | 0,860 | 0,85 | 0,790 / 0,853 |
| nur gekürzt | 40 | 0,715 | 0,839 | 0,73 | 0,685 / 0,900 |
| + Schärfe aller Teilwerte (verworfen, Pp 71) | 40 | 0,795 | 0,888 | 0,80 | 0,758 / 0,891 |
| **Paket (fünf Teilwerte geschärft + Wert + Torwart-Basis)** | 40 | **0,808 / 0,799** (zwei Saatstämme) | **0,923 / 0,916** | 0,77 / 0,76 | 0,775 / 0,888 |

Die Kürzung kostet Verlässlichkeit (0,85 → 0,73, halb so viele Ereignisse), die Validität bleibt. Das Paket holt es über die **Validität** zurück (0,84–0,86 →
0,92): jedes Ereignis sagt mehr über die Eignung (Schärfe), die Wertgewichte nehmen das Torrauschen und die Rollen-Schieflage heraus, die Torwart-Basis
die Feldgrößen-Schieflage. Die Verlässlichkeit bleibt unter der von heute — mehr ist bei halber Spielzeit nicht zu holen, ohne das Spielbild weiter zu verbiegen.

Offizielle Abnahme `OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs --node <n> hockey [--je-seite=k]` (Median über die Kader-Familie):

| Feldgröße (je Seite) | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| heute, 80 Sim-s (Rollen-Doku, `miss-hockey-rollen.mjs`, n=96) | 0,768 | 0,814 | 0,796 | 0,814 | 0,789 (miss-alle n=24: 0,815) |
| nur gekürzt, 40 Sim-s (n=48) | 0,717 | 0,708 | – | – | 0,715 |
| **Paket, 40 Sim-s (n=48)** | **0,778** | **0,842** | **0,839** | **0,875** | **0,808** (n=24: **0,813**) |
| Paket, nur Feldspieler | 0,778 | 0,768 | 0,796 | 0,806 | 0,775 (n=24: 0,771) |
| Paket, rho Saison | 1,000 | 0,943 | 0,952 | 0,939 | 0,923 |

`miss-rangtreue-nach-rolle.mjs hockey 48 --node` (Demokader, Saison, Saat 1337) liegt bei 80 wie bei 40 Sim-s gesättigt bei 0,937 / 0,927 (alle / nur Feld).

**Star und Paartreue** (`OLY_FORM_MODUS=echt node scripts/miss-hockey-kennzahlen.mjs 48 [--saat0=5000000] [--spielzeit=alt]`, neu; k=6):

| | heute (80 Sim-s) | nur gekürzt (40) | **Paket (40), zwei Saatstämme** |
|---|---:|---:|---:|
| Star (eignungsbester der 12) auf Rang 1 | 49,6 % | 46,7 % | **52,9 / 55,0 %** |
| … in den ersten zwei | 80,0 % | 67,1 % | 72,9 / 75,0 % |
| … auf dem letzten Rang | 0 % | 0 % | 0 % |
| Star der Feldspieler auf Rang 1 / erste zwei | 54,6 / 74,2 % | 46,3 / 63,3 % | 53,3 / 71,3 % bzw. 52,1 / 73,8 % |
| Paartreue ≥ 5 / ≥ 10 / ≥ 15 Eignungspunkte | 86,4 / 90,5 / 92,7 % | 83,8 / 88,1 / 90,8 % | **87,8 / 91,9 / 94,4 %** bzw. 88,0 / 92,4 / 95,0 % |

Paare mit Abstand werden jetzt öfter richtig geordnet als heute; der Star steht öfter oben, liegt aber etwas seltener unter den ersten zwei als bei 80 Sim-s.

## 3. Was getragen hat und was nicht (alle bei 40 Sim-s, k=6, n=48)

| Variante | rho je Spiel | Bemerkung |
|---|---:|---|
| nur gekürzt | 0,715 | Ausgangslage |
| Torwart-Basis ×0,5 (Basis 10 → 5) | 0,685 | schlechter: der Torwart ist meist eignungsstark (Eignungsrang 3,5 von 12); bei 6 je Seite bleibt Basis 10 |
| perfekt einsortierter Torwart (Obergrenze) | 0,747 | der Torwart ist nicht der Hebel |
| Gewichte allein (Tore ¼, xA, Volumen, xGV) | 0,72–0,74 | ±0,02, im Rauschen |
| Schärfe einzeln ×1,7 je Teilwert | ABWEHR 0,741, SCHUSS_FERN 0,737, TECHNIK 0,729, LAUFTEMPO 0,727, sonst 0,70–0,72 | einzeln klein, zusammen groß |
| Schärfe aller Teilwerte ×1,7 / ×2 / ×2,5 (Deckel 99) | 0,783 / 0,777 / 0,793 | |
| Schärfe ×2 ohne LAUFTEMPO/AUSDAUER | 0,795 | Figurentempo bleibt |
| weiche Schärfe (tanh-Knie 44) | 0,773 | schlechter als linear |
| Schärfe aller Teilwerte ×2 + Gewichte, Deckel 99 | 0,831 / 0,829 | 15,6 % aller Teilwerte kleben an 99, die Besten werden ununterscheidbar: Star auf Rang 1 nur 45 % |
| Schärfe aller Teilwerte ×2 + Gewichte, Grenze 115 | 0,814 / 0,825 | Star 53–61 %, aber **Pp gepoolt 71,3** (health +22, awareness +13): verworfen (Abschnitt 4) |
| **Schärfe ×2 nur ABSCHLUSS, SCHUSS_FERN, TEAMGEIST, ABWEHR, AUFBAU + Gewichte + Torwart-Basis (gewählt)** | **0,808 / 0,799** | Pp: Abschnitt 4 |

Rollen-Schieflage (Regression Wert ~ Eignung + Rolle, Feldspieler, in Eignungspunkten): heute Playmaker −10,2, Defensive −3,9; nur gekürzt −10,5 / −4,5; Paket
−4,4 / −4,3. Im 2 gegen 2 liegt die Defensive auch heute bei rund −11; eine höhere xA-Gewichtung hilft dort NICHT (rho fällt), weil sie im 2 gegen 2 die Vorlagen sammelt.

## 4. Pp-Abweichung (Matrix-Durchreichung)

Vorschrift wie in der Rollen-Doku (Hockey: drei Roh-Ströme gepoolt, `poole-arena-einfluss.mjs`): `OLY_FORM_MODUS=echt node scripts/messe-arena-einfluss.mjs hockey 48
<eingefrorene Kopie>/battle-mode.html --node --saat-versatz=0|1e7|2e7 --rohdaten=…`.

**Erster Kandidat, verworfen:** Schärfe auf ALLEN Teilwerten (außer LAUFTEMPO/AUSDAUER): Ströme 76,1 / 90,3 / 49,5, **gepoolt 71,3** — health 40 % (Matrix 18),
awareness 21 % (Matrix 8), power/torment/spirit/speed darunter. Die Schärfe verstärkt nicht gleichmäßig: ZWEITCHANCE (health 70) entscheidet den Kampf um
den losen Puck über `losGewicht` = (Wert − 20)³, verdoppelt man die Abweichung, wächst der Hebel überproportional; dazu SCHUSS_NAH (health 70), PARADE (health 45,
awareness 28) und TECHNIK (awareness 33). Gerade diese vier trugen zur Rangtreue fast nichts bei (einzeln ±0,01).

**Gewählt:** Schärfe nur auf ABSCHLUSS (power/spirit), SCHUSS_FERN (power/speed/awareness), TEAMGEIST (spirit/torment), ABWEHR (speed/health/will/power/torment/
stamina), AUFBAU (spirit/stamina/speed/health). TODO Ergebnis.

## 5. Spieldauer, Spielbild, Anker

**Dauer** (`flock … node scripts/miss-spieldauer-gebucht.mjs hockey hockey-shootout --uhr-k=6`, Wanduhr Tempo 1×, ohne Vorstellung): Hockey **245 s**
(Sechzigstel 246 s bei k=2/4/6; vorher 484 s), Shootout unverändert 244 s (k=6). `ZEIT_DEHNUNG.hockey` unverändert (2), Figurentempo unverändert.

**Spielbild** (k=6, je Spiel, beide Teams, n=240): Tore 6,3 → 4,3 (je Team 2,2; nur gekürzt wären es 3,1), Schüsse 82 → 40, Fangquote 0,908 → 0,874 (die
Schützen sind geschärft, PARADE nicht), Steals 18 → 11, Checks 11 → 6, Abpraller 71 → 34. Je Sim-Sekunde so dicht wie vorher, halb so lang.

**Anker** (Muster `spielzeitAlt` vom 30.11.; `OLY_FORM_MODUS=echt node scripts/miss-spielzeit-anker-proxy.mjs hockey 48 400 2,3,4,5,6 --json=…`, dann
`node scripts/schreibe-spielzeit-anker.mjs <json>`; beide Skripte kennen Hockey jetzt: Werte aus `disziplinProbe`, Torwart und Feldspieler in einem Topf wie
unter der Regel „rollen“, Siegmarge = Tore aus der Rollen-Diagnose; die Sonde liest als Basis immer die Referenz der alten Spielzeit). Aus dem Motor abgeleitet,
nicht aus Battle-Saves:

| je Seite | Referenz iMittel / iKrass alt → kurz | rTop alt → kurz (neue Referenz) | rMed | Tor-Siegmarge (Median) |
|---|---|---|---|---|
| 2 | 34,42 / 88,66 → 21,48 / 60,46 | 5,16 → 5,26 | 1,50 → 1,49 | 7 → 4 (×0,57) |
| 3 | 22,40 / 72,33 → 12,22 / 45,31 | 4,26 → 4,67 | 1,63 → 1,60 | 5 → 3 (×0,60) |
| 4 | 12,63 / 44,81 → 6,73 / 32,02 | 5,62 → 5,13 | 1,63 → 1,58 | 4 → 3 (×0,75) |
| 5 | 8,53 / 40,92 → 4,62 / 26,77 | 4,72 → 5,14 | 1,70 → 1,66 | 3 → 3 (×1,00) |
| 6 | 6,84 / 42,56 → 3,75 / 30,68 | 4,61 → 4,72 | 1,66 → 1,62 | 4 → 3 (×0,75) |

Mit der neuen Referenz liegt der Tagesbeste je Feldgröße wieder auf dem Stand von vorher (rTop −9 % bis +10 %), also um 5 PP (mit der alten Referenz wäre er
auf 2,6–3,6 gefallen). Geschrieben: `hockey-pps-referenz.json` (`feldgroessen` = kurz, `feldgroessenSpielzeitAlt` = bisher), `pp-skala-kalibrierung.json`
(`hockey` rTop 5,70 → 5,86, rMed 1,64 → 1,61, faktor 0,8532; `hockeySpielzeitAlt` = bisher), `ergebnis-skala-kalibrierung.json` (`hockey.duell` Margen-Knoten mal
Verhältnis der Siegmarge je Feldgröße, Disziplin-weit ×0,73; `duellSpielzeitAlt` = bisher; Leistungs-Anker lP5/lP50/lP95 unverändert).
Gewählt wird über `spielzeitAnkerVariante(gameState, "hockey", matchdayId)`: „spielzeitAlt“ nur für das Feldspiel der Regel „rollen“ mit der alten Spielzeit
(`battle-mode-arena-team-points.ts`, `ArenaHudErlebnis.tsx`, E1-Kette in `legacy-matchday-resolve-engine.ts`, `arena-pp-referenz.ts`; der Torwart liest
dort wie unter „rollen“ die Feldspieler-Referenz). Torwart-alt („alt“), Rollen-alt („neu“) und Shootout behalten ihre eigenen Anker.

## 6. Abnahme in der echten App

TODO.

## 7. Offen

- **2 gegen 2** liegt mit 0,778 über der Mindestschranke, aber unter dem Ziel (heute 0,768). Ursache ist die Rollen-Schieflage der Defensiven im 2 gegen 2 (auch heute),
  nicht die Uhr.
- Star in den ersten zwei: 73–75 % statt 80 % bei 80 Sim-s (Rang 1 dagegen 53–55 % statt 50 %).

## 8. Stand beim Abbruch (Budget, 01.12. ~09:40) — NICHT mergefähig

- **Pp des Pakets mit Torwart-Basis 10 (Commit 8f86f4a08): gepoolt 34,0** (Ströme 36,4 / 45,1 / 30,4; health +10,4, awareness +6,2, power −6,6) — über 25.
  Ursache laut Teilwert-Sonde (`sondiere-hockey-subskill-einfluss.mjs --spielzeit=…`): PARADE-Gewinn 2,3 (sonst 0,1–0,4) — bei 40 Sim-s ist der Torwart
  (Basis 10) doppelt so viel wert wie ein Feldspieler (5,0); +15 health/awareness macht den Zweitbesten zum Torwart (Torwartwahl nach PARADE im Rundlauf).
- **Jetzt im Motor (dieser Commit): Schärfe 2,5, Torwart-Basis bei 5 Feldspielern 7,5.** Teilwert-Modell: PARADE-Gewinn 0,9–1,3, Modell-Pp ~25 (Modell lag beim
  Vorgänger ×1,5 über der Messung). rho (miss-alle): k=6 0,797 (n=24) / 0,796 (n=48), k=2..5 0,758/0,783/0,844/0,850; Star Rang 1 45–49 %, erste zwei 75 %,
  Paartreue ≥15 92,5 %. **Echte Pp-Messung dafür lief noch** (`/tmp/claude-0/hk/pp/mockups-paket4`, Saatversatz 0/1e7/2e7), nicht ausgewertet.
- Offen bis zum Merge: Pp gepoolt (zwei Pools) für diesen Stand; Fingerabdruck neu (letzter gemessener Stand 8f86f4a08: GESAMT af219b5d62c3, nur `spiele hockey`);
  Anker neu ableiten (die committeten Anker gehören zu Basis 10 / Schärfe 2); `disziplin-abnahme.json` + `HUD_RANGTREUE_JE_SPIEL` nachziehen; App-Abnahme
  (Spielstand vorbereitet: Kopie `/tmp/claude-0/hk/app/kopie.sqlite`, Save `new-game-1796111987729-yd60bn`, Hockey k=6 an Spieltag 15 noch ungebucht;
  `HK_SAVE_ID=… scripts/hockey-kuerzer-app-vorbereiten.ts`, dann `scripts/spielzeit-app-lauf.sh`). Abschnitte 2–5 oben beschreiben teils noch den Stand Basis 10 / Schärfe 2.

### Nachtrag 05.12. (Merge auf main, Pp-Messung für Schärfe 2,5 / Basis 7,5 und zwei Korrekturanläufe) — weiter NICHT mergefähig

Der Branch ist auf `origin/main` gemergt (Engine-Module, geteilte CLAUDE.md; Motor und `--pruefen` grün). Gemessen mit `OLY_FORM_MODUS=echt`, Node-Motor, eingefrorene Kopie,
Saatversatz 0 / 1e7 / 2e7 (je n=48), gepoolt mit `poole-arena-einfluss.mjs`:

| Stand | Ströme | **Pp gepoolt** | über Matrix | rho je Spiel k=6 (n=24) |
|---|---|---:|---|---:|
| Schärfe 2,5, Torwart-Basis 7,5 (committeter Motor) | 30,8 / 26,4 / 37,9 | **32,2** | health +5,5, speed +5,1, spirit +3,9, awareness +1,7 | 0,797 |
| Anlauf 1: Basis 6 | nur Teilwert-Sonde (PARADE-Gewinn 0,154, Modell-Pp 25,6) | nicht gepoolt gemessen | – | **0,733 (unter 0,75)** — verworfen |
| Anlauf 2: Basis 7 | 31,1 / 24,8 / 34,0 | **28,5** | speed +6,3, spirit +5,0, health +2,9 | 0,777 |

Ursache: Der PARADE-Gewinn ist ein Sprung, kein glatter Hebel (Teilwert-Sonde `sondiere-hockey-subskill-einfluss.mjs 24`, Gewinn je +15: Basis 7,5 = 0,894, Basis 7 = 0,647,
Basis 6 = 0,154; zum Vergleich ABWEHR 0,256, ABSCHLUSS 0,188, ZWEITCHANCE 0,166). Bei 7,5 trägt der Torwart (PARADE: health 45, awareness 28) 40 % des Gewinns und zieht
health/awareness über die Matrix. Senkt man die Basis, fällt health sauber auf +2,9, aber rho bricht ein (6: 0,733; 7: 0,777), und es bleiben speed/spirit über der Matrix
(aus den geschärften Teilwerten ABWEHR, ABSCHLUSS, TEAMGEIST, AUFBAU). **Beide Anläufe verfehlen die Pflichtschranke 25**; Stand 7,5 bleibt im Motor, Basis 7 ist nicht übernommen.
Nächster Hebel (nicht versucht): Rezept-/Schärfe-Gewichte für ABWEHR/TEAMGEIST (speed, spirit) bzw. ein Torwart-Wert, der nicht an einer Schwelle springt. Matrix gesperrt.
Offen bleiben Fingerabdruck, Anker, `disziplin-abnahme.json`/`HUD_RANGTREUE_JE_SPIEL`, App-Abnahme.
