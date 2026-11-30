# Gewichtheben „Die Schicht“: zweites Gewichtheben-Format — Bau und Messung (29.11.)

Konzept: `format-varianten-katalog-29-11.md` Abschnitt 1 (vier Regeln je Variante) und 3.2 Punkt 4 (Branch `claude/format-varianten-katalog-29-11`).
Mechanik: `gewichtheben-sandsack-wegc-freie-stationswahl-05-10.md` (Flag 10, 05.10.) und `gewichtheben-sandsack-wegc-parallel-stufe3-sichtbarkeit-06-10.md`
(Szene, HUD, Boxscore, 06.10.); Formatrahmen `gewichtheben-formate-remake-17-11.md`. Chris, 29.11.: die besprochenen Varianten sollen spielbar sein.
Baumuster: der Basketball-Dreier-Shootout (`basketball-dreier-bau-29-11.md`, Branch `claude/basketball-dreier-shootout-29-11`) und der Hockey-Shootout
(`hockey-shootout-bau-29-11.md`). Branch `claude/gewichtheben-schicht-29-11`, gebaut auf main nach #1809.

**Reichweite:** Motor (Umschlag-Feld, Messhebel, Wertung im einen Maß, Buchung), Anker (C2, E1 Team und Solo, PPS-Referenz), Anzeige (Motor-Seite und
Arena-HUD des Hosts), Messwerkzeuge, Fingerabdruck, Test. **Nicht gebaut:** der App-Anschluss (Stempel `seasonState.formatVarianten` mit Registry → Umschlag),
Abschnitt 7 sagt genau, was der Motor erwartet.

## 1. Was die Schicht ist, und was neu ist

Die Mechanik ist die **Sandsack-Schicht** (Flag 10): je Seite 2 bis 6 Spieler, alle gleichzeitig, 150 Sekunden an drei Stationen (35 kg über 24 m,
80 kg über 16 m, 115 kg über 8 m und die Rampe zum Silo); Startaufstellung nach Kraft (LAST), danach wählt jeder selbst nach Auffassungsgabe
(`awareness`): ablegen und rasten, durchpowern, direkt übergeben oder die Station wechseln. Spielerwert ist die **Tragenote** (Kontext-Inversion gegen
einen Referenzträger in der Währung der Station; `u.summe = round(Note × 10)`). Sie lag seit Oktober im Motor hinter `BUEHNE_FLAGS.gewichthebenSandsack = 10`,
den die App nie setzt. Neu in diesem Branch:

| Baustein | Umsetzung |
|---|---|
| **Formatwahl** | `ghSandsackFlag()` ist die eine Stelle für den wirksamen Flag-Wert: ein gesetzter Messflag (> 0) gilt wie bisher, sonst 10, wenn die Schicht gewählt ist (Umschlag `formatByDisciplineId.gewichthebenFormat = "schicht"` oder Messhebel), sonst 0 = sechs Hantel-Duelle **Zeichen für Zeichen wie vorher** (Fingerabdruck GESAMT). Alle elf Leser des Flags im Motor gehen über sie. |
| **Messhebel** | `window.__arena.gewichthebenFormat("schicht" \| "standard" \| { wertung: "team" \| "solo", jeSeite } \| null)`; Lesesonde `gewichthebenSchichtStand()` (Stand im gewählten Maß, Beiträge je Spieler, Silo-kg je Seite). |
| **Wertung, ein Maß** | `ghSchichtStand(tau)` ist die **eine** Quelle für Kopf (`#score`, `#kmitte`), Banner, Endstand, Schlusshupe-Ticker, Leinwand und Buchung (`spieleBuehneHeben`). **Team-Score** = Silo-kg je Seite (die abgelieferten Kilogramm, ganze kg). **Solo-Duelle** = Slot i gegen Slot i (Aufstellungs-Slot, `u.schichtSlot`) nach dem eigenen **Beitrag zum Silo-kg** (jeder abgelieferte Sack verteilt sein Gewicht nach getragenen Metern auf alle, die ihn getragen haben; die Spalte „kg“ des Boxscores, ganze kg); Gleichstand einer Paarung = ½ : ½, **kein Los, kein kg-Tiebreak**. Die Summe der Beiträge je Seite ist das Silo-kg der Seite (nachgerechnet: 60 von 60 Spielen, Team-Score = `round(abgeliefertKg)`; Solo-Beiträge summieren sich auf das Team-Silo, Abweichung 0). Das frühere Los bei Gleichstand (`cypherHash`) steuert nur noch das Feld `laufGewonnen` der Spielerzeilen, nie das Ergebnis. |
| **Buchung** | `spieleBuehneHeben` liefert im Schicht-Format `seiten = [a, b]` im gewählten Maß (kg bzw. Duellpunkte), `kg`, `wertungsModus`, `gewichthebenFormat: "schicht"`, **kein** `gesamtKg`; ohne Schicht unverändert. Die Beiträge werden aus dem Film der Schicht (`SANDSACK_PAR_FILM`) gerechnet (`sspGutschriftAus`), derselben Rechnung wie das Boxscore im Bild (gezeigt = gebucht). |
| **Wertungsmodus** | Aus `formatByDisciplineId.wertungsModus.gewichtheben`; `WM_HEUTE.gewichtheben = "solo"`, fehlt der Eintrag, gilt wie im Hantel-Duell Solo (der Stempel schreibt nur Abweichungen). Messhebel: `wertung`. |
| **Spieldauer** | Die Schicht selbst bleibt 150 s wie gemessen; Auftakt 3 → 6 s, Aufstellung 3,5 → 12 s (die Startaufstellung steht lesbar da), Schluss 5 → 12,5 s: **180,5 s** Sendezeit bei 1× statt 161,5 s (Zielband seit 29.11.: mindestens 3 Minuten). Reine Anzeige, keine Messzahl bewegt sich. Gemessen (`node scripts/miss-spieldauer.mjs gewichtheben --gewichtheben-format=schicht --saaten=1,7,42 --uhr`): **182 s** Wandzeit (180 bis 182), das Hantel-Duell braucht dagegen 442 s (7:22, über dem Zielband von höchstens 6 Minuten). |
| **Anzeige** | Schlusstafel, Aufstellungstafel, Plantext, Kopfzeile („Silo-kg · Team-Score“ bzw. „Solo-Duelle“), Kaderleiste („kg a : b“ bzw. „Duelle a : b“), Unterzeile und Leinwandhinweis nennen das Maß; im Solo-Modus steht der Duellstand in der Leinwand. Arena-HUD des Hosts (`ArenaHudErlebnis.tsx`, `arena-hud-erlebnis.ts`): Wertungsmaß-Band mit dem Satz der Schicht, Duell-Leiste („Slot i“) im Solo-Modus, Spielerzeile „1994 kg · Station 3 · 1× gewechselt“, E1-Margen in kg bzw. Duellen. Bis zum Spielende zeigt das HUD für jeden Spieler die Erwartung (Fortschritt 0, Art „stand“): die Tragenote steht erst am Ende fest und wird nicht vorweggenommen. |
| **Sichtprüfungs-Korrekturen** | (a) Zwei Mitspieler derselben Startstation standen am selben Stapel auf demselben Pixel: fester seitlicher Versatz nach Rang in der Startgruppe (nur Zeichnung). (b) Beim Schichtbeginn und bei der Hupe sprangen Figuren bis 35 px in einem Bild (die Reihen wechselten schlagartig zwischen gleicher Höhe und Fokus-Reihe): Ein- und Ausblenden über die Blendezeit. |

## 2. Abnahme: Rangtreue je Feldgröße

`node scripts/miss-alle-disziplinen.mjs --node --gewichtheben-format=schicht --je-seite=k 48 gewichtheben` (48 Spiele × 5 Kader der Familie `live-save`,
Median über die Familie):

| je Seite | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| **rho je Spiel, mit Form und Mutator** (`OLY_FORM_MODUS=echt`, wie die Anker) | 0,730 | 0,870 | 0,850 | 0,901 | 0,895 |
| **rho je Spiel, reine Eignung** (`--mutatoren=aus`, ohne Form-Modus; die Schranke gilt laut Chris, 22.11., nur dagegen) | **0,805** | **0,908** | **0,852** | **0,873** | **0,886** |
| Hantel-Duell zum Vergleich (mit Form und Mutator, nur bei zwei je Seite nachgemessen) | 0,636 | — | — | — | — |

Ehrlich: **zwei je Seite liegt mit On-top-Effekten (Form, Mutator) bei 0,730 unter der Mindestschranke 0,75**, gegen die reine Eignung bei 0,805 darüber. Vier
Spieler je Spiel liefern nur gröbste Ränge (24 Anordnungen, Schritte von 0,2; gepoolter Mittelwert über alle Spiele 0,75, Median 0,80); die Spielerwerte
über die Spieler gemittelt (Validität) liegen bei r = 0,89. Das Hantel-Duell, das heute läuft, steht bei zwei je Seite mit 0,636 deutlich schlechter.
Gestellt wurde an der Mechanik nichts: eine Messreihe bei zwei je Seite (feste Stationen, 240 s statt 150 s Schicht, keine Wahrnehmungsfehler der KI)
bewegte den gepoolten Mittelwert nur zwischen 0,74 und 0,75. Alle anderen Feldgrößen liegen in beiden Lesarten über dem Ziel 0,80 (reine Eignung) bzw.
über der Mindestschranke (mit Form und Mutator); 3, 5 und 6 je Seite erreichen mit Form und Mutator das angestrebte 0,85 und mehr, 4 je Seite 0,850.

## 3. Abnahme: Pp-Abweichung

`OLY_FORM_MODUS=echt node scripts/messe-arena-einfluss.mjs gewichtheben 24 public/mockups/battle-mode.html --node --gewichtheben-format=schicht --saat-versatz=0|10000000`
(n = 24 je Strom, je Strom rund 52 Minuten; n = 48 überschreitet das 30-Minuten-Limit eines Hintergrundlaufs):

| | Strom 0 | Strom 1e7 |
|---|---:|---:|
| **Pp-Abweichung zur Matrix** | **8,9** | **9,5** |
| power (Matrix 28) | 27,6 % | 28,3 % |
| charisma (23) | 23,8 % | 23,7 % |
| health (16) | 15,2 % | 17,5 % |
| determination (12) | 8,7 % | 9,5 % |
| will (7) | 9,8 % | 8,9 % |
| speed (6) / dexterity (6) | 6,6 % / 6,1 % | 5,1 % / 4,8 % |
| **stamina (2)** | **2,1 %** | **1,8 %** |
| awareness, intelligence, spirit, torment (je 0) | 0 % | 0,3 % / 0 / 0 / 0 |

Pflicht ≤ 25 und angestrebtes Optimum < 15 sind in beiden Strömen erreicht. Stamina trägt 2 %, so viel wie die Matrix: die Schicht ist **kein Zermürbungsformat**
(Puste ist ein Bild der relativen Last, die Erholung wirkt nur zwischen den Belastungen). Die größte Abweichung hat `determination` mit −2,5 bzw. −3,3 Punkten (`will` dafür
+1,9 bzw. +2,8), kein Attribut weicht um mehr als 3,3 ab. Nur Matrix-Attribute tragen; `awareness` (Gewicht 0) steuert allein die Entscheidungen und damit das Teamergebnis, nicht die eigene
Note (0 bis 0,3 %). Die Messung läuft mit Form und Mutator je Lauf (wie die Anker); der Stand vom 05.10. (Flag 1, n = 24: 15,0 / 17,0) gilt für die abgelöste Läufe-Fassung.

## 4. Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`: **GESAMT `14f05085891d` (93) unverändert**, alle Schutzsummen unverändert
(HOCKEY-SHOOTOUT `11d1c2281f61`, BASKETBALL-DEFENSE-ALT `b10903296381`, WERTUNGSMODUS-ANDERS `e61a20af68eb`, …). Neu, AUSSERHALB von GESAMT:
**`GEWICHTHEBEN-SCHICHT ad3970ea335a`** (6 Zeilen `spieleBuehneHeben gewichtheben/schicht <saat>` = Team-Score und `…/schicht-solo <saat>` = Solo-Duelle
für 1/7/42: Seitenstand, Boxscore (Tragenoten), Silo-kg je Seite). Die Zeilen entstehen im Skript über den Messhebel `gewichthebenFormat`
(`{ wertung: "team" }` bzw. `{ wertung: "solo" }`). Die Anzeige-Konstanten der Schicht (Auftakt, Aufstellung, Schluss), der seitliche Versatz und die
Ein-/Ausblendung der Reihen bewegen keine Zeile: die Buchung läuft headless über den Film, nicht über die Szene.

## 5. Anker (C2, E1, PPS-Referenz)

`OLY_FORM_MODUS=echt node scripts/miss-gewichtheben-schicht-anker.mjs 48 --json=datei` (Saatstrom 500000, 240 Spiele je Feldgröße und Wertung,
Kader-Familie `live-save`), eingetragen mit `python3 scripts/gewichtheben-schicht-anker-eintragen.py datei`:

| je Seite | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| PPS-Referenz p50 / p99,5 (Tragenote × 10) | 664,5 / 889 | 629,5 / 880,2 | 570 / 863 | 551 / 857,0 | 526 / 855,2 |
| C2 rTop / rMed | 4,91 / 1,38 | 5,19 / 1,38 | 5,50 / 1,37 | 5,50 / 1,37 | 5,51 / 1,37 |
| Remis Team-Score (Silo-kg gleich) | 0,8 % | 0,8 % | 0,0 % | 0,8 % | 0,4 % |
| Remis Solo-Duelle (gleich viele Duelle) | 45,4 % | 10,8 % | 29,6 % | 4,6 % | 17,1 % |

Einträge: **C2** `pp-skala-kalibrierung.json` → `gewichthebenSchicht` (Disziplin-weit rTop 5,5 / rMed 1,37, je Feldgröße); **E1**
`ergebnis-skala-kalibrierung.json` → `gewichtheben.duellSchicht` (Marge in Silo-kg, Team-Score) und `duellSchichtSolo` (Marge in gewonnenen Slot-Duellen), je
Feldgröße 2 bis 6 und Disziplin-weit; Leistungs-Anker lP5/lP50/lP95 aus dem Hantel-Duell übernommen (die C2-Anker legen die PP beider Formate auf dieselbe
Skala); **PPS-Referenz** `gewichtheben-pps-referenz.json` → `feldgroessenSchicht`. Gewählt über `ppSkalaAnker("gewichtheben", n, "schicht")`,
`ergebnisSkalaAnker("gewichtheben", "duell", n, "schicht" | "schichtSolo")`, `resolveArenaPpsReferenz(…, "schicht")`, `arenaPpsQuantile(…, "schicht")` und
`ppFuerArenaBoxscoreEintrag({ regel: "schicht" })`.

Der Solo-Remis steht bei geraden Duellzahlen hoch (zwei Duelle: 1 : 1 in 45 %): ein Remis ist hier ein ehrliches Remis, kein Tiebreak (Chris: „unentschieden
ist unentschieden“).

## 6. Sichtprüfung (Motor-Seite)

**Ehrlich:** ein Schicht-Spieltag ist in der App noch nicht startklar (der Stempel fehlt, Abschnitt 7), ein Dev-Server mit Live-Abbild wurde nicht aufgesetzt. Die
Bilder kommen aus der **Motor-Seite** `public/mockups/battle-mode.html` (Live-Kader der ersten Paarung der Kader-Familie, Messhebel `gewichthebenFormat`),
aufgenommen mit `flock /tmp/oly-aufnahme.lock node scripts/screenshot-gewichtheben-schicht.mjs <ordner> [--viewport=…] [--wertung=solo] [--je-seite=k] [--sonde]`.
Die Motor-Seite hat feste Breite (bei 2560 und 1710 dieselbe Leinwand wie bei 1920); das Arena-HUD des Hosts (Tab-Tafel, Vollbild, Tastenhilfe) ist dort nicht zu
sehen. Belegt ist es über die Lesesonde `hudErlebnis` (`*-hud-sonde.json`: Duelle, Stand im Maß der Buchung, `gewichthebenFormat: "schicht"`, Spielerzeilen) und die
Typen/Tests; **das HUD des Hosts ist nicht im Bild geprüft**.

Bilder in `docs/design/gewichtheben-schicht-bau-29-11/`: `team-6v6-1920-auftakt|aufstellung|start|wechsel|direkt|rutscher|lauf|pause|spaet|ende` (+ `-cv` nur Leinwand),
Bewegungsfolge `team-6v6-1920-folge-01..10` (Abstand 0,45 s), `solo-6v6-1920-ende`, `solo-2v2-1920-lauf`, `team-6v6-2560-lauf`, `team-6v6-1710-lauf`,
`team-6v6-1920-bewegungs-sonde.json`.

**Bewegungs-Sonde** (`--sonde`, je gezeichnetem Bild der Szene vom Auftakt bis zum Ende, 6 je Seite, Team-Score, 42 944 Figurenschritte à 0,05 s, `team-6v6-1920-bewegungs-sonde.json`): **0 Sprünge über 15 px**, größter Schritt 13 px je Bild-Schritt. Stapel (zwei Figuren derselben Seite und Reihe unter 6 px): 593 Paar-Schritte, längster Lauf 2,65 s, zwei Läufe über 1 s in der ganzen Schicht (Figuren, die einander auf dem Weg begegnen oder gemeinsam losgehen); **das ist nicht ganz weg**. Vor den Korrekturen: Ruck bis 35 px bei der Schlusshupe und Mitspieler der Startstation auf demselben Pixel.

**Korrekturschleife (selbst angesehen):**

| Befund | Korrektur |
|---|---|
| Kopfzeile, Unterzeile, Schlusstafel und Plantext sagten nur „Silo-kg“, im Solo-Modus fehlte das Maß ganz | alle nennen das Maß („Silo-kg · Team-Score“ / „Solo-Duelle nach Silo-kg“), Kaderleiste „Duelle a : b“ |
| Schluss: bei Gleichstand stand ein Los-Sieger („… GEWINNT“) da | Remis wird als „UNENTSCHIEDEN“ gezeigt und gebucht, kein Teamfeier-Auslöser |
| Zwei Mitspieler derselben Startstation auf demselben Pixel (Sonde: 419 Stapel-Schritte in 60 s) | fester seitlicher Versatz nach Rang in der Startgruppe; Rest: Figuren, die einander auf dem Weg begegnen, überlappen kurz (längster Lauf unter 6 px: 1,35 s) |
| Ruck von bis zu 35 px in einem Bild bei der Schlusshupe (und beim Schichtbeginn) | Fokus-Gewichte ein- und ausblenden |
| Spieldauer 161,5 s, unter dem Zielband von 3 Minuten | Auftakt, Aufstellung und Schluss länger: 180,5 s |

**Mockup-Abgleich:** es gibt kein Mockup zur Schicht als zweites Format (das Konzept liegt als Text im Katalog; das Bühnenbild der Schicht stammt vom 06.10.). Drin: drei
Reihen mit Teams gespiegelt, Silos, Fokus-Kamera, Trage-Posen, Stationswechsel, Ticker, Boxscore, Endstand. Fehlt: PixelLab-Requisiten (Guthaben abgelaufen,
Canvas-Platzhalter), Regel-Blatt, Einsatzliste-Hinweis „Format: Die Schicht“.

## 7. Anschluss (für den App-Anschluss und die Registry `formatVarianten`)

Der Motor erwartet für einen Schicht-Spieltag im Kader-Umschlag (`formatByDisciplineId`, Typen in `arena-headless-runner.ts`, `arena-node-runner.ts`, `arena-node-motor.mjs`
ergänzt):

| Feld | Wert | Bedeutung |
|---|---|---|
| `gewichthebenFormat` | `"schicht"` | nur gesetzt, wenn der Spieltag die Schicht spielt; im Standard fehlt das Feld (Umschlag und Eingabe-Hash bleiben byte-gleich) |
| `wertungsModus.gewichtheben` | `"team"` \| `"solo"` | Team-Score (Silo-kg) bzw. Solo-Duelle; fehlt der Eintrag, gilt Solo (`WM_HEUTE`), der Stempel schreibt nur Abweichungen, also **Team ausdrücklich setzen** |

Registry-Eintrag (Vorschlag): Disziplin `gewichtheben`, Format-Id `schicht`, Umschlag-Feld `gewichthebenFormat`, zulässige Modi `team` und `solo`, Anker-Variante
`schicht` / `schichtSolo`, E1-Variante gleich, Regel `"schicht"` für PP.

Dazu muss die Verdrahtung (andere Baustelle):

1. `arena-eingabe-hash.ts`: `gewichthebenFormat: "schicht"` in den Hash nehmen, wenn gesetzt (wie `hockeyModus`).
2. PP und E1: die Regel `"schicht"` an `ppFuerArenaBoxscoreEintrag` / `computeIndividualBoxscorePpsFromFixtureResults` / `runBattleModeArenaMatchday` (`regel`), die E1-Variante
   `"schicht"` bzw. `"schichtSolo"` an `berechneDuellErgebnisE1` (`legacy-matchday-resolve-engine.ts`, Muster Hockey-Shootout `shootout`/`shootoutSolo`); die Anker-Varianten
   stehen in `ergebnis-skala.ts` (`PodAnkerVariante`) und `pp-skala.ts` (`PpSkalaAnkerVariante`). `ArenaHudErlebnis.tsx` liest die Regel heute aus der Motor-Lesesonde
   (`stand.gewichthebenFormat`); sobald die Registry da ist, dort `formatVarianteFuer(gameState, "gewichtheben") === "schicht"` einsetzen (die `regel`-Zeile für `gewichtheben`).
3. **Buchung** liefert `seiten` in kg (Team-Score) bzw. Duellpunkten (Solo, mit ½) und **kein `gesamtKg`**; die Wertungsschicht darf bei Gleichstand nicht auf einen kg-Tiebreak
   zurückfallen (`einMass` gilt für die Schicht von Natur aus).
4. Gebuchte Spieltage behalten ihr Format (gezeigt = gebucht): das regelt der Stempel.
5. Der Wertungsmodus der Schicht kommt aus der Zulässigkeit des gestempelten Formats, nicht aus der festen Tabelle (beide Modi zulässig, wie beim Hantel-Duell).

## 8. Tests

`tests/gewichtheben-schicht-29-11.test.ts`: Anker/Referenz je Feldgröße, Wertungsmaß-Satz, Umschlag = Messhebel = Buchung, Team- und Solo-Stand, kein `gesamtKg`,
jeder Spieler trägt in jeder Feldgröße (kein Nicht-Teilnehmer), Probe und Buchung gleich. Mitgelaufen und grün: `arena-hud-erlebnis(-motor)`, `ergebnis-skala`, `pp-skala`,
`wertungsmodus-team-solo`, `hockey-shootout-29-11`, `buehne-inhalt-29-11`, `gewichtheben-kg-folgt-dem-score` (113 Tests); `tsc` (Prüfkonfiguration) und `eslint` der berührten Dateien ohne Befund.

## 9. Offen

1. Zwei je Seite: Form und Mutator drücken die Rangtreue auf 0,730 (Abschnitt 2); die Schranke gilt gegen die reine Eignung, trotzdem bleibt es ein Arbeitsauftrag
   (eine Mechanik, die bei vier Spielern pro Spiel mehr Ränge trennt, etwa zwei Schichten hintereinander).
2. Sichtprüfung in der echten App (Arena-HUD über der Leinwand) bei 2560/1920/1710 an einem Schicht-Spieltag, sobald der Stempel den Umschlag setzt.
3. App-Anschluss (Abschnitt 7).
4. Chromium-Parität (`tests/arena-node-runner-paritaet.test.ts`) hier nicht geprüft; Fingerabdruck und Messungen laufen über den Node-Motor.
5. Anker aus dem Motor gemessen (keine Battle-Saves mit Schicht); Leistungs-Anker der E1 aus dem Hantel-Duell übernommen.
6. KI-Aufstellung nach Schicht-Wert (wer an welchen Slot, wer an welche Station startet) ist nicht gebaut; die Startaufstellung folgt weiter der Kraft (LAST).
7. Requisiten (Stapel, Säcke, Silos, Rampe) per PixelLab, sobald wieder Guthaben da ist.
8. Das Wanduhr-Messskript `miss-spieldauer.mjs --uhr` wendete `--hockey-modus` bisher nicht an (nur die Sechzigstel-Messung); für `--gewichtheben-format` ist das ergänzt, die anderen Schalter bleiben unverändert.
