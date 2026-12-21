# Einsatzliste neu gedacht (Konzept, 21.12.)

Nur Entwurf, nichts gebaut. Mockup: `public/mockups/einsatzliste-neu-21-12.html` (klickbar).
Bilder: `/mnt/project-files/abnahme/einsatzliste-konzept-21-12/` (Vorher und Nachher, 1920 und 2560).

Auftrag (Chris, 21.12.): Die Kürzel wie „D2 RS“ oder „D2 PA“ sagen nichts. Es sollen klare Wörter stehen
(Stärke, Widerstand, Ausdauerkosten, reale Stärke). Die Seite soll links und in der Mitte deutlich besser werden,
weil man dort viel Zeit verbringt und herumprobiert, was am besten ist. Vorbild ist die Taktikseite des Football Manager.

## 1. Was heute stört (Befund an der Live-Seite, Well Done, Spieltag 4)

| Stelle | Heute | Problem |
|---|---|---|
| Marke am Spieler | „D2 RS“, „D2 PA“ | Kürzel aus Disziplin-Nummer und englischer Rolle. Dazu ein Fehler: es steht immer „D2“, auch bei Spielern der ersten Disziplin (`EinsatzlisteModern.tsx:1508` prüft `startsWith("d1")`, der Schlüssel beginnt aber mit dem Disziplin-Namen). |
| Spalten links | Eig., Res., Last, Platz, Ausr., Ersch. | Sechs Abkürzungen, zehn Spalten auf 540 px, Namen brechen um. |
| Drei Zahlen für dieselbe Sache | Adam Tricky als Pacer: Liste 46,1, Karte 65,8, Knopf „A 75,4“ | Drei verschiedene Rechnungen. Die Liste zählt Formkarten, Kapitän und Ausrüstung nicht mit, die Karte schon, und nur „A“ ist das, was die Arena wirklich bekommt (`rechneArenaWert`). |
| Kleine rote Zahl unter „Platz“ | −14,3 | Vergleicht die Listenzahl mit der Kartenzahl des jetzigen Besetzers, also zwei verschiedene Rechnungen. Der Hover sagt „Abstand zum Besten“, das stimmt nicht. Ergebnis: Amber steht mit 51,5 über Adam mit 46,1 und hat trotzdem −14,3. |
| Platzkarte in der Mitte | „55,9 + · 13,0 – 60 +16,0 0,8 % A 55,1“ | Acht kleine Werte ohne Beschriftung. |
| Rollen | SPLIT CONTROL, PACER, RISK SEGMENT | Englisch und in Großbuchstaben. |
| Vergleich mit dem Gegner | „Wir Ø Eignung 39 · Gegner 44–65“, daneben „erwartet 363 Punkte“ | Zwei Maße, keines passt zu den Zahlen auf den Karten. |
| Kapitän | „4 frei heute · 2/6 Saison“ | „heute“ ist falsch, gemeint ist der Rest der Saison. |
| Zweite Disziplin | nur über den Kopf umschaltbar | Jeder Spieler darf nur in einer Disziplin antreten. Wer wo mehr bringt, sieht man nirgends auf einen Blick. |
| Goldrand, Raute | „kostet die Gesamtverteilung nichts“ | Gute Idee, unverständlich erklärt. |

## 2. Die Leitidee

1. **Eine Zahl für die Stärke.** Überall steht dieselbe „echte Stärke“: in der Liste, auf der Karte, im Vergleich mit dem Gegner. Es ist die Zahl, die in die Arena geht.
2. **Wörter statt Kürzel.** Vier Wörter tragen die Seite: Stärke, Widerstand, Kosten, Echte Stärke.
3. **Die Seite beantwortet die Frage „Was bringt der Wechsel?“.** Jede Zeile zeigt, was ein Klick dem Team unterm Strich bringt, ein Tausch ist schon eingerechnet.
4. **Drei Ansichten statt zehn Spalten.** Wie im Football Manager wechselt man die Sicht auf den Kader, statt alles in eine Zeile zu pressen.
5. **Beide Disziplinen im Blick.** Die zweite Disziplin steht immer als Leiste unter dem Feld, und eine eigene Ansicht zeigt, wer wohin gehört.

## 3. Die neuen Wörter

| Heute | Neu | Bedeutung in einem Satz |
|---|---|---|
| Eig. | **Stärke** | Wie gut der Spieler die Disziplin grundsätzlich kann. |
| Res. | **Widerstand** | Wie gut er die Belastung dieses Platzes wegsteckt. |
| Last | **Kosten** (Hover: Ausdauerkosten) | So viel Erschöpfung kostet ihn dieser Einsatz. |
| Platz, Kartenzahl, „A“ | **Echte Stärke** | Was heute auf diesem Platz wirklich zählt: Stärke plus Rolle, Form, Moral, Formkarten, Ausrüstung, Kapitän. |
| kleine Zahl unter „Platz“ | **Wechsel bringt** | Um so viel ändert sich unsere Summe in der Disziplin, wenn man den Spieler anklickt. |
| Ersch. | **Erschöpfung** | Balken: voll ist jetzt, gestreift kommt durch den Einsatz dazu. |
| D2 RS | Zeichen der Disziplin + **Rollenname** | „Risikofahrer, Zeitfahren“. |
| ++ / + / · | „Rolle passt sehr gut / gut / schlecht“ | steht in der Erklärung der Zahl. |
| A 75,4 | entfällt | ist jetzt die echte Stärke selbst. |
| Raute, Goldrand | **Bestbesetzung** bzw. „besser möglich“ | Kein freier Spieler wäre hier stärker, oder eben doch. |
| Team-Score, Solo-Duelle | **Team-Wertung**, **Einzel-Duelle** | |
| Auffüllen, Optimieren | **Lücken füllen**, **Beste Aufstellung** | |
| Gegenf. −2,0 | Gegnerkarte −2,0 | Zeile in der Erklärung. |
| 4 frei heute · 2/6 Saison | „noch 4 von 6 in dieser Saison“ | |

Vorschlag für deutsche Rollennamen (Kennungen im Code bleiben englisch, Nachschlagen im Glossar wie bei den Wesenszügen):
Zeitfahren: Pacer → Tempomacher, Split Control → Zeitwächter, Aero Drive → Windbrecher, Finish Kick → Schlussspurt,
Line Reader → Linienleser, Risk Segment → Risikofahrer. Schach: Opening Prep → Eröffnung, Pattern Read → Mustererkenner,
Clock Pressure → Zeitdruck. Die übrigen 18 Disziplinen bekommen ihre Namen im Bau-Schritt, mit Liste zur Freigabe.

## 4. Aufbau der Seite

**Oben: die zwei Disziplinen als große Reiter.** Jeder zeigt Name, Plätze und Punkte (5 und 6 Plätze grün, weil 3 Punkte),
die Wertungsart als Wort und ein Urteil in einem Wort: klar vorn, vorn, offen, hinten, klar hinten.

**Links: der Kader (breiter als heute, 780 statt 540 px bei 1920).** Unter dem Namen stehen Rasse und Klasse mit den neuen
flachen Zeichen, Klasse in Klassenfarbe, dazu Kapitän und Leiden-Zeichen mit Hover. Drei Ansichten:

- **Aufstellen** (Standard): Einsatz heute, Stärke, Widerstand, Kosten, Echte Stärke, Wechsel bringt, Erschöpfung. Die Zahlen gelten für den Platz, der in der Mitte gewählt ist. Klick setzt den Spieler dort ein.
- **Zustand**: Erschöpfung jetzt und nach dem Spieltag, Verletzungsrisiko, Form, Moral, Hinweis (Leiden, hohes Risiko, sollte pausieren).
- **Beide Disziplinen**: bester Platz und echte Stärke in jeder der zwei Disziplinen, Rang im eigenen Kader, und die Empfehlung „gehört heute ins Zeitfahren / ins Schach / überall gefragt / Reserve“.

Alle Spalten sind sortierbar, jede Überschrift erklärt sich im Hover.

**Mitte: die Aufstellung.**
- Leiste mit Einsatz (Schonen, Normal, Vollgas) und Kapitän.
- **Waage in derselben Einheit wie die Karten:** unsere Summe der echten Stärke als Strich, die geschätzte Spanne des Gegners als Band. Bei Einzel-Duellen stattdessen je Platz ein Feld „vorn / offen / hinten“. Fährt man links über einen Spieler, zeigt die Waage sofort, wohin sich unsere Summe bewegen würde.
- **Platzkarte neu:** Rollenname, Bild, Name, **eine große Zahl (echte Stärke)**. Darunter der Erschöpfungs-Balken mit den Kosten, ein Warnzeichen nur bei hohem Verletzungsrisiko, und eine Zeile Moral, Form, gelegte Karte. Statt acht Werten sind es eine Hauptzahl und drei Nebenangaben mit Wort.
- Fährt man über die große Zahl, klappt die **Erklärung** auf: Stärke 45,2, Rolle passt sehr gut +6,0, Moral +0,5, Formkarten +24,0, ergibt 75,7.
- Gegner: bei Team-Wertung als Reihe unter den eigenen Karten, bei Einzel-Duellen Platz gegen Platz mit Urteil dazwischen. Weiter als Spanne, weil wir Form und Karten des Gegners nicht kennen.
- **Leiste „Außerdem heute“:** die zweite Disziplin mit ihren Besetzungen und ihrem Urteil. Ein Klick wechselt hinüber.
- Formkarten: wie heute, aber in zwei beschrifteten Reihen (Pluskarten, Minuskarten). Die Kartenregeln sind nicht angefasst.

**Rechts: die Erklärung zum gewählten Platz.** Rolle in einem Satz, „So entsteht die echte Stärke“ und „So entstehen die Kosten“
als kleine Rechnung, darunter „Wer könnte hier noch?“ mit dem, was der Wechsel dem Team unterm Strich bringt.

## 5. Was der Football Manager vormacht und wir übernehmen

| Football Manager | Bei uns |
|---|---|
| Kaderliste mit umschaltbaren Ansichten | Aufstellen, Zustand, Beide Disziplinen |
| Spieler auf dem Feld mit Rolle und einer Eignungsanzeige | Platzkarte mit Rolle und echter Stärke |
| Kondition und Moral als kleine Zeichen am Spieler | Erschöpfungs-Balken, Moral-Gesicht, Formtrend |
| Zeichen für Verletzung, Unzufriedenheit | Ausfall-Kreuz, Leiden-Zeichen mit Hover |
| Schnellauswahl | Lücken füllen, Beste Aufstellung |
| Gegnerbericht neben der Aufstellung | Waage und erwartete Aufstellung des Gegners |

## 6. Was im Mockup echt ist und was nicht

Echt (Live-Stand 21.12.): Spieler, Bilder, Klassen, Rassen, Gegner, Platzbelegung, Stärke, Widerstand, Erschöpfung, Moral,
Formtrend, Formkarten, Gegner-Spannen. Vereinfacht: die Rechnung der echten Stärke und der Kosten (nur damit das Mockup
beim Umstellen mitrechnet), die Rollenpassung nicht aufgestellter Spieler. Beispiele: die zwei Leiden (Sgt Attin, Runenhuhn),
weil Leiden noch nicht gebaut sind. Die Rassen- und Klassen-Zeichen sind nur in der Art der neuen flachen Icons gezeichnet,
der echte Satz kommt aus dem Icon-Auftrag, die Leiden-Zeichen aus PR #2878.

## 7. Vor dem Bau zu klären (Technik, kein Chris-Thema)

1. **Eine Rechenstelle für die echte Stärke.** Heute gibt es drei: `buildPlayerBestSlotSummaryByActivePlayerId` (Liste), `buildSlotPreviewByKey` (Karte), `rechneArenaWert` (Arena). Die Seite soll nur noch die Arena-Rechnung zeigen. `arenaWertFuer(id, slotKey)` lässt sich für jedes Paar Spieler und Platz rechnen.
2. Die Arena-Rechnung enthält weder Erschöpfung noch Einsatzstufe, die beiden anderen schon. Vor dem Bau prüfen, wo diese zwei in der Wertung wirklich wirken, damit gezeigt gleich gebucht bleibt.
3. Der Rollenaufschlag wird an zwei Stellen verschieden gerechnet (`berechneSlotAufschlag` gegen `resolveProfileRoleModifier`).
4. „Wechsel bringt“ braucht eine Tausch-Rechnung über beide Disziplinen. Die Bausteine dafür gibt es (`goldPruefung`).
5. Gegner-Spanne muss dieselbe Einheit haben wie die echte Stärke, sonst vergleicht die Waage wieder Verschiedenes.
6. Mehrspieler: Team aus `activeManagerTeamId`, nichts davon ist neuer Zustand im Spielstand. Reine Anzeige, kein Stempel nötig.

## 8. Bau in Scheiben (je ein kurzer Sonnet-Thread)

1. Wörter und Fehler: Spaltenköpfe, Marken, Kapitän-Text, „D2“-Fehler, Hover der kleinen Zahl. Klein, sofort sichtbar.
2. Eine Zahl: Liste und Karte auf die Arena-Rechnung umstellen, „A“-Knopf weg, Spalte „Wechsel bringt“.
3. Kader-Tafel neu mit drei Ansichten und breiterer Spalte.
4. Platzkarte neu mit Erklärung im Hover.
5. Waage in einer Einheit, Leiste „Außerdem heute“, Urteil im Disziplin-Reiter.
6. Zeichen: Rassen, Klassen, Leiden (sobald die Sätze da sind), deutsche Rollennamen für alle 20 Disziplinen.

Jede Scheibe endet mit Abgleich gegen dieses Mockup bei 1920 und 2560 am Live-Abbild.

## 9. Abweichung von einer Regel, bitte beim Review entscheiden

In der Ansicht „Zustand“ steht neben der Erschöpfungs-Zahl ein Wort (frisch, belastet, müde, am Limit). Die Stil-Regel sagt
„steht eine Zahl, keine Notenstufe daneben“. Das Wort ist hier als Lesehilfe gedacht. Wenn es als Notenstufe zählt, bleibt nur die Farbe.

## 10. Offene Fragen an Chris

1. Passen die vier Wörter **Stärke, Widerstand, Kosten, Echte Stärke**? Oder lieber „Ausdauerkosten“ ausgeschrieben und „Reale Stärke“?
2. Sollen die **Rollen deutsche Namen** bekommen (Tempomacher statt Pacer)?
3. **Drei Ansichten** im Kader (Aufstellen, Zustand, Beide Disziplinen) statt alles in einer Zeile, und der Kader dafür breiter: einverstanden?
4. Soll „Wechsel bringt“ die **Wirkung fürs ganze Team** zeigen (Tausch eingerechnet, wie im Mockup) oder nur den einen Platz?
5. **Verletzungsrisiko** auf der Platzkarte nur als Warnzeichen bei hohem Risiko (Zahl in der Ansicht „Zustand“), oder immer als Zahl?
