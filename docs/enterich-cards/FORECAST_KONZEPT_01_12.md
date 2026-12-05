# LEC Forecast: Konzept und Mockup (01.12.2026)

Mockup (klickbar, rechnet live): `mockups/forecast-01-12.html`. Aufnahmen: `abgleich-01-12/forecast-1920.png`, `forecast-2560.png`, `forecast-2027.png`, `forecast-mobil.png`. Daten: `daten/euer-2025-2026.json`.

**Gebaut (01.12.2026, Chris: „bau das erstmal soweit“):** Reiter `/forecast`, Rechenmodell `src/lib/forecast/model.ts`, Warnungen `warnings.ts`, Speicher `store.ts` (Tabellen `EuerMonat`, `ForecastSzenario`), Schnittstellen `/api/forecast/szenario|budget|euer`. Das Budget kommt **nicht** aus dem Pandabudget (Chris: LEC-EÜR und Pandabudget sind verschiedene Dinge), sondern ist ein Vorschlag (Ziel nach Vorjahresmuster) oder der festgeschriebene Forecast. EÜR-Monate lassen sich auf der Seite von Hand eintragen; Import des Lexoffice-Exports und Schnittstelle folgen. Aufnahmen aus der App: `abgleich-01-12/app-forecast-*.png`.

## Ziel (Chris, 01.12.)
Chris ist das Management: ein Dashboard, das Ist, Forecast (FC), Vorjahr (PY) und Budget zeigt, Stellschrauben zum Drehen hat, Werte per Anpassung absolut oder in Prozent verschiebt (der FC rechnet sich automatisch neu) und warnt, wenn das Ist vom FC oder vom PY abweicht.

**Maßstab ist immer der EÜR-Umsatz** (Betriebseinnahmen, Zeile 12, Lexoffice). Ziele: 2026 etwas über 25.000 €, 2027 27.500 €, 2028 30.000 €, also 5 bis 10 % Wachstum je Jahr.

## Wo: Reiter „Forecast“
Neuer Hauptreiter `/forecast` in der Navigation (Sidebar und Handy-Leiste), zwischen „Finanzen“ und „Einstellungen“. Alles im bestehenden LEC-Stil (Tokens aus `design-reference.html`).

## Aufbau der Seite
1. **Kennzahlen** (Jahr wählbar 2026/2027/2028): Umsatz, Ergebnis vor Umsatzsteuer, Marge (Umsatz − Wareneinkauf − Gebühren), Wareneinkauf-Quote, Ergebnis nach Umsatzsteuer, je mit Abweichung zu PY und Budget.
2. **Monatsverlauf** (Umsatz, Ergebnis, Marge, Waren-Quote): Ist als Balken, FC schraffiert, PY und Budget als Linie.
3. **Warnungen** (Ist gegen FC, Budget und PY), jede mit Zahlen und „Abgeglichen“.
4. **Stellschrauben**: Schieberegler für Dezember-Umsatz, Wachstum je Jahr, Wareneinkauf-Quote, Gebühren-Quote, Nebenkosten-Aufschlag, eBay-Aktion, Umsatzsteuer-Quote.
5. **Anpassungen (Adjustments)**: Zeilen mit Treiber (Umsatz, Wareneinkauf, Gebühren/Übrige, Fixkosten), Art (absolut je Monat oder Prozent), Wert, Zeitraum, Notiz, an/aus. Ist-Monate sind gesperrt. Darunter die Wirkung auf Umsatz und Ergebnis je Jahr.
6. **Monatstabelle** mit Δ Vorjahr, Δ Budget, Hinweisen zu Einmaleffekten.
7. **Ziele** (editierbar, mit nötigem Wachstum) und **Datenquellen und Qualität**.

## Rechenmodell (je Monat, nur FC-Monate)
- Umsatz: Vorjahresumsatz des Jahres × Saison-Anteil des Monats × (1 + Wachstum). Dezember 2026 ist ein eigener Eingabewert.
- Wareneinkauf = Umsatz × Quote, Gebühren/Übrige (Z60) = Umsatz × Quote, Betriebskosten = Fixkosten je Monat (Ø 2026 ohne Gebühren ca. 427 €) + Nebenkosten-Aufschlag − eBay-Aktion.
- Umsatzsteuer ab 2027: (Umsatz − Gebühren) × Quote (6,5 % 2027, 6,7 % 2028, nach Chris' Plan), Rücklage monatlich.
- Anpassung: erst Treiberwert, dann Anpassungen der Reihe nach (Prozent multipliziert, absolut addiert). Der Saison-Anteil für Folgejahre wird ohne Einmaleffekte gebildet.
- Ergebnis = Umsatz − Wareneinkauf − Gebühren/Übrige − Betriebskosten (EBT vor Umsatzsteuer).

## Warnregeln (Stufen rot, gelb, blau, grün)
| Regel | Auslöser |
|---|---|
| Monate im Minus | ab 3 Ist-Monate im Minus gelb, Ziel: jeder Monat im Plus |
| Wareneinkauf-Quote | letzte 3 Ist-Monate über Budget + 5 Punkte: gelb |
| Umsatz Ist gegen Budget und PY | unter Budget −2 % gelb, −5 % rot |
| 25.000-€-Schwelle 2026 | unter Ziel rot, unter 500 € Luft gelb (Regelbesteuerung ab 2027 ist gewollt) |
| Forecast gegen Ziel 2027/2028 | unter 98 % des Ziels gelb |
| Wareneinkauf-Quote Jahr gegen PY | über PY + 1 Punkt gelb |
| Einmaleffekte | blau: PY-Abschreibung November, Nebenkosten Q4 im Dezember, Display |
| Datenqualität | gelb: Nebenkosten Q4 noch nicht gebucht, Lücke EÜR zu eBay-Tabelle (Privatverkäufe 927, Rechnungen 548, Erstattungen ca. 250, Verschiebung ca. 300; Stand 23.11., siehe `STEUER_UND_UMSATZGRENZE.md`), vorläufige Monate |

## Einmaleffekte (wichtig für den Vorjahresvergleich)
2025: November mit 1.166,87 € Abschreibung, Nebenkosten Q4 komplett im Dezember. 2026: Nebenkosten und Miete im Januar, April und Juli gebucht, Display im Oktober (Erstattung im November). Monatliche Betriebskosten gegen 2025 nur bereinigt vergleichen; die Seite markiert solche Monate.

## Daten und Lexoffice
- **Phase 1:** EÜR-Export aus Lexoffice (Seite EÜR, „Herunterladen“) in LEC hochladen, wie bei der Traffic-CSV. Pro Monat eine Zeile je EÜR-Zeile, in einer neuen Tabelle (Jahr, Monat, Zeile, Betrag, Quelle, Stand).
- **Phase 2:** Lexoffice-Schnittstelle (Lexware Public API, REST, API-Schlüssel, laut Lexware nur im XL-Tarif, prüfen). Sie liefert Belege, Rechnungen und Kontakte; eine fertige EÜR-Auswertung ist nicht dokumentiert, die Zuordnung Beleg-Kategorie zu EÜR-Zeile müsste LEC selbst machen und gegen den EÜR-Export prüfen.
- Budget: „Als Budget festschreiben“ speichert den aktuellen FC als eingefrorene Version; die Ist-Monate werden danach dagegen verglichen.
- Anpassungen und Stellschrauben werden je Szenario gespeichert (Name, Datum), Standard „Basis“.

## Phasen
1. Mockup abnehmen (Chris).
2. Bau: Tabelle, Import des EÜR-Exports, Rechenmodul mit Tests (reine Funktionen, wie im Mockup), Seite `/forecast`, Navigation.
3. Abgleich mit dem Mockup (Bildpaare), Stichproben 1920, 2560, Handy.
4. Lexoffice-Schnittstelle, wenn Tarif und Aufwand passen.

## Offene Fragen
- Echte Einnahmen Januar bis November 2026 (kommen von Chris am 02.12.): ersetzen den vorläufigen November.
- EÜR Dezember 2025 echt (bisher abgeleitet).
- Ist das Budget 2026 aus dem Mockup (Ziel 25.000 verteilt nach Vorjahr, Waren 38 %, Gebühren 34 %) so gewollt, oder gibt es ein eigenes Budget aus dem Pandabudget?
- Reihenfolge im Menü: nach „Finanzen“ gewünscht?

## Wie die EÜR-Zahlen in Lexoffice entstehen (Chris, 02.12.)

Chris bucht in Lexoffice **nur die eBay-Auszahlungen gegen die Rechnungen, die er selbst erstellt hat**. Die Rechnungen tragen den vollen Verkaufsbetrag, deshalb kommt dort ein hoher Umsatz heraus. Der Betrag der Rechnungen minus die Auszahlung ergibt den „eBay-Rechnungsbetrag“, den Lexoffice in Zeile 60 als Ausgabe führt. Die Buchungstexte `P.<Nummer>` sind die eBay-Auszahlungs-IDs.

Daraus folgt:

- **Einnahmen = Auszahlung + dieser Differenzbetrag.** Nachgerechnet Oktober 2026: 1.385,95 + 733,08 = 2.119,03 (gebucht 2.123,73). November 2026: 1.575,90 + 1.322,64 = 2.898,54 (gebucht genau so).
- **Der Differenzbetrag ist kein echter eBay-Kostenbeleg**, sondern der Unterschied zwischen den Rechnungen und der Auszahlung. Er enthält neben den Gebühren auch Zeitversatz (Rechnung und Auszahlung in verschiedenen Monaten), Rückerstattungen, Stornos und alles, was nicht zu den Rechnungen einer Auszahlung passt.
- **Einnahmen und Zeile 60 steigen und fallen gemeinsam.** Ein zu hoher Differenzbetrag bläht beide Seiten um denselben Betrag auf, das Ergebnis bleibt gleich. Verzerrt werden nur der Umsatz und die Gebührenquote.
- **Prüfstein ist der eBay-Bericht des Monats.** November 2026: eBay-Kosten 635,00 € (Einnahmenbericht) bzw. 729,24 € inkl. Versand (Umsatzbericht), in Lexoffice stehen 1.322,64 €. Die Buchung vom 27.11. über 663,00 € (Beleg 2026-11 4) ist doppelt so groß wie die üblichen und noch ungeklärt: nachsehen, welche Rechnungen mit dieser Auszahlung (P.7864431325) verrechnet wurden.
- Die Gebührenquote von 34 % (2025 und 2026) ist plausibel: eBay-eigene Quote etwa 30 % plus rund 4 % feste Kosten (Billbee, Lexware, Konto).

### Auflösung November 2026 (Chris, 02.12.)

Die Differenz von rund 593 € im November (Einnahmen und Zeile 60 je höher als mein vorläufiger Wert) sind die **nachgebuchten Rechnungen** (ca. 5xx €, geschätzt waren 548 € für 27 Bestellungen). Sie sind schon im November gelandet, nicht erst im Dezember. Umsatz und Gebühren sind dadurch beide höher, das Ergebnis bleibt gleich.

Folgen im Forecast:

- November 2026 trägt jetzt die Lexoffice-Zahlen: Umsatz 2.898,54 €, Zeile 60 1.427,31 €. Wareneinkauf (664,63 €) und Betriebskosten (271,64 €) bleiben vorläufig, bis die echten Zahlen da sind. Der Wareneinkauf passt dadurch noch nicht zum höheren Umsatz (Quote 22,9 % im November), die Benchmarks zur Wareneinkauf-Quote sind bis dahin verzerrt.
- Die Dezember-Anpassung „Nachbuchung 27 Rechnungen“ (+548 € Umsatz und Gebühren) ist ausgeschaltet, sonst würde sie doppelt zählen. Das passiert einmalig beim ersten Laden (`korrigiereNovember` in `store.ts`), nur wenn der vorläufige November noch unverändert ist; von Hand geänderte Monate und Anpassungen bleiben unangetastet.
- 2026 liegt damit bei 23.180,58 € (Januar bis November) plus Dezember 2.000 € = 25.180,58 € Umsatz.

### Monatsverschiebung August → November (Chris, 02.12.)

Die Auszahlung P.7864431325 vom 27.11.2026 hat 51 Zuordnungen, darunter viele Rechnungen mit Bestelldatum im **August** (Beispiel: Rechnung 2026-3374, Bestelldatum 21.08., Rechnungsdatum 23.11.). Sie wurden erst im November erstellt und gegen die Auszahlung gebucht. Deshalb steht dort im November zu viel Umsatz und Gebühr, und im **August fehlen Umsatz und Gebühren zum Teil**.

- August 2026 laut Lexoffice: Einnahmen 2.337,77 €, Zeile 60 781,62 €. eBay selbst weist für August „Betrag inkl. Kosten“ 2.694,56 € und Kosten 765,79 € aus (Einnahmen-Lücke rund 357 €).
- Das ist eine **Verschiebung zwischen Monaten**, die Jahressumme 2026 bleibt gleich. Die Monatswerte August (zu niedrig) und November (zu hoch) sind für das Monatsmuster 2027/2028 mit Vorsicht zu lesen.
- **Telefon steht in EÜR-Zeile 43** (Telekommunikation), im August 44,99 €, nicht in Zeile 60. Eine Telefon-Ersparnis 2027 gehört deshalb zu den Betriebskosten.

### Telefon ab April 2027 (Chris, 02.12.)

Das Telefon kostet ab April 2027 nur noch **11,99 €** statt 44,99 € je Monat (Zeile 43, Betriebskosten). Im Forecast als Anpassung „Telefon günstiger“ (Fixkosten −33 € je Monat von 2027-04 bis 2028-12): Ersparnis 297 € in 2027, 396 € in 2028. Die Anpassung wird einmalig ins gespeicherte Szenario übernommen (zusammen mit der November-Korrektur) und lässt sich in den Schnell-Anpassungen ausschalten.

### Benchmark-Fenster: zwölf statt sechs Monate (Chris, 02.12.)

Die „letzten 6 Monate“ (Juni bis November) sind verzerrt: Im August fehlen Umsatz und Gebühren (Rechnungen zu spät gebucht), der November trägt sie nach, und der September hat Urlaub. Für die Quoten (Wareneinkauf, Gebühren und Übrige) gilt deshalb jetzt ein Jahresfenster **Dezember 2025 bis jetzt („letzte 12 Monate“)**; die Einschätzung (vorsichtig, machbar, ambitioniert) vergleicht mit dem Mittel aus „2026 bis jetzt“ und diesem Fenster. Stand 02.12.: Wareneinkauf 37,6 % (2026 bis jetzt) und 36,9 % (12 Monate), Gebühren und Übrige 35,8 % und 36,7 %. Der Wachstums-Lauf der letzten 6 Monate und der Ø-Monat bleiben vorerst bei 6 Monaten, sind aber aus demselben Grund mit Vorsicht zu lesen.
