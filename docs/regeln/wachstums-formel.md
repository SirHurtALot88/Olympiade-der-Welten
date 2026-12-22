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
