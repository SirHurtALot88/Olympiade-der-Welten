# Regel `geldVerteilung`: Liga-1-zu-2-Schere, TV-Geld Aurelien, KI-Gebäude als Luxus

Stand 22.12. Nur **neue Spiele**, Rückweg `OLY_GELD_VERTEILUNG=alt` (Notbremse `alt-sofort`). Modul `lib/resolve/geld-verteilung.ts` (alle Zahlen stehen dort in `GELD_VERTEILUNG`), Abfrage nur `geldVerteilungAktivFuer(gameState)`.
Baut auf `gehaltPuffer` (`docs/regeln/gehalt-puffer.md`) auf.

## Chris 22.12. (wörtlich, Auszug)

- „Oder dass wir zumindest das bei den 2 schwachen Ligen die Schere ändern müssen. Weil wenn die da auch auf 2:1 steht, könntest du die ja da auf quasi 2:1,5 anpassen.“
- „Und wenn TV-Geld für Aurelien generell zu hoch ist, kannst du da ja beim Faktor nochmal 0,1 sonst runterregeln.“
- „Gebäude sind ja gefühlt, oder sollten es eher sein, wie so eine Art Luxusgut. Wenn man sein Team versorgt hat, dann kann man das auch machen.“
- „Ich würde jetzt erwarten, dass die großen Teams, die so viel Kohle auf dem Konto haben, dass die auf jeden Fall in Gebäude investieren. […] Und die kleinen Teams […] sollen lieber keine Gebäude bauen oder nur sehr selektiv und sich erstmal einen kleinen Geldpuffer zur Seite legen.“

## 1. Schere Liga 1 zu Liga 2

Vorher galt überall 2:1 (unsere Liga und alle vier Länder). Geändert werden die festen Einnahmen (TV-Geld und eigene Sponsoren, Konstante `liga2Anteil` = Liga 2 geteilt durch Liga 1):

| Land | vorher | nachher | Herkunft |
|---|---|---|---|
| Olympiade (unsere Liga) | 2:1 | 2:1,25 | **Vorschlag, Chris kann widersprechen** |
| Aurelien, Solmara | 2:1 | 2:1 | bleibt |
| Brumeval, Vesperia | 2:1 | 2:1,5 | Chris 22.12. |

Die Summe je Land bleibt gleich, Liga 1 gibt an Liga 2 ab. Der Gehaltsrahmen im Ausland folgt den festen Einnahmen und verschiebt sich mit.

## 2. TV-Geld Aurelien

Vielfaches 3,3 → 3,2 (`tvAurelien`), auch im Lohnaufschlag (`lohnGebietAufschlag`). Solmara bleibt bei 2,0.

## 3. KI-Gebäude als Luxus

`lib/ai/ki-gebaeude-luxus.ts`, gilt für jeden Bauweg der KI (Baufreigabe, Überschuss, Reha, Arena, Saisonplan), auch bei delegiertem Bereich. Wartung und Abriss bleiben unberührt.

    Baugeld = Kasse − Puffer − fehlende Kaderplätze × Durchschnittsgehalt − 25 % der auslaufenden Gehälter
    Puffer  = größter Wert aus Rücklage nach Finanzwert, 25 C, halbe Gehaltssumme

Unter 12 Spielern (oder dem Team-Minimum) wird nicht gebaut. Stehen Kaufziele auf der Merkliste, zählt nur die Hälfte. Kein Deckel: Wer viel Geld hat, baut, der Unterhalt bremst.

**Auslandsklubs haben keine Gebäude und keinen Unterhalt** (die Schatten-Welt führt nur Kasse und Spieler). Sie werden von Teil 3 nicht berührt. Gebäude im Ausland wären ein eigener Bau.

## Erwartete Wirkung (gerechnet, nicht gemessen)

Feste Einnahmen je Klub und Saison in C, Weltfaktor 1, Ligamitte (TV + Sponsoren). Unsere Sponsorenwerte setzen gleiche Marke in beiden Ligen voraus.

| Land | vorher Liga 1 | vorher Liga 2 | nachher Liga 1 | nachher Liga 2 |
|---|---|---|---|---|
| Olympiade | 72,0 | 36,0 | 66,5 | 41,5 |
| Aurelien | 182,4 | 91,2 | 177,6 | 88,8 |
| Solmara | 120,0 | 60,0 | 120,0 | 60,0 |
| Brumeval | 50,4 | 25,2 | 43,2 | 32,4 |
| Vesperia | 38,4 | 19,2 | 33,0 | 24,6 |

Gebäude in unserer Liga, Schätzung aus Lauf 7, Saison 5 (`messweg-saisonlauf/nacht-21-12`). „Kasse vor Bau“ = Endkasse + Bauausgaben, die Regel einmal angewandt. Sie ist eine Obergrenze je Klub, kein neuer Lauf:

| Gruppe | Kasse vor Bau | gebaut ohne Regel | mit Regel höchstens | Unterhalt | Klubs ohne Bau mit/ohne Regel |
|---|---|---|---|---|---|
| reich (10 vollste) | 145,9 | 59,9 | 54,2 | 8,2 | 0 / 0 |
| mittel (20) | 70,7 | 20,1 | 18,6 | 6,5 | 1 / 1 |
| klein (10 leerste) | 28,0 | 4,4 | 2,2 | 6,1 | 6 / 4 |

Die reichen Klubs bauen schon heute viel (Regel `gebaeudeUeberschuss`), die neue Regel bremst vor allem die kleinen. Messen erst im gemeinsamen Test.
