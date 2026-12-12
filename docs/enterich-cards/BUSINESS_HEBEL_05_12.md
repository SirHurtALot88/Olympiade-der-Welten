# LEC: Weitere Hebel fürs Geschäft (Beraterbericht, 05.12.2026)

Auftrag (Chris, 05.12.2026): „Prüfe weitere Verbesserungen, die mir beim Business wirklich weiterhelfen.“
Grundlage: `BETRIEBSZAHLEN.md`, `daten/euer-2025-2026.json`, `FORECAST_CONTROLLING_02_12.md`, `WECHSEL_REGELBESTEUERUNG_CHECKLISTE.md`, `STEUER_UND_UMSATZGRENZE.md`, `ANZEIGEN_TEST_02_12.md`, `PLAN_2027_…` und `UMSETZUNG_VERBESSERUNGEN_05_12.md` (P1 bis P9), dazu ein Blick in den LEC-Code (`reorder.ts`, `kennzahlen.ts`, `forecast/model.ts`).
Nichts aus P1 bis P9 wird wiederholt. Alle Wirkungen sind Schätzungen mit offener Rechnung. Keine Steuerberatung.
Nicht geprüft: der echte Datenbestand von LEC (kein Zugriff auf die Datenbank); Zahlen stammen nur aus den Dokumenten.

## 1. Kurzdiagnose

1. Von 100 € Umsatz bleiben 2026 (Januar bis November) rund 6 € Gewinn: 37,6 € Wareneinkauf, 35,9 € Gebühren (Zeile 60), rund 10,7 € Porto und Verpackung, der Rest feste Kosten. Ab 2027 kommen etwa 7,4 € Umsatzsteuer-Zahllast dazu, also mehr als der ganze heutige Gewinnanteil. Der Mid-Fall (2.167 € nach Umsatzsteuer) hält nur, wenn Einkaufsvorsatz, Gebührenaktion und 6,4 % Wachstum gleichzeitig eintreten.
2. Die größte Gefahr 2027 ist die Schere: Stückzahl fällt (3.828 → 3.055 → ca. 2.850), die Zahllast steigt mit jedem Euro Umsatz, und Wachstum bringt wenig. Die Dokumente nennen zwei verschiedene Grenzmargen: 29 % im Forecast-Controlling und 12 ct je Euro in der Wechsel-Checkliste. Der Unterschied ist Porto und Verpackung: Der Forecast führt sie als feste Kosten (`baseFix`), sie sind aber je Sendung fällig (1,51 € je Bestellung). Richtig sind eher 12 bis 18 ct je zusätzlichem Euro.
3. Folge für das Ziel 50.000 €: 10.000 € mehr Umsatz bringen 1.200 bis 1.800 € Gewinn, kosten aber rund 750 Sendungen und 350 Einkaufsbestellungen mehr. Ohne größere Körbe und weniger Handgriffe je Bestellung ist das ein Stundenlohn im niedrigen zweistelligen Bereich (Annahme 6 bis 8 Minuten je Vorgang, von Chris zu bestätigen).
4. Geld geht an drei Stellen verloren, die bisher niemand angefasst hat: am Einzelstück-Einkauf (904 Bestellungen zu Ø 10,71 €, 1,15 € Porto je Bestellung, 13 % der Einkaufssumme), an der Ein-Karten-Bestellung im Verkauf (0,45 € Fixgebühr plus rund 1,06 € Porto und Verpackung auf 4,99 €) und an der Steuerart (19 % auf alles statt Differenzbesteuerung).
5. Zeit geht vor allem in Vorgänge, nicht in Karten: rund 1.900 Sendungen, 904 Wareneingänge und 753 Einkaufsbelege im Jahr. Jede eingesparte Einkaufsbestellung spart Bestellen, Auspacken, Einbuchen in Billbee und einen Beleg.
6. Der Umsatz hängt am Einkauf: 2025 fiel die Einkaufssumme um 27 %, die Stückzahl um 20 %. 394 Artikel bringen 90 % der Stückzahl, 119 Artikel 80 % des Deckungsbeitrags. Was dort fehlt, wird nicht verkauft.
7. Risiko: ein Kanal (eBay), 93 % der Verkäufe laufen laut eBay über Anzeigen, die organischen Impressions fallen (−12 % in 90 Tagen). Dagegen helfen die schon geplanten Bausteine (Ehrlichkeitsprobe, Satz je Angebot); ein zweiter Kanal lohnt derzeit nicht (Abschnitt 3).

## 2. Die Hebel, sortiert nach Wirkung je Aufwand

### Hebel 1: Einkauf bündeln mit einem Einkaufskorb in LEC

- **Was:** Fällige Nachkäufe sammeln und als ein Korb bestellen, statt je Karte einzeln. Chris hat „etwa 30 % mehr Bündelbestellungen“ schon entschieden; es fehlt das Werkzeug dafür.
- **Warum (Rechnung):** 2026 hochgerechnet 904 Bestellungen × 1,15 € = 1.040 € Porto. Steigt der Schnitt von 10,71 € auf 15 € bei gleicher Einkaufssumme (ca. 9.680 €), sind es 645 Bestellungen: 259 weniger × 1,15 € = 298 €. Bei 20 € Schnitt 484 Bestellungen: 483 €.
- **Wirkung:** 300 bis 480 € im Jahr. Zeit: 259 bis 420 Vorgänge weniger × 8 Minuten (Annahme) = 35 bis 56 Stunden im Jahr, also 3 bis 4,5 Stunden im Monat. Die Minuten sind unsicher, das Porto ist sicher.
- **LEC:** In der Nachbestell-Ansicht ein „Einkaufskorb“: alle fälligen Artikel mit Menge aus `reorder.ts`, Summe zum letzten EK, Zahl der Positionen. Regel „Korb voll“ ab 5 Positionen oder 20 €; ein Renner, der länger als 7 Tage ausverkauft ist, löst sofort aus und nimmt den Rest mit. Export als Textliste („2x Kartenname, Set-Code“) zum Einfügen in eine Cardmarket-Wunschliste, damit der Einkaufsassistent von Cardmarket die Verkäufer bündelt (Einfügen von Hand, kein Abruf von Cardmarket). Dazu im Steuer-Reiter aus den Belegen je Monat: Zahl der Einkaufsbestellungen, Ø Wert, Porto-Anteil. Der Korb passt zu P7: wenige gewerbliche Verkäufer mit ausgewiesener Umsatzsteuer und breitem Bestand heben zugleich die Belegquote.
- **Aufwand:** klein bis mittel. **Risiko:** Warten auf den vollen Korb verlängert Fehltage; deshalb die Renner-Ausnahme.

### Hebel 2: Inlandsversand als dritter Arm im Kleinpreis-Test (0,99 € unter 10 € Warenwert)

- **Was:** Statt nur 4,99 → 5,99 € zu testen (P6), zusätzlich eine Gruppe mit 0,99 € Versand im Inland für Bestellungen unter 10 €, darüber weiter frei. Der Artikelpreis bleibt bei x,99. Heute zahlt der Inlandskäufer nichts (`rateOrder`: Inland 0).
- **Warum (Rechnung):** Der Aufschlag trifft die Bestellung, nicht die Karte. Er trifft genau die Ein-Karten-Bestellung und belohnt die zweite Karte. Je Bestellung bleiben von 0,99 €: netto 0,83 € minus 11 % Provision (0,11 €) minus Anzeige 9 % auf 92 % der Verkäufe (0,08 €) = 0,64 €. Annahme: 45 bis 50 % der rund 1.780 Inlandsbestellungen liegen unter 10 € (im Kampagnenbericht kommen 42 % der Stücke aus der Klasse 3 bis 6 €), also etwa 850 Bestellungen.
- **Wirkung:** ohne Mengenverlust 850 × 0,64 = 545 €. Mit 10 % Verlust an Kleinbestellungen (DB je Kleinbestellung angenommen 1,20 €): 765 × 0,64 − 85 × 1,20 = 388 €. Mit 25 % Verlust: 153 €. Die Schwelle, ab der es schadet, liegt bei etwa 35 % Verlust. Spanne 150 bis 550 € im Jahr, unsicher. Nebenwirkung, wenn Käufer auf 10 € auffüllen: je Zusatzkarte entfallen 0,45 € Fixgebühr und rund 1 € Porto.
- **LEC:** kein neuer Baustein, nur ein weiterer Arm im Test-Baustein P9 (Gruppe per Los, Vergleich DB je Tag und Artikel je Bestellung). Die Bestellbewertung liest `shippingPaid` schon. LEC kann vor dem Start aus `ShopOrder` den echten Anteil der Inlandsbestellungen unter 10 € ausgeben. Handgriff Chris: ein zweites Versandprofil bei eBay für die Testgruppe.
- **Aufwand:** klein. **Risiko:** mittel. Angebote ohne „kostenloser Versand“ können in der Suche und im Filter schlechter stehen; deshalb nur als Test mit Vergleichsgruppe und Abbruch bei mehr als 25 % Tempoverlust.

### Hebel 3: Differenzbesteuerung für 2028 mit einer Schattenrechnung vorbereiten

> **Überholt am 08.12.2026:** Chris nimmt die Differenzbesteuerung mit zwei Töpfen schon **ab 01.01.2027**. Das Finanzamt hat am 26.11.2026 geantwortet: Yu-Gi-Oh-Karten ohne ausgewiesene USt fallen grundsätzlich unter § 25a. Die Wiedervorlage am 14.06.2027 entfällt. Konzept: `DIFFERENZBESTEUERUNG_KONZEPT_08_12.md`.

- **Was:** 2027 gilt 19 % auf alles, die Wiedervorlage für 2028 steht am 14.06.2027. Bis dahin soll LEC je Quartal beide Zahllasten nebeneinander zeigen, damit die Entscheidung auf echten Zahlen steht und nicht auf der Schätzung vom 24.11.
- **Warum (Rechnung, Mid-Fall 2027):** Umsatzsteuer im Umsatz 26.792 × 19/119 = 4.278 €. Vorsteuer auf Gebühren und Betriebskosten (8.852 × 85 % + 4.991 × 40 %) × 19/119 = 1.520 €. Vorsteuer auf Ware bei 50 % Belegquote: 9.616 × 50 % × 19/119 = 768 €. Zahllast 1.990 €. Mit Differenzbesteuerung (Gesamtdifferenz): (26.792 − 9.616) × 19/119 − 1.520 = 1.222 €. Das entspricht 100 % Belegquote, ohne dass eine einzige Rechnung mit Umsatzsteuer nötig ist.
- **Wirkung:** 770 € im Jahr gegen 50 % Belegquote, 385 € gegen 75 %. Dazu fällt die Regel „privat lohnt nur mit 16 % Abschlag“ weg, der Einkauf wird freier. Wirkt erst ab 2028. Unsicher, weil die Antwort des Finanzamts auf die Nachricht vom 24.11. (Sammelkarten, ausgepackte Displays, Gesamtdifferenz) aussteht.
- **LEC:** im Steuer-Reiter eine Zeile „Zahllast mit Differenzbesteuerung (Schatten)“ je Quartal: 19/119 × (Verkäufe − Wareneinkauf brutto) minus Vorsteuer aus Nicht-Ware-Belegen; daneben die echte Zahllast und die Differenz. Die Daten liegen im Steuer-Reiter schon vor (Belege „Händler“, EÜR-Wareneinkauf).
- **Aufwand:** klein. **Risiko:** gering (nur Anzeige). Offen bleibt, ob Billbee und Lexoffice Rechnungen ohne Steuerausweis mit § 25a-Hinweis können; das ist eine Frage an beide, kein LEC-Bau.

### Hebel 4: Fehltage der Renner in Euro und ein Einkaufsbudget daraus

- **Was:** Die 119 Artikel mit 80 % des DB dürfen nicht leer stehen. Der Morgenbericht (P3) meldet „Renner ausverkauft“; es fehlt die Summe, was Fehltage kosten, und die Antwort, wie viel Geld in mehr Reichweite bei genau diesen Artikeln gehört.
- **Warum (Rechnung):** Marge nach Wareneinkauf und Gebühren 26,5 % auf rund 25.000 € sind etwa 6.600 € Deckungsbeitrag, davon 80 % aus 119 Artikeln: rund 5.300 €. Annahme: Diese Artikel stehen 10 bis 20 % der Tage leer (unbekannt, LEC misst es seit Mitte November). Dann fehlen 590 bis 1.320 € DB; holbar ist etwa die Hälfte, weil ein Teil der Käufer später kauft.
- **Wirkung:** 250 bis 600 € im Jahr, unsicher bis LEC drei Monate Fehltage hat. Kostet gebundenes Geld: ein Monat mehr Reichweite bei den Rennern sind grob 400 bis 800 € zum EK, die aus dem Abverkauf der Ladenhüter (P6) kommen sollen.
- **LEC:** `outOfStock` in `kennzahlen.ts` rechnet je Artikel schon Fehltage und entgangene Stück (`missedUnits`). Neu: Summe über die A-Artikel in Euro DB je Monat auf der Seite „Heute“ und in der Nachbestell-Ansicht, Sortierung nach entgangenem DB, und für A-Artikel eine Ziel-Reichweite von 3 statt der allgemeinen Monate in `reorder.ts` (Einstellung). Passt zu Hebel 1: Renner in größerer Menge je Korb.
- **Aufwand:** klein bis mittel. **Risiko:** Marktwert fällt bei gebunkerter Ware; die Marktwert-Meldung aus P3 deckt das ab. Menge je Artikel deckeln (höchstens 4 Monate).

### Hebel 5: Porto und Verpackung im Forecast als Quote führen

- **Was:** Verpackung und Transport (2026 rund 2.880 €, 10,7 % vom Umsatz) aus den festen Kosten herausnehmen und als eigene Quote am Umsatz führen.
- **Warum (Rechnung):** Heute stehen in Worst, Mid und Best dieselben 4.991 € Betriebskosten bei 24.781 bis 28.650 € Umsatz. Der Best-Fall ist damit um (28.650 − 26.792) × 10,7 % = 199 € zu gut, der Worst-Fall um 215 € zu schlecht. „1 Punkt Wachstum = +73 €“ wird zu etwa +46 € (252 € × rund 18 %). Das ändert Entscheidungen: Ein Punkt Einkaufs- oder Gebührenquote (260 €) wiegt dann so viel wie knapp 6 % Wachstum, nicht 4 %.
- **Wirkung:** kein direkter Euro-Betrag, aber die Zahl, an der das 50.000-€-Ziel und jede Wachstumsmaßnahme gemessen wird, stimmt dann. Ohne die Korrektur wird Wachstum um gut ein Drittel überschätzt.
- **LEC:** `forecast/model.ts`: fünfter Posten „Porto/Verpackung“ als Quote (Startwert 10,7 %, Regler), `baseFix` um den Betrag kürzen; Sensitivitäten und Break-even im Controlling-Dokument neu rechnen.
- **Aufwand:** klein. **Risiko:** gering.

### Hebel 6: Shop-Paket nach dem Abverkauf prüfen

- **Was:** Das Shop-Abo kostet 1.140 € brutto im Jahr, das sind 79,95 € netto im Monat (Top-Shop) und 4,7 % vom Umsatz. Der Basis-Shop kostet 39,95 € mit 400 freien Festpreisangeboten, jedes weitere 0,10 € im Monat (Preise laut eBay-Hilfe, ohne Datum, vor einem Wechsel prüfen).
- **Warum (Rechnung):** Basis kostet 39,95 + (Angebote − 400) × 0,10 €. Bei den heutigen 1.645 Angeboten wären das 164 €, also teurer. Die Schwelle liegt bei 800 Angeboten. Von 1.781 Artikeln mit Bestand wurden 886 nie verkauft und 285 seit über einem Jahr nicht; lebendig sind rund 610. Bei 610 Angeboten: 60,95 € im Monat, Ersparnis 19 € im Monat.
- **Wirkung:** 0 bis 300 € netto im Jahr, nur wenn nach dem Abverkauf im 1. Quartal weniger als 800 Angebote übrig bleiben. Kein eigener Grund zum Auslisten.
- **LEC:** eine Zeile in der Betriebszahlen-Karte: aktive Angebote bei eBay, Kosten Top gegen Basis bei diesem Stand. Sonst Handgriff Chris.
- **Aufwand:** sehr klein. **Risiko:** Der Basis-Shop kann bei Aktionen (Preisnachlass, Mengenrabatt) und bei der Gebührenaktion andere Bedingungen haben; vor einem Wechsel bei eBay nachlesen. Frühestens April 2027 entscheiden.

Quellen zu den Shop-Preisen: [eBay-Hilfe Shop-Pakete](https://www.ebay.de/help/selling/fees-credits-invoices/ebay-shoppakete-und-ihre-vorteile?id=5147), [eBay-Hilfe kostenlose Angebote](https://www.ebay.de/help/selling/listings/listing-tips/free-listings?id=4163).

### Übersicht

| # | Hebel | Wirkung im Jahr | Aufwand | Sicherheit |
|---|---|---|---|---|
| 1 | Einkaufskorb | 300 bis 480 € und 3 bis 4,5 Std. im Monat | klein bis mittel | Porto sicher, Zeit geschätzt |
| 2 | Inlandsversand 0,99 € als Testarm | 150 bis 550 € | klein | unsicher, Test nötig |
| 3 | Schattenrechnung Differenzbesteuerung | 385 bis 770 € ab 2028 | klein | hängt am Finanzamt |
| 4 | Fehltage der Renner in Euro | 250 bis 600 € | klein bis mittel | unsicher bis Messung |
| 5 | Porto als Quote im Forecast | bessere Entscheidungen | klein | sicher |
| 6 | Shop-Paket prüfen | 0 bis 300 € | sehr klein | bedingt |

Zusammen, vorsichtig gerechnet (unteres Ende, ohne Hebel 3 und 6): rund 700 € im Jahr und 3 Stunden im Monat. Oberes Ende mit Differenzbesteuerung ab 2028: rund 2.400 €.

## 3. Was ich bewusst nicht empfehle

- **Zweiter Verkaufskanal (Cardmarket) jetzt:** niedrigere Preise als bei eBay, Bestand müsste von Hand an zwei Stellen gepflegt werden (Billbee führt den Bestand), mehr Vorgänge bei gleicher Zeit. Erst wieder ansehen, wenn die eBay-Gebührenquote dauerhaft über 36,5 % liegt.
- **Sammlungen und Konvolute ankaufen:** billiger je Karte, bringt aber genau die Karten, die schon liegen (50 % nie verkauft). Ohne Differenzbesteuerung kostet Privatware zudem 16 %.
- **Versand mit Sendungsverfolgung für kleinere Bestellungen** (etwa für ein eBay-Siegel oder einen Provisionsrabatt): 2,35 € Einschreiben je Sendung gegen höchstens rund 10 % der Provision (etwa 1 € bei 10 € Warenwert). Die Erstattungsquote liegt bei 0,8 bis 1,3 % (224 bis 309 € im Jahr), das ist billiger als jede Absicherung.
- **Vorsteuer auf den Lagerbestand zum 01.01. nachholen:** scheitert nach meinem Wissen an der Bagatellgrenze je Wirtschaftsgut (§ 44 UStDV, 1.000 € Vorsteuer), Einzelkarten liegen weit darunter. Unbelegt, bei Bedarf beim Finanzamt fragen.
- **Mehr Angebote oder mehr Anzeigen, um die Stückzahl zu heben:** bei 12 bis 18 ct je Euro und 93 % Anzeigenanteil kauft das Umsatz, keinen Gewinn.
- **Feste Kosten weiter drücken:** außer Shop-Abo und Billbee (schon im Plan) ist wenig da; Telefon sinkt ab April ohnehin.
- **Weitere Kennzahlen-Seiten:** jeder Vorschlag oben hängt an einer Entscheidung (bestellen, Versandprofil, Steuerart, Bestellmenge).

## 4. Was von Chris fehlt, um die ersten drei sicherer zu beziffern

1. **Zeit:** Wie viele Stunden in der Woche gehen ins Geschäft, grob geteilt in Einkauf und Einbuchen, Versand, Angebote und Preise, Buchhaltung? Und wie lange dauert ein Wareneingang von der Bestellung bis zum Beleg?
2. **Einkaufsquellen:** Welcher Anteil der Einkaufssumme kommt von Cardmarket privat, Cardmarket gewerblich mit Umsatzsteuer, Händlern mit Differenzbesteuerung, sonstigen? Wie viele der rund 900 Bestellungen enthalten nur eine Karte?
3. **Inlandsversand:** Gab es schon einmal Versandkosten im Inland, und wie hat das Tempo reagiert? Gibt es einen Grund, der dagegen spricht (zum Beispiel Suchplatzierung)?
4. **Finanzamt:** Ist die Antwort auf die Nachricht vom 24.11. da (Sammelkarten und ausgepackte Displays unter § 25a, Gesamtdifferenz)? Und was gab den Ausschlag für 19 % auf alles in 2027?
5. **eBay-Konditionen:** Ist es der Top-Shop im Monatsabo (79,95 € netto), und steht auf der Monatsrechnung ein Rabatt für den Servicestatus?
