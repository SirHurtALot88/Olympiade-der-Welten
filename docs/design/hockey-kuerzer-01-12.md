# Hockey kürzer: 3 × 40 Sim-s, Validität statt Uhr (01.12.)

Auftrag (Chris): jedes Match dauert beim vollen Kader (k=6) 3 bis 5 Minuten, Ziel 4; das Abspieltempo bleibt natürlich und gleich (keine Zeitlupe,
kein Raffer). Hockey dauerte 484 s (3 Drittel zu 80 Sim-s), der Hebel `hockeyDauer` der Spielzeit-Regel „kurz“ stand noch auf 80, weil kürzere Drittel
rho je Spiel unter die Mindestschranke drückten (`lange-disziplinen-kuerzen-30-11.md` Abschnitt 4). Ziel dieses Baus: k=6 auf 220 bis 280 s, weiter
drei Drittel, rho je Spiel ≥ 0,80 (mindestens 0,75), Pp ≤ 25 — über die **Validität**, nicht über die Uhr.

**Ergebnis:** 3 × 40 Sim-s, **k=6 245 s** (Wanduhr, Tempo 1×; vorher 484 s), **rho je Spiel 0,826** (miss-alle n=24; n=48: 0,814; nur gekürzt 0,715, heute bei
80 Sim-s 0,815), Saison 0,902–0,916, alle Feldgrößen über 0,75 (2 je Seite knapp: 0,75). Pp siehe Abschnitt 4. Matrix und `battle-mode.rezepte.js` unverändert, kein Override.

## 1. Was gebaut ist

Alles hängt an der bestehenden Spielzeit-Regel (`seasonState.spielzeitRegel`, `lib/resolve/spielzeit-regel.ts`); Hockey war schon Teil des Stempels,
Umschlags (`formatByDisciplineId.spielzeit`) und Eingabe-Hashs. Neu ist nur der Inhalt der Regel „kurz“ für Hockey (Motor `SPIELZEIT_KONSTANTE.kurz`):

| Baustein | Konstante | Wirkung |
|---|---|---|
| Drittel | `hockeyDauer` 80 → **40** | drei Drittel bleiben, Drittelpausen bleiben (Spielpause hält das Spiel an) |
| **Zweikampf-Schärfe** | `hk.schaerfe` 2, `mitte` 55, Grenzen `unten` 1 / `oben` 115, `ohne` LAUFTEMPO, AUSDAUER | jeder Teilwert des Spiels (TECHNIK, ABWEHR, AUFBAU, ABSCHLUSS, SCHUSS_NAH/FERN, ZWEITCHANCE, TEAMGEIST, PARADE) wird in `bauFeldspiel` um 55 doppelt gespreizt: 65 → 75, 45 → 35. Jedes Duell, jeder Schuss, jeder Pass entscheidet sich damit deutlicher nach dem Abstand der Teilwerte. Figurentempo und Puste bleiben (kein schnelleres Bild). Die Teilwerte kommen weiter aus Matrix-Attributen über das Rezept der Regel „rollen“ — nur ihre Wirkung im kurzen Spiel ist steiler |
| Spielerwert | `hk.wert`: Tore 0,75 / xG 2,25 (vorher 1,5 / 1,5), xA ×1,5, Schussvolumen 0,2 (vorher 0,3), Abpraller 0,2 | Tore ¼, xG ¾ wie im Shootout; erwartete Vorlagen schwerer (der Playmaker lag 10 Eignungspunkte unter dem Scorer, Abschnitt 3); der Schuss als bloßes Volumen leichter |
| Torwart-Basis | `hk.twBasisJe` 2 Feldspieler: 18 (vorher 30), 3: 14 (vorher 17,5); 4 und 5 unverändert | im kürzeren Spiel wächst der Feldspieler-Wert langsamer; bei 3 und 4 je Seite stand der Torwart sonst strukturell oben (rho 3 je Seite 0,777 → 0,837 mit 18) |

**Nur im Feldspiel der Regel „rollen“** (`hkK` je Spiel in `bauFeldspiel`): Torwart-alt, Rollen-alt und der Shootout spielen unverändert, auch mit
80-s-Dritteln — kurze Drittel ohne das Paket fielen auf 0,715. Neue Felder an Spielerobjekten gibt es nicht (Fingerabdruck); die Schärfe ändert nur die
Teilwerte, die `bauSpieler` ohnehin setzt. Messhebel: `window.__arena.spielzeit({hockeyDauer, hk:{schaerfe, oben, wert:{...}, twBasisJe:{...}}})`,
die Rohposten je Spieler über `disziplinProbe(..., {hockeyRollenDiag:true})` (`hk.roh`, nur Diagnose).

Gezeigt = gebucht: Boxscore O/D/Abzüge und Spielerwert rechnen dieselbe Funktion `hkWertTeile` mit denselben Gewichten (Test
`tests/hockey-kuerzer-01-12.test.ts`); die Regel reist wie bisher im Umschlag zu Host, Chromium-Runner und Node-Motor.

## 2. Die rho-Zerlegung vorher und nachher

rho(ein Spiel) = Validität × Wurzel(Verlässlichkeit); Validität = rho Saison (48 Spiele), Kader-Familie live-save, `OLY_FORM_MODUS=echt`, Node-Motor, n=48 je Variante,
Median über fünf Paarungen (Sonde `disziplinProbe` mit Rollen-Diagnose, dieselbe Rechnung wie `miss-alle-disziplinen.mjs`).

| Stand | Drittel | rho je Spiel | Validität (Saison) | Verlässlichkeit (rho/Validität)² | nur Feldspieler je Spiel / Saison |
|---|---:|---:|---:|---:|---|
| heute (main) | 80 | 0,795 | 0,860 | 0,85 | 0,790 / 0,853 |
| nur gekürzt | 40 | 0,715 | 0,839 | 0,73 | 0,685 / 0,900 |
| + Zweikampf-Schärfe | 40 | 0,795 | 0,888 | 0,80 | 0,758 / 0,891 |
| **Paket (Schärfe + Wert + Torwart-Basis)** | 40 | **0,814 / 0,825** (zwei Saatstämme) | 0,916 | 0,79–0,81 | 0,766–0,780 / 0,900 |

Die Kürzung kostet Verlässlichkeit (0,85 → 0,73, halb so viele Ereignisse), die Validität bleibt (0,84–0,86). Das Paket hebt beides: die Schärfe macht
jedes Ereignis aussagekräftiger (mehr Signal je Ereignis, nicht mehr Ereignisse), die Wertgewichte nehmen Rauschen heraus (Tore sind das lauteste
Einzelposten: ICC 0,23 je Spiel gegen 0,48 für xG) und die Rollen-Schieflage, die Torwart-Basis die Feldgrößen-Schieflage.

Offizielle Abnahme `OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs --node <n> hockey [--je-seite=k]` (Median über die Kader-Familie):

| Feldgröße (je Seite) | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| heute, 80 Sim-s (Rollen-Doku, `miss-hockey-rollen.mjs`, n=96) | 0,768 | 0,814 | 0,796 | 0,814 | 0,789 (miss-alle n=24: 0,815) |
| nur gekürzt, 40 Sim-s (n=48) | 0,717 | 0,708 | – | – | 0,715 |
| **Paket, 40 Sim-s (n=48)** | **0,753** (vier Saatstämme à 96: 0,731–0,760, Mittel 0,750) | **0,795** | **0,852** | **0,836** | **0,814** (n=24: **0,826**) |
| Paket, nur Feldspieler | 0,753 | 0,799 | 0,808 | 0,750 | 0,765 (n=24: 0,776) |
| Paket, rho Saison | 1,000 | 0,943 | 0,905 | 0,903 | 0,916 (n=24: 0,902) |

`miss-rangtreue-nach-rolle.mjs hockey 48 --node` (Demokader, Saison, Saat 1337): alle / nur Feld 0,937 / 0,927 — gleich wie bei 80 Sim-s (`--spielzeit=alt`: 0,937 / 0,927).

## 3. Was getragen hat und was nicht (alle bei 40 Sim-s, k=6, n=48)

| Variante | rho je Spiel | Bemerkung |
|---|---:|---|
| nur gekürzt | 0,715 | Ausgangslage |
| Torwart-Basis ×0,5 (Basis 10 → 5, Feldspieler-Mittel 4,4) | 0,685 | schlechter: der Torwart ist meist eignungsstark (Eignungsrang 3,5 von 12), oben ist er richtiger als im Rauschen der Feldspieler; bei k=6 bleibt Basis 10 |
| perfekt einsortierter Torwart (Obergrenze) | 0,747 | der Torwart ist nicht der Hebel |
| Gewichte allein (Tore ¼, xA, Volumen, xGV) | 0,72–0,74 | ±0,02, im Rauschen |
| Schärfe einzeln ×1,7 je Teilwert | ABWEHR 0,741, SCHUSS_FERN 0,737, TECHNIK 0,729, LAUFTEMPO 0,727, sonst 0,70–0,72 | einzeln klein, zusammen groß |
| Schärfe alle ×1,7 / ×2 / ×2,5 (Deckel 99) | 0,783 / 0,777 / 0,793 | |
| Schärfe ×2 ohne LAUFTEMPO/AUSDAUER | 0,795 | Bild unverändert schnell |
| weiche Schärfe (tanh-Knie 44) | 0,773 | schlechter als linear |
| Schärfe ×1,5 / ×1,75 + Gewichte (zweiter Saatstamm) | 0,791 / 0,807 | |
| Schärfe ×2, Deckel 99 + Gewichte | 0,831 / 0,829 | rho am höchsten, aber 15,6 % aller Teilwerte kleben an 99: die Besten werden ununterscheidbar, Star auf Rang 1 nur 45 % (heute 50 %) |
| **Schärfe ×2, Grenze 115 + Gewichte (gewählt)** | **0,814 / 0,825** | Star auf Rang 1 53–61 %, in den ersten zwei 76–77 % |
| Schärfe ×2 ohne Grenze (−30..150) + Gewichte | 0,793 | |

Rollen-Schieflage (Regression Wert ~ Eignung + Rolle, Feldspieler): Playmaker −10,5, Defensive −4,5 Eignungspunkte (nur gekürzt); mit dem Paket −6 / −5.
Im 2 gegen 2 liegt die Defensive bei −13 Eignungspunkten (auch heute bei 80 Sim-s: −11); dort hilft eine höhere xA-Gewichtung NICHT (rho fällt), weil
die Defensive im 2 gegen 2 die Vorlagen sammelt. Das bleibt der schwächste Punkt (Abschnitt 7).

## 4. Pp-Abweichung (Matrix-Durchreichung)

TODO (läuft).

## 5. Spieldauer, Spielbild, Anker

**Dauer** (`miss-spieldauer-gebucht.mjs hockey hockey-shootout --uhr-k=6`, Wanduhr Tempo 1×, ohne Vorstellung): Hockey **245 s** (Sechzigstel 246 s bei k=2/4/6;
vorher 484 s), Shootout unverändert 244 s (k=6). `ZEIT_DEHNUNG.hockey` unverändert (2), Figurentempo unverändert.

**Spielbild** (k=6, je Spiel, beide Teams): Tore 6,3 → 3,6 (je Team 1,8), Schüsse 82 → 39, Fangquote 0,908 → 0,893, Steals 18 → 10, Checks 11 → 6, Rebounds 71 → 34.
Je Sim-Sekunde ist das Spiel so dicht wie vorher; es dauert halb so lang. Die Schärfe hebt die Torquote leicht (3,1 → 3,6 Tore bei gleicher Schusszahl).

**Anker** (Muster `spielzeitAlt` vom 30.11.; `OLY_FORM_MODUS=echt node scripts/miss-spielzeit-anker-proxy.mjs hockey 48 400 2,3,4,5,6 --json=…`, dann
`node scripts/schreibe-spielzeit-anker.mjs <json>`; beide Skripte kennen Hockey jetzt: Werte aus `disziplinProbe`, Torwart und Feldspieler in einem Topf wie
unter der Regel „rollen“, Siegmarge = Tore aus der Rollen-Diagnose). Aus dem Motor abgeleitet, nicht aus Battle-Saves:

| je Seite | Referenz iMittel / iKrass alt → kurz | rTop alt → kurz (neue Referenz) | rMed | Tor-Siegmarge (Median) |
|---|---|---|---|---|
| 2 | 34,42 / 88,66 → 21,91 / 62,90 | 5,16 → 5,02 | 1,50 → 1,49 | 7 → 4 (×0,57) |
| 3 | 22,40 / 72,33 → 12,26 / 44,03 | 4,26 → 4,58 | 1,63 → 1,61 | 5 → 3 (×0,60) |
| 4 | 12,63 / 44,81 → 6,70 / 31,25 | 5,62 → 5,46 | 1,63 → 1,58 | 4 → 2 (×0,50) |
| 5 | 8,53 / 40,92 → 4,40 / 26,75 | 4,72 → 5,15 | 1,70 → 1,65 | 3 → 2 (×0,67) |
| 6 | 6,84 / 42,56 → 3,55 / 28,22 | 4,61 → 4,64 | 1,66 → 1,63 | 4 → 3 (×0,75) |

Mit der neuen Referenz liegt der Tagesbeste je Feldgröße wieder auf dem Stand von vorher (rTop −3 % bis +9 %), also um 5 PP (ohne neue Referenz wäre er auf
3,0–3,7 gefallen). Geschrieben: `hockey-pps-referenz.json` (`feldgroessen` = kurz, `feldgroessenSpielzeitAlt` = bisher), `pp-skala-kalibrierung.json`
(`hockey` rTop 5,70 → 5,84, rMed 1,64 → 1,61, faktor 0,8562; `hockeySpielzeitAlt` = bisher), `ergebnis-skala-kalibrierung.json` (`hockey.duell` Margen-Knoten mal
Verhältnis der Siegmarge, im Mittel ×0,62; `duellSpielzeitAlt` = bisher; Leistungs-Anker lP5/lP50/lP95 unverändert).
Gewählt wird über `spielzeitAnkerVariante(gameState, "hockey", matchdayId)`: „spielzeitAlt“ nur für das Feldspiel der Regel „rollen“ mit der alten Spielzeit
(`battle-mode-arena-team-points.ts`, `ArenaHudErlebnis.tsx`, E1-Kette in `legacy-matchday-resolve-engine.ts`, `arena-pp-referenz.ts`; der Torwart liest
dort wie unter „rollen“ die Feldspieler-Referenz). Torwart-alt („alt“), Rollen-alt („neu“) und Shootout behalten ihre eigenen Anker.

## 6. Abnahme in der echten App

TODO.

## 7. Offen

- **2 gegen 2** liegt an der Mindestschranke (0,731–0,760 über vier Saatstämme, Mittel 0,750; heute bei 80 Sim-s 0,767–0,804). Ursache ist die
  Rollen-Schieflage der Defensiven im 2 gegen 2 (−13 Eignungspunkte, auch heute), nicht die Uhr; geprüft und verworfen: Deckel 99 (0,747),
  xA ×2 (0,720), xGV 4 (0,760), Checks ×2 (0,761, kostet bei 3 je Seite). Nächster Ansatz wäre ein Rollen-Ausgleich im 2 gegen 2.
- Star (eignungsbester Spieler) und Paartreue sind Kennzahlen, keine Schranken: TODO.
