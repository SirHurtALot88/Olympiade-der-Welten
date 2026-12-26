# Zusammenwachsen (Spur Menschen M3, 26.12.)

Aus gemeinsamen Einsätzen wird mit der Zeit Freundschaft oder Reibung. Gilt nur in neuen Spielen (Teil `beziehungen` im Stempel `menschenRegel`), Rückweg `OLY_MENSCHEN_AUS=beziehungen`. Code: `lib/beziehungen/zusammenwachsen.ts` (Rechnung), `lib/season/menschen/beziehungen.ts` (Schritt nach dem Spieltag).

## Prüffrage

- **Auslöser:** ein gewerteter Spieltag.
- **Entscheidung:** wer mit wem in einer Disziplin steht (Aufstellung), welche Spieler in den Kader kommen (Passung).
- **Folge:** der Beziehungswert beider Richtungen wächst oder fällt.
- **Echo:** Akte, Zusammenhalt in der Einsatzliste, Bekannte im Kader beim Scouting; ab Freund wirkt er wie bisher auf das Verhalten in TDM und Zeitfahren.
- **KI spielt mit:** alle Klubs der Liga, gleiche Zahlen.

## Regeln

- Je Spieltag zählt je Paar nur das stärkste gemeinsame Erlebnis. Sieg, Remis, Niederlage wie in der Spalte 3P-2P-U-N.

| Erlebnis | neutral | passt | reibt sich |
|---|---|---|---|
| zusammen gewonnen | +3 | +6 | +1,5 |
| unentschieden | +1 | +2 | +0,5 |
| zusammen verloren | −1 | −0,5 | −2 |

- **Tragweite** (weiche Bremse, kein Deckel): darüber zählt nur ein Viertel. passt +45 / −10, neutral +20 / −10, reibt sich +10 / −20.
- Mitspieler zählen nicht zu den höchstens 8 Beziehungen je Spieler und fallen beim Saisonwechsel nicht unter die Speicherschwelle.
- Wer nie zusammen spielt, bekommt nichts.
- Rivalen entstehen so nicht: der Alltag endet bei Reibung. Rivalen kommen aus Vorgeschichte, Arena und Briefen.

## Abweichung vom Bauplan

Die Beträge sind doppelt so groß wie der erste Vorschlag (+1,5 / +0,5 / −0,5). Der Bauplan nennt als Ziel ein bis drei neue Freundschaften je Klub und Saison; mit dem Vorschlag waren es in der ersten Saison 0,05, weil ein Paar im Mittel nur an zwei von 20 Spieltagen zusammen steht.

## Überschlag

`scripts/rechne-zusammenwachsen.ts` an einer Kopie des Spielstands vom 26.12. (40 Kader, 107 Paare je Kader, 12 echte Spieltage auf 20 wiederholt, Start nur Vorgeschichte). Mittelwerte je Kader, Freund = Wert ab 30:

| Stand | Freund/Bund | davon neu seit Start | Bekannte | Reibung | Rivale/Erzfeind | Beziehungen im Spielstand |
|---|---|---|---|---|---|---|
| Start | 0,13 | – | 0,00 | 0,07 | 0,07 | 392 KB, gepackt 68 KB |
| nach 20 Spieltagen | 1,20 | 1,07 | 13,75 | 0,40 | 0,07 | 970 KB, gepackt 133 KB |
| zweite Saison, gleiche Kader | 3,15 | 3,02 | 23,57 | 2,05 | 0,05 | 992 KB, gepackt 136 KB |

Nach der ersten Saison: in der Mitte 1 Freundespaar je Kader, wenigste 0, meiste 4.

Nicht gebaut: die Zuschläge für großen gemeinsamen Erfolg (Titel, Aufstieg, Derbysieg) und das Nachtragen bei Verletzungsfouls.
