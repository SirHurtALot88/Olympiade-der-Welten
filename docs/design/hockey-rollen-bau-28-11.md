# Hockey-Rollen: Abwehr-Kanal, Rollen-Verhalten, Feldgrößen — Bau und Messung (28.11., Pp-Runde 29.11.)

Konzept: `rollen-wirkung-hockey-28-11.md` (Chris: „bau das, alles mit deinen Empfehlungen“). Muster: `basketball-bau-28-11.md`.
Freigegebene Empfehlungen des Projektmanagers: Torwart Pflicht ab 3 je Team; 2 gegen 2 automatisch ein Offensiver und ein
Defensiver (Slot bzw. Rollenwahl, sonst Abwehr-Güte); Rollen-Parität ±10 %; Abwehr zählt im Spielerwert (xGV wie xStop);
Rollen sichtbar (Marke an der Figur, O/D im Boxscore). Motor: `public/mockups/battle-mode.engine.js` (Block „HOCKEY-ROLLEN“
vor `HK_TOR_GEWICHT`), Stempel `lib/resolve/hockey-rollen.ts`.

## 1. Was gebaut ist

Alles hängt an `hkR` (je Spiel in `bauFeldspiel` gesetzt; `null` = Torwart-Regel vom 22.11. Zeichen für Zeichen, keine neuen
`rr()`-Aufrufe, keine neuen Felder am Spieler — Zähler in WeakMaps `HK_DEF`/`HK_ROLLE`).

| Baustein | Umsetzung | Konstante (`HK_ROLLEN_KONSTANTE`) |
|---|---|---|
| **xGV** (verhinderte erwartete Tore) | bei jedem Schuss: Torchance ohne minus mit Störung (Decker am Mann, Doppel-Helfer, Verteidiger in der Schusslinie), in Torchance umgerechnet (Skala und Güte des Torwarts), nach Störanteil verteilt; gebucht unabhängig vom Ausgang. Dazu je Block-Chance `pBlock × (1−vorbei) × pTor` | `xgv` 8 (Gewicht), `xgvLeer` 2,5 (ohne Torwart) |
| Schusslinie (neu) | ein Verteidiger innerhalb 20 px der Linie Schütze–Tor (vor dem Tor) senkt die Torchance (`linieMalus` 0,12, skaliert mit Abwehr) und ist Block-Kandidat, wenn kein Decker nah ist | `linie*` |
| Erwartungs-Buchung | Vorlagen als **erwartete Vorlage** (xG des Folgeschusses an A1/A2 derselben Berührungskette), Steals und Blocks als Chance je Versuch, Check als Chance je Zweikampf — jeweils ganz | `xaAnteil`, `xStealAnteil`, `blockXAnteil` 1 |
| Check mit Puckgewinn | Bodycheck zählt wieder (1,0 je erwarteter Check); vorher gestrichen | `checkWert` 1,0 |
| **Rezept der Regel** (Pp-Runde 29.11.) | `bauFeldspiel` mischt unter der Regel `hkR.rezept` über das Disziplin-Rezept (nur Hockey, nur „rollen“; `battle-mode.rezepte.js` bleibt für „alt“/„neu“ bitgleich): TECHNIK {awareness 33, determination 28, dexterity 17, speed 11, stamina 11}, PARADE {health 45, awareness 28, dexterity 8, will 5, speed 5, stamina 9}, ABWEHR {speed 28, health 20, will 10, determination 8, power 10, torment 10, stamina 14}, AUFBAU {spirit 30, stamina 28, speed 24, health 12, awareness 6}. Nur Hockey-Matrix-Attribute, Matrix unangetastet (Abschnitt 4) | `rezept` |
| KÖRPER (Primärweg der Defensive) | zweites Rezept auf denselben Attributen: Health 50, Power 35, Torment 15 (die zwei schwersten Matrix-Attribute); die Defensive liest bei Block, Schusslinie, Check und Stockcheck 50 % KÖRPER + 50 % ABWEHR (Nebenweg) | `koerper`, `koerperMix` |
| **Rollen** | `FELDSPIEL_ROLLEN.hockey` (gemeinsame Tabelle mit Basketball): Slot Finisher/Power Forward = Scorer (O), Playmaker/Transition = Playmaker (P), Defensive Wall = Defensive (D), Goaltender = Torwart (T). Slot-Kennung im Motor heißt `transition` (die Tabelle aus dem Basketball-Bau führte `transitionrunner`, korrigiert) | |
| Defensive — Verhalten | eigene Scheibe: mit Torwart am Point (300 px vor dem gegnerischen Tor; seit der Pp-Runde je Feldspielerzahl `dJe`: 2 Feldspieler 125 px, 3: 150 px, 4: 200 px, 5: 240 px, bei 2 und 3 dazu Schwelle −0,05 und Pass 0), 2 gegen 2 im hohen Slot (130 px) und nie vor der Scheibe (30 px Nachlauf); gegnerische Scheibe: torseitig am Mann (30 % des Wegs zum eigenen Tor, damit in der Schusslinie); **Help Defense**: kommt der Puckführer näher als 200 px ans eigene Tor und ist sein Decker geschlagen, geht sie auf ihn; freie Scheibe nur in der eigenen Zone; trägt die Scheibe nur bis zur blauen Linie bzw. in den hohen Slot; schießt nur frei (Decker > 60 px), sonst Schwelle +0,12 und Pass +0,25 (2 gegen 2: Schwelle −0,08, Pass 0 — sie ist dort auch zweiter Angreifer) | `d*` |
| Scorer / Playmaker | Scorer schießt früher (Schwelle −0,06) und steht vorn (Slot-Vergabe nach Rolle: Scorer Netfront/Half-Wall, Defensive Point), Playmaker passt öfter (+0,12) | `sSchwelle`, `pPass`, `slotRolle` |
| Feldgrößen | Torwart ab 3 je Seite (`bestimmeTorwaerter`, unverändert; Lineup-Slots `matchday-slot-roles.ts` führen den Goaltender ab 3, bei 2 nur Power Forward + Defensive Wall). Rollen nach `bestimmeTorwaerter`: ein Feldspieler auf dem Torwart-Slot (Rundlauf) bekommt die Rolle, deren Slot der tatsächliche Torwart trägt. **2 gegen 2**: haben beide denselben Fokus, wird der mit der höheren Abwehr-Güte Defensiver | `hkRollenVergeben()` |
| Torwart-Basis je Feldgröße | der Feldspieler-Wert wächst mit weniger Köpfen; die Basis des Torwarts folgt (Regression Feldwert gegen Eignung an der mittleren Torwart-Eignung): 3 je Seite 21, 4: 17,5, 5: 12,5, 6: 10; Gegentore ganz als Erwartung; 3 je Seite seit der Pp-Runde 30 statt 21 (neu regressiert, der flachere Point hebt dort den Feldspieler-Wert 20 → 23) | `twBasisJe`, `twXgAnteil` 1 |
| Sichtbar | Rollen-Marke an der Figur (kleines Schild links neben der Puste-Leiste, Buchstabe O/P/D/T, Farbe je Rolle, Rand in Teamfarbe); Boxscore-Spalten `Rolle`, `xGV`, `O`, `D` (O + D − Abzüge = Imp, dieselbe Rechnung `hkWertTeile`, die der Spielerwert bucht) | `HK_ROLLEN_FARBE` |

Messhebel `window.__arena.hockeyRollen("alt"|obj|null)`, `hockeyRollenKonstante()`, `hockeyRollenStand()` (gezeigt = gebucht),
`hockeyBewegungsSonde(saat, jeSeite)`; `szeneFeldspiel(..., "hockey", jeSeite)` mit den Situationen `hk-angriff`, `hk-hilfe`,
`hk-schusslinie`; `disziplinProbe(..., {hockeyRollenDiag})`. Sonden: `scripts/miss-hockey-rollen.mjs` (rho je Feldgröße,
`--paritaet`, `--kennzahlen`), `scripts/miss-hockey-rollen-anker.mjs`, `scripts/screenshot-hockey-rollen.mjs`;
`miss-rangtreue-nach-rolle.mjs` kann jetzt `--node`.

## 2. Abnahme: Rangtreue

`OLY_FORM_MODUS=echt`, Kader-Familie live-save, Node-Motor.

| Messung | vorher (Torwart-Regel 22.11.) | Regel „rollen“ |
|---|---:|---:|
| `miss-alle-disziplinen.mjs --node 24 hockey` (6 je Seite) | 0,681 (Spannweite 0,183, Saison 0,797) — durchgefallen | 28.11.: 0,783 (Spannweite 0,250, Saison 0,839); **nach der Pp-Runde 0,815** (Spannweite 0,146, Saison **0,853**) — bestanden, über dem Ziel 0,80 |
| davon nur Feldspieler | 0,710 | 0,781 → **0,771** |
| `miss-rangtreue-nach-rolle.mjs hockey 48 --node` (Saison, Saat 1337): alle / nur Feld | 0,860 / 0,939 | 0,951 / 0,988 → **0,937 / 0,927** |

Feldgrößen getrennt (`miss-hockey-rollen.mjs 96`, 96 Spiele × 5 Kader, Median):

| je Seite | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| vorher, rho je Spiel | 0,617 | 0,215 | 0,526 | 0,706 | 0,744 |
| rollen 28.11., rho je Spiel | 0,754 | 0,767 | 0,715 | 0,767 | 0,769 |
| **rollen nach der Pp-Runde 29.11.** | **0,768** | **0,814** | **0,796** | **0,814** | **0,789** |
| nach der Pp-Runde, rho Saison | 0,800 | 0,943 | 0,857 | 0,939 | 0,916 |
| nach der Pp-Runde, nur Feldspieler je Spiel | – | 0,810 | 0,741 | 0,783 | 0,787 |
| rollen, rho Saison | 0,800 | 0,771 | 0,833 | 0,903 | 0,895 |
| rollen, nur Feldspieler je Spiel | – | 0,566 (vorher 0,735) | 0,740 (0,747) | 0,757 (0,743) | 0,763 (0,768) |

**Befund nach der Pp-Runde (29.11.):** jede Feldgröße liegt über der Mindestschranke, 3 bis 6 je Seite um 0,80. **4 je Seite** 0,715 → **0,796**: Ursache war die Defensive — mit drei Feldspielern fehlte sie vorn (Point 300 px), sie lag im Wert −12,7 % unter den anderen Rollen, die Rangfolge der Feldspieler hing an der Rolle statt an der Eignung (rho Saison nur Feld 0,71). Mit dem flacheren Point (150 px) und mehr Schussbereitschaft −7,4 %. **3 je Seite** (zwei Feldspieler) dasselbe mit 125 px (Defensive −25,9 % → −3,7 %) und dazu die **Torwart-Basis 21 → 30**: der flachere Point hob den Feldspieler-Wert, der Torwart stand dadurch wieder strukturell hinten (mit Rezept C5 rho 0,702 bei Basis 21, 0,778 bei 27, 0,804 bei 30, n=96; mit C6 und 30: **0,814**). 3 je Seite ist von allen Größen am empfindlichsten (Messungen derselben Regel zwischen 0,70 und 0,80 je nach Torwart-Basis und Point).

**Befund 28.11.:** die Mindestschranke 0,75 hält bei 2, 3, 5 und 6 je Seite, bei **4 je Seite nicht (0,715)** — vorher lag sie dort
bei 0,526, bei 3 je Seite bei 0,215. Der größte Hebel für 3 und 4 je Seite war nicht die Rolle, sondern die **Torwart-Basis je
Feldgröße**: die Basis 9,23 war am Mittel von 6 je Seite gemessen; bei 3 je Seite liegt ein Feldspieler im Mittel bei 20, der
Torwart (mit der höchsten Eignung im Team, er ist der beste PARADE-Wert) stand dadurch strukturell hinten (rho Saison 0,26).
Der Feldspieler-Wert allein (nur Feld) bei 3 je Seite sinkt (0,735 → 0,566): dort stehen nur zwei Feldspieler je Team, ein
Offensiver und ein Defensiver mit verschiedenen Wertwegen — das kostet in einer Rangfolge aus vier Köpfen sichtbar Rangtreue.

Was Rangtreue kostete und deshalb **nicht** übernommen ist (6 je Seite, 48–96 Spiele):

| Variante | rho je Spiel |
|---|---:|
| erste Fassung (xGV 3, Erwartungs-Anteil 0,5, Check 0,3): Abwehr-Kanal zu leise | 0,731 (24 Spiele) |
| Anspiele bevorzugt zum Scorer (×1,25), zur Defensive ×0,7 | −0,02 gegen neutral |
| Nachlauf der Defensive auch mit Torwart (nie vor der Scheibe) + Schwelle/Pass 0,08/0,2 | 0,746 statt 0,769 (n=96), alle Feldgrößen −0,02 bis −0,07 |
| Abwehr-Rolle ganz ohne Verhalten (nur Wertung) | 0,746–0,757 — die Rollen kosten bei diesem Stand also nichts mehr |

Hebel, die Rangtreue **brachten**: Erwartungs-Buchung ganz (Vorlagen +0,013, Steals/Blocks/Checks), Check-Gewicht 1,0
(0,747 → 0,765), Torwart-Basis je Feldgröße und Gegentore ganz als Erwartung (3 je Seite 0,45 → 0,76).

## 3. Rollen-Parität und Kennzahlen

**Nach der Pp-Runde (29.11.)**, je Rolle Abweichung vom Mittel (Rang 0 = eignungsbester Feldspieler):

| je Seite | Scorer | Playmaker | Defensive | Spanne |
|---|---|---|---|---:|
| 6 | +1,3 / +2,3 % | −2,7 / −1,0 % | **+0,2 %** | 5,1 % |
| 6, Rang 2 | +1,4 / +1,3 % | −2,6 / −4,6 % | +4,5 % | 9,5 % |
| 4 | +4,1 / −0,3 % | +3,3 / +0,4 % | **−7,4 %** (vorher −9,5 %; neues Rezept ohne `dJe` −12,7 %) | 12,4 % |
| 3 | +2,4 / +2,1 % | −0,4 / −0,4 % | **−3,7 %** (Point 300 px: −25,9 %; 150 px: −12,5 %; 100 px: −5,4 % bei rho 0,724) | 6,3 % |
| 2 | +4,7 / +5,0 % | −1,0 % | **−7,6 %** | 13,7 % |

Jede Rolle in jeder Feldgröße innerhalb ±10 %. Kennzahlen (`--kennzahlen`, 6 je Seite): Abwehr-Anteil am Feldspieler-Wert 30,4 %, Star unter den ersten zwei seines Teams 88,3 % (als Defensive 81 %, als Scorer 96 %). Tore je Spiel (`miss-hockey-rollen-anker.mjs`, 48 Spiele × 5 Kader) 6 je Seite 7,7 → 6,4 (je Team 3,2; Chris' Vorgabe 3,5), 5: 5,9, 4: 6,7, 3: 8,3, 2: 17,9.

**Stand 28.11.** `miss-hockey-rollen.mjs 24 --paritaet` (der eignungsbeste Feldspieler der Heimseite nacheinander in jeder Feldrolle; Attribute und
Eignung bleiben, nur Rolle und Verhalten wechseln; 24 Spiele × 5 Kader je Rolle):

| 6 je Seite, Rang 0 | Wert | Abw. | Off | Def | Tore | Schüsse | xGV | Zeit im eigenen Drittel |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Slot Finisher (O) | 13,28 | +3,0 % | 10,24 | 4,21 | 1,25 | 10,8 | 0,15 | 0,37 |
| Power Forward (O) | 13,21 | +2,5 % | 10,16 | 4,21 | 1,29 | 10,6 | 0,15 | 0,37 |
| Playmaker (P) | 12,88 | −0,0 % | 9,95 | 4,07 | 1,19 | 10,2 | 0,14 | 0,38 |
| Transition (P) | 12,78 | −0,9 % | 9,88 | 4,00 | 1,23 | 10,1 | 0,13 | 0,39 |
| **Defensive Wall (D)** | 12,29 | **−4,6 %** | 7,57 | 5,75 | 0,40 | 6,9 | 0,33 | 0,51 |

Spanne 8,0 %, jede Rolle innerhalb ±10 % ✓. Derselbe Star holt als Mauer ein Drittel der Tore und zwei Drittel der Schüsse, dafür
den doppelten xGV und den größeren Abwehrteil — die Rolle verschiebt, wo der Wert entsteht, nicht wie viel.

| 2 je Seite, Rang 0 | Wert | Abw. | Off | Def | Tore | Schüsse | xGV |
|---|---:|---:|---:|---:|---:|---:|---:|
| Power Forward (O; Partner D) | 45,00 | +4,8 % | 36,55 | 10,24 | 6,59 | 22,3 | 0,62 |
| **Defensive Wall (D; Partner O)** | 41,21 | **−4,0 %** | 24,94 | 17,82 | 3,12 | 14,4 | 1,69 |

(Die Zeilen Slot Finisher/Playmaker/Transition mischen sich im 2 gegen 2, weil der Partner dann ebenfalls offensiv ist und die
Abwehr-Güte den Defensiven bestimmt: 96 von 120 Spielen O, 24 D.) Spanne 9,2 %, ±10 % um das Mittel ✓; Defensive gegen Offensive
direkt −8,4 %. Für diese Parität braucht das 2 gegen 2 `xgvLeer` 2,5 (ohne Torwart ist der Verteidiger letzter Mann) und eine
Defensive, die im hohen Slot mitschießt; ohne beides lag sie bei −23 % (gemessen) — und hätte rho je Spiel bei 2 je Seite auf
0,823 gelassen (jetzt 0,754): Parität kostet dort Rangtreue, weil der Rundlauf ohne Aufstellung dem Zweitbesten die Mauer gibt.

`miss-hockey-rollen.mjs 24 --kennzahlen` (6 je Seite): Abwehr-Anteil am Feldspieler-Wert **28,8 %** (Ziel 20–30 %); die
Defensive steht 49 % der Zeit im eigenen Drittel (Scorer 32 %, Playmaker 38 %); Star (eignungsbester Feldspieler) unter den ersten
zwei seines Teams 89,2 %, **als Defensive 82 %**, als Scorer 94 % (Ziel je Rolle ≥ 75 %). 2 je Seite: Abwehr-Anteil 26,1 %, Defensive
46 % im eigenen Drittel gegen 33 %.

`--kennzahlen` 4 je Seite: Abwehr-Anteil 26,1 %, Defensive 49 % im eigenen Drittel (Scorer 33 %), Star als Defensive 82 % unter
den ersten zwei. Parität 4 je Seite (Rang 0): Defensive −9,5 %, die übrigen −0,9 bis +4,7 % (Spanne 15,7 %, jede Rolle innerhalb
±10 %, die Defensive knapp). 6 je Seite mit dem **drittbesten** Feldspieler (Rang 2): Defensive +7,1 %, Playmaker −5,1 % (Spanne
12,8 %), ebenfalls innerhalb ±10 %.

**Tore:** die Defensive und die Schusslinie senken die Torzahl je Spiel deutlich — 6 je Seite 10,5 → 7,7 (je Team 5,3 → 3,8; Chris'
Vorgabe vom Hockey-Bau war 3,5 je Team), 3 je Seite 12,2 → 6,8, 2 je Seite 24,0 → 17,9 (`miss-hockey-rollen-anker.mjs`, 48 Spiele ×
5 Kader). Die Tor-Siegmarge sinkt mit (6 je Seite Median 6 → 4); die E1-Margen-Anker ziehen das nach (Abschnitt 5).

## 4. Pp-Abweichung

Hockey-Messvorschrift (`hockey-pp-messbasis-10-11.md`: ein n=48-Strom hat 35–40 Pp Rauschboden, abnahmefähig ist der Pool aus drei
Roh-Strömen): `OLY_FORM_MODUS=echt node scripts/messe-arena-einfluss.mjs hockey 48 <eingefrorene Kopie>/battle-mode.html --node
--saat-versatz=… --rohdaten=…`, gepoolt mit `poole-arena-einfluss.mjs`.

| | Strom 1 | Strom 2 | Strom 3 | **gepoolt** | 28.11. (Rollen, altes Rezept) | 22.11. (vor den Rollen) |
|---|---:|---:|---:|---:|---:|---:|
| Pool 1 (0 / 1e7 / 2e7) | 17,6 | 25,5 | 28,2 | **17,3** | 34,2 (46,1 / 38,5 / 31,2) | 16,2 |
| Pool 2 (3e7 / 4e7 / 5e7) | 13,9 | 43,2 | 18,6 | **19,9** | 44,9 (30,2 / 52,8 / 48,7) | 20,3 |

**Bestanden, beide Pools unter dem Ziel 20** (Pflicht 25; 28.11. 34,2/44,9). Gepoolte Anteile gegen die Matrix (Pool 1 / Pool 2): health +5,1/+5,2, torment −4,6/−2,4, awareness +0,7/+4,5, determination +1,7/−1,2, power −1,3/−1,4, will −1,1/−1,2, dexterity −0,8/−1,5, speed +0,4/−1,6, stamina +0,8/+0,2, spirit −0,8/−0,5. Der Ausreißer-Strom 4e7 (43,2) trägt den größten Teil von Pool 2 (health 31 %); er lag bei jedem Kandidaten oben (C2 37,4, C5 50,1).

**Ursache des Ausreißers vom 28.11.** Die Rollen-Regel bucht Abwehr (xGV, Check, Stockcheck), Vorlagen und Torwart-Gegentore als
Erwartung. Damit wurden die Teilwerte laut, die diese Erwartungen tragen — ABWEHR (will 24), TECHNIK (awareness 39, dexterity 25),
PARADE (awareness 30, dexterity 15, will 10) — und AUSDAUER/LAUFTEMPO (stamina) praktisch stumm. Gemessen mit der neuen
**Teilwert-Sonde** (`window.__arena.subskillEinflussVon(dId, n, plus, saatVersatz)`, `scripts/sondiere-hockey-subskill-einfluss.mjs`:
+15 auf einen Teilwert je Spieler statt auf ein Attribut, Gewinn des eigenen Werts; Modus `--modell=` rechnet daraus die
Attributanteile eines beliebigen Rezepts): gepoolt (2×n=24) AUFBAU 0,54, ABSCHLUSS 0,49, TECHNIK 0,43, ZWEITCHANCE 0,43, ABWEHR
0,49, TEAMGEIST 0,37, AUSDAUER **0,07**, SCHUSS_NAH 0,25, SCHUSS_FERN 0,65, LAUFTEMPO **−0,01**, PARADE 0,67, KÖRPER 0,06. Das
lineare Modell (Anteil = Σ Teilwert-Gewinn × Rezeptgewicht) erklärt den gemessenen Pool bis auf einen Rest (dexterity +0,25,
will +0,18 Gewinn), der in keinem Rezept steht (Rollen- und Torwartwahl); Rezeptänderungen wirken in der Messung stärker als im
Modell (C1 unten), das Modell taugt als Richtung, nicht als Ersatz der Messung.

**Hebel.** Die Matrix und `battle-mode.rezepte.js` bleiben unangetastet; die Regel bekommt ein eigenes Rezept (`HK_ROLLEN_KONSTANTE.rezept`,
in `bauFeldspiel` über das Disziplin-Rezept gemischt, nur unter „rollen“, Fingerabdruck der alten Regeln bitgleich).

| Kandidat | Messung | auffällig |
|---|---:|---|
| C1: will/awareness/dexterity raus, power und stamina rein | 29,4 (2×24) | power +7,3 (SE 1,0) — überschossen |
| C2: wie C1, power aus TECHNIK/AUFBAU heraus, mehr stamina | 19,3 (2×24); **voll 15,9 / 26,5** (3×48) | Pool 2 gerissen: health +5,6, awareness −4,6, dexterity −3,2, determination −3,1 — überkorrigiert |
| C3: C2 + SCHUSS_FERN {power 45, speed 30, awareness 15, stamina 10} | 19,8 (2×24) | spirit +4,6 |
| C5: C2 halb zurück (TECHNIK/PARADE wieder mehr awareness/determination/dexterity, PARADE health 45, AUFBAU awareness 10, ABWEHR torment 12) | 23,9 / 40,6 (je 2×48, abgebrochen) | überschossen: health +13,4, awareness +6,7 in Pool 2 (Modell-Prognose 13,6 / 16,1) — die Messung reagiert rund dreimal so stark wie das Modell |
| **C6: ein Drittel des Wegs von C2 zu C5** | **17,3 / 19,9** (3×48) | health +5,1/+5,2 bleibt die größte Abweichung |
| KÖRPER-Mischung, `xaAnteil` 0,5, Check 0,6 (Teilwert-Modell) | 32 bzw. 60 je Saat | nicht besser — verworfen |

Die volle Abnahme lief auf dem endgültigen Motor (eingefrorene Kopie, C6 + `dJe`; die Torwart-Basis 3 je Seite wirkt bei 6 je Seite
nicht, gemessen wird bei 6 je Seite). Mit dem Rezept allein lag 4 je Seite bei 0,72 (Parität −12,7 %); das ist in Abschnitt 2 gelöst. Nebenbei hob C6 die offizielle Rangtreue auf 0,815 (C2 0,775, C5 0,772).

## 5. Gezeigt = gebucht, Stempel, Rückweg, Fingerabdruck, Anker

- **Gezeigt = gebucht:** Boxscore `O`/`D` und der Spielerwert rechnen dieselbe Funktion `hkWertTeile` (Test: O + D − Abzüge =
  Imp je Spieler); die Rollen-Marke liest dieselbe Rolle, die das Verhalten steuert. Die Regel reist im Kader-Umschlag
  (`formatByDisciplineId.hockey` = "alt" | "neu" | "rollen", `hockeyFormatFuer`) zu Host, Chromium-Runner und Node-Motor; der
  Eingabe-Hash bekommt `hockeyRollen: "rollen"` nur, wenn die Regel gilt.
- **Stempel** `seasonState.hockeyRollen` (`lib/resolve/hockey-rollen.ts`): neues Spiel ab Saison 1, laufender Spielstand ab dem
  nächsten Saisonwechsel (gewertete Spieltage ohne Stempel → „neu“ für die ganze Saison), gesetzt beim Laden und Buchen
  (`stempleWertungEinMass(stempleHockeyRollen(stempleBreakingFormat(...)))` in beiden Ketten, je eine zusätzliche Klammer).
- **Rückweg** `OLY_HOCKEY_ROLLEN=alt` (neue Saisons), **Notbremse** `alt-sofort`; `OLY_HOCKEY_TORWART=alt` schaltet beides ab.
  Dockerfile (Build-Arg `NEXT_PUBLIC_OLY_HOCKEY_ROLLEN`), compose (Build-Arg und Container), `.env.example`: neu BAUEN.
- **Fingerabdruck nach der Pp-Runde (29.11.)**: auf main mit „Bühne mehr Inhalt“ (`04d6b45ae3ee`) → **`14f05085891d`** (93 Einträge); es bewegen sich nur `spiele hockey 1|7|42` (1e83d67c8161/86de5c3617bf/d7bf5303d471 → 61abc6949cc7/0a5906b97aeb/90f40ebd443e), zeilenweise gegen den main-Motor geprüft. **HOCKEY-ROLLEN-ALT bleibt `9d5f54e16910`**, HOCKEY-TORWART-ALT `cdc62aeea8e4`, ZEITFAHREN-STRECKE-ALT `0fd5c9948bfe`, WERTUNGSMODUS-ANDERS `e61a20af68eb`, TAKESHI-KURS-ALT `1a566bff70bd`, BUEHNE-INHALT-ALT `35fd8a95e19f`, alle anderen Schutzsummen gleich wie auf main.
- **Fingerabdruck 28.11.** (`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`): GESAMT `d815059dd80e` →
  **`9a65f32ea34d`** (93 Einträge; auf main mit der Kampf-Zielwahl `aaad43ff834a` → **`e69419d0a7aa`**); es bewegen sich nur `spiele hockey 1|7|42` (1e83d67c8161/86de5c3617bf/d7bf5303d471 →
  cc44cfc67049/94edf9181845/4acd26d07cc8). Die Regel vom 22.11. ist geschützt: **`HOCKEY-ROLLEN-ALT 9d5f54e16910`** (drei Zeilen
  `spiele hockey/rollen-alt`, bitgleich zu den alten Zeilen), außerhalb von GESAMT. Alle anderen Schutzsummen unverändert
  (HOCKEY-TORWART-ALT cdc62aeea8e4, BASKETBALL-DEFENSE-ALT b10903296381 usw.).
- **Anker nach der Pp-Runde (29.11.)** neu abgeleitet (gleiches Verfahren, Basis weiter `hockeyRollenAlt`/`duellRollenAlt`): Verhältnisse rTop 2/3/4/5/6 je Seite ×0,95/0,69/0,76/0,61/0,80, rMed ×1,00/1,25/1,20/1,19/1,22, Siegmarge ×0,80/0,76/0,68/0,62/0,68; PP-Anker `hockey` rTop 5,70, rMed 1,64, faktor 0,8772 (28.11.: 5,74/1,49/0,8711); E1 Disziplin-weit ×0,73 (28.11.: ×0,70).
- **Anker je Regel (28.11.):** aus dem Motor abgeleitet wie beim Basketball-Bau (keine frischen Battle-Saves):
  `OLY_FORM_MODUS=echt node scripts/miss-hockey-rollen-anker.mjs 48 400` (rTop/rMed der PP je Feldgröße und Tor-Siegmarge, alt gegen
  rollen). Verhältnisse rTop 2/3/4/5/6 je Seite ×0,91/0,68/0,77/0,61/0,87, rMed ×0,96/0,97/1,23/1,23/1,25, Siegmarge ×0,76/0,60/0,74/
  0,75/0,78. `hockeyRollenAlt` (PP) und `duellRollenAlt` (E1) tragen die bisherigen Werte unverändert; `hockey` bzw. `duell` sind die
  abgeleiteten neuen (PP-Anker 2/3/4/6 und Disziplin-weit mit den Verhältnissen, `faktor` = 5/rTop; E1-Margen-Knoten je Feldgröße mal
  Verhältnis, Disziplin-weit ×0,70; Leistungs-Anker lP5/lP50/lP95 unverändert). Gewählt wird über `hockeyFormatFuer`: „neu“ →
  `rollenAlt`, „alt“ → `torwartAlt`, „rollen“ → Standard. **Torwart-PP:** mit der Regel „rollen“ liegt die Torwart-Basis auf der
  Feldspieler-Skala, der Torwart liest deshalb dieselbe PPS-Referenz wie die Feldspieler (`arenaPpsRolle()` in
  `lib/resolve/arena-pp-referenz.ts`, Buchung und HUD); die eigene Torwart-Referenz gilt weiter für „alt“/„neu“. Ohne diese Weiche
  hätte der Torwart bei 3 je Seite (Basis 21 gegen Referenz-Median 8,4) jeden Spieltag mit Abstand gewonnen (gemessen: rTop ×3,8).
  Die PPS-Referenz der Feldspieler (`hockey-pps-referenz.json`) bleibt; ihr Median verschiebt sich um −18 bis +22 %, das fangen die
  C2-Anker auf.

## 6. Sichtprüfung (Bildfolgen aus der Motor-Seite, 1920×1080)

`flock /tmp/oly-aufnahme.lock node scripts/screenshot-hockey-rollen.mjs docs/design/hockey-rollen-28-11` (Motor-Seite über
einen eigenen kleinen Dateiserver, kein Dev-Server; Live-Kader der ersten Paarung; Szenen über `szeneFeldspiel(..., "hockey",
jeSeite)`, Folgebilder über `szeneSchritt`). Bilder in `docs/design/hockey-rollen-28-11/`:

| Szene | Bilder | Befund |
|---|---|---|
| 2 gegen 2, eigener Angriff | `neu-2v2-angriff-1..4` | Rollen-Marken O/D an allen vier Figuren lesbar. Der Offensive trägt die Scheibe, die Defensive folgt in der neutralen Zone hinter der Scheibe und rückt erst in den hohen Slot, wenn der Angriff steht. Vor der Korrektur stand sie schon im hohen Slot, während die Scheibe noch an der eigenen blauen Linie war (sah aus, als wäre sie der Stürmer) — korrigiert mit dem Nachlauf |
| 2 gegen 2, Help Defense | `neu-2v2-hilfe-1..4` | Gegner mit der Scheibe vor dem Tor: die Defensive ist mit dem eigenen Offensiven am Puckführer, die gegnerische Defensive bleibt hinter der Scheibe an der eigenen blauen Linie |
| 3 gegen 3, eigener Angriff | `neu-3v3-angriff-1..4` | Torwart im Tor (T), Defensive am Point (blaue Linie), Offensiver mit der Scheibe vor dem Tor; gegnerische Defensive vor ihrem Tor, gegnerischer Offensiver deckt die Defensive an der blauen Linie |
| 3 gegen 3, Help Defense | `neu-3v3-hilfe-1..4` | Defensive geht vor dem eigenen Tor auf den Puckführer, der Torwart bleibt im Kasten |
| 4 gegen 4, eigener Angriff / Help Defense (neu 29.11.) | `neu-4v4-angriff-1..4`, `neu-4v4-hilfe-1..4` | Defensive trägt die Scheibe bis knapp hinter die blaue Linie und bleibt dort (Point 150 px), Scorer und Playmaker tief in der Zone; keine Sprünge, kein Stapeln der Defensiven mit dem Puckführer |
| 6 gegen 6, eigener Angriff / Help Defense | `neu-6v6-angriff-1..4`, `neu-6v6-hilfe-1..4` | Zwei Defensive an der blauen Linie (D), Scorer und Playmaker in der Zone; Gedränge vor dem Tor wie vorher (Bestand, s. Stapeln unten) |
| 6 gegen 6, Schusslinie | `neu-6v6-schusslinie-1..3` | Schuss mit einer Defensiven in der Linie zum Tor |
| Boxscore | `neu-boxscore`, `neu-boxscore-rechts`, `neu-seite-boxscore-1920x1080` | Spalten `Rolle`, `xGV`, `O`, `D` vorhanden; die schmale Live-Wertung der Motor-Seite scrollt (wie schon vorher) quer, die neuen Spalten liegen im Scrollbereich (`neu-boxscore-rechts` ist dieselbe Tafel bis „Rolle“ gescrollt) |

**Bewegungs-Sonde und Bilder nach der Pp-Runde (29.11.,** aufgenommen mit Point je Feldspielerzahl und dem Rezept C2; das Rezept C6 ändert keine Laufwege, nur Teilwerte): gleiche Saaten, jetzt auch 4 je Seite. Sprünge > 12 px je Spiel 2 je Seite 6–19, 3: 21–28, 4: 8–14, 6: 13–14 (alles Bully-Aufstellungen); größter Schritt 5 / 9,0 / 9,2 / 11,3 px (unter der Sprungschwelle); Zittern je Spieler-Minute 20–27; Stapel-Ticks 2: 6–52, 3: 32–137, 4: 49–108, 6: 128–202 (vorher 244–285); Torwart p99 34–35 px vom Tor; Defensive in der eigenen Hälfte 6 je Seite 62–63 %, 4: 55–56 %, 3: 51–52 %, 2: 57–58 %. Alle Szenen neu aufgenommen; der flachere Point ist sichtbar (Defensive an bzw. knapp hinter der blauen Linie), sonst keine Änderung im Bild.

**Bewegungs-Sonde 28.11.** (`hockeyBewegungsSonde`, je Feldgröße drei Saaten, `neu-bewegungs-sonde.json`; ohne die ersten 4 s
Einlauf), alte Regel zum Vergleich in Klammern:

| je Seite | Sprünge > 12 px je Spiel | größter Schritt | Zittern je Spieler-Minute | Stapel-Ticks (< 10 px) | Torwart vom Tor (p99) | eigene Hälfte D / O / P |
|---|---:|---:|---:|---:|---:|---|
| 2 | 12 / 24 / 14 (20–28) | 5,0 px | 25–29 (18–30) | 1–14 (90–177) | – | 56–58 % / 45–47 % / – |
| 3 | 18–22 (20–28) | 9,3 px | 22–24 (18–23) | 4–29 (63–131) | 34–35 px (34–35) | 59–62 % / 42–45 % / – |
| 6 | 14–18 (27–35) | 8,9 px | 23–26 (18–23) | 244–285 (210–252) | 34–35 px (34–35) | 64–65 % / 44–46 % / 52–53 % |

Die „Sprünge“ sind die Bully-Aufstellungen (der Bully-Sieger wird auf den Punkt gesetzt, Bestand, beide Regeln); sonst kein
Schritt über 9,3 px je Tick, also keine Teleports. Zittern auf dem Niveau der alten Regel, Stapeln im 2 und 3 gegen 3 deutlich
seltener (die Defensive steht nicht mehr im Pulk), im 6 gegen 6 leicht über dem Bestand (Gedränge vor dem Tor). Der Torwart
bleibt im Tor (99 % der Zeit innerhalb 35 px der Tormitte; ausgenommen die 4 s Rückweg nach „Torwart raus“).

Korrekturen aus der Sichtprüfung: (1) die Defensive im 2 gegen 2 stand vor der Scheibe (s. oben) — Nachlauf hinter dem Puck,
nur ohne Torwart (mit Torwart kostete er Rangtreue, der Point steht dort ohnehin hinter dem Angriff); (2) die Sonde zählte den
Rückweg des Torwarts nach „Torwart raus“ als „Torwart verlässt das Tor“ — die 4 s danach zählen nicht mehr; (3) die Rollen-Spalten
lagen in der schmalen Live-Tafel außerhalb des Bildes — eigenes, gescrolltes Bild. Nicht korrigiert (Bestand): Bully-Platzierung,
Gedränge vor dem Tor bei 6 gegen 6, Spielerkarten unter dem Feld zeigen den Slot-Namen („Feldspieler“ für einen Spieler auf dem
Torwart-Slot, der im Feld spielt) statt der Rolle.

## 7. Offen

0. Größte verbleibende Abweichung health +5 (beide Pools) und torment −2 bis −5; Ansatzpunkt wäre ZWEITCHANCE/SCHUSS_NAH (health 70) unter der Regel. Pp liegt unter 20, rho über 0,80 — kein Pflichtauftrag mehr.
1. Einsatzliste „bringt / kostet“ je Rolle und „beste Rolle“ (Konzept Stufe M: erst Mockup, dann Bau) sind **nicht** gebaut;
   ebenso die Warnung „kein Defensiver gesetzt“ ab 4 je Seite. Die Rollen-Marke steht an der Figur und im Boxscore, nicht in der
   Spielerkarte unter dem Feld.
2. Anker aus dem Motor abgeleitet (Verhältnisse neu/alt), nicht aus frischen Battle-Saves; die PPS-Referenz
   (`hockey-pps-referenz.json`) bleibt, die Verschiebung des Feldspieler-Werts fangen die C2-Anker auf.
3. Chromium-Parität (`tests/arena-node-runner-paritaet.test.ts`) ließ sich hier wie beim Basketball-Bau nicht prüfen (Chromium
   1243 statt der erwarteten Version); der Fingerabdruck lief über den Node-Motor.
4. 3 je Seite reagiert stark auf Torwart-Basis und Point (0,70–0,80 je nach Stellung); eine Änderung an Feldspieler-Wert oder
   Defensive braucht dort jedes Mal eine Nachmessung mit n=96.
