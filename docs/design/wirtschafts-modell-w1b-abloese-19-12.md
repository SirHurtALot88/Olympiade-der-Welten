# Wirtschafts-Modell W1b: Ablöse-Höhe normieren (19.12.)

Nur Werkzeug unter `scripts/wirtschafts-modell/`, keine Spielwirkung, kein Stempel. Grundlage: Gesamtkonzept 8, 8a, 8c. Alle Zahlen sind **Modellzahlen**, keine Messung am Spiel. Tabellen: `/mnt/project-files/wirtschafts-modell/w1b/` (`bericht.md`, `normierung.json`).

## Problem

Im W1-Stand (H4) liegt die gezahlte Ablöse bei **0,41 × Marktwert** (Mittelfeld im Band 0,6 bis 1,5: 13 %). Die Zerlegung der 929 Ablösen im Modell zeigt, woher das kommt:

| Faktor | Ø bei den Verkäufen | Ursache |
| --- | --- | --- |
| Vertragsfaktor (0 / 0,35 / 0,55 / 0,85 / 1,0) | 0,61 | Startverträge haben alle 1 Jahr; zur Mitte bleiben 10 Spieltage Rest, das gibt 0,35 |
| Abgabedruck und Liste | 0,65 | fast jede Ablöse ist gelistet und bekommt −10 % bis −50 % |
| Bracket-Faktor | 0,83 | Verkauft werden meist die Schwachen ihrer Stufe (Liga-Schnitt 0,96) |
| Wechselwunsch | 0,94 | ×0,75 |

Die Faktoren werden multipliziert. Das Produkt liegt bei etwa 0,3 bis 0,4.

## Was gebaut ist (alle Schalter nur im Modell, Standard `ablNorm=alt` = W1 unverändert)

- `ablNorm: "norm"` schaltet die Normierung ein (nur mit `kaeufer=8c`).
- **Vertrag flach:** ab 20 Spieltagen Rest (eine Saison) gilt 1,0, kein Laufzeit-Abschlag. Darunter fällt der Faktor linear: 10 Spieltage Rest = `vertragHalb` (0,65), 0 = 0. Restlaufzeit wirkt also nur unter einem Jahr (Chris).
- **Abgabedruck nur für Überzählige:** Preisabschlag nur für Spieler ab dem Wunschkader (Rang ≥ 7 und ≥ `opt`), steigend, über dem Maximum voll. Letztes Vertragsjahr, Wechselwunsch und knappe Kasse lassen den Spieler weiter auf die Liste setzen, drücken den Preis aber nicht mehr (`abgabeDruckUeberzaehlig`).
- `bracketStaerke` (1 = unverändert, 0,5 = halbe Abweichung von 1), `listeBasis` (Grundabschlag der Liste, 0,95 → 1,0), `wunschFaktor` (0,75), `richtNorm` (Faktor auf den Richtpreis), `nutzenNorm` (Faktor auf die Zahlungsbereitschaft der Käufer).
- **Ausland rechnet in allen Szenarien nach der W1-Formel weiter**, damit der Geldfluss gleich bleibt und die Vermögensbilanz vergleichbar ist (ein höherer Richtpreis hatte sonst über das Ausland Geld erzeugt).
- Verkäufe tragen jetzt `verf`, `druck`, `bracket`, `wunsch` für die Zerlegung.
- Neues Skript `normiere-abloese.ts` (Szenarien N0 bis N13, Zerlegung, `--nur N4,N12`, `--kalibriere` mit Kopplung `--kopplung`). Aufruf: `npx tsx scripts/wirtschafts-modell/normiere-abloese.ts --laeufe 8 --saisons 5 --out ordner` (rund 4 Minuten). Tests: Block „W1b“ in `tests/wirtschafts-modell.test.ts`, darunter ein Test, dass die neuen Schalter bei `ablNorm=alt` nichts verändern.

## Ergebnis (8 Läufe, Saison 3 bis 5, Faktor 1,0, Mittel)

| Szenario | Ablöse ÷ MW | Mittelfeld im Band | Ablöse ÷ Richtpreis | zwischen Teams | Vermögen %/Saison | Notkredit |
| --- | --- | --- | --- | --- | --- | --- |
| N0 W1-Stand (H4) | 0,41 | 13 % | 1,05 | 39 | +0,2 | 0,5 |
| N1 nur Vertrag flach (Abgabedruck wie W1) | 0,47 | 23 % | 1,03 | 38 | +0,2 | 1,5 |
| N2 Vertrag flach + Abgabedruck nur Überzählige | 0,61 | 77 % | 1,03 | 34 | +0,2 | 2,6 |
| N4 Vertrag flach + nur Überzählige + Bracket halb + Liste ohne Grundabschlag | 0,69 | 90 % | 1,02 | 29 | +0,1 | 2,7 |
| N11 N4 + 8 Gebotsrunden | 0,71 | 93 % | 1,02 | 40 | +0,2 | 2,5 |
| **N12 N11 + Halbjahr-Faktor 0,8** | **0,76** | **99 %** | 1,01 | **33** | **+0,3** | **2,2** |
| N13 N12 + Niveau ×1,1 (Zahlungsbereitschaft ×1,2) | 0,82 | 99 % | 1,01 | 36 | 0,0 | 3,7 |
| N10 Niveau ×1,2, Halbjahr 0,8, Wechselwunsch 0,85 | 0,88 | 100 % | 1,01 | 26 | +0,1 | 4,5 |

Faktor 0,82 und 1,24 für N12: Ablöse ÷ MW 0,70 und 0,77, Mittelfeld 93 % und 97 %, zwischen Teams 25 und 40, Vermögen −1,9 und +5,0 %, Notkredit 7,9 und 0,0.

## Was die Zahlen sagen

1. **Die Stapelung war die Ursache, der Abgabedruck der größte Hebel.** Nur der flache Vertrag hebt 0,41 auf 0,47. Erst die Beschränkung des Abgabedrucks auf Überzählige bringt den großen Sprung (0,47 → 0,61), weil im W1-Stand fast jeder Verkauf (878 von 929) unter Druck und damit mit −10 % bis −50 % lief: Letztes Vertragsjahr, Wechselwunsch und knappe Kasse zählten alle als Druck. Bracket mit halber Spreizung (+0,06), Liste ohne Grundabschlag (+0,02), acht Gebotsrunden (+0,02) und der mildere Halbjahr-Faktor (+0,05) tragen den Rest. (N1 stammt aus einem eigenen Lauf mit gleichen Einstellungen, `bericht-n1-n2.md`.)
2. **Ø 0,97 × MW ist bei den tatsächlich verkauften Spielern nicht erreichbar, ohne den Handel oder die Kassen zu brechen.** Die Verkauften sind eine Auswahl: unten in ihrer Stufe (Bracket 0,88 statt 0,96), 13 % mit Wechselwunsch, die meisten mit einem halben Jahr Rest, weil die meisten Geschäfte zur Mitte laufen. Hebt man nur den Richtpreis, liegt die Zahlungsbereitschaft der Käufer darunter und der Handel bricht ein (Richtpreis ×2: Ø 0,95, aber nur 3 Geschäfte zwischen Teams). Hebt man Preis und Zahlungsbereitschaft gemeinsam (N13, N10), steigt der Ø auf 0,82 bis 0,88, dafür wächst der Notkredit auf 3,7 bis 4,5 (Teams mit knapper Kasse kaufen weniger, Verkäufer horten): Latte 3 wird gerissen. Preis × Menge ist durch die Kassen begrenzt: Je höher der Preis, desto weniger Käufer können zahlen.
3. **Auf Formel-Ebene ist das Ziel erreicht:** Ein Spieler mit einer Saison oder mehr Rest, ohne Wechselwunsch und ohne Liste, kostet MW × Bracket (Liga-Schnitt 0,95 bis 0,98) = etwa 0,96 × MW, wie in 8a gefordert. Die Zahl der Ablösen (0,76) liegt unter 0,97, weil die Verkauften nicht der Durchschnitt sind. Selbst Verkäufe mit mindestens einer Saison Rest liegen bei 0,81, weil auch sie unten in der Stufe stehen.
4. **Ablöse ÷ Richtpreis bleibt bei 1,01 bis 1,05 (Latte 1,05 bis 1,20 verfehlt).** Die Zahlungsbereitschaft liegt im Modell nahe am Richtpreis, der Eifer-Anteil darüber ist klein; Eifer 0,5 gibt nur 1,03. Das ist ein Zeichen, dass die Näherung des Nutzens N und der Richtpreis fast dieselbe Zahl sind. Mehr Spielraum müsste aus der echten `buyUtility` kommen (Konzept 17), nicht aus einem Handwert.
5. **Mittelfeld im Band 0,6 bis 1,5: ab N12 99 %**, Ablöse über 2,0 × MW außerhalb der Spitze: 0. Beide Bänder aus 8c stehen.

## Beschluss für P1b (PM-Entscheidung 19.12., nichts bestellt)

**N12 wird übernommen.** Die Empfehlung unten gilt damit als Beschluss. Zusätzlich entschieden: Der Bracket-Faktor wirkt in der Ablöse mit halber Spreizung (Anzeige von Marktwert und Verkaufswert bleibt unverändert). Zielband für tatsächlich Verkaufte: **0,7 bis 0,9 × MW** (verkauft werden meist die Schwächeren ihrer Stufe); auf Formel-Ebene bleibt das Ziel etwa 0,96. Startwerte für `abloeseFuer` im Spiel:

- Vertragsfaktor: 1,0 ab 20 Gesamtspieltagen Rest (eine Saison), 0,8 bei 10 Spieltagen, 0 bei 0, dazwischen linear. Kein Abschlag für Laufzeit darüber (Chris).
- Bracket-Faktor mit halber Spreizung in der Ablöse: `1 + 0,5 × (Faktor − 1)`, also 0,83 bis 1,33. Der Verkaufswert (VK) für Vertragsende und Draft-Vorrecht bleibt der volle heutige Faktor. Entschieden (Konzept 8a sagte „unverändert“): Nur so liegt das Mittelfeld im Band; mit vollem Bracket sind es 75 bis 85 %.
- Liste: kein Grundabschlag allein durch das Listen. **Abgabedruck nur für Überzählige** (Kader über Wunschkader und nicht unter den besten 6), Abschlag −10 % − 40 % × A wie im Konzept. Das ist der wirksamste Teil der Normierung.
- Wechselwunsch ×0,75 unverändert (×0,85 hebt den Ø nur um 0,03).
- Gebotsrunden im Spiel: das Modell braucht acht, um 30 und mehr Geschäfte zwischen Teams zu halten; im Spiel entspricht das mehr Nachbiet-Runden im Abschluss (offen, wie viele die Inbox tragen kann).
- Preisniveau: Faktor 1,0 (N12). Ein Anheben auf ×1,1 (N13) bringt 0,82 und kostet im Modell einen Notkredit-Platz mehr (3,7 gegen 2,2); das entscheidet Chris, wenn er 0,8 lieber als 0,76 will. **Beschluss: Zielband für die Messung am Spiel „Ablöse ÷ MW der Verkäufe 0,7 bis 0,9, Richtpreis eines Durchschnitts-Spielers 0,95 bis 1,0“**; 0,97 gilt für die Formel, nicht für die Auswahl der Verkauften.
- Latte „Ablöse ÷ Richtpreis 1,05 bis 1,20“ erst mit der echten Käufer-Rechnung prüfen.

## Nicht modelliert und offen

Zusage des Spielers, Moral-Folgen, Vetorecht, echte Scouting-Warteschlange und die echte `buyUtility` bleiben wie in W1. Der Kassen-Deckel (Preis × Menge ≈ konstant) ist eine Eigenschaft des Modells mit Σ Kasse ≈ Rücklage; ändert sich die Geldmenge (Liga-Faktor, Sponsor-Topf), verschiebt sich der Punkt.
