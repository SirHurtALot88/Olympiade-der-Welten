# Wirtschafts-Modell W1: Handel zwischen Teams beleben (19.12.)

Nur Werkzeug unter `scripts/wirtschafts-modell/`, keine Spielwirkung, kein Stempel. Grundlage: Gesamtkonzept Abschnitte 8b (Transferliste) und 8c (Käufer-Bewertung, Verfügbarkeit, Abgabedruck, Gelegenheitskauf). Alle Zahlen sind **Modellzahlen**, keine Messung am Spiel. Paket der Läufe: Z7 (Topf +12 %, Rückfederung sofort 50 %, Ausland 0,25) mit Spreizung 1,4.

## Ausgangslage und Ziel

Im Markt von Version 2 und W0b gab es 2 bis 4 Wechsel zwischen den 40 Teams je Saison (Wechsel gesamt 62 bis 87). Ziel (Chris): reger Handel, rund 120 Wechsel je Saison, ein guter Teil davon zwischen Teams. Messlatte für diese Runde: **mindestens 30 Wechsel zwischen Teams, Vermögen bei Faktor 1,0 zwischen −1 und +1 % je Saison, höchstens 3 Teams im Notkredit.**

## Ergebnis (8 Saatstämme, Saison 3 bis 5, Mittelwert)

Faktor 1,0:

| Szenario | Vermögen %/Saison | Notkredit | Wechsel gesamt | zwischen Teams | Ausland | Pool | Ablöse ÷ Richtpreis |
| --- | --- | --- | --- | --- | --- | --- | --- |
| H0 Z7 mit Markt V2 (Vergleich) | −0,6 | 2,6 | 78 | 3 | 19 | 55 | 1,16 |
| H1 8c, 3 Gebotsrunden | +0,1 | 1,4 | 117 | 22 | 30 | 65 | 1,05 |
| **H4 8c, 5 Gebotsrunden (Empfehlung)** | **+0,2** | **0,5** | **134** | **39** | 29 | 66 | 1,05 |
| H7 H4 + Tausch-Budget 1,0 | +0,3 | 2,2 | 136 | 40 | 29 | 65 | 1,04 |
| H9 8 Gebotsrunden | +0,3 | 1,0 | 153 | 58 | 30 | 63 | 1,04 |

Faktor 0,82 und 1,24 (gleiche Reihen): H4 liegt bei Vermögen −2,1 und +4,6 % je Saison, Notkredit 7,5 und 0,0, Wechsel 118 und 137, zwischen Teams 29 und 39. Der Markt von Version 2 liegt dort bei −3,7 und +4,1 %, Notkredit 9,1 und 0,0, zwischen Teams 2 und 4. Die Vollständige Tabelle (alle Szenarien H0 bis H9, alle Faktoren, alle Saisons) liegt in `/mnt/project-files/wirtschafts-modell/w1/` (`bericht.md`, `szenarien.xlsx`).

**Empfehlung: H4**, also `kaeufer=8c` mit den Standardwerten (Transferliste höchstens 3 je Team, Abgabedruck, Kader-Bedarf, Eifer 0,35 allein und 0,80 im Wettstreit, Gelegenheitskauf, Nebel, **fünf Gebotsrunden**). Alle drei Messlatten sind bei Faktor 1,0 erreicht; bei 0,82 bleibt der Notkredit unter 10. Wer noch mehr Handel will, nimmt acht Runden (H9, rund 58 zwischen Teams), ohne dass Vermögen oder Notkredit kippen.

## Was gebaut ist (Schalter, alle nur im Modell, Standard bleibt wie W0b)

`kaeufer: "v2" | "8c"` (Standard `v2`). Unter `8c` gelten:

- **Transferliste (8b):** höchstens `listeMax` = 3 Spieler je Team. Auf die Liste kommt, wer im letzten Vertragsjahr nicht verlängert wurde oder wer Abgabedruck über 0,5 hat. Die Liste wird je Fenster neu gerechnet.
- **Abgabedruck A (8c, 1a):** aus dem Verkäufer gerechnet, nie gewürfelt: Kader über dem Maximum, Rang im Kader (ab Platz 9 steigend), knappe Kasse oder Verlust mit dem teuersten Gehalt außerhalb der besten 6, letztes Vertragsjahr, Wechselwunsch. Abschlag `−10 % − 40 % × A`, Boden 0,25 × Marktwert. Top 6 nie über 0,3.
- **Verfügbarkeit:** zu haben (gelistet), nur gegen Aufpreis (+20 bis +40 %), nicht zu haben (Rang 1 und 2, Mindestkader). Schalter `topSechsHandel` öffnet Rang 3 bis 6 gegen Aufpreis (H5: kaum Wirkung).
- **Käufer-Bewertung:** Nutzen N als Näherung von buyUtility minus stopUtility (Lücke zur Nummer 6 und 8 im eigenen Kader, Fit, Ehrgeiz, Mindestkader), Ersatz-Deckel (Faktor 0,5, 80 % des Nutzens), Stufen-Deckel 2,5 / 1,8 / 1,5, Kaufbudget aus der Bilanz mit Reservierung, höchstens 2 Gebote je Team.
- **Gebot:** `Richtpreis + Eifer × Wissensgrad × (ZB − Richtpreis)`, Eifer 0,35; im Wettstreit zahlt der Sieger 5 % des Marktwerts über dem Nachgebot des Zweiten (Eifer 0,80). Wissensgrad je Team 0,75 bis 1,0 (Näherung des Nebels).
- **Gelegenheitskauf:** bei gelisteten Spielern unter 80 % des normalen Richtpreises sinkt die Nutzen-Schwelle um 15 %, ein Kauf je Team und Saison.
- **Gebotsrunden (`marktRunden`, Standard 5):** wer in einer Runde leer ausgeht, bietet auf die übrigen Angebote nach. **Das ist der Hebel, der die Zahl hebt**, siehe unten.
- Weitere Hebel: `tauschBudget` (erwarteter Erlös der eigenen Liste zählt als Kaufbudget, Standard 0,6), `listeUnterMin` (Verkäufer dürfen mit Liste bis 2 unter den Wunschkader von 13 fallen und füllen danach auf), `abgabeStapel` (`mult` wie im Konzept, `tief` = nur der tiefere Abschlag), `bedarfBisMax` (Käufer bieten bis 15), `bedarfStaerke`, `wissen`, `gelegenheit`, `abgabeDruck`, `eiferWettstreit`.
- Trichter je Saison als Kennzahl (`handel.gelistet`, `gebote`, `keinBudget`, `ausBudget`, `ausVerkaeuferMin`, `spielerMitGebot` ...), damit man sieht, wo Handel verloren geht.

Aufruf: `npx tsx scripts/wirtschafts-modell/szenarien.ts --satz handel --laeufe 8 --saisons 5 --out ordner` (rund 2 Minuten für 10 Szenarien mal 3 Faktoren mal 8 Läufe). Test: `tests/wirtschafts-modell.test.ts`, Block „W1“.

## Warum es vorher so wenig war (Befund aus dem Trichter)

1. **Alle wollen dasselbe.** Jedes Team bietet auf die zwei besten Schnäppchen; nur etwa 10 verschiedene Spieler bekamen überhaupt ein Gebot. Mit mehreren Runden weichen Käufer, die leer ausgehen, auf andere Listenspieler aus (3 → 40 zwischen Teams).
2. **Kasse.** Die Hälfte der Käufer-Fenster hat unter 3 C frei (Kasse ≈ Rücklage). Das ist die Wirtschaft des Modells, nicht ein Fehler: Handel zwischen Teams ist ein Nullsummenspiel und läuft über Erlöse. `tauschBudget` 1,0 (H7) hilft nur wenig.
3. **Mindestkader der Verkäufer.** Wer bei 13 steht, darf nichts abgeben; mit `listeUnterMin` 2 und Auffüllen aus dem Pool oder in der nächsten Runde löst sich das.
4. Der Gelegenheitskauf greift im Modell **nie** (0 Fälle): die Preise gelisteter Spieler liegen durch den Abgabedruck ohnehin unter dem Nutzen. Er bleibt als Schalter, ist aber für die Zahl unwichtig.

## Was nicht stimmt oder offen bleibt (ehrlich)

- **Ablöse ÷ Marktwert liegt bei 0,4**, das Band „0,9 bis 1,3“ und „90 % der Ablösen im Mittelfeld zwischen 0,6 und 1,5 × MW“ sind verfehlt (auch im Markt von V2 liegt der Wert bei 0,3). Ursache ist das Zusammenspiel dreier Konzept-Faktoren: Bracket-Faktor des heutigen Spiels, Vertragsfaktor (letztes Vertragsjahr 0,35 bis 0,55) und Abgabedruck (bis −50 %), die multipliziert werden. `abgabeStapel=tief` (nur der tiefere Abschlag, H8) hebt den Wert nur auf 0,47. **Ablöse ÷ Richtpreis liegt bei 1,03 bis 1,05** und damit am unteren Rand des Konzept-Bands 1,05 bis 1,20. **PM-Entscheidung 19.12.: Das Band bleibt** (mindestens 90 % der Mittelfeld-Ablösen zwischen 0,6 und 1,5 × MW, Ø etwa 0,97 × MW laut 8a). Ablöse 0,4 × MW gilt als unplausibel; die Preisbildung (Stapelung der Faktoren) wird in einem eigenen Folgeauftrag korrigiert, nicht in diesem PR. Dieser PR hält nur den Befund fest.
- Käufe bei Abgabedruck verschieben **Vermögen zwischen Teams** (Verkäufer verlieren, Käufer gewinnen), nicht in der Summe. Die Verteilung (Gini 0,10) ist unverändert, die Summe stabil.
- **Nicht modelliert:** Zusage des Spielers (Reputation, Fit, Tyrael-Regel) und Absagen, Moral-Folgen der Liste (Frage 14), Vetorecht, echte Scouting-Warteschlange (Wissensgrad ist eine feste Näherung je Team), Schatten-Klubs als Käufer, Alter. Die Zusage würde die Zahl **senken**; bei 39 zwischen Teams ist Luft bis zur Messlatte 30.
- Nutzen N ist eine **Näherung** von `buyUtility`/`stopUtility`, nicht die echte Rechnung; bevor das ins Spiel geht, muss die echte KI-Rechnung gegen diese Näherung geprüft werden (Konzept 17).
- Wechsel gesamt 134 enthält 29 Auslandsverkäufe und 66 Käufe aus dem Pool; „zwischen Teams“ sind 39.

## Nächster Schritt (Vorschlag, nichts davon bestellt)

H4 als Grundlage für die Scheibe „Transferliste und Käufer-Gebote“ (Stempel `kaeuferGebot`, Rückweg `alt`) nehmen und vorher entscheiden: (1) Preisbildung korrigieren, bis das Mittelfeld-Band stimmt (Folgeauftrag, siehe oben), (2) Zahl der Gebotsrunden im Spiel (im Spiel entsprechen sie mehreren Abschluss-Läufen je Fenster oder dem Nachbieten der Inbox), (3) ob die Zusage des Spielers als eigener Modell-Schritt vor dem Bau eingerechnet wird.
