# Wirtschafts-Modell W0b: freie Entwicklung, Topf-Rückfederung, Ausland, Gehaltskurve (19.12.)

Scheibe W0b aus `gesamtkonzept.md` Abschnitt 18, aufgesetzt auf PR #2551 (Version 2 des Modells). **Modellzahlen, keine Messung am Spiel.** 10 Läufe je Zeile, 5 Saisons, 40 Teams; wo „Mittel Saison 3 bis 5“ steht, ist die Übergangs-Saison 2 (alle Draft-Verträge laufen zugleich aus) bewusst weggelassen. Keine Claude-API, keine Arena, keine echten Saisonläufe. Aufruf und Rezepte: Abschnitt 11.

## 0. PM-Entscheidung (19.12., Koordinator, Chris hat das Balancieren übertragen)

Zielrichtung für den Transfer-Neubau (Modellzahlen, vor dem Einbau Gegenprobe auf einer Kopie):
- **Paket Z7:** Topf-Aufschlag +12 %, Rückfederung sofort 50 %, Ausland 0,25.
- **Entwicklung „neu6“:** Spreizung **1,4** als Mittelweg (Chris will schnelleres Steigen und Fallen als +/−16; k 1,15 gibt Top ≈ +15, k 1,9 gibt Top ≈ +25).
- **Ablösefrei nur bei ausgelaufenem Vertrag** bleibt. **Laufzeit-Abschlag entfällt.**
- **Handel zwischen Teams** ist offen und kommt in einem eigenen Schritt (Abschnitt 8).

---

## 1. Kurzfassung

1. **Freie Entwicklung ist für die Wirtschaft neutral** (Vermögen, Notkredit, Kassen und Gehälter bleiben innerhalb der Streuung), solange der Liga-Schnitt der Netto-Entwicklung auf 0 gezogen wird und der Marktwert nach Rang in der ganzen Liga rechnet (so macht es das Spiel). Was sich ändert, ist die **Dramatik**: Stufenwechsel je Saison 5,5 % (heute) → 10,5 % (Top +15) → 17 % (Top +25) → 23 % (Top +35); Spieler mit mehr als ±20 je Saison: 0 → 0 → 14 → 33. **Empfehlung an den Alter-Thread:** `entwicklungsRegel` „neu6“ mit Spreizung 1,15 (Top-10 etwa +15, größter Wert +18, Schnitt 0, Potenzial-gebunden) als erste Stufe; 1,9 (Top +25) nur wenn Chris ausdrücklich dramatischere Karrieren will; +35 nicht.
2. **Die Grenzen ±16 fallen praktisch nicht ins Gewicht, solange die Spitze bei +15 liegt.** Echte „Freiheit“ (Spieler über +20) beginnt erst bei Spreizung 1,5 und mehr. Das ist eine Design-, keine Geldfrage.
3. **Der Marktwert reagiert viel stärker, als das Modell bisher rechnete.** Die echte Rang-Rechnung des Spiels gibt für +15 Netto etwa **+10 %** Marktwert (mittlere Stufen), das Modell mit Netto ÷ 12 nur +5 %. Geeicht wird mit **Netto ÷ 7** (neuer Schalter `nettoProRating`). Das ändert die Geld-Ergebnisse von Version 2 nicht (die Entwicklung ist neutral), aber jede Marktwert-Aussage.
4. **Ein einzelner Geldhebel reicht nicht.** Mit „ablösefrei nur bei ausgelaufenem Vertrag“ fällt das Liga-Vermögen bei Faktor 1,0 um 2,6 % je Saison und 10 von 40 Teams sind im Notkredit (heute 0,6 % und 1,6). **Alle Bänder trifft nur die Kombination Z7:** Topf-Grundaufschlag +12 %, Rückfederung 50 % bei schlechtem Faktor, Auslandsverkäufe (Chance 0,25 je gelistetem Spieler und Fenster). Zahlen: Abschnitt 5.
5. **Rückfederung allein hilft nur bei schlechtem Faktor**, dort aber stark: „Boden F = 1“ senkt die Notkredit-Teams bei Faktor 0,82 von 34 auf 14 und die Schulden von 1.126 auf 273 C. Bei Faktor 1,0 tut sie nichts.
6. **Reger Handel ist nicht erreicht, in keinem Szenario.** Spielerwechsel je Saison 46 bis 97 (Vorschlag: mindestens 120), **zwischen den 40 Teams nur 2 bis 4** (Vorschlag: mindestens 30). Auslandsverkäufe und mehr Geld heben die Gesamtzahl, beleben aber den Markt zwischen den Teams nicht. Das ist der größte offene Punkt (Abschnitt 8).
7. **Der pauschale Laufzeit-Abschlag ist für die Wirtschaft belanglos** (ohne Abschlag: Notkredit 10,3, mit heutigem Abschlag 10,2). Er kann bedenkenlos durch ein Football-Manager-artiges Vertragsmanagement ersetzt werden.
8. **Gehaltskurve L1** verschiebt die Verteilung, nicht die Geldmenge: Gehalt÷Marktwert der Spitze 0,24 → 0,30, des unteren Viertels 0,29 → 0,27; Notkredit und Sponsor-Topf unverändert; **die Luxussteuer verdoppelt sich fast** (Σ 14,5 → 26,3 C, Teams über Linie 1: 3,1 → 4,6). Abschnitt 7.
9. **Benchmark-Spieler:** Der Marktwert eines Spielers ist nach oben bei **130** gedeckelt (20 Disziplinen × 6,5), nach unten bei 2,3. Ein Mittelklasse-Spieler (MW 44) kommt mit +25 Netto je Saison in 5 Jahren auf 91, ein Spieler um 20 auf 39 bis 44; ein Superstar (114) kann kaum noch steigen (+12 %), kann aber in 5 Jahren auf 47 fallen. Abschnitt 6.

## 2. Was neu im Modell ist (alle Schalter aus = Version 2, gleiche Zahlen)

| Schalter | Wirkung |
| --- | --- |
| `entwicklung=frei`, `spreizung`, `absturz`, `potenzialBindung`, `schnittZiel` | Entwicklung ohne die Grenzen −18/+20 (nur Sicherung ±80). Verteilung 10/20/40/20/10 bleibt, Mittelwert und Streuung der Gruppen mal `spreizung`, Abstürze zusätzlich mal `absturz`. Potenzial-Bindung: Wachstum schrumpft zur Decke (unter 5 Rating Luft anteilig, über der Decke null), Spieler mit viel Luft steigen eher auf. `schnittZiel=0`: der Ligafaktor zieht den Liga-Schnitt auf 0. Potenzial je Spieler aus der Spiel-Formel (Zug zwischen Ist-Sternen und 5 Sternen, fest je Spieler-Id). |
| `mwModus=rang` | Marktwert nach Rang in der ganzen Liga (wie `applyRankTableMarketValuesToGameState`): Summe bleibt gleich, Spieler ohne Team entwickeln sich nicht und rutschen im Rang. |
| `nettoProRating` | Netto-Punkte je Rating-Punkt. 12 (Version 2), **7 geeicht** an der echten Rang-Rechnung (Abschnitt 6). |
| `rueckfederung`, `rueckModus`, `topfAufschlagSchlecht` | Topf bei F < 1: Anteil des Fehlbetrags (1 − F) fließt sofort oder im Folgejahr zurück; fester Aufschlag nur in schlechten Jahren. `hebelTopf` (immer) gab es schon. |
| `auslandChance`, `auslandStark`, `auslandSchwach` | Näherung der vier Schatten-Kontinente: Ein gelisteter Spieler, den kein Team der 40 kauft, geht mit dieser Chance je Fenster ins Ausland (Preis = Richtpreis × 1,15 bei einem starken, × 0,80 bei einem schwachen Kontinent, gleich wahrscheinlich). Geldzufluss für den Verkäufer, der Spieler landet im Pool. Nur `preis=neu`. |
| `laufzeitRabatt` | Gehaltsabschlag für lange Verträge: 1 = heutige mittlere Faktoren (2 Jahre 0,945 … 5 Jahre 0,721), 0 = keiner. |
| `gehaltsKurve` | Gehaltskurve L1 (Vorschlag in `gehalt-fm-vergleich.md`): Faktor nach Marktwert-Perzentil, stetig, auf die Vertragssumme normiert. |
| `kaderLuft` | Käufer dürfen bis 15 statt bis zum Wunschkader bieten. **Wirkt nicht** (Abschnitt 8), bleibt aus. |
| Kennzahlen | `handel` (Wechsel gesamt, zwischen Teams, Ausland, Pool), `gehalt` (Gehalt÷MW Spitze und unten, Teamgehälter, Luxussteuer-Näherung), erweiterte `entwicklung` (Spitze, Absturz, Stufenwechsel, Marktwert-Änderung, Luft zum Potenzial). Neue Zielbänder: Spitze +12 bis +18, Handel. Das alte Band „kein Spieler über +20“ ist für die freie Entwicklung gestrichen. |

## 3. Entwicklung ohne die alten Grenzen

**Tabelle** (Faktor 1,0, Mittel Saison 3 bis 5, 10 Läufe)

| Szenario | Top-10 Ø | Flop-10 Ø | Max / Min | über +20 / unter −20 (Spieler je Saison) | Stufenwechsel je Saison | Liga-Schnitt Netto | Vermögen %/Saison | Notkredit (von 40) | Kasse Median |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| E0 heute | +13.2 | -13.0 | +16 / -16 | 0 / 0 | 5.5 % | -0.01 | -2.2 | 9.5 | 23 |
| E1 heute, echte Reaktion | +13.0 | -13.0 | +16 / -15 | 0 / 0 | 9.1 % | +0.00 | -2.1 | 10.9 | 21 |
| E2 frei Top +15 | +14.9 | -14.7 | +18 / -18 | 0 / 0 | 10.5 % | +0.00 | -2.6 | 10.3 | 23 |
| E3 frei Top +25 | +24.8 | -24.5 | +30 / -30 | 14 / 13 | 16.8 % | +0.00 | -2.4 | 10.1 | 22 |
| E4 frei Top +35 | +34.0 | -34.2 | +41 / -42 | 33 / 34 | 23.1 % | +0.00 | -2.4 | 10.2 | 23 |
| E5 +25, Absturz ×1,5 | +26.7 | -34.8 | +31 / -42 | 19 / 34 | 20.7 % | +0.00 | -2.8 | 11.3 | 21 |
| E6 +25 ohne Potenzial | +24.6 | -24.7 | +30 / -29 | 14 / 15 | 16.3 % | +0.00 | -2.4 | 10.9 | 22 |
| E7 +25 ohne Nachziehen | +24.3 | -24.5 | +29 / -29 | 14 / 13 | 17.3 % | -0.09 | -2.3 | 9.9 | 22 |

Lesehilfe: E0 ist Version 2 (Grenzen −18/+20, Netto ÷ 12). E1 ändert nur die Marktwert-Reaktion (÷ 7, Rang). E2 bis E4 sind die drei Spreizungen 1,15 / 1,9 / 2,6. E5 verstärkt die Abstürze, E6 lässt das Potenzial weg, E7 zieht den Schnitt nicht auf 0 (zeigt, dass die Potenzial-Decke den Schnitt nur um etwa −0,1 drückt, der Ligafaktor reicht also zum Nachziehen). **Vermögen, Notkredit und Kasse sind in allen Zeilen gleich** (Streuung etwa ±0,3 %-Punkte und ±1 Team). Stufenwechsel und Randwerte sind die Wirkung der Spreizung.

Zwei Folgen für das Gesamtkonzept: (a) bei Top +25 wechselt etwa jeder sechste Spieler jede Saison die Marktwert-Stufe, **Herauswachsen und Wechselwunsch (Abschnitt 5a) werden häufig**, der Anspruch muss das aushalten; (b) die Verkaufsfaktoren (Stufen und Rang) bekommen mehr Bewegung, die Vermögens-Verteilung ändert sich aber nicht (Gini gleich).

## 4. Topf bei schlechtem Faktor: Aufschlag und Rückfederung

Bänder: Vermögen bei 1,0 zwischen −2 und +1 %, bei 0,82 zwischen −6 und −1 %; Notkredit höchstens 4 (bei 1,0) bzw. 10 (bei 0,82) von 40.

| Szenario | F 1,0 Vermögen % | F 1,0 Notkredit | F 0,82 Vermögen % | F 0,82 Notkredit | F 0,82 Schulden Σ | Folge 1 / 0,82 / 1 / 1 / 1: Notkredit S3 → S5 | Folge: Schulden Σ S5 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T0 keiner | -2.6 ✗ | 10.3 ✗ | -8.3 ✗ | 33.8 ✗ | 1126 | 19.2 → 15.3 | 612 |
| T1 Aufschlag +4 % | -1.8 ✓ | 7.1 ✗ | -7.2 ✗ | 30.7 ✗ | 922 | 14.6 → 10.4 | 423 |
| T2 Aufschlag +8 % | -0.6 ✓ | 4.4 ✗ | -6.6 ✗ | 27.2 ✗ | 779 | 12.6 → 7.6 | 281 |
| T3 Aufschlag nur schlecht +8 % | -2.6 ✗ | 10.3 ✗ | -6.6 ✗ | 27.2 ✗ | 779 | 16.4 → 13.1 | 480 |
| T4 Rückfederung sofort 50 % | -2.6 ✗ | 10.3 ✗ | -5.6 ✓ | 24.1 ✗ | 619 | 15.4 → 13.6 | 463 |
| T5 Boden F = 1 | -2.6 ✗ | 10.3 ✗ | -3.3 ✓ | 13.6 ✗ | 273 | 10.8 → 12.0 | 320 |
| T6 Rückfederung Folgejahr 50 % | -2.6 ✗ | 10.3 ✗ | -5.0 ✓ | 24.6 ✗ | 631 | 12.8 → 12.6 | 470 |
| T7 +4 % und Rückfederung 50 % | -1.8 ✓ | 7.1 ✗ | -4.3 ✓ | 19.3 ✗ | 448 | 11.3 → 9.3 | 296 |
| T8 +4 % und Ausland 0,5 | -3.1 ✗ | 4.3 ✗ | -7.6 ✗ | 21.0 ✗ | 487 | 8.2 → 6.1 | 227 |

Die Folge „1 / 0,82 / 1 / 1 / 1“ zeigt die Erholung nach einem einzelnen schlechten Jahr: ohne Hebel bleiben 19 Teams in Saison 3 und 15 in Saison 5 im Notkredit (Schulden 612 C), mit Boden F = 1 sind es 11 und 12. Die Schulden sind das Problem, nicht das einzelne Jahr: Der Zins (7 bis 20 %) frisst die Erholung.

## 5. Kombinationen gegen die Ziele

| Kombination | F 1,0: Vermögen % / Notkredit | F 0,82: Vermögen % / Notkredit | F 1,24: Vermögen % / Notkredit | Kasse Σ (1,0) | Wechsel je Saison (1,0), davon zwischen Teams | alle Bänder |
| --- | --- | --- | --- | --- | --- | --- |
| Z1 Topf +8 % | -0.6 ✓ / 4.4 ✗ | -6.6 ✗ / 27.2 ✗ | +4.0 ✓ / 0.1 ✓ | 1308 | 50, 2.9 | ✗ |
| Z2 Topf +12 % | +0.0 ✓ / 2.5 ✓ | -5.6 ✓ / 24.1 ✗ | +4.9 ✓ / 0.0 ✓ | 1515 | 49, 3.1 | ✗ |
| Z3 Topf +15 % | +0.6 ✓ / 1.6 ✓ | -4.9 ✓ / 19.5 ✗ | +5.4 ✓ / 0.0 ✓ | 1684 | 46, 3.6 | ✗ |
| Z4 Topf +8 % und Ausland 0,5 | -2.1 ✗ / 2.8 ✓ | -6.8 ✗ / 18.7 ✗ | +3.0 ✓ / 0.2 ✓ | 993 | 97, 2.4 | ✗ |
| Z5 Topf +12 % und Ausland 0,25 | -0.9 ✓ / 1.6 ✓ | -5.8 ✓ / 18.9 ✗ | +4.3 ✓ / 0.1 ✓ | 1226 | 78, 2.8 | ✗ |
| Z6 Topf +8 %, Boden F=1, Ausland 0,5 | -2.1 ✗ / 2.8 ✓ | -2.7 ✓ / 4.4 ✓ | +3.0 ✓ / 0.2 ✓ | 993 | 97, 2.4 | ✗ |
| Z7 Topf +12 %, Boden 50 %, Ausland 0,25 | -0.9 ✓ / 1.6 ✓ | -3.7 ✓ / 9.7 ✓ | +4.3 ✓ / 0.1 ✓ | 1226 | 78, 2.8 | ✓ |

Bänder (Vorschlag): Vermögen bei 1,0 zwischen −2 und +1 % je Saison, bei 0,82 zwischen −6 und −1 %, bei 1,24 zwischen +1 und +6 %; Notkredit höchstens 4 von 40 bei 1,0 und 1,24, höchstens 10 bei 0,82. Chris' Ziel für 1,0 war −1 bis +1 %; das trifft Z2, Z3, Z5 und Z7.

**Einordnung der Größe:** Topf +12 % bedeutet etwa +10 C Sponsor je Team und Saison (Sponsor Ø 60 → 66 bei +8 %), in der Liga rund +290 C je Saison oder 2 % des Liga-Vermögens. Das ist **Geld aus dem Nichts im Sinn von „Sponsoren zahlen mehr“** und muss ausdrücklich so gewollt sein. Wer das nicht will, hat in den Zahlen keinen anderen Weg gefunden: Einnahmen- und Gehaltshebel verpuffen im Topf (Version 2), der Pool ablösefrei schafft Wert (Abschnitt 9).

## 6. Benchmark-Spieler: Attribute → Marktwert (echte Rang-Rechnung, ohne Verkaufsfaktor)

Zwölf Attribute → Rohwert je Disziplin (offizielle Matrix) → Rang in der Liga → Disziplin-Wert → Rang → Marktwert je Disziplin (`rank-to-discipline-market-value.json`) → Summe über 20 Disziplinen. Der Rest der Liga bleibt dabei stehen (im Spiel entwickeln sich die anderen auch). Zuerst die Probe: Die Kette gibt für die 2.984 Spieler im Mittel 0,2 C Abweichung zum gespeicherten Marktwert (größte 1,9). Netto wird gleichmäßig auf alle zwölf Attribute verteilt (je Attribut Netto ÷ 12, bei 0 und 100 abgeschnitten). Potenzial aus der Modell-Formel, nicht aus einem Spielstand.

Obergrenze des Marktwerts (alle zwölf Attribute 100, Rang 1 in allen 20 Disziplinen): **130.0** (20 × 6,5). Untergrenze (alle 0): 2.3. Höchster Marktwert heute: 113,4 (Lyranael); neu gerechnet 114,4.

| Spieler (Rolle) | MW heute | +15/Saison nach 1 / 3 / 5 Saisons | +25 nach 1 / 3 / 5 | +35 nach 1 / 3 / 5 | −15 nach 1 / 3 / 5 | −35 nach 1 / 3 / 5 |
| --- | --- | --- | --- | --- | --- | --- |
| Kaito (Rohdiamant; Luft 38) | 17.2 | 19 / 23 / 28 (+61 %) | 20 / 28 / 39 (+129 %) | 22 / 34 / 54 (+214 %) | 16 / 13 / 11 (-37 %) | 14 / 9 / 6 (-65 %) |
| Othrama (Schwach heute, hohes Potenzial; Luft 49) | 6.9 | 8 / 9 / 11 (+63 %) | 8 / 11 / 15 (+118 %) | 9 / 13 / 21 (+206 %) | 6 / 6 / 5 (-27 %) | 6 / 5 / 4 (-45 %) |
| Kagehana (Mittelklasse; Luft 15) | 43.9 | 48 / 59 / 72 (+64 %) | 51 / 72 / 91 (+106 %) | 55 / 84 / 104 (+137 %) | 40 / 33 / 27 (-38 %) | 35 / 22 / 14 (-68 %) |
| Die Liebenden (Spezialist; Luft 28) | 20.2 | 22 / 25 / 28 (+36 %) | 23 / 28 / 32 (+59 %) | 24 / 30 / 38 (+90 %) | 18 / 16 / 15 (-27 %) | 17 / 13 / 10 (-49 %) |
| Holo Naiara (MW um 20, kaum Luft; Luft 0) | 19.6 | 21 / 26 / 33 (+67 %) | 23 / 33 / 44 (+127 %) | 24 / 40 / 62 (+216 %) | 18 / 15 / 12 (-38 %) | 16 / 10 / 7 (-66 %) |
| Sovereign (Star; Luft 5) | 60.3 | 65 / 74 / 83 (+37 %) | 68 / 83 / 93 (+54 %) | 71 / 89 / 101 (+68 %) | 56 / 46 / 39 (-36 %) | 49 / 32 / 21 (-66 %) |
| Severiel (Superstar; Luft 0) | 114.4 | 118 / 122 / 125 (+10 %) | 120 / 125 / 128 (+12 %) | 121 / 127 / 130 (+13 %) | 111 / 99 / 87 (-24 %) | 104 / 73 / 47 (-59 %) |
| Mitsuhiko (Oberes Mittelfeld; Luft 10) | 29.4 | 32 / 39 / 48 (+65 %) | 34 / 48 / 66 (+125 %) | 37 / 59 / 83 (+184 %) | 27 / 22 / 18 (-38 %) | 24 / 15 / 10 (-67 %) |

Schritt-Wirkung einer einzelnen Saison (Stichprobe je Stufe, gleichmäßig auf alle zwölf Attribute), echte Rang-Rechnung gegen die Kurve des Modells:

| Stufe | +15 echt | +35 echt | −15 echt | −35 echt | +15 Kurve ÷12 | +15 Kurve ÷7 |
| --- | --- | --- | --- | --- | --- | --- |
| MW unter 5 | +7.4 % | +18.4 % | -5.7 % | -12.6 % | +13.9 % | +24.4 % |
| MW 5 bis 15 | +9.6 % | +24.0 % | -8.6 % | -18.7 % | +7.2 % | +12.6 % |
| MW 15 bis 30 | +10.0 % | +24.9 % | -9.2 % | -19.9 % | +5.8 % | +10.2 % |
| MW 30 bis 60 | +9.7 % | +23.7 % | -9.0 % | -19.9 % | +4.9 % | +8.5 % |
| MW über 60 | +7.9 % | +18.4 % | -7.6 % | -17.6 % | +3.5 % | +6.1 % |

Lesehilfe: Zahlen in der Mitte sind der Marktwert nach 1 / 3 / 5 Saisons, in Klammern die Änderung nach 5 Saisons. Vollständig (je Saison, mit Schwerpunkt-Training und Potenzial-Decke, Kurve des Modells daneben): `benchmark.md`, `benchmark.csv`. Auffälligkeiten:

- **Obergrenze 130.** Wer in allen 20 Disziplinen Rang 1 hat, kommt auf 130; der heutige Spitzenmann (114) hat kaum 14 % Luft. Superstars steigen langsam, fallen aber schnell (−35 Netto je Saison: 114 → 47 in 5 Jahren).
- **Der Aufstieg ist fast gleich in Prozent**, ob der Spieler bei 7 oder bei 60 startet (+7 bis +10 % je +15 Netto); in Credits gewinnen die Stars am meisten (+5,5 C bei 60+ gegen +1,1 C bei 5 bis 15).
- **Schwerpunkt-Training steigert schneller** (Kaito +25 auf vier Attribute: +163 % statt +129 % in 5 Jahren), solange die Attribute nicht an 100 stoßen; der Spezialist „Die Liebenden“ hat seine besten Attribute schon fast voll und bleibt bei +4 %.
- **Potenzial-Decke:** Holo Naiara (Luft 0) bleibt mit Decke bei 19,6, ohne Decke steigt er auf 44. Die Decke bremst also stark, wo sie greift.
- **Das Modell war zu träge.** Kurve ÷ 12 gibt +5 % für +15 Netto (mittlere Stufen), die echte Rang-Rechnung +10 %. ÷ 7 liegt bei +8,5 bis +10 % und trifft die mittleren Stufen. Nur unter MW 5 ist die Kurve zu steil (+24 % gegen +7 %).

## 7. Gehaltskurve L1 (Zusatz des Koordinators)

| Szenario | Gehalt÷MW Spitze (oberste 5 %) | Gehalt÷MW unteres Viertel | Teamgehalt größtes / kleinstes | Gini Teamgehalt | Teams über Linie 1 / 2 | Luxussteuer Σ | Sponsor Ø je Team | Gini Vermögen | Vermögen %/Saison | Notkredit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K0 ohne Kurve | 0.243 | 0.290 | 110 / 58 | 0.093 | 3.1 / 0.1 | 14.5 | 59.6 | 0.123 | -2.6 | 10.3 |
| K1 Kurve halb | 0.270 | 0.280 | 116 / 58 | 0.093 | 4.0 / 0.4 | 22.7 | 60.0 | 0.110 | -2.8 | 10.0 |
| K2 Kurve L1 | 0.297 | 0.270 | 117 / 56 | 0.103 | 4.6 / 0.4 | 26.3 | 60.4 | 0.103 | -2.5 | 10.7 |
| K3 Kurve L1 + Topf +8 % | 0.290 | 0.270 | 118 / 56 | 0.103 | 4.6 / 0.2 | 23.7 | 66.4 | 0.103 | -1.0 | 4.9 |
| K4 heute ohne Kurve | 0.230 | 0.300 | 106 / 55 | 0.097 | 4.3 / 0.4 | 21.5 | 56.8 | 0.110 | -0.6 | 1.6 |
| K5 heute mit Kurve L1 | 0.300 | 0.270 | 116 / 56 | 0.107 | 5.3 / 0.7 | 38.5 | 61.4 | 0.087 | -0.6 | 4.0 |

K0 bis K3 sind die neue Welt (ablösefrei nur ausgelaufen), K4 und K5 das heutige Spiel mit der empfohlenen Entwicklung. Die Luxussteuer ist **genähert** (Linien 1,2 und 1,4 mal Median der Teamgehälter je Liga, Sätze 0,8 und 1,6 auf den Überschuss; das Teamgehalt ist das bezahlte Jahresgehalt, nicht das verhandelte, und die Abgabe wird im Modell nicht gebucht).

- **Verteilung:** Das größte Teamgehalt steigt von 110 auf 117, das kleinste fällt von 58 auf 56, der Gini der Teamgehälter von 0,093 auf 0,103. Die Spitze kostet 0,297 statt 0,243 vom Marktwert (Konzept-Ziel 0,33 bis 0,35 ist im Mittel der Saisons 3 bis 5 noch nicht erreicht, weil die Kurve nur auf neue Verträge und Verlängerungen wirkt).
- **Sponsor-Topf:** unverändert (Sponsor Ø 59,6 → 60,4 je Team, +1 %). Er folgt Gehaltssumme minus Plan-Einnahmen, und die Summe bleibt gleich (Gehalt Ø 82,4 → 83,1).
- **Geldmenge:** kein Effekt auf Vermögen (−2,6 → −2,5 %/Saison) und Notkredit (10,3 → 10,7).
- **Luxussteuer:** Σ 14,5 → 26,3 C (+81 %), im heutigen Spiel 21,5 → 38,5 (+79 %); Teams über Linie 1: 3,1 → 4,6 (heute 4,3 → 5,3), über Linie 2: 0,1 → 0,4. Der Vermögens-Gini sinkt (0,123 → 0,103; heute 0,110 → 0,087): Teams mit vielen Stars zahlen mehr, Breitenteams halten mehr Geld.
- **Urteil (Modell):** L1 ist wirtschaftlich unkritisch, die Nebenwirkung ist die höhere Luxussteuer. Wenn L1 kommt, Linien (1,2 / 1,4) oder Sätze (0,8 / 1,6) prüfen, sonst zahlen fast doppelt so viele Teams. Das Modell kennt nicht, wer die Abgabe bekommt und wie Teams darauf reagieren (Verkauf vor Stichtag).

## 8. Handel: das ungelöste Stück

Zielband (Vorschlag): mindestens 120 Wechsel je Saison, davon mindestens 30 zwischen den 40 Teams. **Kein Szenario erreicht es.** Zwischen den Teams sind es **2 bis 4 Käufe je Saison**, Gesamtzahl 46 bis 97 (heute, mit dem Verkauf an den „Markt“ ohne Gegenpartei: 127, aber ohne einen einzigen Käufer unter den 40).

- **Auslandsverkäufe** (Chance 0,25 bis 0,5) heben die Gesamtzahl um etwa 30 bis 40 und entlasten Kassen (Notkredit 10,3 → 7,7 bei 0,5), erzeugen aber keinen Handel zwischen den Teams.
- **Mehr Geld** (Topf +15 %): zwischen den Teams 3,6 statt 2,1. Das Geld ist also nicht der einzige Engpass.
- **Mehr Kaderluft** (Bieten bis 15 Spieler): kein Effekt (Probe mit drei Saatstämmen: 1,7 bis 3,7).
- **Ablösefreie** (Vertragsende) sind der Strom: Draft-Verträge enden nach Saison 1 (198 Käufe vom Pool in Saison 2), danach ist es still (33 in Saison 3).
- **Vermutung (nicht geprüft):** Die Käufer-Regeln des Modells (Nutzen gegen Preis, Ersatz-Deckel, höchstens zwei Gebote, Wunschkader) sind zu eng für Käufe unter den 40. Der Football Manager erzeugt Handel über viele Teams mit Überschuss und Bedarf, Wechselwunsch, Vertrag im letzten Jahr und Tausch. **Nächster Schritt** (eigener Thread): Handels-Mechanik im Modell (Überschuss-Teams verkaufen aktiv, Bedarf nach Position, Tausch, Kurzverträge), erst dann das Band prüfen.

## 9. Regel: ablösefrei nur bei ausgelaufenem Vertrag, und Laufzeit-Abschlag

| Szenario | F 1,0 Vermögen % | Notkredit | Kasse Σ | Wechsel (zwischen Teams, Ausland) | F 0,82 Vermögen % | Notkredit | Schulden Σ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R0 heute | -0.6 | 1.6 | 2171 | 127 (0.0, 0) | -4.6 | 15.5 | 379 |
| R1 ablösefrei nur ausgelaufen | -2.6 | 10.3 | 940 | 56 (2.1, 0) | -8.3 | 33.8 | 1126 |
| R2 alle Freien ablösefrei | +1.3 | 2.0 | 2913 | 52 (2.2, 0) | -6.0 | 21.4 | 747 |
| R3 ablösefrei ausgelaufen, ohne Handgeld | -2.1 | 11.5 | 908 | 53 (1.5, 0) | -7.9 | 32.0 | 1180 |
| R4 R1 + Ausland 0,5 + Topf +4 % | -3.1 | 4.3 | 892 | 93 (2.8, 30) | -7.6 | 21.0 | 487 |

Laufzeit-Rabatt (Football-Manager-Art ohne pauschalen Abschlag) (Mittel Saison 3 bis 5)

| Szenario | F 1,0 Vermögen % | Notkredit | Kasse Σ | Wechsel (zwischen Teams, Ausland) | F 0,82 Vermögen % | Notkredit | Schulden Σ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| V0 kein Laufzeit-Rabatt | -2.6 | 10.3 | 940 | 56 (2.1, 0) | -8.3 | 33.8 | 1126 |
| V1 halber Rabatt | -2.7 | 10.9 | 910 | 53 (1.9, 0) | -7.8 | 32.1 | 963 |
| V2 heutiger Rabatt | -2.6 | 10.2 | 938 | 53 (1.6, 0) | -7.2 | 30.2 | 847 |

- **R1 (die Regel) allein reicht nicht:** Die Quelle „Vertragsende bringt Verkaufswert“ fällt weg, der Kauf aus dem Pool zu Marktwert bleibt als Senke. Ergebnis: Kasse Σ 940 statt 2.171 C, Notkredit 10 statt 1,6.
- **R2 (alle Freien ablösefrei)** sieht gut aus (Vermögen +1,3 %, Notkredit 2), schafft aber **Wert aus dem Nichts** (Kasse Σ 2.913 C, Kasse Median 73 C, Kader-Marktwert steigt) und löst das Problem bei Faktor 0,82 nicht (21 Teams). Nicht empfohlen. Die Regel „nur ausgelaufene Verträge ablösefrei“ stimmt damit.
- **Handgeld** (R3 gegen R1) hat keinen erkennbaren Einfluss auf die Summen (±0,5 %-Punkte, Notkredit 11,5 gegen 10,3).
- **Laufzeit-Abschlag** (Abschnitt unten): nichts. Der Football-Manager-Ansatz („Laufzeit macht nicht pauschal billiger“, Restlaufzeit und Wechselwunsch bestimmen die Ablöse, der Spieler bestimmt Wunschlaufzeit) kostet die Wirtschaft nichts. Die Ablöse hängt im Modell schon an der Restlaufzeit (1,00 / 0,85 / 0,55 / 0,35 für 3+ Jahre / 2 / 1 / ein halbes Jahr, Konzept 8a); **der Vorschlag für Chris: den pauschalen Gehaltsabschlag streichen und die Laufzeit über Wunschlaufzeit, Moral und Ablöse steuern.**

## 10. Empfehlung (Modell, zur Entscheidung durch Chris)

1. **Entwicklung „neu6“:** Spreizung 1,15, Potenzial-gebunden, Ligafaktor zieht den Schnitt auf 0 (Top-10 ≈ +15, Schnitt 0, nach oben und unten offen). Marktwert-Rechnung bleibt die Rang-Rechnung des Spiels. Wirtschaftlich neutral; Wächter: Anteil Stufenwechsel je Saison unter 15 %.
2. **Geldmenge:** Z7 als Modell-Vorschlag: Topf-Grundaufschlag +12 %, Rückfederung 50 % bei F < 1, Auslandsverkäufe (Näherung der Schatten-Kontinente). Erst Chris' Ja, dann Stempel `topfRegel` mit Rückweg und eine Gegenprobe auf einer Kopie (Mess-Regel, keine Messung hier).
3. **Ablösefrei nur bei ausgelaufenem Vertrag** bleibt die Regel; Pool ablösefrei nein.
4. **Laufzeit-Abschlag** streichen oder stark verkleinern (wirtschaftlich frei).
5. **Gehaltskurve L1** ist wirtschaftlich unkritisch; vorher die Luxussteuer-Linien prüfen (fast doppelte Abgabe).
6. **Handel:** eigener Modell-Schritt, bevor eine Verhandlungs-Scheibe „Ablöse aus Nachfrage“ gebaut wird, sonst gibt es Verhandlungen ohne Verkehr.

## 11. Aufruf und Grenzen

```
npx tsx scripts/wirtschafts-modell/szenarien.ts --satz entwicklung|topf|ausland|regel|vertrag|ziel|gehaltskurve --laeufe 10
npx tsx scripts/wirtschafts-modell/benchmark-spieler.ts
```

Cloud: vorher `npm ci --ignore-scripts`. Ergebnisse als `bericht.md` und `szenarien.xlsx` je Satz unter `/mnt/project-files/wirtschafts-modell/w0b/`.

**Grenzen:** Nur Spieler in Kadern entwickeln sich (Pool nicht, wie im Spiel). Das Potenzial ist eine Rechnung aus der Spiel-Formel ohne Talent-Trait und ohne den echten verdeckten Wert eines Spielstands. Die Auslands-Welt ist eine Näherung (kein Schatten-Team, kein Kontinent-Budget). Die Luxussteuer wird genähert und nicht gebucht. Der Benchmark hält den Rest der Liga fest. Die Käufer-Seite des Modells sieht alles (kein Nebel). Zehn Läufe je Zeile, Streuung Vermögen etwa ±0,3 %-Punkte, Notkredit etwa ±1 Team. Chris' Ziele (Vermögen −1 bis +1 %, Notkredit höchstens 3 von 40, Top +15, Liga-Schnitt −1 bis +1) sind im Bericht geprüft; höchstens 3 von 40 erreicht nur Z5/Z7 knapp (1,6).
