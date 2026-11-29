# Hockey-Rollen: Abwehr-Kanal, Rollen-Verhalten, Feldgrößen — Bau und Messung (28.11.)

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
| KÖRPER (Primärweg der Defensive) | zweites Rezept auf denselben Attributen: Health 50, Power 35, Torment 15 (die zwei schwersten Matrix-Attribute); die Defensive liest bei Block, Schusslinie, Check und Stockcheck 50 % KÖRPER + 50 % ABWEHR (Nebenweg) | `koerper`, `koerperMix` |
| **Rollen** | `FELDSPIEL_ROLLEN.hockey` (gemeinsame Tabelle mit Basketball): Slot Finisher/Power Forward = Scorer (O), Playmaker/Transition = Playmaker (P), Defensive Wall = Defensive (D), Goaltender = Torwart (T). Slot-Kennung im Motor heißt `transition` (die Tabelle aus dem Basketball-Bau führte `transitionrunner`, korrigiert) | |
| Defensive — Verhalten | eigene Scheibe: mit Torwart am Point (300 px vor dem gegnerischen Tor), 2 gegen 2 im hohen Slot (130 px) und nie vor der Scheibe (30 px Nachlauf); gegnerische Scheibe: torseitig am Mann (30 % des Wegs zum eigenen Tor, damit in der Schusslinie); **Help Defense**: kommt der Puckführer näher als 200 px ans eigene Tor und ist sein Decker geschlagen, geht sie auf ihn; freie Scheibe nur in der eigenen Zone; trägt die Scheibe nur bis zur blauen Linie bzw. in den hohen Slot; schießt nur frei (Decker > 60 px), sonst Schwelle +0,12 und Pass +0,25 (2 gegen 2: Schwelle −0,08, Pass 0 — sie ist dort auch zweiter Angreifer) | `d*` |
| Scorer / Playmaker | Scorer schießt früher (Schwelle −0,06) und steht vorn (Slot-Vergabe nach Rolle: Scorer Netfront/Half-Wall, Defensive Point), Playmaker passt öfter (+0,12) | `sSchwelle`, `pPass`, `slotRolle` |
| Feldgrößen | Torwart ab 3 je Seite (`bestimmeTorwaerter`, unverändert; Lineup-Slots `matchday-slot-roles.ts` führen den Goaltender ab 3, bei 2 nur Power Forward + Defensive Wall). Rollen nach `bestimmeTorwaerter`: ein Feldspieler auf dem Torwart-Slot (Rundlauf) bekommt die Rolle, deren Slot der tatsächliche Torwart trägt. **2 gegen 2**: haben beide denselben Fokus, wird der mit der höheren Abwehr-Güte Defensiver | `hkRollenVergeben()` |
| Torwart-Basis je Feldgröße | der Feldspieler-Wert wächst mit weniger Köpfen; die Basis des Torwarts folgt (Regression Feldwert gegen Eignung an der mittleren Torwart-Eignung): 3 je Seite 21, 4: 17,5, 5: 12,5, 6: 10; Gegentore ganz als Erwartung | `twBasisJe`, `twXgAnteil` 1 |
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
| `miss-alle-disziplinen.mjs --node 24 hockey` (6 je Seite) | 0,681 (Spannweite 0,183, Saison 0,797) — durchgefallen | **0,783** (Spannweite 0,250, Saison 0,839) — bestanden |
| davon nur Feldspieler | 0,710 | 0,781 |
| `miss-rangtreue-nach-rolle.mjs hockey 48 --node` (Saison, Saat 1337): alle / nur Feld | 0,860 / 0,939 | **0,951 / 0,988** |

Feldgrößen getrennt (`miss-hockey-rollen.mjs 96`, 96 Spiele × 5 Kader, Median):

| je Seite | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| vorher, rho je Spiel | 0,617 | 0,215 | 0,526 | 0,706 | 0,744 |
| **rollen, rho je Spiel** | **0,754** | **0,767** | **0,715** | **0,767** | **0,769** |
| rollen, rho Saison | 0,800 | 0,771 | 0,833 | 0,903 | 0,895 |
| rollen, nur Feldspieler je Spiel | – | 0,566 (vorher 0,735) | 0,740 (0,747) | 0,757 (0,743) | 0,763 (0,768) |

**Befund:** die Mindestschranke 0,75 hält bei 2, 3, 5 und 6 je Seite, bei **4 je Seite nicht (0,715)** — vorher lag sie dort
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

`miss-hockey-rollen.mjs 24 --paritaet` (der eignungsbeste Feldspieler der Heimseite nacheinander in jeder Feldrolle; Attribute und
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

**Durchgefallen.** Hockey-Messvorschrift (`hockey-pp-messbasis-10-11.md`: ein n=48-Strom hat 35–40 Pp Rauschboden, abnahmefähig ist
der Pool aus drei Roh-Strömen): `OLY_FORM_MODUS=echt node scripts/messe-arena-einfluss.mjs hockey 48 <eingefrorene Kopie>/battle-mode.html
--node --saat-versatz=… --rohdaten=…`, gepoolt mit `poole-arena-einfluss.mjs`.

| | Strom 1 | Strom 2 | Strom 3 | **gepoolt** | vorher (22.11.) |
|---|---:|---:|---:|---:|---:|
| Pool 1 (0 / 1e7 / 2e7) | 46,1 | 38,5 | 31,2 | **34,2** | 16,2 |
| Pool 2 (3e7 / 4e7 / 5e7) | 30,2 | 52,8 | 48,7 | **44,9** | 20,3 |

Pflichtschranke 25 in beiden Pools gerissen. Gepoolte Anteile gegen die Matrix (Pool 1 / Pool 2): **über** der Matrix awareness
+5,1/+7,8, dexterity +6,9/+5,6, will +4,8/+3,5, health +0,3/+5,5; **unter** der Matrix stamina −6,9/−5,4, speed −2,7/−4,6, power
−4,1/−2,6, torment −1,7/−3,7. Vorher (22.11.) lagen nur dexterity (+5,2) und will (+2,7) über, stamina (−5,1) unter der Matrix.

Vermutete Ursachen (nicht getrennt nachgemessen, jede Pp-Messung braucht hier rund 75 Minuten Rechenzeit je Pool):
1. **will**: ABWEHR führt will mit 24 (Matrix 4). Der neue Abwehr-Kanal (xGV, Blocks, Steals, Checks mit Gewicht 1,0) liest bei
   allen Rollen außer der Defensiven reines ABWEHR — will wird damit lauter als vorher.
2. **awareness/dexterity**: TECHNIK (awareness 39, determination 36, dexterity 25) entscheidet Schuss-Gate und Passqualität; die
   erwartete Vorlage (ganz gebucht) belohnt Passqualität stärker als die echte Vorlage. Dazu PARADE (awareness 30, dexterity 15,
   will 10) beim Torwart, dessen Wert mit der Basis je Feldgröße jetzt auf Augenhöhe mit den Feldspielern liegt.
3. **stamina/speed/power unter**: die Defensive schießt weniger (SCHUSS_FERN/ABSCHLUSS: power), Konter und Laufwege zählen relativ
   weniger, seit Abwehr-Ereignisse Wert tragen.

Nächste Hebel (Reihenfolge nach erwarteter Wirkung, jeweils mit rho-Gegenmessung): KÖRPER-Mischung für alle Verteidiger statt nur
die Defensive (zieht will zu power/torment), KÖRPER-Rezept mit speed (`{power:45, torment:25, speed:30}`), erwartete Vorlage nur zur
Hälfte (`xaAnteil` 0,5; kostete 0,013 rho), Check-Gewicht 0,6 (kostete rund 0,007 rho). Die Matrix bleibt gesperrt; ein Override
wäre ein Fall für Chris.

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
- **Fingerabdruck** (`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`): GESAMT `d815059dd80e` →
  **`9a65f32ea34d`** (93 Einträge; auf main mit der Kampf-Zielwahl `aaad43ff834a` → **`e69419d0a7aa`**); es bewegen sich nur `spiele hockey 1|7|42` (1e83d67c8161/86de5c3617bf/d7bf5303d471 →
  cc44cfc67049/94edf9181845/4acd26d07cc8). Die Regel vom 22.11. ist geschützt: **`HOCKEY-ROLLEN-ALT 9d5f54e16910`** (drei Zeilen
  `spiele hockey/rollen-alt`, bitgleich zu den alten Zeilen), außerhalb von GESAMT. Alle anderen Schutzsummen unverändert
  (HOCKEY-TORWART-ALT cdc62aeea8e4, BASKETBALL-DEFENSE-ALT b10903296381 usw.).
- **Anker je Regel:** aus dem Motor abgeleitet wie beim Basketball-Bau (keine frischen Battle-Saves):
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
| 6 gegen 6, eigener Angriff / Help Defense | `neu-6v6-angriff-1..4`, `neu-6v6-hilfe-1..4` | Zwei Defensive an der blauen Linie (D), Scorer und Playmaker in der Zone; Gedränge vor dem Tor wie vorher (Bestand, s. Stapeln unten) |
| 6 gegen 6, Schusslinie | `neu-6v6-schusslinie-1..3` | Schuss mit einer Defensiven in der Linie zum Tor |
| Boxscore | `neu-boxscore`, `neu-boxscore-rechts`, `neu-seite-boxscore-1920x1080` | Spalten `Rolle`, `xGV`, `O`, `D` vorhanden; die schmale Live-Wertung der Motor-Seite scrollt (wie schon vorher) quer, die neuen Spalten liegen im Scrollbereich (`neu-boxscore-rechts` ist dieselbe Tafel bis „Rolle“ gescrollt) |

**Bewegungs-Sonde** (`hockeyBewegungsSonde`, je Feldgröße drei Saaten, `neu-bewegungs-sonde.json`; ohne die ersten 4 s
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

0. **Pp-Abweichung 34,2 / 44,9 (Pflicht 25) — die Regel ist so nicht abnahmefähig** (Abschnitt 4). Der Wächter
   `tests/disziplin-abnahme-guard.test.ts` ist deshalb rot (Hockey steht in `ARENA_RESOLVED_DISCIPLINE_IDS`, die Ausnahme deckt nur rho).
1. **4 je Seite** liegt bei 0,715 (vorher 0,526) unter der Mindestschranke; die Torwart-Basis dort (17,5) ist der einzige
   gefundene Hebel, 15 bis 17,5 messen gleich. Nächster Hebel: eigener Wertweg für den Torwart bei kleinen Feldern.
2. Einsatzliste „bringt / kostet“ je Rolle und „beste Rolle“ (Konzept Stufe M: erst Mockup, dann Bau) sind **nicht** gebaut;
   ebenso die Warnung „kein Defensiver gesetzt“ ab 4 je Seite. Die Rollen-Marke steht an der Figur und im Boxscore, nicht in der
   Spielerkarte unter dem Feld.
3. Anker aus dem Motor abgeleitet (Verhältnisse neu/alt), nicht aus frischen Battle-Saves; die PPS-Referenz
   (`hockey-pps-referenz.json`) bleibt, die Verschiebung des Feldspieler-Werts fangen die C2-Anker auf.
4. Chromium-Parität (`tests/arena-node-runner-paritaet.test.ts`) ließ sich hier wie beim Basketball-Bau nicht prüfen (Chromium
   1243 statt der erwarteten Version); der Fingerabdruck lief über den Node-Motor.
