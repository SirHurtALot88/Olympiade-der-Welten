# Lohn unten: schwache Spieler billiger (Stempel `lohnUnten`, Chris 21.12.)

**Anlass (Chris 21.12.):** „Flach die Gehaltskurve unten rum generell noch mal etwas ab“ und „Schwache Spieler müssen noch weniger kosten, damit die unteren Ligen auch sauber wählen können.“ Ersatzspieler (Marktwert 10 bis 20) forderten etwa 5 bis 6 C, spielen aber selten; Liga 2 konnte sich zu wenige Spieler leisten.

## Regel

- Ein stetiger Faktor nach **Marktwert** (Leistungswert, nie der neue Marktwert) auf jedes neu ausgehandelte Gehalt: unter MW 10 der Boden **0,5**, ab MW **48** genau 1 (Stars und obere Mittelklasse unverändert), dazwischen Smoothstep. Zahlen `LOHN_UNTEN`, Funktion `lohnUntenFaktor` in `lib/contracts/gehaltskurve.ts`. Kein harter Deckel, keine Sprünge.
- Er steht **außerhalb der Normierung** der Kurve: die Gesamtsumme der Gehälter sinkt (nur das untere Ende), die Stars werden nicht teurer. Er sitzt in `gehaltskurveFaktorFuer` und damit in jedem Weg (Kauf, Draft, Verlängerung, Vorschau, Forderung der Freien, Marktgehalt-Spanne) und in `lohnKlassenRelativFuer` (Auslandswelt zahlt dasselbe Verhältnis: „Gehalt überall gleich“).
- Bestehende Verträge behalten ihr Gehalt. Die Lohnhöhe (weicher Regler, `docs/regeln/lohn-klassen.md`) bleibt: füllen sich die Kader, steigt sie je Saison um 3 %.
- **Stempel** `seasonState.lohnUnten` (`lib/resolve/lohn-unten.ts`, Abfrage nur `lohnUntenAktivFuer`), **nur neue Spiele** (Marke `ursprung`, wie `lohnKlassen`), Rückweg `OLY_LOHN_UNTEN=alt`, Notbremse `alt-sofort`. Keine Wertungsänderung (Fingerabdruck unberührt).

**Spielentscheidung, kein Realismus-Argument:** Im echten Fußball ist das Gehalt gemessen am Marktwert bei Ersatzspielern eher nicht niedriger (Mindestgehälter); belegt ist nur die Starprämie oben (Scarfe u. a. 2021). Die Senkung unten ist eine Entscheidung für das Spiel (Liga-2-Einnahmen, volle Kader), nicht Fußballwahrheit.

## Zahlen (Tabelle `npx tsx scripts/lohn-unten-tabelle.ts`, Spielerliste `oly-player-stats.json`, Höhe 1)

| MW | Gehalt vorher (Lohnklassen) | Gehalt nachher | Faktor |
|---|---|---|---|
| 10 | 3,0 | 1,5 | 0,50 |
| 15 | 4,3 | 2,3 | 0,52 |
| 20 | 5,9 | 3,5 | 0,59 |
| 30 | 9,4 | 7,2 | 0,77 |
| 40 | 12,4 | 11,7 | 0,94 |
| 80 | 23,2 | 23,2 | 1,00 |

**Liga 2 gegen feste Einnahmen 30 C** (Skript, Abschnitt „Kader gegen feste Einnahmen“; Basis des Vorstands 100 %, Sperre 110 %):

| Kader | Summe vorher | Summe nachher |
|---|---|---|
| 10 × MW 10 (Draft-Kader) | 30,0 (100 %) | 15,0 (50 %) |
| 10 × MW 15 | 43,3 (144 %) | 22,7 (76 %) |
| 12 × MW 15 | 51,9 (173 %) | 27,2 (91 %) |
| 12 × MW 20 | 71,1 (237 %) | 41,7 (139 %) |
| 12 × MW 25 | 85,0 (283 %) | 57,1 (190 %) |

Ein Liga-2-Kader aus 12 Spielern passt also bis etwa Ø MW 16 in 30 feste Einnahmen.

**Mit den echten Kadern** (Live-Spielstand 21.12., Saison 1, 3 Spieltage, Maßstab `nachhaltigeEinnahmenFuer`): Liga 2 Ø Gehalt 71,0 (129 %) → 45,5 (82 %), 17 von 20 Teams unter 100 %; Liga 1 83,1 (116 %) → 60,5 (85 %), 15 von 20. Chris 21.12.: die Kurve soll unten „nicht komplett sterben“, deshalb Boden 0,5 (erste Fassung 0,38 gab Liga 2 71 %). Reicht das nicht, ist der Hebel `LOHN_UNTEN` (`boden`, `bis`) oder die Lohnhöhe, nicht der Marktwert (Gehalt je MW ist überall gleich; Liga 2 hat bei Startbudget ~170 viel Ablöse-Spielraum, aber nur ~30 Gehalts-Spielraum).

Kein Messlauf (nur Kurven-Vergleich). Messung am echten Spiel nur nach Chris' Ja (Kader und Liga-2-Gehaltsquote; `scripts/miss-vorstand-gehalt.ts`).
