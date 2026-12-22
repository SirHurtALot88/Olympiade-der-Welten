# KI sieht nur, was ein Spieler sehen darf (Klub-Wissen, Chris 22.12.)

**Chris, wörtlich (22.12.):** „aber wichtigster faktor ist, KI darf nur das sehen was ei nspieler auch sehen darf -> somit ist scouting der wichtige faktor um gute angebote zu machen sonst können dei auch mal ins klo greifen und zu viel für einen mittelmaß spieler bezahlen“

## Regel
Stempel `seasonState.kiKlubWissen` (`lib/resolve/ki-klub-wissen.ts`, `kiKlubWissenAktivFuer`), **nur neue Spiele**, Rückweg `OLY_KI_KLUB_WISSEN=alt`, Notbremse `alt-sofort`. Wirkt nur zusammen mit `marktwertNebel`.

**Eine Stelle für alle:** `lib/scouting/klub-wissen.ts`, `klubWissenFuer(gameState, klubId)`. Der Wissensstand kommt aus `lib/ai/ki-nebel.ts` (`baueKiSichtKontext`, `kiWissensStufe`), Disziplinen und Potenzial sieht die KI schon darüber. Keine zweite Wissens-Regel anlegen: neue Scouting-Systeme speisen `ki-nebel.ts`.

- **Marktwert:** der Klub sieht dieselbe Spanne wie ein Mensch (`marktwertAnzeigeVon`) und schätzt darin, fest je Klub und Spieler (kein neuer Wurf je Blick), leicht vorsichtig bei breiter Spanne.
- **Wunschpreis:** genau erst voll gescoutet oder mit der Gegenforderung. Bis dahin aus der Schätzung gerechnet, und das erste Gebot fällt tiefer aus.
- **Nachbessern:** hat er zu niedrig geschätzt, nennt der Verkäufer seine Forderung, statt die Verhandlung abzubrechen. Passt sie in seine Spanne (`lernGrenze`) und in Kasse und Gehaltsrahmen, legt er nach wie ein Mensch.
- **Aufschlag im Wettbieten:** gleich bei jedem Wissensstand (`aufschlagAnteil` 0,4). Die alte Dämpfung bei wenig Wissen ist weg.
- **Eigene Spieler** kennt er genau. **Harte Grenzen** (Kasse, Vorstand, Kaderplatz) prüft die Buchung wie bisher mit echten Zahlen.

Die Zahlen stehen in `KLUB_WISSEN` (dort einstellen, nicht im Code verteilt).

## Messung am Spielstand (22.12.)
Sechs Stände Saisonmitte (drei Testläufe, Saison 1 und 2), je eine zusätzliche Handelsrunde auf einer Kopie. „Gezahlt“ = Preis geteilt durch echten Marktwert, Mittel über alle Wechsel.

| Fall | Wechsel | gezahlt im Mittel | über 1,3× | über 1,5× |
|---|---:|---:|---:|---:|
| heute (Regel aus) | 223 | 1,06 | 17 % | 1 % |
| neu, kein Scouting (Stand heute) | 229 | 1,03 | 18 % | 3 % |
| neu, mittleres Scouting (Stufe 2) | 252 | 1,04 | 13 % | 2 % |
| neu, viel Scouting (Stufe 4) | 227 | 1,06 | 11 % | 0 % |

Mit `aufschlagAnteil` 1 (ganz ohne Bremse) lag das Mittel bei 1,07 bis 1,14 und über 1,5× bei 9 bis 13 %. Ohne das Nachbessern gab es ohne Scouting ein Drittel weniger Wechsel (150), weil Verhandlungen platzten. Kein Klub geriet ins Minus.

## Teil C: Draft, Kaufplan, Merkliste, Notkader (22.12., Koordinator: „Die KI darf nur sehen, was ein menschlicher Spieler auch sehen darf“)
- **Draft, Kaufplan, Merkliste** (`draft-adapter.ts`, `buildOrganicDraftFrame`): Kandidaten stehen mit dem geschätzten Marktwert im Pool. Vor dem Kauf fragt das Team den genauen Preis (`preisErfragen`, wie der Mensch im Draft), je Runde 15 Kandidaten. Die Merkliste (`marktModus`) rechnet nur mit der Schätzung. Die Reserve für die billigsten Plätze rechnet mit echten Preisen (`reservePreis`; der Mensch sieht `pflichtReserve`). Ohne das lag die Reserve zu tief und 6 von 32 Teams blieben am Budget hängen.
- **Disziplinen, Potenzial, POW/SPE/MEN/SOC** (`ki-nebel.ts`, zusätzlich Stempel `scoutSpannen`): die Mitte genau der Spannen, die ein Mensch bei gleichem Wissen sieht (Weltstar-Sockel aus `scout-kraft` inklusive).
- **Mindestkader, Notkader, Verletzungs-Auffüllen, Vereinslos-Sofort** sortieren nach Schätzung bzw. gesehener Stärke (`klubWissen.staerke`). Ob die Kasse reicht, prüft weiter der echte Preis.
- **Entwicklungsplätze** (`ki-entwicklungsplaetze.ts`): Potenzial und Marktwert so, wie das Team sie sieht.
- **Gehalt** bleibt genau (der Mensch sieht es im Draft genau).

### Messung: ein neues Spiel, Draft ohne API, vorher (`alt-sofort`) und nachher (`scripts/miss-ki-draft-wissen.ts`)

| | vorher | nachher |
|---|---:|---:|
| gezogene Spieler (32 Teams) | 512 | 511 |
| Kadergröße Mittel (kleinste) | 16,0 (16) | 16,0 (15) |
| Marktwert je Spieler | 19,9 | 20,0 |
| teuerster Spieler | 82,6 | 71,0 |
| Stärke der besten 6, Mittel (schwächstes Team) | 44,8 (36,3) | 45,0 (32,7) |
| Kasse nach dem Draft, Mittel (kleinste) | 34,6 (8,9) | 33,1 (9,1) |
| Kasse minus Saisongehalt, ohne Einnahmen | −20,6 | −22,5 |
| Draft-Dauer | 202 s | 258 s |

Kein Team unter 12, keine Kasse im Minus. Im Draft zahlt niemand über oder unter Marktwert: der Preis ist fest und wird vor dem Kauf erfragt. Die Spalte „Saisonende“ ist kein Saisonlauf (Einnahmen fehlen). Ein Stand, eine Saat.

## Noch offen
- **Teil B, Auslandsklubs:** fragen noch mit echten Werten (`lib/schatten/auslands-angebote.ts`, `auslands-kern.ts`; Haken `lib/schatten/fremde-werte.ts`).
- Der ältere Marktplan-Weg (nur `OLY_ORGANIC_SQUAD_BUILDER=0`) und der Claude-Draft-Auftrag (Standard aus) sind nicht angeschlossen.
- **Gehaltswunsch als Spanne** (Chris 22.12.) gibt es auch für Menschen noch nicht.
