# Forecast-Controlling: Kennzahlen, Szenarien und Guard Rails (Stand 02.12.2026)

Angefordert von Chris am 02.12.2026: den Forecast als Controller prüfen, alle relevanten Kennzahlen darlegen und Best, Mid und Worst Case als Leitplanken für die Zukunft festlegen. Berücksichtigt bleiben die zwei bekannten Effekte: **Dezember senkt die Wareneinkaufs-Quote**, und **Dezember bis März senkt die eBay-Gebühren** durch das Angebot.

Basis ist die EÜR aus Lexoffice (Januar bis November 2026 echt), gerechnet mit dem Forecast-Modell (`apps/LEC/src/lib/forecast/`). Alle Beträge in Euro, EÜR-Umsatz (Einnahmen brutto, Kleinunternehmer bis 2026).

## 1. Ausgangslage 2026 (Ist Januar bis November)

| Kennzahl | Wert | Bemerkung |
|---|---:|---|
| EÜR-Umsatz | 23.180,58 € | Vorjahr gleicher Zeitraum +0,2 %, ohne den Ausreißer Januar 2025 etwa +22 % |
| Wareneinkauf (Zeile 27) | 8.726,60 € = **37,6 %** | 2025 gesamt 35,8 % |
| Gebühren und Übrige (Zeile 60) | 8.322,85 € = **35,9 %** | 2025 gesamt 34,0 % |
| Betriebskosten sonst | 4.691,81 € = 426,53 € je Monat | AfA, Miete, Telefon, Verpackung, Beratung, Zinsen |
| Gewinn laut Lexoffice | **1.439,32 €** | positiv |
| Rohertrag (Umsatz minus Wareneinkauf) | 14.454 € = 62,4 % | |
| Marge nach Wareneinkauf und Gebühren | 26,5 % | Deckungsbeitrag-Quote |

**Verzerrungen, die jede Monatszahl betreffen** (siehe FORECAST_KONZEPT_01_12.md): August zu niedrig (Rechnungen zu spät gebucht), November zu hoch (Nachbuchung, auch aus dem August), September mit zwei Wochen Urlaub. Verlässlich sind deshalb nur die Summen über mehrere Monate. Quoten vergleiche ich gegen das Jahresfenster (Dezember 2025 bis jetzt): Wareneinkauf 36,9 %, Gebühren und Übrige 36,7 %.

## 2. Die Kennzahlen, die der Forecast braucht

| Kennzahl | Formel | Wofür |
|---|---|---|
| EÜR-Umsatz | Summe der Betriebseinnahmen (Zeile 23) | Ziel 25.000 € in 2026, Wachstum danach |
| Wachstum | Umsatz Jahr / Vorjahr − 1 | Hauptsteuergröße 2027 |
| Wareneinkauf-Quote | Zeile 27 / Umsatz | größter Kostenblock, Hebel Einkauf |
| Rohertrag | Umsatz − Wareneinkauf | Spanne des Handels |
| Gebühren-Quote | Zeile 60 / Umsatz | eBay, Billbee, Lexware, Konto |
| Marge (Deckungsbeitrag-Quote) | (Umsatz − Wareneinkauf − Gebühren) / Umsatz | Wirkung eines Mehrumsatzes |
| Betriebskosten | Ausgaben ohne Zeile 27 und 60 | fast fix, etwa 427 € je Monat |
| Ergebnis vor Umsatzsteuer | Umsatz − Wareneinkauf − Gebühren − Betriebskosten | = Gewinn laut EÜR vor der Zahllast |
| Umsatzsteuer-Zahllast (ab 2027) | Seit 05.12.: 19/119 × Umsatz + 19 % auf Entnahmen − 19/119 × (Einkauf × 50 % + Gebühren × 85 % + Betriebskosten × 40 %), Anteile mit Rechnung als Regler | Betriebsausgabe, mindert den Gewinn |
| Ergebnis nach Umsatzsteuer | Ergebnis − Zahllast | relevanter Gewinn für die Totalgewinnprognose |
| Break-even-Umsatz | Betriebskosten / Marge | Umsatz, ab dem das Jahr nicht mehr im Minus ist |
| Sicherheitsabstand | 1 − Break-even / Umsatz | Puffer gegen Umsatzeinbruch |
| Dezember-Mindestumsatz 2026 | 25.000 − 23.180,58 = **1.819,42 €** | Grenze für den Wechsel in die Regelbesteuerung 2027 |

## 3. Annahmen je Fall

| Parameter | Worst | Mid | Best | Beleg |
|---|---:|---:|---:|---|
| Dezember 2026 Umsatz | 1.600 € | 2.000 € | 2.400 € | Dezember 2025: 1.634 € |
| Dezember Wareneinkauf-Quote | 26 % | 20 % | 18 % | Dezember 2025: 26 %, Dezember senkt die Quote (Chris) |
| Dezember Gebühren-Quote (vor Aktion) | 34 % | 30 % | 28 % | Aktion 175 € zusätzlich |
| Wachstum 2027 | 0 % | 6,4 % | 12 % | Lauf letzte 6 Monate +2 % (ohne November) bis +8 % (mit dem aufgeblähten November), ohne Ausreißer Januar +22 % |
| Wareneinkauf-Quote 2027 (Eingabe) | 38 % | 37 % | 36 % | 2026 bis jetzt 37,6 %, Jahresfenster 36,9 % |
| Einkaufsvorsatz −3 % relativ | aus | an | an | Effektiv 35,9 % im Mid, 34,9 % im Best |
| Gebühren-Quote 2027 (Eingabe) | 36 % | 35 % | 34 % | 2026 bis jetzt 35,9 %, Jahresfenster 36,7 % |
| eBay-Angebot Dezember bis März | 175 € je Monat | 175 € | 175 € | feststehend, als Abzug bei Zeile 60 |
| Telefon ab April 2027 | −33 € je Monat | −33 € | −33 € | 44,99 € auf 11,99 €, feststehend |
| Betriebskosten-Aufschlag je Jahr | 80 € | 80 € | 80 € | Nebenkosten der Geschäftsräume (16 % der Hauskosten), aus Chris' Haushaltsplanung 06.12.2026 (Strom teurer, Gas ohne Bonus, keine Nachzahlungen mehr); vorher Platzhalter 170 € |

## 4. Ergebnis der drei Fälle

| | Worst | Mid | Best |
|---|---:|---:|---:|
| **2026** Umsatz | 24.781 € | 25.181 € | 25.581 € |
| 2026 Ergebnis (Gewinn, Kleinunternehmer) | 1.857 € | 2.217 € | 2.513 € |
| 2026 Ziel 25.000 € erreicht? | **nein** (−219 €) | ja | ja |
| **2027** Umsatz | 24.781 € | 26.792 € | 28.650 € |
| Wareneinkauf (Quote effektiv) | 9.417 € (38,0 %) | 9.616 € (35,9 %) | 10.005 € (34,9 %) |
| Gebühren und Übrige (Quote effektiv) | 8.396 € (33,9 %) | 8.852 € (33,0 %) | 9.216 € (32,2 %) |
| Betriebskosten | 4.991 € | 4.991 € | 4.991 € |
| Rohertrag | 15.364 € (62,0 %) | 17.176 € (64,1 %) | 18.646 € (65,1 %) |
| Marge nach Wareneinkauf und Gebühren | 28,1 % | 31,1 % | 32,9 % |
| **Ergebnis vor Umsatzsteuer** | **1.977 €** | **3.333 €** | **4.438 €** |
| Umsatzsteuer-Zahllast (Modell) | 1.065 € | 1.166 € | 1.263 € |
| **Ergebnis nach Umsatzsteuer** | **912 €** | **2.167 €** | **3.175 €** |
| Break-even-Umsatz (vor Umsatzsteuer) | 17.751 € | 16.065 € | 15.166 € |
| Sicherheitsabstand | 28 % | 40 % | 47 % |

Die effektiven Quoten sind niedriger als die Eingaben, weil die eBay-Aktion (525 € in vier Monaten, Dezember bis März) die Gebühren senkt und der Einkaufsvorsatz −3 % auf den Wareneinkauf wirkt.

**Aussage:** In allen drei Fällen bleibt das Ergebnis positiv, auch nach Umsatzsteuer. Das ist die Grundlage für die Totalgewinnprognose (relevant ist der Gewinn vor Einkommensteuer, nach Umsatzsteuer). Realistisch (Mid) sind **26.800 € Umsatz und rund 2.200 € Gewinn nach Umsatzsteuer**. Die 27.500 € aus dem Plan sind erreichbar, liegen aber zwischen Mid und Best.

### Dezember bis März (Effekte Wareneinkauf und Angebot)

Mid-Fall, erwartete Gebühren-Quote (Zeile 60) in den Angebotsmonaten: Dezember 21 %, Januar 23 %, Februar 25 %, März 26 %, danach 35 %. Mid-Fall Wareneinkauf-Quote im Dezember 20 % statt 37 %.

- **Dezember** trägt etwa 750 € Ergebnis (Mid) und senkt die Jahresquote Wareneinkauf von 37,6 % (Januar bis November) auf 36,2 %.
- **Januar bis März** sparen durch das Angebot je 175 € Gebühren. Ohne das Angebot lägen sie im Mid-Fall bei 35 %.
- **Nach März** gilt wieder die volle Quote. Das ist das Risiko: Wer die Quote aus den Angebotsmonaten hochrechnet, plant zu gut. Quoten für Planung und Ampel immer **ohne Angebotsmonate** lesen.

## 5. Sensitivitäten (Mid-Fall 2027, je Änderung)

| Änderung | Wirkung auf das Ergebnis |
|---|---:|
| Wareneinkauf-Quote +1 Prozentpunkt | −260 € |
| Gebühren-Quote +1 Prozentpunkt | −268 € |
| Wachstum +1 Prozentpunkt (= +252 € Umsatz) | +73 € (Grenzmarge etwa 29 % nach Umsatzsteuer) |
| Betriebskosten +100 € | −100 € |
| Einkaufsvorsatz −3 % relativ (etwa −1,1 Prozentpunkte) | +290 € |

Die **Quoten sind die größten Hebel**: ein Punkt bei Wareneinkauf oder Gebühren wiegt so viel wie vier Prozent Wachstum. Deshalb hängen die Guard Rails vor allem an den Quoten.

## 6. Guard Rails (Ampel)

Gemessen auf **rollierend drei Monate** und **Jahr bis jetzt**, nie auf einen Einzelmonat (Verschiebungen durch späte Rechnungen). Gelb heißt prüfen, Rot heißt Gegenmaßnahme beschließen.

| Kennzahl | Grün | Gelb | Rot |
|---|---|---|---|
| Umsatz, rollierend 3 Monate gegen Plan (Mid) | ≥ 95 % | 85 bis 95 % | < 85 % |
| Umsatz Jahr gegen Worst-Case | über Mid | zwischen Worst und Mid | unter Worst (24.800 €) |
| Wareneinkauf-Quote | ≤ 36 % | 36 bis 38 % | > 38 % |
| Gebühren-Quote (ohne Angebotsmonate) | ≤ 35 % | 35 bis 36,5 % | > 36,5 % |
| Gebühren-Quote in den Angebotsmonaten Dezember bis März | ≤ 26 % | 26 bis 30 % | > 30 % (Angebot wirkt nicht) |
| Marge nach Wareneinkauf und Gebühren | ≥ 31 % | 28 bis 31 % | < 28 % |
| Betriebskosten je Monat (Ø) | ≤ 420 € | 420 bis 480 € | > 480 € |
| Break-even-Sicherheitsabstand | ≥ 35 % | 25 bis 35 % | < 25 % |
| Ergebnis nach Umsatzsteuer, Jahr hochgerechnet | ≥ 2.100 € | 900 bis 2.100 € | < 900 € |

**Gegenmaßnahmen bei Gelb oder Rot** (Reihenfolge nach Wirkung): 1. Einkaufspreise und Einkaufsquellen prüfen (Wareneinkauf-Quote). 2. Preise anheben, je 1 % Preis etwa +250 € Umsatz ohne Mehrkosten. 3. Artikel mit hohen eBay-Gebühren und niedriger Marge auslisten oder auf Cardmarket verlagern. 4. Fixkosten durchgehen (Abos, Verpackung). 5. Bei Rot zwei Monate in Folge das Szenario neu bewerten (Mid anpassen).

**Sonderprüfung Dezember 2026:** Mindestumsatz **1.819 €**, sonst bleibt 2026 unter 25.000 € und 2027 würde weiterhin als Kleinunternehmer laufen. Der Worst-Case (1.600 €) verfehlt das.

## 7. Prüfergebnis des Modells (Controller-Befunde)

1. **Stand 08.12.2026: Differenzbesteuerung mit zwei Töpfen ab 2027 (`DIFFERENZBESTEUERUNG_KONZEPT_08_12.md`); das Modell rechnet noch mit 19 % auf alles und überschätzt die Zahllast um etwa 770 € im Jahr, bis es umgebaut ist.** Vorher, Stand 05.12.2026: Regelbesteuerung mit 19 % auf alles (Chris), keine Differenzbesteuerung. Die Zahllast steht jetzt ausdrücklich im Modell (siehe Tabelle oben) und liegt 2027 bei etwa 7,4 % vom Umsatz (rund 2.000 € statt 1.170 €; Rücklage etwa 165 € je Monat). Der folgende Absatz ist der alte Stand. **Umsatzsteuer-Zahllast ist eine Näherung.** 6,5 % von (Umsatz − Gebühren) ist kalibriert an etwa 1.000 € je Jahr aus der Berechnung in `WECHSEL_REGELBESTEUERUNG_CHECKLISTE.md`. Sachlich richtig wäre bei Differenzbesteuerung 19/119 × (Verkauf − Einkauf) minus Vorsteuer auf Betriebskosten. Die Spanne 0,9 bis 1,5 Tsd. € je Jahr ist mit dem Steuerberater zu klären (offene Fragen dort: Sammelkarten unter § 25a, negative Differenz, Versandanteil, Lexoffice und Billbee). Jede Abweichung von 300 € verschiebt das Ergebnis nach Umsatzsteuer um 300 €.
2. **Betriebskosten sind gleichmäßig verteilt**, real aber klumpig (Raumkosten bisher im Januar, April und Juli gebucht, im Oktober nichts). Im Dezember wird eine Quartalszahlung von 300 bis 400 € erwartet, im Modell steht nur der Monatsdurchschnitt; der Dezember ist damit um etwa 200 bis 300 € zu gut. Jahressumme stimmt, der einzelne Monat nicht.
3. **Das Wachstum 2026 ist nicht übertragbar.** Der Januar 2025 (5.110 €) verfälscht den Jahresvergleich, ohne ihn sind es +22 %. Die Laufrate der letzten 6 Monate liegt bei +2 % (Ø 2.173 € je Monat, Stand vor der November-Korrektur) bis +8 % (Ø 2.272 € mit dem aufgeblähten November, der Nachbuchungen aus früheren Monaten trägt). Mid 6,4 % liegt in dieser Spanne.
4. **Quoten-Benchmarks** laufen jetzt auf das Jahresfenster (zwölf Monate), nicht mehr auf die letzten sechs Monate.
5. **Zeile 60 enthält 29,63 € weniger als Lexoffice** (ein Monat von Januar bis September, ein Lexware-Beleg). Auswirkung 2026: Gewinn laut Forecast 29,63 € zu hoch.
6. **Keine Liquiditäts- und Lagerdaten** im Forecast. Ein vollständiges Controlling bräuchte zusätzlich den Kontostand und den Lagerbestand zu Einkaufspreisen, vor allem für die Umsatzsteuer-Vorauszahlungen ab 2027 (Rücklage monatlich etwa 100 €).

## 8. Fortschreibung

- Monatlich nach dem Lexoffice-Abschluss: Monatswerte eintragen, die Ampel in Abschnitt 6 prüfen, Mid-Szenario nur nach zwei Monaten Rot anpassen.
- Der eBay-Traffic-Bericht wird monatlich zum 29. neu eingelesen (Erinnerung eingerichtet).
- Vor dem 31.12.2026 die Dezember-Entscheidung zur Regelbesteuerung (Mindestumsatz, Preisanhebung 3 bis 4 %) mit dem Steuerberater abstimmen.

## 9. Mid-Fall ist im Forecast eingestellt (Chris, 02.12.)

Die Vorgaben und das Szenario „Mid“ (vorher „Plan“) tragen jetzt: Dezember-Umsatz 2.000 €, Dezember Wareneinkauf 20 % und Gebühren 30 %, Wachstum 2027 6,4 %, Wareneinkauf-Quote 37 %, Gebühren-Quote 35 %. Die Szenario-Knöpfe heißen „Worst“, „Mid“ und „Best“ und setzen die Werte aus Abschnitt 3. Der Einkaufsvorsatz −3 %, die eBay-Aktion und das Telefon bleiben eigene Anpassungen und sind in allen Fällen an (im Worst-Fall des Dokuments war der Einkaufsvorsatz aus; im Knopf „Worst“ bleibt er an).

Ins gespeicherte Szenario wird der Mid-Fall einmalig übernommen, aber nur, solange dort noch Wareneinkauf 36 % und Gebühren 34 % für 2027 stehen (`stelleMidFallEin` in `store.ts`). Von Hand geänderte Quoten, Glättung und Monatsfaktoren bleiben unangetastet; steht etwas anderes, wählt man „Mid“ per Knopf. 2028 bleibt unverändert.

## 10. Nachtrag 05.12.: Porto als Quote

Porto und Verpackung (Deutsche Post, Versandtaschen, Toploader, Einschreiben) standen im Modell bisher in den festen Betriebskosten. Sie fallen aber je Sendung an. Neue Stellschraube `qPV` = Porto und Verpackung in % vom Umsatz, Voreinstellung 11,5 (Stand 05.12. nach Prüfung der Basis, Herleitung unten; der erste Wert war 10,7). In Forecast-Monaten gilt: Betriebskosten = Fixanteil (+ Nebenkosten-Aufschlag) + `qPV` × Umsatz des Monats. Der Fixanteil ist der Schnitt der Ist-Monate 2026 von (Betriebskosten − `qPV` × Umsatz), nie negativ (mit den Vorgaben 184 € statt 427 € je Monat, vorher mit 10,7 % 201 €). Ist-Monate bleiben die echte EÜR. Das Budget rechnet je Monat Fixanteil + `qPV` × Budget-Umsatz.

Vorsteuer: `vstR` (40 %) bleibt der Anteil mit Vorsteuer an allen Betriebskosten, Porto eingeschlossen. So wurden die 40 % geeicht (Briefporto ist umsatzsteuerfrei und steckt im porto-freien Rest); eine eigene Porto-Quote würde den freien Anteil doppelt abziehen.

Nachgerechnet im Mid-Fall (Vorgaben, Einkaufsvorsatz und Telefon an), 2027 bei einem Umsatz von 26.792 € (Stand erste Fassung mit 10,7 %; die Zahlen mit 11,5 % stehen im Nachtrag unten):

| | vorher (fest) | nachher (Quote) |
|---|---|---|
| Betriebskosten 2027 | 4.991 € | 5.152 € |
| Ergebnis vor USt 2027 | 3.333 € | 3.172 € |
| Zahllast 2027 | 1.990 € | 1.980 € |
| Ergebnis nach USt 2027 | 1.343 € | 1.192 € |
| Ergebnis je +1 Punkt Wachstum 2027 (+252 € Umsatz) | +73 € (Grenzmarge 29,1 %) | +46 € (Grenzmarge 18,4 %) |
| Ergebnis nach USt je +1 Punkt Wachstum | +52 € (20,6 %) | +27 € (10,7 %) |

Mehr Umsatz lohnt also deutlich weniger als bisher gezeigt: Ein Punkt Wachstum bringt nach Umsatzsteuer etwa 27 € statt 52 €. Die Zahllast bleibt fast gleich (−10 €, etwas mehr Vorsteuer auf die höheren Betriebskosten). Worst- und Best-Fall liegen dadurch enger beieinander.

### Nachtrag 05.12. (Prüfung): Basis der Porto-Quote und Rechenkorrekturen

**Basis von `qPV`.** Das Modell wendet `qPV` auf den EÜR-Umsatz an (Betriebseinnahmen, Zuflussprinzip). Die 10,7 % aus BETRIEBSZAHLEN sind aber 2.880 € geteilt durch den **eBay-Festpreis-Umsatz** des Jahres 2026 hochgerechnet (23.448,70 € × 365/318 ≈ 26.915 €). Auf EÜR-Basis ergibt dieselbe Herleitung:

| Jahr | Verpackung + Versand | EÜR-Umsatz | Quote auf EÜR-Basis |
|---|---:|---:|---:|
| 2025 | 2.870,60 € | 24.181,19 € | 11,9 % |
| 2026 bis Oktober | 2.474,48 € | 20.282,04 € | 12,2 % |
| 2026 hochgerechnet | ca. 2.880 € | ca. 25.181 € (Jan bis Nov Ist 23.180,58 € + Dezember 2.000 €) | 11,4 % |

Die Vorgabe steht deshalb auf **11,5 %** (11,4 % gerundet auf die Reglerstufe von 0,5 Punkten). Wer gegen den eBay-Umsatz rechnet, nimmt weiter 10,7 %; im Modell gilt die EÜR-Basis. Wirkung: Fixanteil 184 € statt 201 € je Monat, Ergebnis 2027 3.160 € statt 3.172 € (das Niveau bleibt fast gleich, weil der Fixanteil mitkalibriert wird), Grenzmarge des Umsatzes 17,6 % statt 18,4 %, Ergebnis nach USt je +1 Punkt Wachstum +25 € statt +27 €. In einer vorhandenen Datenbank wird ein noch unveränderter Wert 10,7 einmalig auf 11,5 gesetzt (`SETTING_KORREKTUREN`, Version 2); ein von Hand geänderter Wert bleibt stehen.

**Stand der Rechnung nach der Prüfung (Mid-Fall, Einkaufsvorsatz und Telefon an):** Umsatz 2027 26.792 €, Betriebskosten 5.164 €, Ergebnis vor USt 3.160 €, Zahllast 1.979 €, Ergebnis nach USt 1.181 €; Umsatz 2026 25.181 €, Ergebnis 2026 1.998 €.

**Rechenkorrekturen:**
- **F1** Wareneinkauf und Gebühren folgen dem angepassten Umsatz über die Quoten (vorher nur Porto). Urlaub Dezember (−45 %): Einkauf 220 € statt 400 €, Gebühren 155 € statt 425 €. Aktion Sommer (+15 %): Grenzmarge etwa 16 bis 18 % statt 89 %. „Preise +3 %“ rechnet wie Mehrumsatz (Einkauf und Gebühren wachsen mit); eine reine Preisänderung ohne Mehreinkauf bildet das Modell nicht ab.
- **F2** Der laufende vorläufige Monat wird nicht mehr mit Tage-Faktor hochgerechnet. Er besteht aus dem Ist bis heute plus dem Plan für den Rest des Monats (Anteil = Tag ÷ Tage, Berliner Zeit), für alle vier Posten; er zählt nicht als volles Ist. Am 05.12. mit Ist-Umsatz 400 € ergibt das 400 € + 26/31 × 2.000 € = 2.077 € statt 2.480 €.
- **F6** Korrekturen der Startdaten werden versioniert (`forecast.seedVersion`) und nur eingespielt, wenn der gespeicherte Wert noch der alte Seed-Wert ist: November 2026 Zeile 60 von 1.427,31 € (oder 1.534,41 €) auf 1.659,57 €.
- **F7** Das Budget-Muster dämpft Ausreißer nach oben: jeder Monat über dem 1,5-Fachen des Medians (2025: 1.804 €, Grenze 2.706 €) wird gekappt, danach auf das Ziel skaliert. Der Januar 2025 (5.110 €) trug Auszahlungen aus dem Dezember 2024; das Januar-Budget 2026 sinkt von 5.283 € auf etwa 3.100 €.
- **F8** Die eBay-Aktion mindert die Gebühren im Dezember 2026 nur, wenn sie in den Einstellungen an ist und nicht vor Dezember endet (`aktionDez26`).
- **Ist-Monate je Jahr:** Das Modell liest Ist-Monate auch für 2027 und 2028; sie ersetzen dort den Plan, die übrigen Monate rechnen weiter aus dem Vorjahresmuster. Die Beträge werden wie in der EÜR brutto eingetragen, die Umsatzsteuer-Zahllast der Ist-Monate rechnet mit denselben Anteilen wie der Plan.
- **Bezeichnung:** Im Forecast heißt die Kennzahl „Marge nach Einkauf und Gebühren“ (Umsatz − Zeile 27 − Zeile 60) und nicht mehr „DB II“. Der DB II in Dashboard und Bestellungen ist eine andere Größe (Porto abgezogen, Billbee/Lexware/Konto nicht).
