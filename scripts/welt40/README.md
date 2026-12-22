# 40-Saisons-Modell der Welt

Rechnet die ganze Welt (200 Klubs, rund 3.000 Spieler) über viele Saisons, ohne Spieltage und ohne das Spiel. Ein Lauf über 40 Saisons dauert gut eine Sekunde.

```
npx tsx scripts/welt40/eichung.ts            # alte Regeln, Saison 2 bis 5, gegen Messlauf 7
npx tsx scripts/welt40/lauf.ts --aus /tmp/w  # alle Varianten, schreibt /tmp/w.json und /tmp/w.md
npx tsx scripts/welt40/export-start.ts <abbild.sqlite>   # neuen Startstand ziehen
```

- `modell.ts`: Regeln (`REGELN_NEU` = Stand 22.12., `REGELN_ALT` = Messlauf 7) und der Ablauf einer Saison.
- `lauf.ts`: Varianten (je eine Stellschraube gegenüber A) und Tabellen. Neue Schraube = eine Zeile in `VARIANTEN`.
- `start-lauf7.json`: Startstand, Messlauf 7, Saison 2 Spieltag 8. Saison 1 des Modells entspricht dort Saison 2.

## Was man wissen muss, bevor man Zahlen glaubt

- Mehrere Werte sind an Messlauf 7 **angepasst**, nicht aus dem Spiel: Lohnhöhe je Land, Fan-Einnahmen, sonstige Ausgaben im Ausland, Baubudget, Kauflust. Die Übereinstimmung mit Messlauf 7 ist darum zum Teil gewollt.
- Stärke ist eine Zahl je Spieler. Disziplinen, Form, Verletzungen und Moral fehlen; die Tabelle ist Stärke der besten sechs plus Zufall.
- Die KI-Regeln (wer kauft, verlängert, baut) sind vereinfacht nachgebaut.
- `REGELN_ALT` taugt nur für die ersten Saisons (Eichung). Über lange Zeit kommt der Transfermarkt darin zum Stehen.
