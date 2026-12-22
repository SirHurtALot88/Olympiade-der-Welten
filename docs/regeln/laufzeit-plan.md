# Laufzeit-Plan der KI und kleiner Nachlass (22.12.)

**Chris, 22.12.:** Alle Klubs sollen ihre Verträge managen, „dass man nicht immer nur rauskaufen muss, sondern dass man vielleicht Leistungsträger was länger bindet und da, wo man unsicher ist, sich das offen lässt“. Zum Nachlass für lange Verträge: „nicht mehr so krass“, wer fünf Jahre unterschreibt, verzichtet nicht auf die Hälfte. Im Ausland gelten dieselben Regeln.

## Regel (Stempel `laufzeitPlan`)

Rechnung in `lib/contracts/laufzeit-plan.ts`, Anschluss an den Spielstand in `lib/contracts/laufzeit-plan-spielstand.ts`.

**Laufzeit nach Rolle** (Rang = Marktwert im eigenen Kader, Zahlen in `LAUFZEIT_PLAN`):

| Wer | Spanne | Wunsch |
|---|---|---|
| Talent (bis 23, Stammkraft oder Aufwärtstrend) | 3–5 | 4 |
| Junger Spieler ohne Stammplatz (bis 23) | 2–4 | 3 |
| Leistungsträger (Rang 1–6) | 3–5 (ab 29: 2–4) | 4 (3) |
| Stammspieler (Rang 7–9) | 2–4 | 3 |
| Ergänzung (ab Rang 10) | 1–3 | 2 |
| Unsicher (Entwicklung „schlechter“) | 1–2 | 2 |
| Alt (ab 31) | 1–2 | 2 (ab 34: 1) |

**Verteilung:** Innerhalb der Spanne nimmt der Klub das Jahr, in dem noch am wenigsten Verträge enden. Bei Verlängerungen werden die auslaufenden Verträge in Rang-Reihenfolge vergeben. Kasse eng, Moral-Grenze und die Laufzeit-Forderung des Spielers gelten weiter.

**Wo:** KI-Kauf, Vereinslose, Verlängerung (in der Saison, am Saisonwechsel, im Fenster) und alle Verträge der Auslandsklubs. Menschen wählen frei 1–5; delegierte Teams laufen wie KI. Draft-Verträge bleiben bei einer Saison.

**Nachlass (Mensch und KI gleich):** 2 Saisons 2 %, 3 Saisons 3,5 %, 4 Saisons 5 %, 5 Saisons 6,5 % gegenüber dem Ein-Jahres-Gehalt (Mercenaries die Hälfte). Der Treue-Nachlass bei der Verlängerung ist auf 1,5 % begrenzt, zusammen höchstens rund 8 %. Vorher gaben fünf Saisons 22 bis 38 % Nachlass, dazu bis 15 % Treue. Im Ausland gab und gibt es keinen Laufzeit-Nachlass.

## Stempel und Rückweg

`seasonState.laufzeitPlan` (`lib/resolve/laufzeit-plan.ts`), Abfrage nur `laufzeitPlanAktivFuer(gameState)`. **Nur neue Spiele.** Rückweg `OLY_LAUFZEIT_PLAN=alt`, Notbremse `alt-sofort`.

## Probe (22.12., Kopie des Spielstands aus Lauf 7, Ende Saison 4, nur dieser eine Saisonwechsel)

| | vorher | nachher |
|---|---|---|
| Verlängerungen (von 122 auslaufenden) | 95 | 92 |
| Ø Laufzeit 31 und älter | 2,55 | 1,65 |
| Ø Laufzeit bis 23 | 2,45 | 3,76 |
| Ø Laufzeit 24–28 | 2,81 | 3,33 |
| Gehaltssumme der Verlängerten | 447,6 | 453,0 |
| Ausland: größter Jahrgang je Klub (Ø / höchster) | 42 % / 73 % | 37 % / 64 % |

Ein Rechenmodell über zehn Saisons (ohne Verkäufe, alle verlängert) ergibt etwa 5 von 14 auslaufende Verträge je Jahr, Spanne meist 4 bis 6. Kein Saisonlauf, keine Messung des Geldes über mehrere Jahre.
