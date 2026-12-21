# Lohn unten: schwache Spieler billiger (Stempel `lohnUnten`, Chris 21.12.)

**Anlass (Chris 21.12.):** „Flach die Gehaltskurve unten rum generell noch mal etwas ab“ und „Schwache Spieler müssen noch weniger kosten, damit die unteren Ligen auch sauber wählen können.“ Ersatzspieler (Marktwert 10 bis 20) forderten etwa 5 bis 6 C, spielen aber selten; Liga 2 konnte sich zu wenige Spieler leisten.

## Regel

- Ein stetiger Faktor nach **Marktwert** (Leistungswert, nie der neue Marktwert) auf jedes neu ausgehandelte Gehalt: unter MW 10 der Boden **0,65**, ab MW **48** genau 1 (Stars und obere Mittelklasse unverändert), dazwischen Smoothstep. Zahlen `LOHN_UNTEN`, Funktion `lohnUntenFaktor` in `lib/contracts/gehaltskurve.ts`. Kein harter Deckel, keine Sprünge.
- Er steht **außerhalb der Normierung** der Kurve: die Gesamtsumme der Gehälter sinkt (nur das untere Ende), die Stars werden nicht teurer. Er sitzt in `gehaltskurveFaktorFuer` und damit in jedem Weg (Kauf, Draft, Verlängerung, Vorschau, Forderung der Freien, Marktgehalt-Spanne) und in `lohnKlassenRelativFuer` (Auslandswelt zahlt dasselbe Verhältnis: „Gehalt überall gleich“).
- Bestehende Verträge behalten ihr Gehalt. Die Lohnhöhe (weicher Regler, `docs/regeln/lohn-klassen.md`) bleibt: füllen sich die Kader, steigt sie je Saison um 3 %.
- **Stempel** `seasonState.lohnUnten` (`lib/resolve/lohn-unten.ts`, Abfrage nur `lohnUntenAktivFuer`), **nur neue Spiele** (Marke `ursprung`, wie `lohnKlassen`), Rückweg `OLY_LOHN_UNTEN=alt`, Notbremse `alt-sofort`. Keine Wertungsänderung (Fingerabdruck unberührt).

**Spielentscheidung, kein Realismus-Argument:** Im echten Fußball ist das Gehalt gemessen am Marktwert bei Ersatzspielern eher nicht niedriger (Mindestgehälter); belegt ist nur die Starprämie oben (Scarfe u. a. 2021). Die Senkung unten ist eine Entscheidung für das Spiel (Liga-2-Einnahmen, volle Kader), nicht Fußballwahrheit.

## Zahlen (Tabelle `npx tsx scripts/lohn-unten-tabelle.ts`, Spielerliste `oly-player-stats.json`, Höhe 1)

| MW | Gehalt vorher (Lohnklassen) | Gehalt nachher | Faktor |
|---|---|---|---|
| 10 | 3,0 | 1,9 | 0,65 |
| 15 | 4,3 | 2,9 | 0,67 |
| 20 | 5,9 | 4,2 | 0,71 |
| 30 | 9,4 | 7,9 | 0,84 |
| 40 | 12,4 | 11,9 | 0,96 |
| 80 | 23,2 | 23,2 | 1,00 |

**Liga 2 gegen feste Einnahmen 30 C** (Skript, Abschnitt „Kader gegen feste Einnahmen“; Basis des Vorstands 100 %, Sperre 110 %):

| Kader | Summe vorher | Summe nachher |
|---|---|---|
| 10 × MW 10 (Draft-Kader) | 30,0 (100 %) | 19,5 (65 %) |
| 10 × MW 15 | 43,3 (144 %) | 28,8 (96 %) |
| 12 × MW 15 | 51,9 (173 %) | 34,6 (115 %) |
| 12 × MW 20 | 71,1 (237 %) | 50,5 (168 %) |
| 12 × MW 25 | 85,0 (283 %) | 65,5 (218 %) |

Ein Liga-2-Kader aus 12 Spielern passt also bis etwa Ø MW 11 in 30 feste Einnahmen.

**Mit den echten Kadern** (Live-Spielstand 21.12., Saison 1, 3 Spieltage, Maßstab `nachhaltigeEinnahmenFuer`): Liga 2 Ø Gehalt 71,0 (129 %) → 53,2 (96 %), 13 von 20 Teams unter 100 %; Liga 1 83,1 (116 %) → 67,3 (94 %), 13 von 20. Chris 21.12.: die Kurve soll unten „nicht komplett sterben“ und nicht zu leicht werden; Boden erst 0,38, dann 0,5 (Liga 2 82 %), jetzt 0,65 (Chris: Gehälter sollen die Teams noch begrenzen).

Kein Messlauf (nur Kurven-Vergleich). Messung am echten Spiel nur nach Chris' Ja (Kader und Liga-2-Gehaltsquote; `scripts/miss-vorstand-gehalt.ts`).
