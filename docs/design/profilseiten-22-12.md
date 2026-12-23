# Profilseiten Leistung, Entwicklung, Disziplinen, Awards (Entwurf, 22.12.)

**Stand:** Mockups mit Beispielwerten, kein Einbau. Vorbild für Aufbau, Dichte und Stil ist die Karriereseite
(`docs/design/karriereseite-22-12.md`, PR 3052). Dateien: `public/mockups/profilseiten-22-12/`
(`leistung.html`, `entwicklung.html`, `disziplinen.html`, `awards.html`, gemeinsamer Stil `basis.css`, Helfer und
Disziplin-Stammdaten `basis.js`). Bilder: `/mnt/project-files/profilseiten/`.

## 1. Auftrag (Chris, 22.12., wörtlich)

> „Also, ich muss sagen, das ist wirklich eine der besten Seiten, die du bisher designt hast. Ey, kannst du das auch? Also kannst du Awards und die Entwicklung und Leistung und Disziplinseite auch auf so ein Level heben? Das ist ja crazy gut.“

Was ihm an der Karriereseite gefiel (seine Rückmeldung vom selben Abend): gefüllte, vergleichbare Tabellen, unterstrichene
Bestwerte, Durchschnittsplatz und bester Platz je Disziplin, die Verletzungs-Historie, Support als Extra-Wert, und dass
man die Geschichte des Spielers an den Zahlen ablesen kann. Beim Drüberfahren soll überall eine Auflistung erscheinen,
was hinter einer Zahl steckt.

## 1a. Rückmeldung von Chris (22.12., abends, wörtlich in Auszügen)

- **Leistung:** „Das mit der Leistung sieht schon mal sehr gut aus als eigener Reiter, finde ich top.“ Freigegeben.
- **Entwicklung:** „Entwicklungsreiter finde ich auch echt cool. Training, Leistung, Grundentwicklung finde ich cool.
  Auch, dass man so einen kleinen Forecast hat, wie es sein könnte.“ Die Kürzel T, L, G in „Was wäre, wenn“ verstand
  er nicht („Was ist denn TLG da unten?“): jetzt ausgeschrieben. **Für den Bau: keine Ein-Buchstaben-Spaltenköpfe.**
  Seine Frage, ob die Alterskurve auf den Spieler zugeschnitten ist: im Spiel ja (je Spieler gespeichert, heute
  verdeckt), im Entwurf ein Beispiel.
- **Alterskurve, entschieden (Chris, 22.12., 22:06):** „Ich würde die Zukunft ungefähr zeigen, basierend vielleicht auf
  dem Forecast, was man sich so erwartet, ob man quasi eine Info hat, ist das denn wirklich ein Late Bloomer, ist das
  ein Early Bird, wenn das irgendwie bekannt ist oder man das über die Jahre so ein bisschen rausfindet. Das soll
  jetzt nicht sein, was direkt bekannt ist, aber über die Jahre. Und wenn man dann ja auch den Spieler trainiert,
  dann kriegt man das vielleicht ein bisschen mit und dann kann sich die Kurve auch von Zeit zu Zeit sogar ändern.“
- **Disziplinen:** „Das hat jetzt ein Netz, dann die Eignung. Oh, du siehst auch, wo der Spieler sich im Kader
  befindet. Also man kann sich hier auf jeden Fall in den Stats verlieren. Das finde ich alles mega geil.“
- **Awards:** „Und auch, dass man sieht, was noch fehlt, um Platz 3 zu erreichen für eine Medaille. Wie cool ist das
  denn? Dann noch so eine Vitrine mit den verschiedenen Pokalen und Awards. Für die Vitrine können wir natürlich
  nochmal eigene Logos modellieren mit dem Pixel-Ding.“ **Für den Bau:** eigene PixelLab-Zeichen je Award für die
  Vitrine (Requisiten, nach den Bestellregeln in `docs/regeln/pixellab.md`: Kosten schätzen, eine Probe zuerst).
- **Folgewunsch, eigener Thread:** Liga-Leaders auf dieser Datenbasis und ewige Bestenlisten für Spieler und Teams
  (Top 25 je Disziplin über die Jahre, All-Time Player Points, All-Time Medaillen mit Punkten Gold 5, Silber 3,
  Bronze 1, dazu Top 10, 25 und 50 mit Kommawerten).

## 2. Jede Seite hat eine eigene Aufgabe

| Reiter | Frage, die die Seite beantwortet | Nicht hier |
|---|---|---|
| Leistung | Wie läuft DIESE Saison, Spieltag für Spieltag, gegen die Erwartung und gegen die Mitspieler? | frühere Saisons (Karriere) |
| Entwicklung | Wie wächst der Spieler und warum? | Leistung im Wettkampf |
| Disziplinen | Was kann er in allen 20 Disziplinen, was hat er dort erreicht, wo steht er im Kader und in der Liga? | Verlauf je Spieltag |
| Awards | Was hat er gewonnen, wofür, und was ist in Reichweite? | Medaillen je Disziplin (Disziplinen, Karriere) |
| Karriere | Saison für Saison über die Jahre | diese Saison im Detail |

## 3. Gemeinsame Regeln

- **Hover überall:** Jede Zahl im Kopf und jede gerechnete Zelle zeigt beim Drüberfahren eine Auflistung
  (im Mockup echt gebaut, Attribut `data-tip`). Fest im Bild steht kein Erklärtext.
- **Bestwert unterstrichen,** nicht gefärbt. Farben nur nach Farbkonzept: Kästchen in sieben Stufen, Veränderung als
  Pfeil mit Vorzeichen in Grün und Rot, Bereichsfarbe nur als Streifen, Gold nur für „heute“ und die Sortierung.
- **Höchstens ein Einsatz je Spieltag,** also höchstens 20 je Saison. Jede Disziplin kommt zweimal je Saison vor.
- **Stärke** ist der Schnitt der zwölf Attribute, Beispielwerte bleiben unter 78.
- **Kein Seitenscroll** bei 1920 × 1080. Nur Listen scrollen (im Mockup die Kaderliste).
- **Mehrspieler und fremde Spieler:** reine Anzeige des gezeigten Profils. Fremde Werte nach den Scouting-Regeln
  (Spannen statt Zahlen), die Seite verrät nichts, was das Profil sonst verbirgt.

## 4. Leistung

Beispiel: Amber, Saison 9, Spieltag 14 von 20 (dieselbe Spielerin wie auf der Karriereseite, einige Spieltage später).

### Aufbau

1. **Kopf „Saison bisher“:** neun Kacheln: Einsätze, Player Points mit Rang, Ø PP je Einsatz gegen den Kader,
   Gegen die Erwartung, Medaillen, Unter den Besten (Top 10, 25, 50), Spieler des Spieltags, Bester im Team, Hochrechnung.
2. **Tabelle „Einsatz für Einsatz“** (Herzstück, links, alle 20 Spieltage, sortierbar). Vier Gruppen:
   - Spieltag: Nummer, Disziplin, Gegner, Ergebnis des Teams mit Punkten.
   - Leistung: Eignung, erwartete PP, PP, Abstand zur Erwartung, Platz im ganzen Starterfeld, Medaille, Platz im eigenen Team.
   - Zustand und Drumherum: Form danach mit Veränderung, gespielte Formkarte, Zeichen (Kapitän, Spieler des Spieltags, Karte), Support gegeben und bekommen.
   - Saison danach: PP gesamt und PP-Rang nach diesem Spieltag. So sieht man, wie der Spieler in der Rangliste klettert oder fällt.
   - Spieltage ohne Einsatz sagen in einer breiten Zeile, warum (verletzt, nicht aufgestellt). Kommende Spieltage zeigen
     die Disziplin, in der der Spieler einen Stammplatz hat, mit Eignung und erwarteten PP.
   - Fußzeilen „Saison bisher“ und „Ø je Einsatz“.
3. **Verlauf** (rechts oben): je Spieltag eine Säule, weißer Strich ist die Erwartung, rotes Kreuz der Ausfall,
   gestrichelt die kommenden Spieltage. Umschaltbar PP, Platz, Form. Darüber drei Bestmarken.
4. **Im Kader:** alle Mitspieler mit Einsätzen, PP, Ø PP, Abstand zur Erwartung, Medaillen und Rang. Die Liste scrollt.
5. **PP je Bereich:** Summe, Ø und Rang je Bereich.
6. **Team mit und ohne:** Bilanz des Teams in den Disziplinen mit dem Spieler und in denen ohne ihn (3P-2P-U-N, Punkte, Ø).

### Werteliste Leistung

**A. Gibt es schon**

| Wert | Quelle |
|---|---|
| Je Einsatz: PP, Platz im Feld, Platz im Team, Eignung, Wert im Wettkampf, Top 10, Kandidat Spieler des Spieltags | Punkte-Ledger `pointEntries` (`lib/foundation/season-points-ledger.ts`: `points`, `rankInDiscipline`, `rankInTeam`, `baseValue`, `finalPlayerScore`, `isTop10`, `isMvpCandidate`), nur laufende Saison |
| Ergebnis des Teams, Punkte, Gegner, Team-Wert | `DisciplineResultRecord` (`teamPoints`, `totalScore`, `opponentTeamId`, `duellSeiten`) |
| Form vorher und nachher je Spieltag, erschöpft, gesperrt | `PlayerFormHistoryEntry` (`vorher`, `form`, `bremse`, `gesperrt`, `leistungPerz`, `erwartungPerz`) |
| Support je Einsatz | `support{gegeben, bekommen, gezogen, geschoben, …}` am Einsatz |
| Verletzung mit Spieltag, Diagnose, Schwere, Ausfall | `injuryHistoryRows` |
| Karten der Saison | `KartenSicht.saison` |
| Platz im Kader nach PP, PP je Bereich mit Rang, PP-Rang | `baueLeistungStart` (`kaderPlatz`, `bereiche[]`), `modell.raenge` |
| Kommende Einsätze, Platz im Kader je Disziplin | `baueRolleStart` (`naechste[]`, `kaderRang`, `stamm`) |

**B. Wird aus Vorhandenem gerechnet**

| Wert | Wie |
|---|---|
| Feldgröße, Medaille des Einsatzes, Top 25 und Top 50 der laufenden Saison | aus dem Ledger |
| Tabelle der Mitspieler, Kader-Schnitt, Bester im Team | Ledger je Mitspieler summieren |
| PP gesamt und PP-Rang nach jedem Spieltag | Ledger bis zum Spieltag für alle Spieler summieren |
| Team mit und ohne | Ergebnisse je Disziplin gegen die Einsätze des Spielers |
| Kapitän und gespielte Formkarte je Spieltag | `LineupDraftEntry.isCaptain`, `primaryFormCardId` |
| Hochrechnung | gebuchte PP plus Erwartung der offenen Stammplatz-Disziplinen |
| Bestwerte, Serien, Summen, Schnitte | aus den Zeilen |

**C. Muss neu gespeichert werden**

| Wert | Stand heute |
|---|---|
| Erwartete PP je Einsatz | wird nur für die Anzeige gerechnet (`erwartetePp`, im HUD `tagesPpQuantile`). Für „± Erwartung“ je Einsatz beim Buchen mitschreiben, sonst ändert sich die Zahl rückwirkend |
| Zerlegung des Wettkampfwerts (Anteil Form, Karte, Kapitän) | im Stand stehen nur Eignung und Endwert; der Hover „So kamen die PP zustande“ braucht die Teile |
| Zerlegung der Formänderung (Leistung, Belastung, Erholung, Verletzung) | gespeichert sind vorher, nachher und die Bremse, nicht die einzelnen Punkte |
| Grund fürs Fehlen an früheren Spieltagen (Platz im Kader an dem Tag) | heute nur für den aktuellen Stand rechenbar |

**D. Vor dem Bau prüfen**

| Wert | Warum |
|---|---|
| Aufstellungen früherer Spieltage (Kapitän, Formkarte) | unklar, ob die Entwürfe die ganze Saison erhalten bleiben |
| Gegner in Disziplinen mit mehr als zwei Teams | die Gegnerfelder gibt es nur bei Duellen |
| Karte mit Spieltag und Grund | das Kartenkonto führt Summen; ob jedes Ereignis mit Spieltag vorliegt, ist offen |

**E. Gibt es nicht und steht nicht im Entwurf:** PP je Spieltag früherer Saisons (das Ledger hält nur die laufende
Saison; frühere Saisons zeigt die Karriereseite als Summen).

### Nachtrag nach der ersten Sichtung (22.12. abends)

- **Erwartete PP und die Zerlegung des Wettkampfwerts** (Eignung, Form, Formkarte, Kapitän) werden beim Buchen des
  Einsatzes mitgeschrieben. Das ist Teil des späteren Einbaus (Liste C). Einsätze, die vor dem Einbau gebucht wurden,
  zeigen in diesen Zellen „–“; es wird nichts nachträglich geschätzt.
- **Plätze je Disziplin sind jetzt die echten** (`lib/data/foundationSeedDisciplines.ts`, 2 bis 6 je Team), damit auch
  Starterfeld (40 Teams × Plätze) und Drei-Punkte-Siege stimmen. Die Eignung im Beispiel ist aus Ambers zwölf
  Attributen und den Gewichten der Disziplin gerechnet (dieselben Zahlen wie auf der Disziplinen-Seite).
- Hover der PP-Zelle sagt „Form vorher“ statt „Form“.

## 5. Entwicklung

Beispiel: Munara, Tank, 19 Jahre, Death Peaches, Saison 9, Spieltag 14. Das ist der Fall aus den Formel-Zahlen von
PR 3053 (`/mnt/project-files/training-formel/zahlen.md`): Lerntempo Blitz, Stärke 54 zum Saisonstart, Potenzial 73,
viel Einsatz, Training mittel, Zuwachs +4,8 Stärke je Saison. Datei `entwicklung.html`.

### Aufbau

1. **Kopf:** acht Kacheln: Stärke mit Zuwachs seit Saisonstart, Potenzial mit Luft, Alter mit Faktor, Lerntempo,
   Training (Ziel-Disziplin, Intensität, Liebling), Einsatz, Prognose Saisonende, Marktwert.
2. **„Die Rechnung“** (Band über die ganze Breite, die Antwort auf „warum wächst er“):
   (Training + Leistung + Grundentwicklung) × Alter × Lerntempo × Potenzial = Stärke diese Saison.
   Jeder Block zeigt seine Zahl und in einer Zeile, woher sie kommt. Der Hover listet die Stufen auf (zum Beispiel
   alle Altersfaktoren oder die Potenzialbremse nach Luft). Die drei Quellen haben eigene Farben (Training creme,
   Leistung violett, Grund grau), die in Tabelle und Verlauf wiederkehren.
3. **Tabelle „Attribut für Attribut“** (Herzstück, links): zwölf Attribute in vier Bereichen mit Bereichs-Schnitt und
   Fußzeile Stärke. Gruppen: Bisher (Zuwachs der Vorsaison, Start, Jetzt, ± Saison), Woher der Zuwachs kommt
   (Training, Leistung, Grund), Weg zur Obergrenze (Spur von Start über Jetzt zur Obergrenze, Obergrenze, Luft,
   Bremse in Prozent), Prognose Saisonende. Sortieren macht die Liste flach, Klick auf „Attribut“ gruppiert wieder.
4. **Verlauf der Saison:** je Spieltag ein Stapel aus den drei Quellen, darüber die Linie der Stärke, ab heute
   gestrichelt als Prognose. Ein Spieltag ohne Einsatz hat sichtbar keinen Leistungs-Anteil.
5. **Alter:** Lernfaktor von 18 bis 36 als Säulen, heutiges Alter markiert, Abbau ab 30 rot.
6. **Potenzial:** Stärke und die vier Bereiche als Spur mit Obergrenze; bei der Stärke ist die Bremszone markiert.
7. **Was wäre, wenn:** die sieben Fälle aus den Formel-Zahlen für genau diesen Spieler, der laufende Fall markiert.
8. **Was es bringt:** Eignung zum Saisonstart und jetzt in den Disziplinen, die am meisten gewinnen, und der Platz
   im Kader vorher und nachher. Der Hover zeigt, welche Attribute das Plus tragen.

**Fremder Spieler (`?fremd=1`):** Potenzial und Obergrenzen nur als Spanne, Lerntempo, Trainingsplan, Aufteilung
nach Quellen, Bremse und Prognose bleiben leer. Die Rechnung ist durch einen Hinweis ersetzt.

### Werteliste Entwicklung

**A. Gibt es schon**

| Wert | Quelle |
|---|---|
| Attribute zum Saisonstart und jetzt, Disziplinwerte zum Saisonstart | `player.seasonTrainingAccumulator` (`startAttribute`, `startDisziplinwerte`) |
| Zuwachs je Spieltag nach Training, Leistung, Abbau | `seasonTrainingAccumulator.verlauf` (Felder `z`, `p`, `a`) |
| Aufteilung des Zuwachses in Training, Leistung, Grundentwicklung | `lib/training/zuwachs-quellen.ts` (`zuwachsQuellen`, `zuwachsQuellenGebucht`) |
| Obergrenze je Attribut für den Besitzer | `attributeCeilingPreview` (`ceiling`, `ceilingMin`, `ceilingMax`, `ceilingRevealed`) |
| Potenzial, bei Fremden als Spanne | `potential`, `scoutPotential`, `revealConfidencePct` |
| Trainingsplan, Vorlieben, Wunsch | `trainingsZiel`, `trainingMode`, `lieblinge`, `ungeliebt`, `wunsch` |
| Prognose Saisonende je Attribut und Disziplin | `attributeEnde`, `seasonTrainingForecast`, `disciplineTrainingForecast` |
| Zuwachs früherer Saisons, Stärke und Marktwert je Saison | `trainingHistoryRows`, `data.seasonHistory[]`, `ovrLigaVerlauf` |

**B. Wird aus Vorhandenem gerechnet**

| Wert | Wie |
|---|---|
| Luft und Bremse je Attribut | Obergrenze minus Wert; Bremse nach der Regel aus PR 3053 (ab 10 Punkten Abstand) |
| Potenzialbremse der Stärke | Potenzial minus Stärke, Stufen aus PR 3053 |
| Bereichs-Schnitt, Stärke | Schnitt der Attribute |
| Eignung vorher und nachher, Platz im Kader vorher | Gewichte × Attribute zum Saisonstart, gegen die Start-Attribute der Mitspieler |
| Was wäre, wenn | dieselbe Prognose-Funktion mit anderem Trainingsmodus und anderer Einsatzzahl |

**C. Muss neu gespeichert werden**

| Wert | Warum |
|---|---|
| Attribute am Ende jeder Saison (Schnappschuss) | für die Spalte „Vorsaison“ je Attribut und einen Verlauf über die Laufbahn; heute nur zurückgerechnet |
| Grundentwicklung als eigenes Feld im Verlauf | heute wird die Aufteilung nachgerechnet |
| Die Faktoren der Rechnung zum Zeitpunkt der Buchung (Alter, Lerntempo, Potenzialbremse) | damit die gezeigte Rechnung dieselbe ist wie die gebuchte |

**D. Vor dem Bau entscheiden (Frage an Chris)**

- **Lerntempo und Altersverlauf sind heute verdeckt** (`PlayerLifecycleRecord`, sichtbar sind nur Alters-Worte).
  **Entschieden (Chris, 22.12., Wortlaut in 1a):** Die Vergangenheit steht genau da, die Zukunft nur ungefähr.
  Ob ein Spieler früh oder spät aufblüht, ist am Anfang nicht bekannt. Das Wissen wächst über die Jahre, vor allem
  wenn man den Spieler selbst trainiert, und die gezeigte Kurve wird dabei genauer und kann sich ändern.
  Für den Bau heißt das: ein Wissensstand je Manager und Spieler (wie beim Scouting-Nebel, je Team getrennt), der mit
  Saisons im eigenen Kader steigt; daraus eine Spanne für die Zukunft („Abbau beginnt etwa mit 29 bis 31“) und erst
  spät das Wort „Frühblüher“ oder „Spätzünder“. Die Stufen und Zahlen dafür fehlen noch und brauchen einen Vorschlag.
  Der Entwurf zeigt die Kurve noch genau (Alters-Tafel und Faktor im Kopf).
- Reiter „Laufbahn“ im Verlauf (Stärke über alle Saisons) braucht die Schnappschüsse aus Liste C.

**E. Gibt es nicht und steht nicht im Entwurf:** Potenzial früherer Saisons, Trainingsplan früherer Saisons.

## 6. Disziplinen

Beispiel: Amber, Saison 9, Spieltag 14. Datei `disziplinen.html` (`?dis=<Name>` wählt die Disziplin, `?ecke=<Name>`
die Ecke im Netz; beides geht auch per Klick).

### Aufbau

1. **Kopf:** acht Kacheln: beste Disziplin, Stammplätze (und in wie vielen die Nummer 1), Ø Eignung gegen die Liga,
   stärkste und schwächste Ecke, Disziplinen in den Top 50 der Liga, bestrittene Disziplinen der Saison, Medaillen
   der Laufbahn.
2. **Tabelle „Alle 20 Disziplinen“** (Herzstück, links, sortierbar):
   - Disziplin, Ecke im Netz, Plätze je Team (5 und 6 grün, weil der Sieg dort drei Punkte bringt).
   - Eignung: Wert, Veränderung in der Saison, Abstand zum Liga-Mittel, die zwei Attribute, die am meisten tragen.
   - Rang: Platz im Kader mit Marke „Stamm“, Rang in beiden Ligen.
   - Saison 9: die zwei Termine als Punkte (gespielt, verletzt gefehlt, eingeplant, offen), PP, Ø Platz, bester Platz,
     PP-Rang in der Disziplin.
   - Laufbahn: Einsätze, PP, Gold, Silber, Bronze, Top 10, Ø Platz.
   - Nächster Termin und ob der Spieler dafür gesetzt ist.
   - Fußzeile „Alle 20“.
3. **Das Netz** (rechts oben): acht Ecken, jede der Schnitt ihrer Disziplinen. Amber als Fläche, der Kader-Schnitt
   violett gestrichelt, das Liga-Mittel grau gepunktet. An jeder Ecke Wert und Platz im Kader. Daneben die Ecken als
   Liste mit Wert und Liga-Rang. Klick auf eine Ecke hebt ihre Disziplinen in der Tabelle hervor.
4. **Eignung in der gewählten Disziplin:** alle Attribute, die dort zählen, mit Gewicht, Wert und Beitrag; die Summe
   ist die Eignung. Klick auf eine Tabellenzeile wechselt die Disziplin.
5. **Im Kader:** Rangliste des Kaders in der gewählten Disziplin, gestrichelte Linie unter dem letzten Stammplatz.

**Fund beim Bauen:** Der Schnitt der 20 Eignungen ist dieselbe Zahl wie die Stärke, weil jedes Attribut über alle
Disziplinen gleich viel zählt. Beispielwerte müssen dazu passen (Stärke 68,5 heißt Ø Eignung 68,5).

### Werteliste Disziplinen

**A. Gibt es schon**

| Wert | Quelle |
|---|---|
| Eignung, Veränderung, PP und Einsätze der Saison und der Laufbahn, PP-Rang | `data.disciplineValues[]` (`value`, `disciplineDelta`, `seasonPoints`, `seasonPointsRank`, `seasonAppearances`, `allTimePoints`, `allTimeAppearances`) |
| Platz im Kader, Rang in der Liga, unter den Besten des Kaders | `modell.raenge.disziplinen` (`kaderRang`, `ligaRang`, `ligaVon`, `inBesten6`), `RolleDisziplin` (`stamm`, `nummerEins`, `plaetze`) |
| Liga-Mittel je Disziplin | `modell.liga.disziplinen` |
| Gewicht, Wert und Beitrag je Attribut | `beitraegeJeAttribut` (`lib/foundation/spielerprofil-modell.ts`), Matrix nur gelesen |
| Ecken des Netzes mit Eckwert, Liga-Mittel, Vergleich | `NETZ_GRUPPEN`, `gruppenWert` (`lib/foundation/disziplin-netz-modell.ts`), gezeichnet in `StartNetz.tsx` |
| Laufbahn je Disziplin: Starts, Siege, Podien, bester Platz, Platz-Summe | `lib/season/player-discipline-laufbahn.ts`; Silber, Bronze, Top 10/25/50 mit PR 3054 |
| Nächste Termine, gesetzt oder nicht | `baueRolleStart` (`naechste[]`) |

**B. Wird aus Vorhandenem gerechnet**

| Wert | Wie |
|---|---|
| Abstand zum Liga-Mittel, Top 50 der Liga | Eignung minus Mittel; Zählung über `ligaRang` |
| Rangliste des Kaders je Disziplin | Eignung aller Mitspieler sortieren (bei fremden Teams nur im Rahmen des Scoutings) |
| Platz im Kader und Liga-Rang je Ecke | Eckwert aller Spieler sortieren |
| Ø Platz und bester Platz der Saison | aus dem Punkte-Ledger je Einsatz |
| Warum kein Einsatz („spielte Time Trial“) | Aufstellung des Spieltags: die andere Disziplin des Spielers |

**C. Muss neu gespeichert werden:** nichts Eigenes. Die Platz-Zähler je Disziplin kommen mit PR 3054.

**D. Vor dem Bau prüfen**

- Das Punkte-Ledger hält nur die laufende Saison. „Ø Platz der Laufbahn“ kommt aus `rangSumme` und `starts`.
- Bei fremden Spielern zeigt das Netz nur Ecken, deren Disziplinen alle bekannt sind (so rechnet `gruppenWert` heute).

**E. Gibt es nicht und steht nicht im Entwurf:** Eignung früherer Saisons je Disziplin als Verlauf.

## 7. Awards

Beispiel: Amber, neun Saisons (Well Done, Black Panthers, Death Peaches), Saison 9 läuft. Datei `awards.html`.
Die Erstplatzierungen je Saison passen zur Karriereseite (dort Spalte Awards: 1, 1, 3, 1, 1).

### Aufbau

1. **Kopf:** acht Kacheln: Liga-Awards nach Platz 1, 2, 3, All-Star-Team, Kronen und Titel, Spieler des Spieltags,
   beste Saison, Im Rennen, Wirkung der Awards (Werbewert und Moral), Rekorde.
2. **Tabelle „Award für Award“** (Herzstück, links): je Award eine Zeile, je Saison eine Spalte mit Teamlogo.
   Medaille heißt Platz 1 bis 3, Stern heißt im All-Star-Team, Krone und Pokal heißen Sieger; sonst steht der Rang
   als blasse Zahl oder ein Strich, wenn der Award für den Spieler nicht wählbar war. Dazu Gewonnen und Bestwert der
   Laufbahn. Rechts der **Zwischenstand der laufenden Saison:** Rang, Wert, was bis Platz 3 fehlt und wer führt.
   Drei Gruppen: Liga-Awards (Katalog, Platz 1 bis 3), Saisonrückblick (nur Sieger), Mit dem Team.
   Der Hover jeder Zelle nennt Messgröße, Team, Platz, Wert, den Zweiten, die Wirkung und die **Begründung**.
   Fußzeile: Auszeichnungen je Saison.
3. **Im Rennen** (rechts oben): die Awards, bei denen der Spieler unter den ersten zwölf liegt, mit Balken bis zu
   den Marken „Platz 3“ und „Platz 1“. Darunter als Marken, wo er nicht im Rennen ist, mit Grund im Hover.
4. **Vitrine:** alle ersten Plätze, Kronen und Titel als Plaketten mit Saison und Wert.
5. **Rekorde und Zähler:** Einträge aus dem Rekordbuch mit Wert, Zeitpunkt und ob der Rekord noch hält.

### Werteliste Awards

**A. Gibt es schon**

| Wert | Quelle |
|---|---|
| Katalog der Awards mit Messgröße | `lib/awards/awards-katalog.ts` |
| Vergebene Awards je Saison: Platz 1 bis 3, Wert, Text, Team, Wirkung auf Moral und Werbewert | `awardsVergabe` (`lib/awards/awards-typen.ts`: `stufe`, `wert`, `text`, `teamId`, `wirkung`) |
| Awards des Saisonrückblicks mit Begründung | `seasonAwards` (`lib/season/season-review-service.ts`: `label`, `value`, `reason`) |
| Zähler Spieler des Spieltags, Bester im Team | `AchievementsModell` (`lib/awards/awards-historie.ts`: `tagesbester`, `teambester`, `laufbahn`) |
| Rekordbuch | `buildLeagueRecordBook` (`lib/foundation/league-record-book.ts`) |
| Meistertitel und Tabellenplatz je Saison | `data.seasonHistory[]` |

**B. Wird aus Vorhandenem gerechnet**

| Wert | Wie |
|---|---|
| Zwischenstand der laufenden Saison: Rang, Wert, Führender, Abstand zu Platz 3 | `berechneAwards` (`lib/awards/awards-vergabe.ts`) rechnet die Rangliste, ohne zu buchen; heute liefert es nur die ersten drei, für „Rang 11“ braucht es die ganze Liste |
| „Nicht im Rennen“ mit Grund | Wählbarkeit des Awards (erste Saison, erstes Jahr beim Team, verletzt gefehlt) |
| Beste Saison, Summen, Wirkung gesamt | Zählung über `awardsVergabe` |

**C. Muss neu gespeichert werden**

| Wert | Warum |
|---|---|
| Rang und Wert des Spielers je Award und Saison auch ohne Podestplatz | für die blassen Zahlen „5.“ und den Bestwert; heute bleiben nur die ersten drei |
| Der Zweite bzw. Erste mit Wert je vergebenem Award | für die Begründung im Hover („9,4 vor dem Zweiten“) |
| Rekord übertroffen: von wem, wann | für die Spalte „Stand“ im Rekordbuch |

**D. Vor dem Bau prüfen**

- Katalog und Saisonrückblick vergeben teils dasselbe unter zwei Namen: MVP der Saison und PP-Krone messen beide die
  PP-Summe. **Entschieden (Koordinator, 22.12.):** beim Einbau nur einmal zeigen, die Zeile „PP-Krone“ entfällt.
  Im Entwurf stehen noch beide.
- Ob `awardsVergabe` für alte Saisons laufender Spielstände gefüllt ist oder erst ab Einführung.
- Die Live-Awards (`buildLeagueSeasonAwards`: Spezialist, Mr. Zuverlässig, Big-Match und weitere) sind im Entwurf
  nicht gezeigt, weil sie nicht gespeichert werden und nur einen Sieger kennen.

**E. Gibt es nicht und steht nicht im Entwurf:** Erfolge mit festen Schwellen („100 Einsätze“), Kapitän der Saison
(im Katalog, wird aber nicht vergeben).
