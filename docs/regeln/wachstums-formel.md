# Wachstumsformel (Stempel `wachstumsFormel`, 22.12.)

Nur neue Spiele, nur zusammen mit der Wachstumsbremse. Rückweg `OLY_WACHSTUMS_FORMEL=alt`. Zahlen: `lib/training/wachstums-formel.ts` (eine Stelle), Rechnung am Spielstand: `lib/training/wachstums-formel-tag.ts`.

## Chris, 22.12.

- „Also Talent ist zu krass und Leistung und Training bringen irgendwie fast gar nichts.“
- „... dass Leistung und Training quasi ungefähr das Gleiche bringen und Talent und das Potenzial und das Alter quasi ein Multiplikator sind“
- „Je näher du am Potenzial bist, desto eher bricht das ein ... Und das Gleiche brauchen wir eigentlich nur 1:1 fürs Alter. ... losgelöst voneinander.“
- „... 50-50 oder 60-40 ... Wenn man hohe Player Points hat für sein Level ... oder in seinem Bracket, da sind wir wieder bei dem MVS“
- „Wir hatten auch Late Bloomer ... Es ist jetzt nicht so, dass jeder seinen Peak zur selben Zeit hat.“

## Formel

`Zuwachs = (Training + Leistung + Grundentwicklung) × Alter × Potenzial`, der Altersabbau bleibt eine eigene Rechnung.

- **Training**: wie bisher (leicht/mittel/hart, Wesenszüge, Gebäude, Erschöpfung), mal 1,0. Kein Alters-Fenster, kein Potenzial-Beschleuniger.
- **Leistung**: je Einsatz, die ersten 15 der Saison (9,5 Punkte bei mittlerer Güte). Güte = 0,4 bis 1,6 nach MVS-Rang in der Marktwert-Klasse (dieselbe Ordnung wie in der Spielerwertung), nie negativ, unter 8 Gewerteten neutral.
- **Grundentwicklung**: 2,5 Punkte je Saison, auch ohne Team (ersetzt Entfaltung und Talent-Boden).
- **Alter**: Kurve je Verlaufstyp (Frühblüher jung schneller, Spätzünder später) mal Lerntempo (Wunderkind 1,5 bis stockend 0,65).
- **Potenzial**: voll ab 8 Stärke Luft, darunter anteilig, am Potenzial 0 (Stärke = Gesamtwert). Dazu bremst wie bisher jedes einzelne Attribut nahe seiner Obergrenze (ab 10 Punkten Abstand, bei 1 Punkt nur noch 5 %; Leistung und Grundentwicklung gehen dann in Attribute mit Luft).
- **Ausland und Pool** (`entwickleOhneKaderNeu`): dieselben Faktoren; im Ausland Training 7,5 Punkte plus Leistung nach Einsatzquote, dazu Zufall.

Punkte sind die Summe der zwölf Attribute (12 = 1 Stärke).

## Messung 22.12. (Saison 1 nachgespielt, 584 Kaderspieler; Weltmodell 20 Saisons)

- Bis 23 Jahre Ø +1,57 Stärke (vorher +1,54), davon Training 0,72, Leistung 0,66, Grundentwicklung 0,29 (vorher Talent 0,98, Training 0,54, Leistung netto 0,11). 24 bis 29: +0,72 (vorher +0,94).
- 19-jähriger Blitz: viel Einsatz hart +5,3, mittel +4,8, leicht +4,2; wenig Einsatz hart +4,9, leicht +2,9. Mit nur 5 Stärke Luft zum Potenzial: hart +2,5.
- Welt-Schnitt nach 20 Saisons 46,3 (vorher 46,1), nie über 78.
- Saisonstart-Prognose gegen Nachspielen: Ø −0,29 gegen −0,31 Stärke, mittlere Abweichung 0,17 (98 Spieler, Stand vor der Feinstellung).
- Überschneidung: der MVS enthält selbst einen Einsatzanteil (Korrelation Rang und Einsätze 0,44); die Leistung bleibt bei 15 Einsätzen gedeckelt.
- 24 bis 29 bleiben unter „alt“, weil viele nah am Potenzial sind und die Bremse dort wirkt.

Werkzeug Weltmodell: `scripts/modell-wachstum-bremse-22-12.ts --variante neu --formel`.

Altern nach Volk und hartes Training im Alter: `alter-nach-volk.md`.

## Nachwuchs-Schub (Stempel `nachwuchsSchub`, 29.12.)

Rückweg `OLY_NACHWUCHS_SCHUB=alt`. Neue Spiele ab Saison 1, laufende ab dem nächsten Saisonwechsel.

**Anlass:** Im Testlauf über fünf Saisons sank die Gesamtnote der Welt von 42,4 auf 40,0. Wer weiterspielt, gewinnt je Saison rund 4 bis 7 Attributpunkte je Spieler der Welt, die Neuanfänge nach dem Karriereende kosten 9 bis 13: ein Karriereende bei rund 590 wird durch einen 18-Jährigen mit rund 390 ersetzt, der das nie aufholt.

**Chris, 28.12.:** Ausnahmetalente „sollen auf jeden Fall 80 bis 100 Mio. Marktwert erreichen“. Der Verfall der alten Stars gefällt ihm so.

- Faktor auf den Altersfaktor junger Spieler nach Talentart (voll bis 23, ausgelaufen mit 26): Wunder 3,6, Blitz 2,8, schnell 1,8, normal 1,35, langsam 1,1, stockend 1. Die Tempogrenze von etwa 5 Stärke je Saison bleibt.
- Neuanfang nach dem Karriereende: 72 bis 77 % der Grundwerte statt 58 bis 63 %. Nur stärkeres Wachstum hätte nicht gereicht.
- **Gegenhalten im Alter:** Training fängt 5 % (leicht), 10 % (mittel) oder 15 % (hart) des Altersabbaus auf; müde zählt „hart“ wie „mittel“. Einsätze zählen nicht, damit Bankspieler nicht benachteiligt sind; verletzte Tage werden nicht gebucht. Im Ausland zählt das ausgeloste Training (50 % leicht, 10 % mittel, 40 % hart), ohne Klub gibt es nichts. Sonst bleibt der Altersabbau unverändert.

Chris, 28.12.: Alte dürfen schwächer werden, Training und Leistung sollen aber auch im Alter etwas dagegenhalten; ein Viertel fand Chris zu viel.

**Vorausrechnung** (`scripts/entwicklung/welt-vorausrechnung.ts`, zehn Saisonwechsel ohne Spieltage, Stand nach dem Draft; Summe der zwölf Attribute je Spieler):

| Nach Saisonwechsel | 1 | 5 | 10 |
|---|---|---|---|
| Welt (Start 603), alte Regel | 607 | 576 | 543 |
| Welt (Start 603), neue Regel | 610 | 607 | 603 |
| Top 50, Summe (Start 815), alt / neu | 830 / 832 | 850 / 859 | 842 / 872 |
| Top 50, Alter alt / neu | 28,5 / 28,5 | 30,9 / 29,1 | 31,9 / 29,2 |
| Talente (bis 22, unter 20 Mio.) über 50 Mio., alt / neu | 0 / 0 | 4 / 37 | 102 / 74 |
| Talente über 80 Mio., alt / neu (höchster Wert) | 0 / 0 | 0 / 1 (55 / 91) | 5 / 8 (87 / 96) |

Die Spitze (Top 50) wächst stärker als bisher, weil Junge oben ankommen; dafür altert sie nicht mehr weg. Über 100 Mio. kommt in zehn Wechseln noch niemand. Marktwerte sind relativ zur Liga: in einer schwächer werdenden Welt steigen sie von selbst, deshalb steht die alte Regel nach zehn Wechseln bei „über 50“ höher.

## Leistung je Spiel (Stempel `leistungJeSpiel`, 31.12.)

Rückweg `OLY_LEISTUNG_JE_SPIEL=alt`. Gilt ab dem nächsten gewerteten Spieltag, gebuchte Tage bleiben.

**Chris, 31.12.:** „Wenn man am Spieltag scheiße war, dann bringt das ja nicht so viel.“ „Ich will ja, dass Leistung was mehr zählt als Training, was aber nicht heißt, du sollst irgendwas erfinden und dann einfach anzeigen ... das Training ist ja ein fixer Wert ... Aber in der Leistung ... Die kann im besten Falle, wenn du sehr gut performst, deutlich mehr ... ausmachen als das Training. Wenn du aber schlecht performst, dann ist das halt nur so ein kleines Fitzelchen.“

- **Chris, 31.12. (geht vor):** „Okay, dann geh nicht nach Preisklassen, sondern mach's wirklich nach dem absoluten ran.“
- Güte je Einsatz = (1 + 1,8 × (Platzanteil im Feld − 0,5)) × 1,14: Erster 2,17, Mitte 1,14, Letzter 0,11. Ersetzt den Saisonrang nach MVS. Ohne Preisklasse, ohne Erwartung.
- Training, Grundentwicklung, Faktoren und die 15-Einsätze-Grenze bleiben. Ausland und Pool behalten den Saisonrang (Schnitt gleich).
- Nachgerechnet an Saison 3 und 5 des Testlaufs vom 31.12. (rund 6.350 Einsätze je Saison): Liga-Summe gleich; Leistungszuwachs der teuersten 10 % +38 bis +51 %, des unteren Marktwert-Viertels −33 bis −34 %, bis 21 Jahre −11 bis −15 %, 26 bis 29 Jahre +18 bis +23 %.
