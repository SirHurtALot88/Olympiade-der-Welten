# Laufzeit-Plan der KI und kleiner Nachlass (22.12.)

**Chris, 22.12.:** Alle Klubs sollen ihre Verträge managen, „dass man nicht immer nur rauskaufen muss, sondern dass man vielleicht Leistungsträger was länger bindet und da, wo man unsicher ist, sich das offen lässt“. Zum Nachlass für lange Verträge: „nicht mehr so krass“, wer fünf Jahre unterschreibt, verzichtet nicht auf die Hälfte. Im Ausland gelten dieselben Regeln.

## Regel (Stempel `laufzeitPlan`)

Rechnung in `lib/contracts/laufzeit-plan.ts`, Anschluss an den Spielstand in `lib/contracts/laufzeit-plan-spielstand.ts`.

**Laufzeit nach Rolle** (Rang = Marktwert im eigenen Kader, Zahlen in `LAUFZEIT_PLAN`):

| Wer | Saisons | Wunsch |
|---|---|---|
| Leistungsträger (Rang 1–6) bis 30 | 4–5 | 4 |
| Leistungsträger 31 bis 33 | 2 | 2 |
| Alle ab 34 | 1 | 1 |
| Übrige 31 bis 33 | 1–2 | 2 |
| Unsicher (Entwicklung „schlechter“, ab Rang 10) | 1–2 | 2 |
| Echtes Talent (bis 23, klares Potenzial) | 3–4 | 4 |
| Stammspieler (Rang 7–9) bis 30 | 3 | 3 |
| Ergänzung (ab Rang 10), egal wie jung | 1–2 | 2 |

Klares Potenzial heißt: das Potenzial liegt mindestens 15 Punkte weiter über der heutigen Stärke als im Schnitt der Welt (etwa die obersten 30 % der bis 23-Jährigen). Will oder kann der Spieler das nicht, entscheidet wie bisher die Verhandlung: es gilt die nächste Länge, die er unterschreibt.

**Verteilung:** Innerhalb der Spanne nimmt der Klub das Jahr, in dem noch am wenigsten Verträge enden. Bei Verlängerungen werden die auslaufenden Verträge in Rang-Reihenfolge vergeben. Kasse eng, Moral-Grenze und die Laufzeit-Forderung des Spielers gelten weiter. Laufen in einem Jahr schon 5 Verträge aus und sind alle Jahre der Spanne so voll, geht es eine Saison länger oder kürzer (`HOECHSTENS_JE_JAHR`).

**Wo:** KI-Kauf, Vereinslose, Verlängerung (in der Saison, am Saisonwechsel, im Fenster) und alle Verträge der Auslandsklubs. Menschen wählen frei 1–5; delegierte Teams laufen wie KI. Draft-Verträge bleiben nur in Ständen ohne Stempel `draftLaufzeit` bei einer Saison; neue Spiele siehe `draft-laufzeit.md`.

**Nachlass (Mensch und KI gleich):** 2 Saisons 2 %, 3 Saisons 3,5 %, 4 Saisons 5 %, 5 Saisons 6,5 % gegenüber dem Ein-Jahres-Gehalt (Mercenaries die Hälfte). Der Treue-Nachlass bei der Verlängerung ist auf 1,5 % begrenzt, zusammen höchstens rund 8 %. Vorher gaben fünf Saisons 22 bis 38 % Nachlass, dazu bis 15 % Treue. Im Ausland gab und gibt es keinen Laufzeit-Nachlass.

## Stempel und Rückweg

`seasonState.laufzeitPlan` (`lib/resolve/laufzeit-plan.ts`), Abfrage nur `laufzeitPlanAktivFuer(gameState)`. **Nur neue Spiele.** Rückweg `OLY_LAUFZEIT_PLAN=alt`, Notbremse `alt-sofort`.

## Probe (22.12., Kopie des Spielstands aus Lauf 7, Ende Saison 4, nur dieser eine Saisonwechsel)

Beide Seiten mit `vertragsendeOhneGeld`, „nachher“ zusätzlich mit `laufzeitPlan`. Ø neue Laufzeit der Verlängerten in Saisons:

| Gruppe | vorher | nachher |
|---|---|---|
| Leistungsträger bis 30 | 2,36 | 3,95 |
| Leistungsträger ab 31 | 2,70 | 2,00 |
| Kaderplatz 7–9 | 2,87 | 2,15 |
| Kaderplatz 10 und tiefer | 2,54 | 2,56 |
| alle | 2,59 | 2,73 |
| Verlängerungen (von 122 auslaufenden) | 94 | 88 |
| Gehaltssumme der Verlängerten | 397,8 | 404,6 |
| Je Team laufen in der nächsten Saison aus | 5,3 | 5,4 |
| Teams mit mindestens halbem Kader in einem Jahr (von 32) | 10 | 11 |

Die Werte je Gruppe liegen unter den Wünschen, wo alte Verträge die kurzen Jahre füllen (der Klub weicht aus), die Kasse eng ist (höchstens 2–3 Saisons) oder der Spieler anderes verlangt.

Ein Rechenmodell über zwanzig Saisons (ohne Verkäufe, alle verlängert, rund ein Drittel 31 und älter) ergibt eingeschwungen etwa 5 von 14 auslaufende Verträge je Jahr und nur noch in rund 4 % der Teams mindestens 7 Enden im selben Jahr (ohne die Grenze: 6 von 14 und knapp die Hälfte). Kein Saisonlauf, keine Messung des Geldes über mehrere Jahre.
