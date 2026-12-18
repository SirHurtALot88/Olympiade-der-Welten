# Schnelles Wirtschafts-Modell (Plan und Stand, 19.12.)

Auftrag Chris, 18.12.: Ein Quick-and-dirty-Modell, das mehrere Saisons Wirtschaft in Sekunden durchrechnet, ohne Arena und ohne echten Draft. Damit sollen sich Faktor gut und schlecht, Kassen- und Vermögensverlauf, Kredite, Angebote (gut oder schlecht, wann in der Saison) und das KI-Verhalten über viele Läufe vergleichen lassen, ohne dass Chris jeden Schritt ansehen muss. Später soll es die Schatten-Ligen und Verhandlungen aus `/mnt/project-files/transferwelt/gesamtkonzept.md` mit abdecken.

Stand: **Version 1 für das heutige System** (40 Teams, Liga-Faktor, Sponsor-Topf mit Sternen, Verkaufsfaktor nach Stufen). Keine Schatten-Ligen, keine Verhandlungen. Die Zahlen sind **Modellzahlen, keine Messung am Spiel**.

## 1. Gab es das schon?

Nein, nicht für die Wirtschaft. Gefunden (Schritt 1):

- **Volle Saisonläufe** über die echte Engine (`scripts/miss-teamfinanzen-saison.ts`, `scripts/season-realistic-multi-sim.ts`, `scripts/run-realistic-5season-simulation.ts`). Sie brauchen Datenbank und echten Draft und laufen Minuten bis Stunden.
- **Rechenmodell für Training** (`scripts/prognose-entwicklung*.ts`, `docs/design/prognose-entwicklung.md`). Der Abschnitt „Wirtschaft (nur vorgemerkt)“ dort nennt genau diesen Schritt als noch nicht gebaut.
- **`scripts/modell-sponsoren-rework.py`** rechnet nur den Sponsor-Vorschlag auf den Einzelwerten eines früheren Messlaufs nach, kein Mehrsaison-Modell.

## 2. Was echt ist und was vereinfacht

| Baustein | Im Modell | Quelle |
|---|---|---|
| Sponsor-Topf, Grundbetrag, Leistungsteil, Farb-Topf | **echt**, gleiche Funktionen | `lib/sponsors/sponsor-topf-modell.ts` (`berechneTopf`, `berechneLeistungsteile`, `verteileFarbTopf`) |
| Verkaufsfaktor (9 Stufen, Rang nach Leistung, Rangbonus, Untergrenze 0,65, Pool ab 8) | **echt**, ab jetzt **eine** Rechenstelle für Spiel und Modell | neu `lib/market/verkaufsfaktor-kern.ts` (aus `transfermarkt-sale-factor.ts` herausgezogen, keine Zahl geändert) |
| 40 Teams, Liga, Startkasse, Finanzwert, Beliebtheit, Ehrgeiz, Kadergröße | **echt** | `LIGA_40_TABELLE`, `data/source/team-identities.json` |
| 2.984 Spieler mit Rating, Marktwert, Gehaltsforderung, Farbwerten | **echt** | `data/generated/oly-player-stats.json` |
| Faktor-Würfel 0,82 bis 1,24 | echt (Spanne), eigener Zufallsstrom | `season-economy-factors.ts` |
| Draft | **vereinfacht**: Schlangenreihenfolge nach Startkasse, jedes Team greift nach dem besten Spieler, der zum Budget je Platz passt, Rücklage 18 % | geeicht auf Live-Abbild CF1 |
| Spieltage | **vereinfacht**: Paarungen je Liga, Sieger nach Stärke der besten 6 plus Würfel, Spieler-MVS aus Rating plus Würfel | – |
| Tickets, Marketing | **vereinfacht**: Grundwert je Liga mal Beliebtheit mal Stimmung, Faktor mit Elastizität 0,6 bzw. 0,8 | geeicht auf Messung 12.12. (8,5 und 6,5) |
| Medaillen, Vorstandsziele, Termine | Planwerte aus `SPONSOR_TOPF`, Auszahlung nach Tabellenplatz (Mittel gleich Plan) | – |
| KI-Kauf und -Verkauf | **vereinfacht**: Notverkauf bei Geldnot, gutes Angebot (Faktor ab 1,10) mit 30 % annehmen, Nachkaufen aus Geld über der Rücklage mal Vorstandsquote | Rücklage und Quote wie `planner-cash-buffer-policy` und Vorstands-Stufen |
| Verträge | Laufzeit 1 bis 5 gewürfelt, Draft-Vertrag 1 Jahr, Verlängerung der besten 8 mit 85 %, der übrigen mit 25 %; Vertragsende bringt den Verkaufswert (Schalter `--vertragsende frei` = ablösefrei) | `docs/regeln/wirtschaft.md` |
| Entwicklung | **vereinfacht**: Netto-Summe nach Verteilung 10/20/40/20/10 mit Bezug zur Leistung, Rating = Netto / 12, Marktwert über die Kurve aus den Spielerdaten | Korridor Liga-Schnitt 0 |
| Kredite | nur Notkredit bis null, Zins nach Finanzwert (7 bis 20 %), Tilgung aus Geld über der Rücklage | `loan-service.ts` (Formel) |
| Vorstand | Vertrauen bewegt sich mit dem Tabellenplatz, Quote nach Stufen | `docs/regeln/wirtschaft.md` |
| **Nicht drin** | Gebäude, Vorstands-Gespräch, Formkarten, Verletzungen, Beziehungen, KI-Kredite an Menschen, Fan-Wachstum durch Stars, Schatten-Ligen, Verhandlungen | – |

## 3. Ablauf einer Saison im Modell

Saisonstart-Fenster (ab Saison 2) → Topf und Plan rechnen → 20 Spieltage (Gehalt und Einnahmen je Spieltag, Notkredit bei Kasse unter null) → Fenster nach Spieltag 10 → Saisonende (Leistungsteil, Farb-Topf, Medaillen, Ziele, Zinsen, Tilgung) → Verkaufsfaktoren einfrieren → Vertragsende (Verlängern oder Verkaufswert) → Entwicklung und neuer Marktwert → nächste Saison.

## 4. Laufzeit, Ausgabe, Kennzahlen

- **Laufzeit:** 3 Saisons und 5 Läufe zusammen 1,7 Sekunden (ein Lauf 0,3 Sekunden). Ziel „eine Saison in Sekunden“ ist weit unterboten, so dass auch 100 Läufe je Szenario in einer Minute gehen.
- **Aufruf:** `npx tsx scripts/wirtschafts-modell/lauf.ts --saisons 3 --faktor 1.0 --laeufe 5` (weitere Schalter im Kopf der Datei: `--faktoren 1.0,0.82,1.24`, `--faktor wuerfel`, `--vertragsende frei`, `--kauf-aufschlag`, `--ohne-mitte`, `--out`, `--seed`).
- **Ausgabe je Lauf:** `teams-saisons.csv` (eine Zeile je Team und Saison mit Rang, Stärke, Kasse Start, Ende und Tiefstand, Schuld, Kader, Vermögen, Gehalt, Sponsor, Tickets, Marketing, Käufe, Verkäufe, Vertragsende, Notkredite, Stimmung, Vertrauen), `transfers.csv` (jede Buchung mit Fenster, Stufe, Rang in der Stufe, Marktwert, Faktor, Preis, gut oder schlecht), `kennzahlen.json`. Dazu `bericht.md` mit der Tabelle gemittelt über die Läufe. CSV öffnet Excel direkt; eine xlsx-Ausgabe ist ein kleiner Folgeschritt.
- **Kennzahlen:** Liga-Vermögen (Kasse minus Schuld plus Kader-MW) und Änderung in Prozent, Kasse Summe, Median, Minimum, Maximum, Schulden, Teams mit Notkredit, Spreizung und Gini des Vermögens, Einnahmen, Gehalt und Saldo je Team, Käufe, Verkäufe, Notverkäufe, Vertragsenden, Verlängerungen, Verkaufspreis gegen Marktwert, **Angebote je Fenster** (Zahl, gute, schlechte, Preis gegen Marktwert).
- **Tests:** `tests/wirtschafts-modell.test.ts` (gleicher Seed gleiche Zahlen, jede Kassenänderung ist gebucht, Topf gleich Faktor mal Summe der Kosten minus Plan, Kadergrenzen, Faktor wirkt in die richtige Richtung, Vertragsende frei bucht nichts, Verkaufsfaktor-Rechenstelle).

## 5. Eichung (Plausibilitätsprüfung, keine Messung am Spiel)

- **Start nach dem Draft** (Mittel je Team): Kader 14,1 / Kasse 63,7 / Gehalt 77,4 / Kader-MW 281; Live-Abbild CF1 (32 Teams, Spieltag 9): 13,7 / 62 / 75,6 / 280.
- **Faktor-Ausschlag gegen die Rechnung vom 18.12.** (`liga-vermoegen-faktor`: 0,82 gleich minus 3,2 % Vermögen, 1,24 gleich plus 4,3 %): Modell bei 0,82 minus 4,4 % je Saison (darin etwa 0,6 % Verkaufsreibung), bei 1,24 plus 4,0 %. Passt.
- **Faktor 1,0:** Liga-Vermögen minus 0,6 % je Saison. Das ist die **Verkaufsreibung** (Verkaufswert unter Marktwert bei jedem Vertragsende) und entspricht Chris' Wunsch „bei 1,0 ändert sich das Vermögen nur um VK minus MW“.

## 6. Chris' Frage: gibt es die Brackets noch?

**Ja, und sie sind im Modell drin.** Die 9 Marktwert-Stufen (0 bis 12,5, 12,5 bis 17,5, … ab 70) mit Rang nach Leistung (MVS) und Faktor von 1,5 bis 0,35 je Stufe, Rangbonus und Untergrenze 0,65 stehen unverändert in `lib/market/transfermarkt-sale-factor.ts`. Das Modell ruft dieselbe Rechnung. Wer in seiner Stufe zu den Besten gehört, bekommt einen guten Verkaufsfaktor, wer zu den Schwächsten gehört, einen schlechten. Wie diese Stufen in die dynamische Ablöse übergehen, steht in `gesamtkonzept.md` Abschnitt 8a.

## 7. Erste Beobachtungen aus dem Probelauf (5 Läufe, 3 Saisons, Faktor 1,0)

Siehe `/mnt/project-files/wirtschafts-modell/probe-3-saisons-faktor-1/bericht.md`. Zusammengefasst, **als Modellaussage, nicht als Befund**:

- Liga-Vermögen 13.507 → 13.420 → 13.337 (je Saison minus 0,6 %), Saldo je Team im Mittel 0,0.
- Der Saldo hängt am Tabellenplatz: Liga 1 die besten 5 Teams plus 9 C je Saison, die letzten 5 minus 2 C; Liga 2 enger (plus 1 bis 2 gegen minus 1 C). 2 von 40 Teams brauchen einen Notkredit.
- Die Verkaufspreise gegen Marktwert liegen im Mittel bei 0,90 bis 0,93, weil beim Vertragsende vor allem die schwächeren Spieler ihrer Stufe gehen (Rang bestimmt den Faktor).
- Angebote: Im Saisonmitte- und Saisonstart-Fenster sind es wenige (10 bis 12 je Saison), aber fast alle gut (Faktor 1,1 bis 1,4); die große Masse der Verkäufe fällt ins Saisonende (Vertragsende) und ist im Schnitt schlecht.
- **Schalter `--vertragsende frei`** (ablösefreies Vertragsende, Konzept 18.12.) lässt das Liga-Vermögen im Modell um rund 9 % je Saison fallen und bis zu 15 von 40 Teams in den Notkredit gehen, **solange die KI ihr Verhalten nicht anpasst** (im Modell verlängert sie unverändert). Das ist der Punkt, den `gesamtkonzept.md` Abschnitt 8a als wichtigste Balance-Frage benennt; er braucht als nächstes KI-Anpassung (früher verlängern, früher verkaufen) und dann Chris' Ja für weitere Läufe.

## 8. Grenzen

- Draft und KI-Kaufregel sind Näherungen; die Kader sind nach der ersten Saison kleiner (etwa 12 statt 14), weil das Geld über der Rücklage knapp ist. Das ist eine Eigenschaft der Näherung, nicht gemessenes Verhalten.
- Stärke steigt von Saison 1 auf 2 (45 auf 51), weil das Nachkaufen das Geld gleichmäßiger verteilt als der Draft. Wirkt kaum auf die Wirtschaft, sollte vor langen Läufen nachgezogen werden.
- Tickets, Marketing und Stimmung sind pauschal, es gibt kein Fan-Wachstum durch Stars und keine Gebäude. Der Konzeptvorschlag vom 18.12. (Stadion und Fanbasis getrennt) ist nicht abgebildet.
- Der Würfel, der die Saison-Ergebnisse macht, ist nicht an die Arena geeicht. Für die Wirtschaft zählt nur die Rangfolge.
- Nicht gegen einen echten Mehrsaison-Lauf abgeglichen. Vor Aussagen für die Balance sollte einmal ein echter Lauf (Spielstand-Abbild nach einer Saison) gegen das Modell gelegt werden; dafür braucht es Chris' Ja (Mess-Regel).

## 9. Nächste Schritte (Vorschlag)

1. **V2 KI-Verhalten:** früher verlängern und früher verkaufen, wenn das Vertragsende nichts mehr bringt; Kauf nach Wert je Preis statt nach Rating; Kredite auf Anfrage. Danach `--vertragsende frei` erneut.
2. **Angebotsvorgang** aus `gesamtkonzept.md` Abschnitt 4 (Bedenkzeit, Nachfrage, Vertrag, Wechselwunsch) als Preisformel ins Modell, um die Normierung der Nachfrage (Ziel: Ablöse im Schnitt 0,97 × Marktwert) zu finden.
3. **Schatten-Ligen:** schlanke Bilanz je Kontinent nach `gesamtkonzept.md` Abschnitt 11a; Ampel-Auswertung je Saison.
4. **xlsx-Ausgabe** und Szenario-Datei für mehrere Faktor-Reihen auf einmal.
5. **Eichung am echten Lauf** (nur nach Chris' Ja).
