# Forecast v2: schnell, mit dem Daumen, Jahr → Quartal → Monat (01.12.2026)

Anlass (Chris, 01.12.): „Ich will, dass es wirklich eingängig ist, dass er mit ein paar Klicks erledigt ist, dass ich das vielleicht sogar vom Handy aus machen kann und dann relativ schnell sehen kann, wie sich die Werte ändern, dass man eine Jahresübersicht hat, die man auf Quartale und Monate ausklappen kann. […] Es muss komfortabel zu handhaben sein, weil man es sonst nicht benutzt.“

Mockup (klickbar): `mockups/forecast-v2-01-12.html`. Aufnahmen: `abgleich-01-12/forecast-v2-mobil-2.png`, `forecast-v2-mobil-3.png`, `forecast-v2-1920.png`. Der gebaute Reiter (#1835) ist die technische Grundlage, v2 ändert nur die Bedienung.

## Was gängige Werkzeuge und Fachquellen tun
- **Wenige Treiber statt vieler Regler.** Treiberbasierte Forecasts leben von einer kleinen Zahl messbarer Annahmen; dadurch lassen sich Szenarien schnell durchspielen ([Jirav](https://www.jirav.com/blog/what-is-driver-based-modeling), [insightsoftware](https://www.insightsoftware.com/blog/driver-based-forecasting-how-to-build-reliable-data-driven-forecasts/), [Software Advice](https://www.softwareadvice.com/resources/driver-based-revenue-forecasting)). Folge für LEC: drei Hebel je Jahr sichtbar, der Rest unter „Mehr Hebel“.
- **Szenarien als Schalter.** Float, Jirav und Fathom werben mit „Was wäre wenn“-Szenarien auf Treibern, Fathom in Monats-, Quartals- und Jahresschritten ([Float bei GetApp](https://www.getapp.com/finance-accounting-software/a/float-cash-flow), [Fathom](https://www.fathomhq.com/blog/the-best-cash-flow-forecasting-software)). Folge: drei Voreinstellungen „Vorsichtig / Plan / Ehrgeizig“ mit einem Tipp.
- **Oben zusammenfassen, darunter aufklappen.** Dashboards für Plan gegen Ist zeigen erst die Antwort und bieten Details einen Klick tiefer, typisch Jahr → Quartal → Monat ([FanRuan](https://fanruan.com/en/blog/p-l-dashboard), [Qlik Community](https://community.qlik.com/t5/Visualization-and-Usability/Finance-Dashboard-Visualisations-What-Are-Your-Go-To-Charts-in/td-p/2514781)). Folge: Jahresübersicht als aufklappbarer Baum.
- **Abweichung lesbar machen.** (Ist − Plan) / Plan, grün günstig, rot ungünstig, nur Kennzahlen zeigen, die eine Entscheidung tragen ([Metabase](https://www.metabase.com/dashboards/budget-vs-actuals), [Power-BI-Hinweise](https://dev.to/stephen_hawkins_08016935e/budget-vs-actual-analysis-using-power-bi-finance-dashboard-1c6)).
- **Einschränkung:** Zur Handy-Bedienung dieser Werkzeuge habe ich keine belastbaren Quellen gefunden. Die Handy-Entscheidungen unten sind deshalb eigene Gestaltung, keine Übernahme.

## Entscheidungen für LEC
1. **Handy zuerst.** Eine Spalte, Daumenhöhe (44 px) für alle Tippflächen, feste Leiste unten („Zurück auf gespeichert“, „Als Budget festschreiben“). Auf dem Desktop zwei Spalten: links Hebel und Anpassungen, rechts Übersicht.
2. **Kopfzeile bleibt sichtbar:** Umsatz und Ergebnis 2026, Umsatz 2027/28, Abweichung gegen gespeichert, Abstand zur 25.000-€-Schwelle. Jede Änderung zeigt dort sofort, was sie bewirkt.
3. **Hebel mit + und −** statt Schieberegler (am Handy treffsicher). Unter jedem Hebel steht die Wirkung eines Schritts in Euro Ergebnis („+78 € Ergebnis 2027 je +1 Pkt“), damit man ohne Rechnen weiß, wo es sich lohnt.
4. **Szenarien:** Vorsichtig, Plan, Ehrgeizig setzen die Hebel gebündelt.
5. **Schnell-Anpassungen** sind Kacheln zum An- und Ausschalten (Nachbuchung der 27 Rechnungen, Einkauf −3 %, Urlaub im Dezember, Aktion Sommer, Preise +3 %). Eigene Anpassungen mit freiem Wert und Zeitraum bleiben als Zeile darunter („+ eigene“).
6. **Jahresübersicht als Baum:** 2026, 2027 und 2028 als Zeilen, antippen klappt auf Quartale, noch einmal auf Monate; „Alles aufklappen“ für den Überblick. Handy: Umsatz und Ergebnis, ab 700 px zusätzlich Δ Vorjahr und Marge.
7. **Warnungen** kompakt unter der Übersicht, die gelben und roten zuerst.

## Offen
- Soll v2 den heutigen Reiter ersetzen (Empfehlung) oder daneben liegen?
- Sind die drei Hebel je Jahr richtig (Wachstum, Wareneinkauf-Quote, Gebühren und Übrige)?
- Szenarien Vorsichtig und Ehrgeizig: Werte im Mockup sind Vorschläge (Wachstum 5 % / 12 %, Wareneinkauf-Quote 38 % / 34 %).

## Gebaut (01.12.2026, Chris: „ja bau alle Verbesserungen bitte ein“)
Der Reiter `/forecast` ist nach diesem Mockup umgebaut (ersetzt die erste Fassung): Kopfzeile mit Szenario-Umschalter, Hebel mit + und −, Schnell-Anpassungen als Kacheln (alle Zeilen bleiben unter „Alle Anpassungen bearbeiten“ editierbar), Jahresübersicht als Baum Jahr → Quartal → Monat, „Änderungen verwerfen“ gegen den Stand beim Öffnen. Aufnahmen aus der App: `abgleich-01-12/app-v2-*.png`.

**Neu: Monatsgewichtung** (Chris: Monate anders gewichten und automatisch glätten, weil die erste Jahreshälfte 2026 schwächer war und 2027 besser starten soll).
- Die Verteilung des Jahresumsatzes auf die Monate kommt aus dem Muster von 2026, gemischt mit einer gleichmäßigen Verteilung (**Glättung** 0 bis 100 %, `gl27`/`gl28`), danach je Monat gewichtet (**Faktor**, ▲ und ▼ je 5 %, Bereich 0,2 bis 3) und auf 1 normiert (`monthShares`).
- Wer einen Monat hochzieht, nimmt den anderen Monaten anteilig etwas weg: **die Jahressumme bleibt gleich**, das Verhältnis der übrigen Monate zueinander auch.
- Voreinstellungen: Vorjahresmuster, Gleichmäßig, **Starker Start** (Glättung 40 %, Januar bis Juni +10 %), Zurücksetzen.
- Gewichtung je Jahr getrennt (2027 und 2028), gespeichert im Szenario („Basis“, JSON in `settings.faktoren`, keine neue Tabelle). Tests: `forecast.test.ts`, Block „Monatsgewichtung und Glättung“.

## Benchmarks an den Hebeln (Chris, 01.12.2026)
Chris: „Mir fehlen die Benchmarks bei Wareneinkauf-Quote und Gebühren im Vergleich zum Vorjahr, damit ich besser einschätzen kann, ob das möglich ist.“ Unter jedem Hebel stehen jetzt die Vergleichswerte aus der echten EÜR und eine Einschätzung (**vorsichtig / machbar / ambitioniert**), Code `src/lib/forecast/benchmarks.ts` (Tests in `forecast.test.ts`):
- **Wareneinkauf-Quote und Gebühren/Übrige:** 2025, 2026 bis jetzt, letzte 6 Ist-Monate (bei den Dezember-Hebeln zusätzlich Dezember 2025). Einschätzung gegen den Mittelwert aus „2026 bis jetzt“ und „letzte 6 Monate“: mehr als 2,5 Pkt darunter = ambitioniert, bis 0,5 Pkt darüber = machbar, sonst vorsichtig.
- **Umsatzwachstum:** 2026 gegen 2025 (bis November), 2025 gegen 2024, 2024 gegen 2023, bei 2027 zusätzlich der Lauf der letzten 6 Monate hochgerechnet. Ambitioniert, wenn mehr als 3 Pkt über dem besten der letzten zwei Jahre bzw. dem Lauf.
- **Umsatz je Forecast-Monat:** Dezember 2025, Ø Monat 2026, Ø letzte 6 Monate.
Umsatz 2023 und 2024 stehen als Konstanten in `HIST_UMSATZ` (Quelle `STEUER_UND_UMSATZGRENZE.md`).

## Muster bereinigen (02.12.)

Das Monatsmuster für 2027 und 2028 kommt aus 2026. Der Januar 2026 (1.354 €) war schwach, im September (1.499 €) waren zwei Wochen Urlaub. Beide Monate ersetzt das Muster jetzt durch einstellbare Normalwerte (`musterJan`, `musterSep`; Standard 0 = echter Wert, also unverändert. Vorschlag: Januar 1.800 €, September 2.230 € = Mittel aus August und Oktober). Die Jahressumme bleibt gleich, die anderen Monate gleichen anteilig aus. Wirkung 2027 mit diesem Vorschlag: Januar 1.482 → 1.879 €, September 1.640 → 2.328 €. Die 2026er Ist-Zahlen bleiben unverändert.

## eBay-Aktion bei den Gebühren (02.12.)

Die Ersparnis durch die geringeren eBay-Gebühren (175 € im Dezember 2026 und in den ersten drei Monaten 2027) wird jetzt von Gebühren/Übrige (EÜR-Zeile 60) abgezogen, nicht mehr von den Betriebskosten. Der Oktober 2026 belegt: Zeile 60 besteht zu 89 % aus eBay-Gebühren, der Rest ist Billbee, Lexware und Kontogebühr; das Telefon liegt bei den Betriebskosten. Das Ergebnis bleibt gleich, nur die Aufteilung stimmt jetzt: Gebührenquote 2027 effektiv 32,1 % (Basis 34 % minus 525 € Aktion), Betriebskosten 2027 5.288 € statt 4.763 €.
