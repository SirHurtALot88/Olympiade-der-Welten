# Entwicklung neu8: Talente werden Stars, Alte bauen ab (21.12.)

Auftrag Chris 21.12. („ältere Spieler sollen definitiv Stats und Wert verlieren“, „Ausland genauso anbinden wie unsere normalen Vereine“, „bei der Wiedergeburt an den originalen Stats orientieren“). Grundlage: Rechenmodell `/mnt/project-files/gehalt-analyse/talente-21-12.md` (Variante F1 „Vorschlag“). **Kein Messlauf am echten Spiel**, nur Unit-Tests und eine Probe am Abbild.

## Was gebaut ist (Scheibe 1)

| # | Stellschraube | neu7 | neu8 | Stelle |
|---|---|---|---|---|
| 1 | Entfaltung | 1 | x1,5 | `ENTFALTUNG_RATE_NEU8` |
| 2 | Potenzialfaktor unten | 0,3 | 0,6 | `POTENZIAL_FAKTOR_NEU8` |
| 3 | Weiche Bremse Beginn | 24/18/12 | x1,5 = 36/27/18 | `BREMSE_MUL_NEU8`, `bremseStartNeu7(alter, stufe)` |
| 4 | Altersabbau | Anteil 0,33, Aufschlag ab 33 = 1,3/1,6/2,0, harter Boden −35 | x1,5, Aufschlag x1,5 (1,45/1,9/2,5), über 60 zählt der Rest halb | `altersAbbauSaisonNetto(stufe)`, `abbauAltersFaktorFuer` |
| 5 | Kopf baut mit ab | Intelligenz 0,1, Wille 0, Entschlossenheit 0 | 0,35 / 0,3 / 0,3 | `ABBAU_GEWICHT_JE_ATTRIBUT_NEU8`, `verteileAltersAbbau(…, stufe)` |
| 7 | Ein Weg für alle 3.000 | Ausland: Alterskurve, Potenzial, Bremse, Einsatz; Pool 2/3 | zusätzlich Grundentwicklung (Training und Leistung) wie die Kader, Pool voll | `WELT_GRUND_NEU8`, `weltGrundNetto` in `welt-entwicklung-rechnung.ts` |

Dazu: **kein Liga-Thermostat** (`ligaAbbauFaktor` gibt bei neu8 immer 1; Bericht F5), die Minus-Bremse der Abbau-Spieler startet bei 60 und endet bei 120 (`saison-zuwachs-deckel.ts`, `MINUS_BREMSE_ABBAU_NEU8`), und die Kennzahl **Welt-Schnitt der Stärke** (`lib/alter/welt-staerke.ts`) ersetzt den Liga-Netto-Korridor als Messlatte (PM-Entscheid).

## Stempel und Rückweg (nur neue Spiele)

- Neues Spiel ohne Schalter: `neu8` (`stempleEntwicklungsRegelBeimAnlegen`, `entwicklungsRegelSchalterNeuesSpiel`).
- Saisonwechsel: `neu8` bleibt `neu8`; ein Spiel auf `neu7` bleibt `neu7` (Vorgabe für laufende Spiele unverändert).
- `OLY_ENTWICKLUNG=neu7`: Rückweg, neue Spiele und alle künftigen Saisons rechnen wie vorher. `OLY_ENTWICKLUNG=neu8`: auch laufende Spiele ab dem nächsten Saisonwechsel. Die laufende Saison wird nie umgestempelt.

## Probe am Abbild (eine Saison, Ausland und Pool, ohne Wiedergeburt)

Ø Änderung des Gesamtwerts: Ausland jung +1,09 (neu7 +0,40), mittel +0,27 (+0,07), alt −1,61 (−0,83); Pool jung +1,18 (+0,28), mittel +0,38 (+0,07), alt −1,58 (−0,85). Alle: Ausland −0,05 (−0,11), Pool −0,19 (−0,24). Der Welt-Schnitt der Stärke bleibt damit im Modellkorridor, solange die Wiedergeburt (Scheibe 2) den Rest trägt.

## Noch offen (Scheibe 2 und danach)

- Messung über ≥ 3 Saisons (nur mit Chris' Ja), Rassen-Regler, gezielte Potenzial-Spitzen ab 80.
- Wirtschafts-Benchmark (`scripts/wirtschafts-benchmark`) kennt nur neu6/neu7; neu8 dort nachziehen, bevor ein Wirtschaftslauf neu8 misst.

## Wiedergeburt unter neu8 (Scheibe 2, 21.12.)

Kein eigener Stempel: `gebeWiedergeburten` (`lib/alter/karriere-ende.ts`) fragt `entwicklungsRegelFuer(gameState) === "neu8"`. Rückweg `OLY_ENTWICKLUNG=neu7` = alte Zahlen und Form des Endstands. Nur neue Spiele (wie neu8).

- **Original-Form (Fix F1, Chris 21.12.: „an den originalen Stats orientieren, nicht an der letzten Version“):** `originalForm` nimmt je Attribut die Obergrenze (`hiddenAttributeCeiling`, trägt die Form über alle Leben), fehlt sie, den aktuellen Wert. Ein 36-Jähriger mit abgebautem Körper wird nicht als „kleiner Krüppel“ wiedergeboren.
- **Potenzial:** Zug 0,5 zum Schnitt (vorher 0,1), Streuung ±10 (vorher ±15), Start 62 bis 80 % des neuen Potenzials (vorher 55 bis 72 %). Zahlen in `KARRIERE_ZAHLEN.neu8`.
- **Wunderkinder:** 0,4 % der Wiedergeburten (PM-Entscheid 21.12.; zuerst 1 % gebaut) bekommen Potenzial 90 bis 99 (`KARRIERE_ZAHLEN.wunder`, eigener Zufallsstrom je Spieler und Saison, Chance 0 schaltet ab). Modell (Bericht `/mnt/project-files/gehalt-analyse/wunderkinder-21-12/bericht.md`): bei 1 % stiege die Top 10 von 78 auf etwa 92 (rund 16 Spieler über 85); bei 0,3 bis 0,5 % liegt sie bei etwa 87 bis 90, mit 0,4 % entsprechend. Ein Regler, kein Deckel.
- Tests: `tests/karriere-ende-logik.test.ts` (Block „unter entwicklungsRegel neu8“). Keine Saisonmessung im Spiel (Mess-Regel).
