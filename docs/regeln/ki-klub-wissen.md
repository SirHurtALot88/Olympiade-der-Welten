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
- **Draft, Kaufplan, Merkliste** (`draft-adapter.ts`, `buildOrganicDraftFrame`): Kandidaten stehen mit dem geschätzten Marktwert im Pool. Vor dem Kauf fragt das Team den genauen Preis (`preisErfragen`, wie der Mensch im Draft), erste Runde 40 Kandidaten. Die Merkliste (`marktModus`) rechnet nur mit der Schätzung. Seit 23.12. ersetzt der erfragte Preis die Schätzung nicht mehr: er steht in `kaufPreis`, begrenzt Kasse und Topf und wird gebucht; gewählt wird weiter nach der Schätzung. Die Reserve für die billigsten Plätze rechnet mit echten Preisen (`reservePreis`; der Mensch sieht `pflichtReserve`). Aus Schätzpreisen läge die Reserve zu tief.
- **Disziplinen, Potenzial, POW/SPE/MEN/SOC** (`ki-nebel.ts`, zusätzlich Stempel `scoutSpannen`): die Mitte genau der Spannen, die ein Mensch bei gleichem Wissen sieht (Weltstar-Sockel aus `scout-kraft` inklusive).
- **Mindestkader, Notkader, Verletzungs-Auffüllen, Vereinslos-Sofort** sortieren nach Schätzung bzw. gesehener Stärke (`klubWissen.staerke`). Ob die Kasse reicht, prüft weiter der echte Preis.
- **Entwicklungsplätze** (`ki-entwicklungsplaetze.ts`): Potenzial und Marktwert so, wie das Team sie sieht.
- **Gehalt** bleibt genau (der Mensch sieht es im Draft genau).

### Messung: ein neues Spiel mit 40 Klubs, Draft ohne API, auf dem Stand von Paket 6 (22.12.)
„Vorher“ = `alt-sofort`. Saisonende = Prognose der Finanzseite (wie bei stand4, `/mnt/project-files/draft-vergleich-22-12/`), kein Saisonlauf.

| | vorher | nachher |
|---|---:|---:|
| Kadergröße (alle 40) | 16 | 16 |
| Marktwert je Spieler | 19,44 | 19,41 |
| Marktwert der besten 6 je Klub | 170,1 | 166,5 |
| Kasse nach dem Draft, Mittel (kleinste) | 32,9 (8,4) | 33,4 (8,4) |
| Kasse Saisonende, Mittel (kleinste) | 55,9 (20,0) | 57,2 (19,3) |
| Mayhem Mavericks / Last Ride / Loaded Dice / Zero Heroes am Saisonende | 49 / 20 / 21 / 26 | 53 / 22 / 19 / 31 |
| Draft-Dauer | 262 s | 319 s |

Keine Kasse im Minus. Im Draft zahlt niemand über oder unter Marktwert: der Preis ist fest und wird vor dem Kauf erfragt. Ein Stand, eine Saat.

**Zwei Fallen (beide behoben):** (1) Mit Höchstzahl an Nachfrage-Runden kaufte ein Klub mit knappem Budget zum geschätzten Preis und endete mit 15. Gekauft wird nie ohne erfragten Preis. (2) Die Plätze bis zum Zielkader brauchen im Transferbudget eine weiche Reserve (`topfBisZiel`).

**Messrezept** (Skripte in `/mnt/project-files/draft-vergleich-22-12/skripte/`, nach `scripts/` kopieren, nicht committen):
1. `OLY_APP_SQLITE_PATH=<leerer Ordner>/draft.sqlite npx tsx scripts/_tmp_draft_gleich.ts`: neues Spiel (`solo_1`, `battle`, 40 Klubs, feste saveId `new-game-1797960071933-72tz8b` = gleiche Saat), nur Startdraft, danach Sponsor für alle Klubs. Etwa 5 min.
2. Mit derselben DB `npx tsx scripts/_tmp_draft_bericht.ts`: JSON je Klub hinter `@@JSON@@` (Kader, Marktwert, Kasse nach Draft, Kasse und Apron Saisonende aus `buildFinanzSeiteModell(...).verlauf`, letzter Eintrag).
3. Zweimal laufen lassen: „vorher“ mit `OLY_KI_KLUB_WISSEN=alt-sofort`, „nachher“ ohne Schalter.

## Noch offen
- **Teil B, Auslandsklubs:** fragen noch mit echten Werten (`lib/schatten/auslands-angebote.ts`, `auslands-kern.ts`; Haken `lib/schatten/fremde-werte.ts`).
- Der ältere Marktplan-Weg (nur `OLY_ORGANIC_SQUAD_BUILDER=0`) und der Claude-Draft-Auftrag (Standard aus) sind nicht angeschlossen.
- **Gehaltswunsch als Spanne** (Chris 22.12.) gibt es auch für Menschen noch nicht.
- **Überschüssige Kasse** (Mavericks, Zero Heroes über 30 C am Saisonende): eigener Schritt (Wiederanlage im Winterfenster), hier nicht nachgesteuert.
