# 40-Saisons-Modell der Welt

Rechnet die ganze Welt (200 Klubs, rund 3.000 Spieler) über viele Saisons, ohne Spieltage und ohne das Spiel. Ein Lauf über 40 Saisons dauert gut eine Sekunde.

```
npx tsx scripts/welt40/eichung.ts            # alte Regeln, Saison 2 bis 5, gegen Messlauf 7
npx tsx scripts/welt40/lauf.ts --aus /tmp/w  # alle Varianten, schreibt /tmp/w.json und /tmp/w.md
npx tsx scripts/welt40/nachlauf.ts --aus /tmp/n     # Nachlauf 22.12. (reine Attribute) gegen den ersten Lauf, schreibt /tmp/n.md
npx tsx scripts/welt40/export-start.ts <abbild.sqlite>   # neuen Startstand ziehen
```

Alle Aufrufe vom Repo-Wurzelverzeichnis; `--starts` und `--saisons` ändern Umfang (Standard 12 und 40). Voraussetzung: `npm ci` und für `export-start.ts` `npm rebuild better-sqlite3`.

- `modell.ts`: Regeln (`REGELN_NEU` = Stand 22.12., `REGELN_ALT` = Messlauf 7) und der Ablauf einer Saison.
- `lauf.ts`: Varianten (je eine Stellschraube gegenüber A) und Tabellen. Neue Schraube = eine Zeile in `VARIANTEN`.
- `nachlauf.ts` / `nachlauf-regeln.ts`: Regeln des Nachlaufs (`NEU_2`) und seine Kennzahlen.
- `wachstums-kurve.ts`: Kopie aus PR #2950; nach dessen Merge durch den Import aus `lib/training/` ersetzen.
- `start-lauf7.json`: Startstand, Messlauf 7, Saison 2 Spieltag 8. Saison 1 des Modells entspricht dort Saison 2.

## Gegen echte Läufe eichen

1. Aus dem echten Lauf das Abbild nehmen und `export-start.ts <abbild.sqlite> /tmp/start.json` ziehen.
2. In `eichung.ts` die Tabelle `LAUF7` und `LAUF7_FAKTOREN` (Weltfaktoren je Saison) durch die Messwerte des neuen Laufs ersetzen und `ladeStart("/tmp/start.json")` verwenden.
3. `npx tsx scripts/welt40/eichung.ts` zeigt je Liga Modell/gemessen und die mittlere und größte Abweichung. Stellwerte: `Regeln` in `modell.ts`.

**Wichtig:** Der erste Lauf (`lauf.ts`) rechnet Marktwerte fest nach Stärke. Im Spiel kommen sie aus Ranglisten, darum setzt der Nachlauf `mwRelativ: true`. Für neue Aussagen über Geld und Gehälter immer `mwRelativ` benutzen.

## Was man wissen muss, bevor man Zahlen glaubt

- Mehrere Werte sind an Messlauf 7 **angepasst**, nicht aus dem Spiel: Lohnhöhe je Land, Fan-Einnahmen, sonstige Ausgaben im Ausland, Baubudget, Kauflust. Die Übereinstimmung mit Messlauf 7 ist darum zum Teil gewollt.
- Im Nachlauf ist die Stärke der Schnitt der zwölf Attribute. Das Wachstum kommt aus `wachstums-kurve.ts` (Kopie aus #2950, Commit 75f42cc9), `trainingsMenge: 1.25` ist daran angepasst. Vergleich mit dem Modell von #2950 (Start Saison 6 aus Messlauf 7): Weltschnitt nach 40 Saisons 47,0 gegen 47,5; Spieler zwischen 75 und 80 nach 10 Saisons 28 gegen 16, nach 20 Saisons 9 gegen 20, nach 40 Saisons 8 gegen 11. Gegen echte Saisons ist es nicht geprüft.
- Stärke ist eine Zahl je Spieler. Disziplinen, Form, Verletzungen und Moral fehlen; die Tabelle ist Stärke der besten sechs plus Zufall.
- Die KI-Regeln (wer kauft, verlängert, baut) sind vereinfacht nachgebaut.
- `REGELN_ALT` taugt nur für die ersten Saisons (Eichung). Über lange Zeit kommt der Transfermarkt darin zum Stehen.
