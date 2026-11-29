# Basketball: Defense, Rollen, Ballverluste, Puste — Bau und Messung (28.11.)

Konzept: `basketball-konzept-28-11.md` (Chris: „bau das, alles mit deinen Empfehlungen“), gemeinsame Rollenlogik:
`rollen-wirkung-hockey-28-11.md`. Freigegebene Empfehlungen: Dreier außerhalb der Rolle mit Abschlag UND seltener; Quoten
Mittelweg NBA/FIBA; Verschnaufen automatisch; Offensivfoul ja, 24-Sekunden-Verstoß nur ohne Messverlust; Pp bis unter 20
akzeptiert (Pflicht 25 bleibt hart). Motor: `public/mockups/battle-mode.engine.js` (Block „BASKETBALL-REGEL "DEFENSE"“ hinter
`BB_PUSTE_KONSTANTE`), Stempel `lib/resolve/basketball-regel.ts`.

## 1. Was gebaut ist

### Stufe 0 — Defense zählen und zeigen (reine Anzeige, beide Regeln)

| Baustein | Umsetzung |
|---|---|
| Zähler | ohne Spielerfeld (Fingerabdruck): `BB_EVT` (WeakMap je Ereignis in `fsZuege`) trägt Wurfart, offen/gestört, Hauptstörer, Ballverlust-Art; `bbDefBisher()` zählt bis `fsZeiger` (spoilerfrei, auch beim Vor-/Zurückspulen) |
| Boxscore (Wertungstabelle) | neue Spalten `O/D` (Off./Def.-Rebounds), `3P` (Treffer/Versuche), `Gest` (gestörte Würfe als Hauptverteidiger), `Stops` (davon daneben oder geblockt), `DFG%` (Gegner-Quote bei diesen Würfen); Team-Zeile je Seite (Pkt, Reb, O/D, Ast, Stl, Blk, TO, FG, FG%, 3P mit Quote, Gest, Stops) und ein Satz darunter: Fastbreak-Punkte (davon gegen Müde), Punkte nach Ballverlust, Ballverluste nach Art |
| Schmale Live-Tabelle | zeigt von den neuen Spalten nur `3P` und `Stops` (`O/D`, `FG`, `Gest`, `DFG%` per CSS nur im Endstand), sonst wäre sie noch breiter |
| Feld | Schwebetext „GESTÖRT!“ über dem Störer bei einem Fehlwurf unter enger Deckung (wie „BLOCK!“), Ticker „X zwingt Y zum Fehlwurf.“ |
| Fingerabdruck | GESAMT unverändert durch Stufe 0 (gemessen nach dem Bau von Stufe 0: nur die Basketball-Zeilen der neuen Regel bewegen sich; `BASKETBALL-DEFENSE-ALT` = die alten Zeilen bitgleich) |

### Stufen 1 bis 3 — Regel „defense“ (ein Stempel, ein Rückweg)

| Baustein | Umsetzung | Konstante (`BB_REGEL_KONSTANTE`) |
|---|---|---|
| **B2 xStop** | bei jedem gestörten Wurf: Chance ohne Störung minus Chance mit Störung, mal Punkte des Wurfs, verteilt nach Störanteil auf Decker, Doppel-Helfer und Ringschützer; gebucht unabhängig vom Ausgang | `xStop` 1,2 (Gewicht im Spielerwert) |
| B2 Erwartungs-Buchung | Steals, Blocks und Ballverluste zur Hälfte als Erwartungswert gebucht (jede Steal-Chance, jede Block-Chance, jedes Ballverlust-Risiko zählt leise mit) — dieselbe Bauform wie `punkte×0,5+xp×0,5` | `xAnteil` 0,5 |
| B2 Kleinkram | gezogenes Offensivfoul 1,5; abgefälschter Pass (Wächter eng in der Passlinie, ohne Abfangen) 0,04 | `offFoulWert`, `abgefaelscht` |
| B2/B3 Deckung | Störstärke am Mann = 70 % ABWEHR + 30 % Antizipation (um den gemessenen Mittelwertabstand 12,3 versetzt, mittelwerttreu) | `kontestAntiz` 0,3, `antizVersatz` 12,3 |
| **B3 Rollen** | gemeinsame Tabelle `FELDSPIEL_ROLLEN[disziplin][slot]` (Basketball mit Verhalten, Hockey mit Fokus je Slot als Daten für den Hockey-Bau) | |
| Help Defense | freier Verteidiger: Hilfe-Radius ×1,55, hilft schon bei loserer Deckung (×1,7), Hilfe-Chance aus **Antizipation** (Awareness 40, Spirit 30, Intelligenz 20, Speed 10 — zweites Rezept auf denselben Attributen, kein Matrixgewicht), Fenster 1,3 s; greift im Hilfe-Fenster am Ball mit zu (Steal-Versuch), liest Passwege (×1,4), hilft am Ring (Störung/Block am Korb), zieht Offensivfouls; Schwebetext „HILFE!“ (leise, hellblau, weicht einem Ereignis-Text) | `hilfe*` |
| Rim Pressure | Ringschützer: stört Würfe am Korb auch als Nicht-Decker (Radius 46), Block-Chance +10 Pp am Korb | `ring*` |
| Perimeter | stört Dreier ×1,15, Druck am Mann (Steal ×1,15) | `perimeter*` |
| Clutch Shot | spart Kraft in der Deckung (Störung ×0,92) | `clutchKontest` |
| Fast Break | läuft den Konter (Aufschlag 8 auf LAUFTEMPO bei der Wahl des Ausbrechers) | `fastbreakTempo` |
| Wurfprofil | Help Defense, Rim Pressure, Fast Break nehmen den Dreier nur offen (Decker > 44 px) oder gegen die Uhr; Help Defense und Rim Pressure mit 7 Pp Abschlag (Empfehlung „beides“) | `dreierOffenPx`, `dreierAbschlag` |
| B6 Quoten | Mitteldistanz +5 Pp, Dreier +2 Pp Grundlage (s. Abschnitt 3: mehr kostet Rangtreue) | `lage` |
| **B4 Ballverluste** | Steal am Mann ×0,30 statt 0,22; Schrittfehler/Ball im Aus unter Druck (an AUFBAU) oder ohne Puste; Offensivfoul (Help Defense steht am Zug zum Korb vor dem Ballführer, Antizipation gegen TECHNIK); 24-Sekunden-Verstoß **nicht gebaut** (die Schussuhr erzwingt den Wurf schon; jeder zusätzliche Ballverlust-Kanal hat in den Läufen Rangtreue gekostet) | `stealSkala`, `schritt*`, `offFoul*` |
| **B5 Puste** | „außer Puste“ unter 30 %: Steal-Chance gegen ihn und eigene Fehler ×1,5, Rückweg ×0,85, Störung ×0,8, Hilfe seltener; Vorrat flacher (34 + 1,1 × AUSDAUER statt 20 + 1,42 ×); Konter und Druck-Deckung kosten Puste; Verschnaufen automatisch (wer müde im eigenen Angriff ohne Ball steht, erholt sich ×1,7); Konter gegen müde Teams: Fenster 4,5 s statt 3, Ausbruch +10 Pp; Puste-Leiste rot pulsierend mit Atem-Zeichen (Effekt aus Linien, keine Animation), Ticker „X ist außer Puste — Konter!“ | `puste*`, `schwelle`, `toMul`, `konter*` |

## 2. Abnahme: Rangtreue

`OLY_FORM_MODUS=echt`, Kader-Familie live-save, Node-Motor. Die Standardsonde (24 Spiele, eine Saat) streut zwischen gleichwertigen
Fassungen um ±0,015; deshalb zusätzlich 48 Spiele und vier unabhängige Saaten (Skript im Scratch, `disziplinProbe` mit `saat0`
1337/9001/424242/77777, je 24 Spiele × 5 Kader = 20 Werte).

| Messung | Regel „puste“ (Stand 22.11.) | Regel „defense“ |
|---|---:|---:|
| `miss-alle-disziplinen.mjs --node 24 basketball` (6 je Seite) | 0,862 | 0,853 (Spannweite 0,175) |
| dieselbe, 48 Spiele | 0,852 | 0,838 |
| 4 Saaten × 24 Spiele, Median der 20 Werte | 0,855 | 0,850 |
| 4 Saaten × 24 Spiele, Mittel der 20 Werte | 0,830 | 0,822 |
| rho Saison (24 Spiele) | 0,888 | 0,895 |

Feldgrößen (24 Spiele, eine Saat, Median über 5 Kader):

| je Seite | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| „puste“ | 0,750 | 0,869 | 0,854 | 0,839 | 0,862 |
| „defense“ | 0,758 | 0,879 | 0,843 | 0,835 | 0,853 |

**Befund:** die Regel hält die Rangtreue — der Unterschied liegt bei 0,005 bis 0,015 und damit unter dem Kaderrauschen (Spannweite
0,10 bis 0,19) und unter der Verwerfungsgrenze 0,02. Mindestschranke 0,75 überall gehalten (2 je Seite knapp, wie schon vorher).

Was Rangtreue kostete und deshalb **nicht** übernommen ist (48 Spiele, sonst gleiche Fassung):

| Variante | rho je Spiel |
|---|---:|
| Wurfquoten ganz auf die Zielwerte (nah +8, mitte +12 bis +18, Dreier −8 Pp) | 0,798 bis 0,800 (−0,03 bis −0,05) |
| xStop-Gewicht 2,5 bzw. 3,0 (Defense-Anteil 19 bis 22 %) | 0,842 bzw. 0,838 (4 Saaten) |
| Offensivfoul häufiger (Radius 46, Basis 0,22) | 0,839 (4 Saaten) |
| erste Fassung: Puste-Verbrauch im Konter 1,2/s (99 % aller Spieler außer Puste) | 0,799 |
| Erwartungs-Buchung ganz (`xAnteil` 1,0) | 0,852 (gleich gut, verworfen: 0,5 ist die Bauform der Körbe, der echte Steal bleibt sichtbar wertvoll) |

## 3. Kennzahlen (`scripts/miss-basketball-defense.mjs`, 24 Spiele × 5 Kader)

**6 je Seite** (alle sechs Rollen):

| Größe | „puste“ | „defense“ | Ziel (Konzept) |
|---|---:|---:|---|
| Punkte je Team | 57,0 | 57,3 | |
| Feldwurfquote | 43,5 % | 46,6 % | 45–48 % |
| Dreieranteil an den Würfen | 43,4 % | 38,0 % | 38–42 % |
| Dreierquote gesamt / offen / gestört | 41,4 / 45,0 / 23,0 % | 46,3 / 47,8 / 33,9 % | 34–36 / 38–40 / 28–32 % |
| Mitteldistanz | 25,4 % | 31,0 % | 38–42 % |
| Ballverluste je Team | 6,2 | 7,2 | 7,5–8,5 |
| Ballverluste je Angriff (FGA − OREB + TO + 0,44 FTA) | 12,6 % | 14,9 % | 13–15 % |
| Arten | abgefangen 47, Fehlpass 38, am Mann 15 % | abgefangen 41, Fehlpass 34, am Mann 19, Schritte 6, Offensivfoul 1 % | Steals 50–55 %, davon ≥ ⅓ am Mann |
| Steals je Angriff / Blocks je Wurf | 7,8 / 6,6 % | 8,9 / 6,5 % | 7–8 / 5–7 % |
| Gestörte Würfe / Stops je Team, Gegner-FG% am Mann | 13,5 / 8,5 / 37,0 % | 13,3 / 7,5 / 43,6 % | |
| Defense-Anteil am Spielerwert | 9,1 % | 15,3 % | 25–30 % |
| Spieler mindestens einmal unter 30 % Puste | 11,5 % | 22,7 % | 25–35 % |
| Korrelation Puste-Tief zu Ballverlusten | 0,13 | 0,18 | über 0,25 |
| Fastbreak-Punkte / davon gegen Müde | 21,2 / 0 | 20,5 / 3,8 | |
| Punkte nach Ballverlust | 8,4 | 9,7 | |

**4 je Seite:** Ballverluste 6,4 → 7,8 je Team (13,4 → 16,4 % je Angriff), Steals 7,6 → 9,4 %, Dreieranteil 40,0 → 34,7 %,
Feldwurfquote 42,9 → 44,1 %, Spieler unter 30 % Puste 20,7 → 37,6 %, Defense-Anteil 9,5 → 16,9 %.

**Rollen (Slot-Tabelle, Mittel je Spieler und Spiel):**

| Slot (6 je Seite) | Stl | Blk | Stops | Gest | xStop | 3PA | Pkt |
|---|---:|---:|---:|---:|---:|---:|---:|
| Floor General | 0,75 | 0,47 | 1,19 | 2,12 | 0,70 | 5,2 | 15,2 |
| Rim Pressure | 0,66 | **0,84** | 1,63 | 3,01 | 0,83 | 1,8 | 6,9 |
| Perimeter | 0,77 | 0,60 | 1,23 | 2,13 | 0,76 | 3,1 | 7,4 |
| **Help Defense** | **0,88** | 0,63 | **1,69** | **3,04** | **0,87** | 1,8 | 6,0 |
| Clutch Shot | 0,53 | 0,29 | 0,83 | 1,57 | 0,50 | 4,4 | 10,8 |
| Fast Break | 0,73 | 0,39 | 0,95 | 1,46 | 0,51 | 2,4 | 11,0 |

Bei 4 je Seite: Help Defense Stops 2,35 (Team-Schnitt 2,19), Gest 3,99, Steals 1,18 (Schnitt 1,11), Dreierversuche 2,5 gegen 4,9
beim Perimeter. **Help Defense ist von der schwächsten zur stärksten Defensiv-Rolle geworden** (vorher: wenigste Steals und Blocks),
aber nicht beim 1,5-fachen des Team-Schnitts (Steals 1,2-fach, Stops 1,4-fach); Blocks bleiben beim Ringschützen.

**Rollen-Parität** (`miss-basketball-defense.mjs 12 --paritaet`: der eignungsbeste Heimspieler nacheinander in jeder Rolle, Attribute
und Eignung bleiben, nur das Verhalten wechselt; 6 je Seite):

| Spieler: Wert je Rolle (Abweichung vom Mittel der sechs Rollen) | Ziel ±10 % |
|---|---|
| Rang 0 (Eignungsbester): Floor General 35,5 (+5,3 %), Rim Pressure 31,6 (−6,4 %), Perimeter 35,8 (+6,2 %), Help Defense 32,3 (−4,4 %), Clutch Shot 35,5 (+5,1 %), Fast Break 31,8 (−5,8 %) | jede Rolle innerhalb ±10 % ✓ |
| Rang 2 (Drittbester): Floor General 27,4 (+7,5 %), Rim Pressure 23,6 (−7,6 %), Perimeter 26,5 (+3,8 %), Help Defense 25,2 (−1,3 %), Clutch Shot 26,8 (+5,2 %), Fast Break 23,6 (−7,5 %) | jede Rolle innerhalb ±10 % ✓ |

Die Rolle verschiebt, wo der Wert entsteht: derselbe Star holt in Help Defense 13,3 statt 18,3 Punkte und 4,2 statt 7,1
Dreierversuche, dafür 2,07 statt 1,25 Stops und 1,06 statt 0,71 erwartete verhinderte Punkte. Mit der Regel „puste“ ist die
Spanne 0 % (die Rolle wirkte dort nur über Attribut-Aufschläge, die hier gleich bleiben). |

## 4. Pp-Abweichung (`messe-arena-einfluss.mjs basketball 48 --node`, zwei Saatströme)

`OLY_FORM_MODUS=echt node scripts/messe-arena-einfluss.mjs basketball 48 <Kopie>/battle-mode.html --node --saat-versatz=0|10000000
--rohdaten=...` (eingefrorene Kopie des Motors, Node-Motor; je Strom rund 70 Minuten), gepoolt mit `poole-arena-einfluss.mjs`:

| | Strom 0 | Strom 1 (Versatz 1e7) | gepoolt |
|---|---:|---:|---:|
| Regel „defense“ | 14,3 | 18,6 | **14,5** |
| Regel „puste“ (Bestand 22.11., Chromium) | 13,4 | 19,6 | 15,9 |

Pflichtschranke 25 gehalten, die freigegebene Grenze 20 je Strom ebenfalls, gepoolt unter dem angestrebten Optimum 15. Gepoolte
Anteile gegen die Matrix: Spirit 23,2 (22), Intelligenz 12,9 (16), Awareness 14,0 (14), Charisma 7,6 (11), Speed 10,7 (10), Dexterity 8,3
(8), Power 6,3 (7), Stamina 9,0 (6), Torment 8,0 (6). Gegenüber dem Bestand liegen Awareness und Spirit jetzt auf Matrix (Antizipation,
Deckung mit 30 % Antizipation), Stamina bleibt etwa gleich (+3,0 gegen +2,7; der flachere Vorrat gleicht die stärkere
Wirkung aus), Torment von +2,7 auf +2,0; Charisma und Intelligenz bleiben unter Matrix.

## 5. Gezeigt = gebucht, Stempel, Rückweg, Fingerabdruck, Anker

- **Gezeigt = gebucht:** xStop aus den Ereignissen (Boxscore) = gebuchte Summe, die `feldspielWert` liest (Sonde: 1003,79 = 1003,79;
  Test `tests/basketball-defense-regel.test.ts`); Stops je Spieler summieren sich zur Team-Zeile. Die Regel reist im Kader-Umschlag
  (`formatByDisciplineId.basketball` = "alt" | "neu" | "defense", `basketballFormatFuer`) zu Host, Chromium-Runner und Node-Motor; der
  Eingabe-Hash bekommt `basketballRegel: "defense"` nur, wenn die Regel gilt (bestehende Vorläufe behalten ihren Hash).
- **Stempel** `seasonState.basketballRegel` (`lib/resolve/basketball-regel.ts`): neues Spiel ab Saison 1, laufender Spielstand ab dem
  nächsten Saisonwechsel (ein Spielstand mit gewerteten Spieltagen ohne Stempel bekommt „puste“ für die ganze Saison), gesetzt beim
  Laden und beim Buchen (`stempleBasketballRegel(stempleBasketballPuste(...))`).
- **Rückweg** `OLY_BASKETBALL_REGEL=puste` (neue Saisons), **Notbremse** `=puste-sofort` (ab dem nächsten gewerteten Spieltag); der
  Puste-Rückweg `OLY_BASKETBALL_PUSTE=alt` schaltet beides ab. Dockerfile, compose (Build-Arg und Container), `.env.example`: neu BAUEN.
- **Fingerabdruck** (`node scripts/pruefe-wertung-fingerabdruck.mjs --node`): GESAMT `bcabd8088b9d` → **`ac21cc36ea4f`** (auf main mit Battlefield: `e829a3e4995b` → **`d815059dd80e`**); es bewegen
  sich nur `spiele basketball 1|7|42` (1dcbd995722b/4aa24b3936d0/0478707f7e77 → a62d94a20e86/27d3c5a79b5f/051918eb90a5). Die Regel
  „puste“ ist geschützt: `BASKETBALL-DEFENSE-ALT b10903296381` (drei Zeilen `spiele basketball/defense-alt`, bitgleich zu den alten
  Zeilen), außerhalb von GESAMT. Alle anderen Schutzsummen unverändert.
- **Anker je Regel:** aus dem Motor abgeleitet wie am 22.11. (keine sechs frischen Battle-Saves): `miss-basketball-anker-proxy.mjs 48 400 --defense`
  (rTop/rMed je Feldgröße 2/3/4/5/6: +7,7/+1,9/+2,9/+3,0/−5,0 % bzw. +2,7/+4,4/+4,7/+4,9/+5,5 %) und `miss-basketball-marge.mjs 48
  2,3,4,5,6 --defense` (Siegmargen-Quantile ×0,94/0,97/0,95/0,94/0,91). `basketballDefenseAlt` (PP) und `duellDefenseAlt` (E1) tragen die
  bisherigen Werte unverändert; `basketball` bzw. `duell` sind die abgeleiteten neuen (PP-Anker n=4/5/6 und Disziplin-weit mit den
  Verhältnissen, E1-Margen-Knoten ×0,95/0,94/0,91, Disziplin-weit ×0,94; Leistungs-Anker lP5/lP50/lP95 unverändert, weil sie auf
  C2-skalierten PP stehen). Gewählt wird über `basketballFormatFuer`: „neu“ → `defenseAlt`, „alt“ → `pusteAlt`, „defense“ → Standard
  (PP in `computeIndividualBoxscorePpsFromFixtureResults`, E1 über `podVariante` in der Resolve-Engine). Die PP-Referenz
  (`basketball-pps-referenz.json`) bleibt; die Verschiebung liegt bei 2 bis 8 %.

## 6. Sichtprüfung (Bildfolgen aus der Motor-Seite, 1920×1080)

`flock /tmp/oly-aufnahme.lock node scripts/screenshot-basketball-defense.mjs docs/design/basketball-bau-28-11` (Motor-Seite
`public/mockups/battle-mode.html` über einen eigenen kleinen Dateiserver, kein Dev-Server; Live-Kader der ersten Paarung;
Szenen über `window.__arena.szeneFeldspiel()`, Folgebilder über das neue `window.__arena.szeneSchritt(ticks)`; Bedienleiste für die
Feldbilder ausgeblendet, damit sie keine Figuren verdeckt). Bilder in `docs/design/basketball-bau-28-11/`:

| Szene | Bilder | Befund |
|---|---|---|
| Help Defense rotiert | `neu-help-defense-1,2,4` | Help Defense (Emphi) löst sich vom Flügel, läuft zum Ballführer im Post und doppelt; ihr Mann am Flügel steht frei (der gewollte Preis). „HILFE!“ erscheint leise (hellblau, klein) beim Start des Hilfe-Fensters. Gedrängt in der Zone, aber nicht unnatürlich: 2 gegen 1 am Post |
| Fast Break gegen Müde | `neu-fastbreak-muede-1,3` | Ballgewinn am eigenen Korb, die Mitspieler laufen die Außenbahnen (gestrichelte Bahnen), der Konter läuft. Die müden Spieler tragen eine rot pulsierende Puste-Leiste mit Rahmen und ein kleines Atem-Zeichen über dem Kopf (am Spielende bei drei Spielern sichtbar) |
| Steal | `neu-steal-1,3`, Vergleich alte Regel `alt-steal-1` | „STEAL!“ über dem Dieb, danach Konter Richtung anderer Korb. Vor der Korrektur lagen „HILFE!“ und „STEAL!“ übereinander (gleiche Farbe, gleicher Ort) — korrigiert |
| Block | `neu-block-1,3` | „BLOCK!“ mit Block-Effekt am Decker. Auffällig (Bestand, beide Regeln): der Block wird erst bei Ankunft des Balls am Ring aufgelöst, der Ball fliegt also sichtbar zum Korb und der Text erscheint beim weit entfernten Decker — s. Offen |
| Gestörter Fehlwurf | `neu-gestoert-1,2` | „GESTÖRT!“ (rot, wie BLOCK) über dem Decker nach dem Fehlwurf, Ticker „X zwingt Y zum Fehlwurf.“; der Text überlappt den Namen des Deckers leicht, bleibt lesbar |
| Boxscore / Endstand | `endstand-tafel-spalten`, `neu-seite-boxscore-1920x1080`, `neu-boxscore` | Endstand-Tafel (`endstand-tafel-spalten`, Zahlen eines kurzen Szenenspiels): alle neuen Spalten passen bei 1920 ohne Scroll. Die schmale Live-Wertung der Motor-Seite zeigt wie schon vorher nur die ersten Spalten mit Querscroll; die Team-Zeile liegt unten im Scrollbereich |

Korrekturen aus der Sichtprüfung: (1) „HILFE!“ und „STEAL!“ lagen übereinander: „HILFE!“ ist jetzt ein eigener leiser Stil (`_hilfe`, hellblau, 12 px), weicht
jedem Ereignis-Text desselben Spielers und erscheint nicht über einem laufenden (`schwebe()`); (2) die schmale Live-Wertung wäre mit
fünf neuen Spalten unlesbar geworden: dort nur `3P` und `Stops`, der Rest im Endstand; (3) das Hilfe-Szenenbild zeigte den Moment zu
spät (Text schon verblasst): Szene jetzt am Start des Hilfe-Fensters. Nicht korrigiert, weil Bestand und Wertung: der Block-Zeitpunkt
(s. Offen). Das Offensivfoul war in zehn Spielen dieser Paarung nicht zu sehen (selten, rund 0,1 je Team und Spiel), deshalb ohne Bild.

## 7. Offen

1. **Wurfquoten (B6) nur teilweise:** Mitteldistanz 25 → 31 % (Ziel 38–42), Dreierquote 41 → 46 % statt 34–36 %, Feldwurfquote und
   Dreieranteil im Ziel. Die vollen Zielwerte kosteten 0,03 bis 0,05 rho je Spiel (gemessen, Abschnitt 2); rho hat Vorrang. Die
   Dreierquote steigt, weil Nicht-Schützen gestörte Dreier jetzt meiden — ein Abschlag auf die Grundlage des Dreiers ist der nächste
   Hebel, aber nur mit neuer rho-Messung.
2. **Defense-Anteil 15–17 % statt 25–30 %:** jedes höhere xStop-Gewicht senkte die Rangtreue (2,5 → −0,008, 3,0 → −0,012 im Median
   über vier Saaten); die Korrelation Eignung zu Defense-Wert liegt bei 0,26–0,30 (Ziel über 0,5), weil ABWEHR (Torment/Speed) nicht
   die Matrix-Schwerpunkte trägt. Weiterer Hebel: mehr Antizipation in der Deckung (`kontestAntiz`), vorher Pp messen.
3. **Help Defense** liegt bei Steals, Stops und gestörten Würfen vorn, aber beim 1,2- bis 1,4-fachen statt 1,5-fachen; Blocks bleiben
   beim Ringschützen. Offensivfouls sind selten (rund 0,1 je Team und Spiel); häufiger kostete 0,01 rho.
4. **Puste:** 23 % (6 je Seite) bzw. 38 % (4 je Seite) mindestens einmal unter 30 %, Korrelation Puste-Tief zu Ballverlusten 0,10–0,18
   (Ziel über 0,25) — müde Spieler parken und werden seltener angespielt, verlieren den Ball also seltener, obwohl jeder Ballkontakt
   riskanter ist.
5. **Block-Zeitpunkt** (Bestand, beide Regeln): der Block wird bei Ankunft am Ring gewürfelt, nicht beim Abwurf (Hockey hat das am
   02.09. umgebaut). Eine Korrektur verschiebt den Zufallsstrom und gehört in eine eigene Runde mit rho-Messung.
6. **Anker** aus dem Motor abgeleitet, nicht aus frischen Battle-Saves; Einsatzliste „bringt / kostet“ je Slot und das Rollen-Icon
   in der Spielerkarte sind nicht gebaut (Konzept Stufe M: erst Mockup, dann Bau).
7. **Chromium-Parität** (`tests/arena-node-runner-paritaet.test.ts`, `tests/mini-dm-ffa-e2e-real-chromium.test.ts`) ließ sich hier nicht
   prüfen: die Umgebung hat Chromium 1243, die Tests erwarten 1223/1194 (`Executable doesn't exist`), betrifft alle Disziplinen.
   Der Fingerabdruck lief über den Node-Motor.
8. Kein 24-Sekunden-Verstoß (Empfehlung: nur ohne Messverlust; jeder zusätzliche Ballverlust-Kanal kostete in den Läufen rho).
