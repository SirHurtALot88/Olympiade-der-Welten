# Erwartungsrang von Auf- und Absteigern (28.11.)

Chris: „nach Aufstieg von Liga 2 in 1 hat man nicht Startrang 1, sondern als 3. platzierter Aufsteiger Rang 16, also den untersten in der hoeheren Liga.“

## 1. Befund (Root Cause)

Der Erwartungsrang hat vier Abnehmer, die ihn getrennt rechneten und alle den Aufsteiger nur **weich** nach unten zogen:

| Abnehmer | Stelle | Rechnung vorher |
|---|---|---|
| Vorstandsziel / Sponsor-Ziele / Beliebtheit | `computeTeamExpectation`, `lib/board/team-season-objectives-service.ts` (Erwartung, Zeile ~600 ff.) | Rang nach Staerke (PP) in der eigenen Liga, **gemittelt** mit dem Vorjahres-Anteil (`vorjahresRangMischung`: Aufsteiger = 1,0 = Letzter) |
| V2-Zielrang, Medaillen-Gate | `resolveExpectedLeagueRank`, selbe Datei | (2 x PP-Rang + Marktwert-Rang) / 3, dann dieselbe Mischung |
| Sponsor-Anker (Liga-Topf) | `berechneErwartungsraenge`, `lib/sponsors/sponsor-topf-eingaben.ts` | dieselbe Mischung ungerundet, je Liga auf Summe n(n+1)/2 geschoben |
| Vorstands-Budget („Alles auf eine Karte“, Ziel +2) | `schaetzeErwartungsRang`, `lib/finance/vorstand-budget-aktionen.ts` | **nur Rang der Kader-Marktwerte in der eigenen Liga, ohne Vorjahr** |

Der Fehler ist die Mittelung `(Staerkerang + Vorjahr) / 2`: ein starker Kader eines Aufsteigers gleicht den Platz 16 des Vorjahrs fast aus (Staerke 1, Vorjahr 16 -> 8,5), und `schaetzeErwartungsRang` kannte das Vorjahr gar nicht (Death Peaches im Live-Stand: Platz **6** nach Marktwert, obwohl 3. Aufsteiger; Vertrauen und Ziel, die daran haengen, werden damit zu hoch angesetzt). Gemessen im Abbild: die Vorstands-Erwartung der drei Aufsteiger liegt bei 16 / 15 / 15 (Liga-2-Erster / Zweiter / Dritter), also nur zufaellig unten und in der Reihenfolge verkehrt; der Marktwert-Rang von Death Peaches ist 6, Royal Court 10; bei den Absteigern ist Platz 1 bis 3 nirgends garantiert (der beste Absteiger steht bei Sponsor-E 7,6 statt 1).

## 2. Regel und Formel

Die eine Rechenstelle ist `lib/resolve/erwartungsrang-aufsteiger.ts`; alle vier Abnehmer fragen sie (`rahmenErwartung` / `wendeAufAbsteigerRahmenAn`).

* Beim Saisonwechsel schreibt `aufAbsteigerPlaetzeAusSaisonwechsel` feste Plaetze in den Wirtschafts-Stempel (`seasonState.wirtschaftsRegeln.aufAbsteigerPlaetze`, Feld `aufAbsteiger: "neu"`). Reihenfolge = Platzierung in der alten Liga, Bester zuerst.
* n Teams der neuen Liga, k Aufsteiger: i-ter Aufsteiger (i = 0 der Beste) -> **Platz n - k + 1 + i** (16 Teams, 3 Aufsteiger: 14, 15, 16). j-ter Absteiger (j = 0 der Beste) -> **Platz 1 + j** (1, 2, 3).
* Die Gebliebenen werden nach ihrem bisherigen Roh-Wert (Staerke gemischt mit Vorjahr, unveraendert) geordnet und fuellen die **freien** Plaetze aufsteigend; gleiche Roh-Werte teilen sich den Durchschnitt ihrer Plaetze. Die Kaderstaerke ordnet also nur noch innerhalb der Gebliebenen.
* Die Summe je Liga ist exakt n(n+1)/2: der Liga-Wert-Anker des Sponsor-Topfs (+-3 %) bleibt unberuehrt, weil sich nur die Verteilung der Erwartung zwischen den Teams einer Liga aendert (Steigung `steigungKaderErsatz` mal Aenderung, Liga-Summe 0; Gemessen im Abbild: Summe Sponsor-E Liga 1 und 2 je 136,000 vorher und nachher, Summe der Grundbetrags-Aenderung 0,000).

**Stempel / Schalter.** `wirtschaftsRegeln.aufAbsteiger` und `aufAbsteigerPlaetze` (Muster der uebrigen Wirtschafts-Regeln): gesetzt beim Saisonwechsel; ein laufender Spielstand hat keinen Eintrag und rechnet seine Saison alt zu Ende, die Regel gilt ab dem **naechsten Saisonwechsel**. Neues Spiel: Saison 1 hat keine Auf-/Absteiger, die Regel greift ab dem ersten Saisonwechsel. Rueckweg `OLY_ERWARTUNGSRANG_AUFSTEIGER=alt` (Server, in compose und `.env.example` eingetragen; wirkt auf die naechste Saison, gestempelte Saisons rechnen wie gestempelt).

Waechter: `tests/erwartungsrang-aufsteiger.test.ts` (3 Auf- und 3 Absteiger, Vorstand, V2-Ziel, Marktwert-Schaetzung, Rueckweg, Summe, ungueltige Plaetze). Wertungs-Fingerabdruck unveraendert (GESAMT fe1dc086d68d).

## 3. Live-Stand (Saison 2, laufend): was nach neuer Regel gelten wuerde

Nichts umgebucht, nur gerechnet (Kopie des Abbilds, `scripts/messe-erwartungsrang-am-abbild.ts`). Der Live-Stand traegt keinen `aufAbsteigerPlaetze`-Eintrag und bleibt bis zum Saisonwechsel beim alten Weg. Der Sponsor-Stempel ist dort noch `version: "alt"` (Sockel-System), der Liga-Topf greift erst ab dem naechsten Saisonwechsel; die Spalte „dGrund“ zeigt deshalb, was der Grundbetrag im Topf-System bei Faktor 1,0 aendern wuerde (`steigungKaderErsatz` Liga 1: 1,8, Liga 2: 1,6 C je Erwartungsplatz), nicht eine laufende Buchung.

Plaetze: Undercover Agents (U-A, Liga-2-Erster) 14, Royal Court (R-C) 15, Death Peaches (D-P, 3. Liga 2) **16**; Absteiger Wrecking Legionnaires (W-L, Liga-1-14.) 1, Raging Lunatics 2, Black Panthers 3.

Spalten: Sponsor-E = Erwartung fuer den Liga-Topf; Vorstand-E = `computeTeamExpectation`; Ziel V2 = Zielrang des Vorstands; Marktwert = `schaetzeErwartungsRang`; dGrund = Aenderung des Topf-Grundbetrags in C je Saison (positiv = mehr Sponsorengeld, weil besser erwartet wird; negativ = weniger); Vertrauen/Quote = heutiger Stand; Swing = Vertrauensaenderung am Saisonende bei gleichem Endrang (0,12 je Erwartungsplatz, `boardConfidenceDelta` der Vorgabe „Erwartung uebertreffen“; positiv = schlechtere Erwartung = leichter zu uebertreffen).

| Liga | Team | Auf/Ab | Vorsaison-Platz | Sponsor-E alt -> neu | Vorstand-E alt -> neu | Ziel V2 alt -> neu | Marktwert alt -> neu | dGrund (C) | Vertrauen | Quote | Swing |
|---|---|---|---:|---|---|---|---|---:|---:|---:|---:|
| liga1 | Silver Soldiers |  | 3 | 2.41->1.00 | 3->1 | 1->1 | 8->7 | 2.5 | 9.10 | 100% | -0.24 |
| liga1 | Mayhem Mavericks |  | 6 | 3.41->2.00 | 4->2 | 2->1 | 1->1 | 2.5 | 2.70 | 70% | -0.24 |
| liga1 | Golden Gladiators |  | 1 | 3.91->3.00 | 4->3 | 1->1 | 3->3 | 1.6 | 8.40 | 100% | -0.12 |
| liga1 | Project Suicide |  | 4 | 4.91->4.00 | 5->4 | 2->1 | 2->2 | 1.6 | 5.30 | 90% | -0.12 |
| liga1 | Vicious & Delicious |  | 7 | 5.91->5.00 | 6->5 | 4->4 | 13->11 | 1.6 | 8.50 | 100% | -0.12 |
| liga1 | Cold Steel |  | 2 | 6.91->6.50 | 7->7 | 3->2 | 4->4 | 0.7 | 9.10 | 100% | 0.00 |
| liga1 | Zero Heroes |  | 5 | 6.91->6.50 | 7->7 | 4->4 | 7->6 | 0.7 | 3.60 | 80% | 0.00 |
| liga1 | Nunchuck Ninjas |  | 12 | 7.41->8.50 | 8->9 | 5->6 | 9->8 | -2.0 | 5.00 | 90% | 0.12 |
| liga1 | Wicked Wizards |  | 11 | 7.41->8.50 | 8->9 | 6->7 | 11->9 | -2.0 | 8.90 | 100% | 0.12 |
| liga1 | Last Ride |  | 8 | 7.91->10.00 | 8->10 | 5->6 | 5->5 | -3.8 | 5.70 | 90% | 0.24 |
| liga1 | Hell Raisers |  | 9 | 9.41->11.00 | 10->11 | 7->11 | 12->10 | -2.9 | 6.70 | 90% | 0.12 |
| liga1 | Natures Wrath |  | 10 | 10.41->12.00 | 11->12 | 7->11 | 14->12 | -2.9 | 8.40 | 100% | 0.12 |
| liga1 | Terrible Teachers |  | 13 | 13.91->13.00 | 14->13 | 14->12 | 15->13 | 1.6 | 2.60 | 70% | -0.12 |
| liga1 | Undercover Agents | AUF | 1 | 15.91->14.00 | 16->14 | 15->13 | 16->14 | 3.4 | 9.80 | 100% | -0.24 |
| liga1 | Royal Court | AUF | 2 | 14.91->15.00 | 15->15 | 14->14 | 10->15 | -0.2 | 4.50 | 80% | 0.00 |
| liga1 | Death Peaches | AUF | 3 | 14.41->16.00 | 15->16 | 13->15 | 6->16 | -2.9 | 6.90 | 90% | 0.12 |
| liga2 | Wrecking Legionnaires | AB | 14 | 7.59->1.00 | 8->1 | 3->1 | 3->1 | 10.6 | 5.20 | 90% | -0.84 |
| liga2 | Raging Lunatics | AB | 15 | 1.09->2.00 | 1->2 | 1->1 | 2->2 | -1.5 | 6.20 | 90% | 0.12 |
| liga2 | Black Panthers | AB | 16 | 2.59->3.00 | 3->3 | 1->1 | 1->3 | -0.7 | 7.70 | 100% | 0.00 |
| liga2 | Dire Legion |  | 6 | 4.09->4.00 | 4->4 | 2->1 | 8->8 | 0.2 | 9.30 | 100% | 0.00 |
| liga2 | Cash Creators |  | 5 | 5.59->5.00 | 6->5 | 3->2 | 7->7 | 1.0 | 4.50 | 80% | -0.12 |
| liga2 | Mortal Sin |  | 7 | 6.09->6.00 | 6->6 | 3->3 | 6->6 | 0.2 | 10.00 | 100% | 0.00 |
| liga2 | Armageddon Aftermath |  | 8 | 7.59->7.00 | 8->7 | 7->5 | 10->10 | 1.0 | 2.20 | 70% | -0.12 |
| liga2 | Stronghold Crusaders |  | 16 | 9.59->8.00 | 10->8 | 10->10 | 9->9 | 2.6 | 8.70 | 100% | -0.24 |
| liga2 | Lost Kingdom |  | 4 | 10.09->9.00 | 10->9 | 5->4 | 5->5 | 1.8 | 4.20 | 80% | -0.12 |
| liga2 | Blazing Beasts |  | 11 | 10.59->10.50 | 11->11 | 11->14 | 13->13 | 0.2 | 4.70 | 80% | 0.00 |
| liga2 | Riptide Rivers |  | 10 | 10.59->10.50 | 11->11 | 10->10 | 14->14 | 0.2 | 5.40 | 90% | 0.00 |
| liga2 | Vigorous Vikings |  | 14 | 11.09->12.50 | 11->13 | 12->15 | 11->11 | -2.3 | 8.30 | 100% | 0.24 |
| liga2 | Vigilante Wranglers |  | 9 | 11.09->12.50 | 11->13 | 7->6 | 16->16 | -2.3 | 9.80 | 100% | 0.24 |
| liga2 | Pirate Crew |  | 15 | 12.09->14.00 | 12->14 | 11->12 | 12->12 | -3.1 | 8.00 | 100% | 0.24 |
| liga2 | The Chantry |  | 13 | 12.59->15.00 | 13->15 | 11->12 | 15->15 | -3.9 | 5.80 | 90% | 0.24 |
| liga2 | The Giants |  | 12 | 13.59->16.00 | 14->16 | 11->14 | 4->4 | -3.9 | 4.60 | 80% | 0.24 |

Liga-Summen: liga1 Summe Sponsor-E alt/neu: 136.000 136.000 Summe dGrund: -0.000; liga2 Summe Sponsor-E alt/neu: 136.000 136.000 Summe dGrund: 0.000

### Geld, in Worten

* **Sponsor-Fixum:** heute unveraendert (alter Sockel; der Topf ist noch nicht scharf). Ab dem naechsten Saisonwechsel haengt der Grundbetrag am Erwartungsrang: die drei Aufsteiger bekommen im Topf-System zusammen etwa 0,3 C weniger (Death Peaches rund -2,9 C, Royal Court -0,2 C, Undercover Agents +3,4 C, weil er jetzt Platz 14 statt 15,9 erwartet), dafuer die gebliebenen Spitzenteams der Liga 1 mehr (Silver Soldiers und Mayhem Mavericks +2,5 C); die Absteiger: Wrecking Legionnaires +10,6 C (Platz 1 statt 7,6), Raging Lunatics -1,5 C, Black Panthers -0,7 C. Die Summe je Liga bleibt 0.
* **Vorstandsquote:** aendert sich **nicht sofort**, sie haengt am gespeicherten Vertrauen. Wirkung nur am Saisonende ueber die Vorgabe „Erwartung uebertreffen“ (Spalte Swing, hoechstens +-0,84 bei den Absteigern Wrecking Legionnaires, sonst +-0,24). Eine Quotenstufe (Grenzen 7,5 / 5 / 3 / 1,5) kippt dadurch nur bei Teams nahe der Grenze; zu pruefen waeren Nunchuck Ninjas (5,00, +0,12), Royal Court (4,50) und Zero Heroes (3,60).
* **Vorgabe/Prämie „Erwartung uebertreffen“:** Death Peaches Erwartung 15 -> 16, Ziel-Rang V2 13 -> 15; Belohnung 2 + 0,8 je ueberholten Platz, Strafe 2 + 0,6 je verfehlten Platz (Cap 12 / 10 C).
* **„Alles auf eine Karte“:** der Vorstand fordert es nur bei Erwartungsrang <= 3 und Vertrauen >= 7,5. Aufsteiger erreichen die Schwelle mit dem Rahmen nie; fuer die Absteiger in Liga 2 (Erwartung 1 bis 3, Vertrauen 5,2 / 6,2 / 7,7) liegt das Vertrauen unter der Schwelle 8, aktuell also keiner von ihnen; Black Panthers (7,7) waere der Naechste.

### Entscheidung fuer Chris

Soll der laufende Spielstand die Regel schon in Saison 2 bekommen (der Stempel bekaeme die Plaetze nachtraeglich, ohne Umbuchung bereits gezahlter Betraege), oder erst ab dem naechsten Saisonwechsel wie bei allen Wirtschafts-Regeln? Standard dieser PR: **ab dem naechsten Saisonwechsel**.
