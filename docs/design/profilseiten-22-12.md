# Profilseiten Leistung, Entwicklung, Disziplinen, Awards (Entwurf, 22.12.)

**Stand:** Mockups mit Beispielwerten, kein Einbau. Vorbild für Aufbau, Dichte und Stil ist die Karriereseite
(`docs/design/karriereseite-22-12.md`, PR 3052). Dateien: `public/mockups/profilseiten-22-12/`
(`leistung.html`, gemeinsamer Stil `basis.css`, Helfer `basis.js`). Bilder: `/mnt/project-files/profilseiten/`.

## 1. Auftrag (Chris, 22.12., wörtlich)

> „Also, ich muss sagen, das ist wirklich eine der besten Seiten, die du bisher designt hast. Ey, kannst du das auch? Also kannst du Awards und die Entwicklung und Leistung und Disziplinseite auch auf so ein Level heben? Das ist ja crazy gut.“

Was ihm an der Karriereseite gefiel (seine Rückmeldung vom selben Abend): gefüllte, vergleichbare Tabellen, unterstrichene
Bestwerte, Durchschnittsplatz und bester Platz je Disziplin, die Verletzungs-Historie, Support als Extra-Wert, und dass
man die Geschichte des Spielers an den Zahlen ablesen kann. Beim Drüberfahren soll überall eine Auflistung erscheinen,
was hinter einer Zahl steckt.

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

## 5. Entwicklung

Folgt.

## 6. Disziplinen

Folgt.

## 7. Awards

Folgt.
