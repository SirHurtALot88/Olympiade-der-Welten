# Lohn unten: schwache Spieler billiger (Stempel `lohnUnten`, Chris 21.12.)

**Anlass (Chris 21.12.):** „Flach die Gehaltskurve unten rum generell noch mal etwas ab“ und „Schwache Spieler müssen noch weniger kosten, damit die unteren Ligen auch sauber wählen können.“ Ersatzspieler (Marktwert 10 bis 20) forderten etwa 5 bis 6 C, spielen aber selten; Liga 2 konnte sich zu wenige Spieler leisten.

## Regel

- Ein stetiger Faktor nach **Marktwert** (Leistungswert, nie der neue Marktwert) auf jedes neu ausgehandelte Gehalt: unter MW 10 der Boden **0,38**, ab MW **48** genau 1 (Stars und obere Mittelklasse unverändert), dazwischen Smoothstep. Zahlen `LOHN_UNTEN`, Funktion `lohnUntenFaktor` in `lib/contracts/gehaltskurve.ts`. Kein harter Deckel, keine Sprünge.
- Er steht **außerhalb der Normierung** der Kurve: die Gesamtsumme der Gehälter sinkt (nur das untere Ende), die Stars werden nicht teurer. Er sitzt in `gehaltskurveFaktorFuer` und damit in jedem Weg (Kauf, Draft, Verlängerung, Vorschau, Forderung der Freien, Marktgehalt-Spanne) und in `lohnKlassenRelativFuer` (Auslandswelt zahlt dasselbe Verhältnis: „Gehalt überall gleich“).
- Bestehende Verträge behalten ihr Gehalt. Die Lohnhöhe (weicher Regler, `docs/regeln/lohn-klassen.md`) bleibt: füllen sich die Kader, steigt sie je Saison um 3 %.
- **Stempel** `seasonState.lohnUnten` (`lib/resolve/lohn-unten.ts`, Abfrage nur `lohnUntenAktivFuer`), **nur neue Spiele** (Marke `ursprung`, wie `lohnKlassen`), Rückweg `OLY_LOHN_UNTEN=alt`, Notbremse `alt-sofort`. Keine Wertungsänderung (Fingerabdruck unberührt).

## Zahlen (Tabelle `npx tsx scripts/lohn-unten-tabelle.ts`, Spielerliste `oly-player-stats.json`, Höhe 1)

| MW | Gehalt vorher (Lohnklassen) | Gehalt nachher | Faktor |
|---|---|---|---|
| 10 | 3,0 | 1,1 | 0,38 |
| 15 | 4,3 | 1,8 | 0,41 |
| 20 | 5,9 | 2,9 | 0,49 |
| 30 | 9,4 | 6,7 | 0,71 |
| 40 | 12,4 | 11,6 | 0,93 |
| 80 | 23,2 | 23,2 | 1,00 |

**Liga 2 gegen feste Einnahmen 30 C** (Skript, Abschnitt „Kader gegen feste Einnahmen“; Basis des Vorstands 100 %, Sperre 110 %):

| Kader | Summe vorher | Summe nachher |
|---|---|---|
| 10 × MW 10 (Draft-Kader) | 30,0 (100 %) | 11,4 (38 %) |
| 10 × MW 15 | 43,3 (144 %) | 17,7 (59 %) |
| 12 × MW 15 | 51,9 (173 %) | 21,2 (71 %) |
| 12 × MW 20 | 71,1 (237 %) | 34,6 (115 %) |
| 12 × MW 25 | 85,0 (283 %) | 50,5 (168 %) |

Ein Liga-2-Kader aus 12 Spielern passt also bis etwa Ø MW 17 in die festen Einnahmen. Reicht das nicht, ist der Hebel `LOHN_UNTEN` (`boden`, `bis`) oder die Lohnhöhe, nicht der Marktwert (Gehalt je MW ist überall gleich; Liga 2 hat bei Startbudget ~170 viel Ablöse-Spielraum, aber nur ~30 Gehalts-Spielraum).

Kein Messlauf (nur Kurven-Vergleich). Messung am echten Spiel nur nach Chris' Ja (Kader und Liga-2-Gehaltsquote; `scripts/miss-vorstand-gehalt.ts`).
