# I-Spy: rho mit symmetrischer Aufstellung wieder über der Schranke (07.12.)

Auftrag der Projektleitung, Folge von `docs/design/sonden-gast-symmetrie-07-12.md`: Mit `--gast-sortiert` (beide Seiten stellen ihre Besten, wie im echten Spiel) fiel I-Spy von rho 0,869 auf **0,698**, unter die Mindestschranke 0,75.
Matrix (`official-discipline-weights.ts`) unangetastet, kein Override. Geändert sind zwei I-Spy-Module (`42-01-ispy-motor.js`, `40-10-ispy-art.js`), danach `engine-zusammensetzen.mjs`.

## 1. Ergebnis

| Größe | vorher | nachher |
|---|---:|---:|
| **rho je Spiel sym** (`miss-alle-disziplinen.mjs 24 i-spy --node --gast-sortiert`, Median 5 Paarungen) | **0,698** | **0,829** |
| rho sym, Mittel ± SE (120 Spiele) | 0,718 ± 0,013 | 0,803 ± 0,010 |
| rho je Paarung sym | 0,776 / 0,660 / 0,764 / 0,693 / 0,698 | 0,878 / 0,678 / 0,833 / 0,797 / 0,829 |
| rho Saison sym | 0,832 | 0,888 |
| rho je Spiel Standard-Sonde (ohne Schalter) | 0,869 | 0,905 |
| Star auf Rang 1 sym (`miss-sonden-gast-symmetrie.mjs`) | 40 % | 49 % |
| Star in den ersten zwei sym | 75 % | 73 % |
| Paartreue ≥ 15 Punkte sym | 97,2 % | 99,1 % |
| Pp (`messe-arena-einfluss.mjs i-spy 48 --node`, Strom 0 / 1e7) | 11,5 / 13,5 | **11,3 / 8,9** |
| Pp mit `OLY_FORM_MODUS=echt` (Strom 0 / 1e7) | 12,3 / 12,1 | **9,5 / 9,5** |
| Spieldauer k=6 (`miss-spieldauer-gebucht.mjs i-spy --k=2,4,6 --saaten=1,7,42`) | 264 s | 264 s (k=4 180 s, k=2 94 s, je unverändert) |
| mit `OLY_FORM_MODUS=echt`, n=48: rho Standard / sym | 0,860 (06.12.) / – | 0,888 / 0,831 |

Feldgrößen, sym, n=24×5 (Median; in Klammern ohne `--gast-sortiert`):

| k | vorher | nachher |
|---|---:|---:|
| 2 | 0,633 | 0,700 |
| 3 | 0,762 | 0,843 |
| 4 | 0,743 | 0,831 |
| 5 | 0,700 | 0,835 |
| 6 | 0,698 (0,869) | 0,829 (0,905) |

Top 2 fällt um 2 Punkte (75 → 73 %, im Rauschen von 120 Spielen); Star Rang 1 und Paartreue steigen deutlich.

## 2. Ursache

Zerlegt mit einer Diagnose über `disziplinProbe` und `ispyProbe` (Kader-Familie, Gast sortiert):

- **Das rho innerhalb eines Teams** sank mit sortiertem Gast von 0,805 auf 0,680. Die besten sechs eines Teams liegen eng beieinander; die Mechanik muss nahe Eignungen trennen, und das tat sie nicht.
- **Rauschen ist nicht der Engpass.** Weniger Würfelbreite (`zufallBreite` 0,3 → 0,1) oder Schubsen aus: rho bleibt bei 0,69 bis 0,72. Selbst ein Tempo rein aus der Eignung ohne Zufall kam nur auf 0,73. Das Problem war Validität, nicht Verlässlichkeit (Saison-rho sym nur 0,832).
- **Spezialisten schlugen die Eignung.** Im Team wählt jeder die Truhe, an der er am schnellsten ist (Primär- oder Nebenweg). Tempo hing zu 60 % am Sub-Skill des Wegs. Die breite FINGERFERTIGKEIT (dexterity 45, speed 35) reicht von 12 bis 89. Ein Spieler mit einem starken Weg holt dadurch mehr, als seine Matrix-Eignung (Mittel über zehn Attribute) sagt. Beispiel Paarung 2: Serena (Eignung 48, will 4, determination 1, dexterity 76) holte 875 Punkte, mehr als Thorun (52) und Elaine (59).
- **Flache Tempokurve.** Mit `(K/50)^1,3` wurde ein Kompetenzvorsprung von 10 % nur 13 % schneller. Zwischen den Teams waren die Punktsummen gestaucht (Paarung 2: Heim-Eignung im Mittel +30 %, Punkte +14 %).

## 3. Änderung

1. **Neuer Sub-Skill KOMBINIEREN** in `BUEHNE_ART["i-spy"].rezept`, Gewichte exakt die Matrixzeile (intelligence 18, torment 17, spirit 13, will 12, charisma 9, determination 8, speed 8, dexterity 8, awareness 5, health 2). Er ist die allgemeine Ermittler-Kompetenz.
2. **Knack-Tempo:** `K_eff = 20 % Sub-Skill des Wegs + 80 % KOMBINIEREN` (vorher 60 % Weg + 40 % Mittel aus LOGIK/MENSCHENKENNTNIS/FINGERFERTIGKEIT/3×SPÜRSINN). Der passende Weg bleibt der schnellere (Primär-/Nebenweg, Sichtbarkeit über SPÜRSINN und die Raumwahl bleiben), aber der Allrounder wird nicht mehr vom Spezialisten überholt.
3. **Reihenfolge im Team** (wer zuerst wählt): `0,3 × NERVEN + 0,7 × KOMBINIEREN` statt des Mittels der drei Rätsel-Sub-Skills.
4. **Tempo-Exponent 2,75 statt 1,3:** Eignung wirkt stärker gegen den Zufall (`tempoMin` 0,12 / `tempoMax` 4 unverändert, beide greifen nur an den Rändern).

Werte in `ISPY_V2` (`tempoMischung:0.8, tempoExp:2.75, kombi:1, kombiSchluessel:1`). Weil KOMBINIEREN die Matrix trägt, sinkt die Pp-Abweichung statt zu steigen.

**Nur unter der Dauer-Regel `neu2`** (`ispyKnackSetzen()`): Saisons, die mit `alt` oder `neu` gestempelt sind, rechnen I-Spy mit `ISPY_KNACK_VOR_0712` Zeichen für Zeichen wie vorher (Test `tests/ispy-rho-sym-07-12.test.ts`). Damit gilt das Stempel-Muster ohne neue Regel: neue Saisons ab sofort, laufende ab dem nächsten Saisonwechsel, gebuchte Spieltage bleiben. Hinweis: Unter `alt`/`neu` (eine Halle) liegt I-Spy mit symmetrischer Aufstellung bei 0,645. Das ist der eingefrorene Altstand.
Rückweg: `OLY_DAUER_REGEL=neu` (Server) nimmt für neue Saisons auch die zwei Hallen zurück. Einen eigenen Schalter nur für die Knack-Kalibrierung gibt es nicht (siehe Abschnitt 6). Messhebel unter `neu2`: `window.__arena.ispyParameter({v2:{tempoMischung:0.4,tempoExp:1.3,kombi:0,kombiSchluessel:0}})` rechnet den Stand davor bit-gleich (geprüft: 0,698, gleiche Paarungswerte).

### Geprüft und verworfen (rho sym Median, n=24×5)

| Variante | rho sym | Anmerkung |
|---|---:|---|
| nur Mischung 0,6 / 0,8 (altes Kompetenzmaß) | 0,719 / 0,715 | |
| nur Exponent 2,0 / 2,5 / 3,0 | 0,750 / 0,761 / 0,757 | |
| Mischung 0,8 + Exponent 2,5, altes Kompetenzmaß (A) | 0,809 | **Pp 17,6 / 21,7**: das alte Maß ist intelligence-lastig |
| Mischung 0,8 + Exponent 2,0, altes Maß (C) | 0,798 | Pp 21,4 / 21,0 |
| KOMBINIEREN, Mischung 0,8, Exponent 2,5 (B) | 0,800 | Pp 9,5 / 8,7 |
| KOMBINIEREN, Mischung 0,9, Exponent 2,5 (E) | 0,811 | Pp 11,1 / 9,8, Weg-Anteil nur noch 10 % |
| **KOMBINIEREN, Mischung 0,8, Exponent 2,75 (D, gewählt)** | **0,829** | Pp 11,3 / 8,9, bestes Mittel bei 20 % Weg |
| Sicht immer frei (SPÜRSINN aus) | 0,570 | SPÜRSINN ist ein Validitätskanal |
| Truhen-Aufwand ×0,5 / ×1,5 / ×3 | 0,539 / 0,737 / 0,679 | |
| Würfelbreite 0,1, Schubsen aus, Reaktion aus | 0,699 / 0,692 / 0,714 | kein Rauschproblem |

## 4. Anker (PP, C2, E1)

Die Rohpunkte unter `neu2` werden breiter (k=6, Standard-Sonde: p50 657 → 718, p99,5 1097 → 1598). Die PP-Referenz und die C2/E1-Anker sind auf der Skala der Regel `neu` gezogen. Unter `neu` rechnet I-Spy unverändert; die Abbildung `neu2` → Referenz ist die Quantil-Abbildung in `data/generated/dauer-wert-faktor.json` (Schlüssel `i-spy`).
Sie ist neu gezogen: `OLY_FORM_MODUS=echt node scripts/miss-dauer-wert-faktor.mjs 48 --nur=i-spy --schreibe` (nur `i-spy` und `gemessen2` ändern sich). p50 k=6 ×1,363 → ×1,44, p99,5 ×1,362 → ×1,785, Marge ×1,386 → ×2,26.
`npx tsx scripts/pruefe-dauer-anker.ts`: **ANKER STIMMEN**, I-Spy k=2..6 PP-Mittel alt/neu 1,80/1,92, 2,21/2,27, 1,38/1,40, 1,33/1,38, 1,35/1,39. PPS-Referenz, C2 und E1 bleiben unverändert.

## 5. Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`: **GESAMT `7149de1b9551` → `fe05c941d24e`**. Es bewegen sich genau drei Zeilen:

| Zeile | Soll vorher | neu |
|---|---|---|
| `spiele i-spy 1` | `c2d37375afc2` | `3cb848c8299a` |
| `spiele i-spy 7` | `ab9be616e917` | `28f885a35518` |
| `spiele i-spy 42` | `a931a0b30ab5` | `b2b8efad7b72` |

Alle Schutzsummen sind gleich, auch `DAUER-NEU 4492c111f5ee` und `DAUER-ALT b387ed1c799b` (I-Spy unter `neu`/`alt`). Damit ist belegt, dass die Altregeln bit-gleich bleiben. Keine andere Disziplin bewegt sich. Soll mit `--soll-schreiben` neu geschrieben.

## 6. Offen / für die Projektleitung

- **k=2 bleibt unter 0,75** (sym 0,633 → 0,700, Standard 0,720 → 0,725 mit `echt`). Vier Teilnehmer, Spannweite über die Paarungen 0,4 bis 0,7, Median springt. Mittel sym k=2 ≈ 0,62 in allen Varianten. Mit vier Teilnehmern ist rho grob gestuft; ein Hebel am Motor bewegte es nicht messbar. Vorschlag: k=2 wie bisher als offenen Punkt führen.
- **Kein eigener Rückweg-Schalter** nur für die Knack-Kalibrierung; sie hängt an `neu2` (Vorschlag ohne neuen Stempel: Abschnitt 8). Ein eigener Stempel (`node scripts/neue-regel.mjs ispy-knack --env OLY_ISPY_KNACK`) ist machbar, braucht aber Umschlag, Eingabe-Hash und eine zweite Wert-Faktor-Spalte. Das lohnt nur, wenn die Projektleitung die Knack-Kalibrierung getrennt von den zwei Hallen zurücknehmen können will.
- Paarung 2 bleibt die schwächste (0,678): Gast mit ausgeprägten Spezialisten (Serena, Fizzwick). Mehr Allround-Anteil (0,9) hebt sie auf 0,70, schwächt aber den Primär-/Nebenweg.
- `disziplin-abnahme.json` (Eintrag `i-spy`) nachgezogen, seit Abschnitt 7 mit dem sym-Wert als maßgeblicher Zahl; `stand-aller-disziplinen.md` wird nach dem Beschluss zur Sonden-Umstellung neu gezogen.

## 7. Nachprüfung nach Review: Wegeanteil 35–40 % (07.12.)

Auftrag der Projektleitung (Leitlinie „Mehrere Wege zum Erfolg“): Der Anteil des Wegs am Knack-Tempo fiel von 60 % auf 20 %. Prüfen, ob 35–40 % Weg (Mischung 0,65 bzw. 0,60) rho sym (Median, `miss-alle-disziplinen.mjs 24 i-spy --node --gast-sortiert`) noch über 0,80 halten.

**Entscheidung: bleibt bei 20 % Weg (Mischung 0,8, Exponent 2,75).** 40 % besteht die Zahl nur bei n=24 knapp (0,806) und fällt bei n=48 auf 0,772; das Mittel liegt bei jedem Exponenten 0,03 bis 0,04 unter dem 20-%-Stand, die schwächste Paarung (Coldsteel/Direlegion) rutscht von 0,69 auf etwa 0,61. 35 % liegt schon bei n=24 unter 0,80. Das hält nicht, es wackelt um die Schwelle.

rho sym Median (Paarungsmedian, 5 Paarungen):

| Weg | Exponent | n=24 | n=48 |
|---:|---:|---:|---:|
| **20 %** | **2,75** | **0,829** | **0,809** |
| 30 % | 2,75 | – | 0,781 |
| 35 % | 2,5 / 2,75 / 3,0 / 3,25 / 3,5 | 0,784 / 0,781 / 0,793 / 0,809 / 0,798 | 0,777 / 0,768 / 0,788 / 0,794 / 0,785 |
| 40 % | 2,5 / 2,75 / 3,0 / 3,25 / 3,5 | 0,780 / 0,806 / 0,794 / 0,812 / 0,798 | 0,767 / 0,772 / 0,783 / 0,802 / 0,788 |

Gesamtbild, sym, n=48 je Paarung (`miss-sonden-gast-symmetrie.mjs 48 i-spy --bedingungen=sym`):

| Weg / Exp | Median | Mittel ± SE | je Paarung | Star 1 | Top 2 | Paartreue ≥ 15 |
|---|---:|---:|---|---:|---:|---:|
| **20 % / 2,75** | **0,809** | **0,797 ± 0,007** | 0,859 / 0,691 / 0,833 / 0,791 / 0,809 | 49 % | 74 % | 98,9 % |
| 40 % / 2,75 | 0,772 | 0,760 ± 0,009 | 0,830 / 0,619 / 0,809 / 0,771 / 0,772 | 44 % | 76 % | 97,9 % |
| 40 % / 3,25 (Gitterspitze) | 0,802 | 0,768 ± 0,009 | 0,836 / 0,609 / 0,802 / 0,788 / 0,805 | 40 % | 68 % | 97,9 % |

Die einzige Stelle mit 40 % über 0,80 auf beiden Stichproben (Exponent 3,25) ist eine Spitze im Rauschen der Nachbarn (3,0: 0,783, 3,5: 0,788 bei n=48), mit schlechterem Mittel, Star 1 und Top 2. Ursache wie in Abschnitt 2: Bei symmetrischer Aufstellung sind die sechs Besten eines Teams eng beieinander, jeder Weg-Anteil gibt dem Spezialisten mit einem starken Sub-Skill einen Vorsprung, den die Matrix-Eignung nicht trägt.

Wie I-Spy die Leitlinie trotzdem einhält: Der Weg bleibt der schnellere (20 % Sub-Skill des Primär- bzw. Nebenwegs, Nebenweg mit 65 % Punktwert), dazu kommen SPÜRSINN (Sicht, ohne ihn fällt rho auf 0,570), die Raumwahl, NERVEN im Reihenfolge-Schlüssel und das Schubsen (DURCHSETZEN). Mehrere Attribute führen also zum Erfolg, nur bestimmt der Weg nicht mehr das Tempo.

Gemessen am unveränderten Stand (Arbeitsbaum = Commit `8e1cdc95`), zur Bestätigung frisch:

| Größe | Wert |
|---|---|
| rho sym n=24, Median / Mittel ± SE | 0,829 / 0,803 ± 0,010 |
| rho sym je Paarung (Spannweite 0,200) | 0,878 / 0,678 / 0,833 / 0,797 / 0,829 |
| Star Rang 1 / Top 2 / Paartreue ≥ 15 (sym, n=24) | 49 % / 73 % / 99,1 % |
| Pp (`messe-arena-einfluss.mjs i-spy 48 --node`, Strom 0 / 1e7) | 11,3 / 8,9 (Optimum < 15) |
| Spieldauer k=6 (`miss-spieldauer-gebucht.mjs i-spy --k=6 --saaten=1,7,42`) | 264 s (Wand 261 s) |

Weil die Werte bleiben, ändern sich `dauer-wert-faktor.json` und das Fingerabdruck-Soll nicht.

## 8. Zwei Bedeutungen von `neu2` und Vorschlag für einen kleinen Rückweg

`dauerRegel = "neu2"` heißt seit dem Deploy dieser Änderung für I-Spy etwas anderes als vorher:

- **01.12. bis zum Deploy:** zwei Hallen, Knack-Tempo wie 17.11. (60 % Weg, Exponent 1,3).
- **ab dem Deploy:** zwei Hallen plus Knack-Kalibrierung vom 07.12. (KOMBINIEREN 80 %, Exponent 2,75).

Eine Saison, die schon vor dem Deploy mit `neu2` gestempelt wurde, rechnet ihre noch offenen Spieltage danach mit der neuen Kalibrierung; gebuchte Spieltage bleiben, weil ihre Ergebnisse gespeichert sind. Stand Abbild `live-save` vom 07.12.: keiner der vier Spielstände mit `seasonState` trägt einen `dauerRegel`-Stempel, es trifft also heute keine laufende Saison. Hinweis: Der SessionStart-Hook meldet für dieses Abbild, dass der jüngste Schreibvorgang 235 h vor dem Push liegt (WAL vermutlich nicht drin); die Aussage gilt nur für das Abbild.

**Vorschlag (nicht gebaut): Unterschalter im bestehenden Dauer-Stempel, kein neuer Stempel.**

1. `DauerStempel` bekommt ein optionales Feld `ispyKnack?: "vor0712"`. Fehlt es, gilt die neue Kalibrierung.
2. Neuer Schalterwert `OLY_DAUER_REGEL=neu2-knack-alt`: stempelt neue Saisons mit `{ regel: "neu2", ispyKnack: "vor0712" }`. `dauerRegelFuer` bleibt unverändert (liefert `neu2`), dazu eine Abfrage `ispyKnackFuer(gameState)`.
3. Der Umschlag trägt `formatByDisciplineId.ispyKnack = "vor0712"` nur, wenn gesetzt; ohne das Feld sind Umschlag und Eingabe-Hash bit-gleich wie heute. Der Motor setzt in `ispyKnackSetzen()` dann `ISPY_KNACK_VOR_0712` auch unter `neu2`.
4. Anker: Für `vor0712` gilt der Wert-Faktor von vor dem 07.12. Er müsste als zweiter Eintrag in `dauer-wert-faktor.json` stehen (`i-spy-knack-vor0712`, Werte aus der Historie: p50 ×1,363, p99,5 ×1,362, Marge ×1,386).
5. Fingerabdruck: eine Schutzsumme `ISPY-KNACK-VOR0712` außerhalb von GESAMT, gleich der heutigen `spiele i-spy`-Zeilen vor dem 07.12.

Aufwand etwa ein halber Tag mit Tests. Nur sinnvoll, wenn die Projektleitung die Knack-Kalibrierung getrennt von den zwei Hallen zurücknehmen können will; heute deckt `OLY_DAUER_REGEL=neu` beides gemeinsam ab.

## Dateien

- `arena-engine/42-01-ispy-motor.js`: `ISPY_V2` (neue Werte, `kombi`, `kombiSchluessel`), `ISPY_KNACK_VOR_0712`, `ispyKnackSetzen()`, `ispyKEff`, Reihenfolge-Schlüssel; `public/mockups/battle-mode.engine.js` zusammengesetzt.
- `arena-engine/40-10-ispy-art.js`: Sub-Skill KOMBINIEREN.
- `data/generated/dauer-wert-faktor.json` (`i-spy`), `data/generated/wertung-fingerabdruck-soll.json`, `data/generated/disziplin-abnahme.json` (`i-spy`).
- `tests/ispy-rho-sym-07-12.test.ts` (neu).
