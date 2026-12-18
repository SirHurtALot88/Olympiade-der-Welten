# Prognose der Spielerentwicklung ohne Saisonlauf (Rechenmodell)

Chris, 14.12.: Regeländerungen am Training sollen nicht mehr jedes Mal einen Messlauf von 12 bis 15 Minuten brauchen. Das Werkzeug rechnet eine Regel in Sekunden durch. Gemessen wird weiter nur nach Chris' Ja (Mess-Regel); die Prognose ersetzt die Messung für die Vorauswahl, nicht für die Abnahme.

## So nutzt man es

```
npx tsx scripts/prognose-entwicklung.ts --messung lauf1.json [lauf2.json ...] [--saison 1] [--gemessen-unter neu4]
                                        [--regel neu4 --regel neu5] [--eigene "Name:smax=0.5,start=8,ende=14"] [--json out.json]
OLY_APP_SQLITE_PATH=abbild.sqlite npx tsx scripts/prognose-entwicklung.ts --abbild [--saveId <id>]
```

- **Eingabe `--messung`:** Ausgabedateien von `scripts/miss-entwicklung.ts` (`saisons[].zeilen`, je Spieler `sumZ`, `sumPPlus`, `sumPMinus`, `sumA`, `netto`). Mehrere Dateien werden zusammengelegt (zwei Saatstämme). `--saison N` wählt die Saison des Laufs.
- **Eingabe `--abbild`:** eine KOPIE eines Spielstands (Abbild aus `live-save`, nie der Live-Store). Gelesen wird der Trainingsverlauf der laufenden Saison (`seasonTrainingAccumulator.verlauf`), die gebuchten Spieltage werden linear auf die ganze Saison hochgerechnet. Die Messregel für die Eichung kommt aus dem Stempel `entwicklungsRegel` des Spielstands.
- **Regeln:** Voreinstellungen `neu2`, `neu3`, `neu4` (Schwung nach unten bis 1,5, keine Bremse) und `neu5` (Schwung nach unten aus, Bremse ab Minus 10, null bei 16; PR #2239). Eigene Regeln mit `--eigene "Name:schalter=zahl,..."`, Schalter `smax` (Schwung-Obergrenze nach unten), `start`/`ende` (Minus-Bremse), `staerke`/`summe`/`exponent` (Schwung), `abbau` (Faktor auf den Abbau). Ohne `--regel` laufen neu4 und neu5. Die Zahlen von neu5 stehen in `REGELN` in `scripts/prognose-entwicklung-modell.ts` und sind nach dem Merge von #2239 gegen den Code abzugleichen.
- **Ausgabe:** je Regel Liga-Schnitt, p10, p90, Minimum, Maximum, Anteil unter −15, über +15 und über +20 und die Aufteilung Training / positive Leistung / negative Leistung / Abbau (Mittel je Spieler). Zeile „gemessen“ und Zeile „Modell unter der Messregel“ stehen zur Probe nebeneinander; weicht das Mittel mehr als etwa 0,2 ab, ist das Modell für diese Daten nicht zu trauen.

## Wie das Modell rechnet

Je Spieler sind Training, positive Leistung und Abbau aus der Messung fest (gleichmäßig auf 20 Spieltage verteilt). Die **negative** Leistung rechnet das Modell je Spieltag neu: Eine Grundstärke `b` je Spieler wird so geeicht, dass die Regel des Messlaufs genau seine gemessene negative Leistung trifft. Dieselbe Grundstärke läuft dann durch die zu prüfende Regel (Schwung nach unten wie `schwungFaktor` in `lib/training/entwicklung-neu.ts`, Minus-Bremse auf negative Leistung und Abbau). Die Schwung-Konstanten kommen aus `ENTWICKLUNGS_PARAMETER_NEU4`. Test: `tests/prognose-entwicklung.test.ts` (Eichung trifft die Messung, Bremse und Schwung, Aufteilung geht auf).

## Grenzen

- **Plus-Seite fest.** Training und positive Leistung bleiben wie gemessen. Regeln, die Zuwächse ändern (Bremse oben, Deckel, Tempo, Trainingsskala), bildet das Modell nicht ab; „über +20“ und die Spalten Train/L+ gelten nur für Regeln, die oben nichts ändern.
- **Keine Rückwirkung auf andere.** Ligafaktor des Abbaus, Rangeffekte, Einsatzzeiten, Verletzungen, Formkarten: alles wie gemessen. Ändert eine Regel das Verhalten der KI-Teams (Aufstellung, Training), sieht das Modell es nicht.
- **Eine Saison, kein Mehrsaison-Verlauf.** Das Saison-2-Abrutschen von neu4 (Doku Abschnitt 12.3) ist so nicht prognostizierbar.
- **Gut belegt nur im Bereich der Messung:** Chris' Lage vom 14.12. (Schnitt +0,37 gerechnet gegen +0,29 gemessen, zwei Saatstämme für neu4) bestätigt die Eichung. Auch die Variante „nur Bremse ab Minus 10 / null bei 16“ wurde gerechnet (+0,9 bis +1,1, unter −15 4 bis 5 %) und gemessen (+0,77/+0,79, 5 bis 6 %): das passt gut. **neu5 (Schwung nach unten aus plus Bremse) ist noch nicht gemessen**; die Prognose (+1,3 bis +1,5, unter −15 0 bis 0,3 %) ist eine Rechnung ohne Gegenprobe. Prognose zum Aussortieren schlechter Ideen lesen, nicht als Zusage.
- **Abbild-Modus ist grob.** Hochrechnung aus wenigen Spieltagen; liefen sie teils unter einer anderen Regel (Umstempeln mitten in der Saison), stimmt die Eichung nicht. Chris' Abbild mit menschlichem, hart trainiertem Team liegt außerdem über der KI-Liga.
- **Eingabedatei fehlt im Repo.** Messdateien liegen nicht im Repo; wer rechnen will, braucht einen Lauf von `miss-entwicklung.ts` (einmal, ca. 12 Minuten, nur nach Chris' Ja) und kann danach beliebig viele Regeln rechnen.

## Wirtschaft

**Gebaut am 19.12.:** das schnelle Wirtschafts-Modell `scripts/wirtschafts-modell/` (Plan und Stand: `docs/design/wirtschafts-modell-19-12.md`). Der folgende Absatz ist der ursprüngliche Vermerk.

Dieselbe Idee passt auf Einnahmen und Ausgaben je Team: Ein Messlauf liefert je Team und Saison die Posten (Sponsor, Marketing, Arena, Medaillen, Gehälter, Bauten), das Modell tauscht eine Regel (z. B. Ligafaktor, Arena 0,6, Marketing 0,8) und rechnet GuV je Team neu. Noch nicht gebaut, weil (1) noch kein Messlauf mit Posten je Team im Format vorliegt (`scripts/miss-*` für Wirtschaft sichten) und (2) der Ligafaktor von den anderen Posten zurückwirkt (Zielwert GuV ≈ 0 bei Faktor 1). Nächster Schritt wäre ein eigener kleiner Auftrag `scripts/prognose-wirtschaft.ts` nach demselben Zuschnitt (Modell-Datei, CLI, Test, Doku-Abschnitt).
