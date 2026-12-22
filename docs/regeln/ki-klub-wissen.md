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

## Noch offen
- **Teil B, Auslandsklubs:** fragen noch mit echten Werten (`lib/schatten/auslands-angebote.ts`, `auslands-kern.ts`; Haken `lib/schatten/fremde-werte.ts`).
- **Teil C:** Draft, Kaufplan, Merkliste, Vormerken, Mindestkader und Notkader (sortieren nach echtem Marktwert bzw. Rating); der ältere Marktplan-Weg ist nicht geprüft.
- **Gehaltswunsch** und POW/SPE/MEN/SOC als Spanne (Chris 22.12.) sind noch nicht angeschlossen.
