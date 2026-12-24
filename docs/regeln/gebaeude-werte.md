# Gebäudewerte: Trainings- und Geldgebäude (Stempel `gebaeudeWerte`, 24.12.)

**Anlass (Chris 24.12.):** ein spezialisiertes Gebäude soll je betroffenem Spieler deutlich mehr bringen als das allgemeine Trainingszentrum. Freigabe 12:47: „prüfe das gebäude konzupt und das mit der wirtschaft dann kannst du die auch einbauen“. Befund: der Spezialtrakt brachte dem ganzen Kader nur 0,6 bis 2,8 Punkte je Saison, die Akademie traf jeden Spieler mit Wertung unter 45 (78 %) ohne Blick auf das Alter.

## Regel

- **Akademie:** wirkt auf Spieler bis 23 Jahre (auch auf den Entwicklungsplätzen) mit **20 / 40 / 60 / 80 / 100 %** Trainingsaufschlag (Stufe 1 bis 5). Ohne Altersregel im Spielstand bleibt das alte Kriterium (F/E/D).
- **Spezialtrakt:** wirkt auf Spieler, deren Trainingsziel zur gewählten Richtung passt, mit **45 / 80 / 115 / 150 / 190 %**. Das ersetzt den Routenbonus und den Team-Schwerpunkt von 8 %, beides wird nicht doppelt gezählt.
- **Trainingszentrum:** unverändert (+14 bis +70 %).
- **Stapelbremse** (weich, kein Deckel): wirken mehrere Trainingsgebäude auf denselben Spieler, zählt das stärkste ganz und jedes weitere nur mit 20 % (`stapelAnteil`). Ein Gebäude allein bringt genau seine Zahl. Ohne die Bremse läge der Liga-Korridor „alle voll ausgebaut“ bei rund +5,7 statt höchstens +3,0. Potenzial, Alter, Attribut-Decke und weiche Bremse wirken danach wie bisher auf alles.
- Kosten, Unterhalt und Bauzeit der Gebäude bleiben.

## Wann es gilt

`seasonState.gebaeudeWerte` (`lib/resolve/gebaeude-werte.ts`, Abfrage nur `gebaeudeWerteAktivFuer`). Neue Spiele ab Saison 1, laufende Spielstände **erst ab dem nächsten Saisonwechsel** (nie mitten in der Saison, auch nicht ohne gewerteten Spieltag). Rückweg `OLY_GEBAEUDE_WERTE=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Keine Wertungsänderung.

Unter demselben Stempel liegen die Geldgebäude (unten). Die Teammarke hat einen eigenen Wert (`marketingRegel.teammarke`), damit ihr Rückweg getrennt ist.

## Eine Rechenstelle

`getTeamFacilityState` hängt im neuen Regelstand das **abgeleitete** Feld `gebaeudeWerte` an die Gebäude-Sammlung (nie gespeichert). Daraus lesen Training, Prognose, Karten, Texte und die Sponsor-Leihe (`facilityLevelDefinitionFuer`, `akademieTrifft`, `maxRoutenBonusPct`). Die Stapelbremse sitzt in `buildOrganicSeasonProgression`.

## Eichung

`npx tsx scripts/eiche-trainingsgebaeude.ts --save "<Spielstand>" --team S-C` (Spielstand-Kopie, `OLY_APP_SQLITE_PATH`, keine Saisonläufe). Attributpunkte je betroffenem Spieler und Saison, Median am Stand „Oly 0.5 S-C“ (40 Klubs, 638 Kaderspieler):

| Stufe | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Trainingszentrum (unverändert) | 0,6 | 1,2 | 1,8 | 2,3 | 2,8 |
| Akademie alt | 0,3 | 0,6 | 0,9 | 1,2 | 1,6 |
| Akademie neu | 1,1 | 2,0 | 3,0 | 4,1 | 5,0 |
| Akademie Soll | 1,0 | 2,0 | 3,0 | 4,0 | 5,0 |
| Spezialtrakt alt | 0,4 | 0,4 | 0,5 | 0,5 | 0,6 |
| Spezialtrakt neu | 1,9 | 3,2 | 4,4 | 5,7 | 7,0 |
| Spezialtrakt Soll | 2,0 | 3,2 | 4,5 | 5,7 | 7,0 |

Korridor (alle Kaderspieler, Netto je Spieler): ohne Gebäude 2,12, alle voll ausgebaut alt 4,99 (+2,87), neu 5,04 (+2,92).

## Geldgebäude (Scheibe 3 und Scheibe 6 Punkte 1 und 5, 24.12.)

**Anlass (Chris 24.12.):** der Fanshop (10 C Bau, +0,2 C Ertrag) „würde niemand jemals bauen“, die Marketing-Zentrale ebenso.

| Gebäude | Bau je Stufe | Unterhalt je Stufe | Wirkung |
|---|---|---|---|
| Fanshop | 2 / 3 / 5 / 6 / 8 | 0,2 / 0,4 / 0,6 / 0,9 / 1,2 | 1,2 / 2,4 / 3,6 / 4,8 / 6,0 C × Fan-Faktor × Liga-Faktor × Wirtschaftsfaktor, dazu Schwund-Bremse 5 % je Stufe |
| Marketing-Zentrale | 2 / 2 / 3 / 4 / 6 | 0,2 / 0,3 / 0,5 / 0,7 / 0,9 | +8 / 16 / 24 / 32 / 40 % auf das Marketing-Geld der Kasse (Spieler-Anteil und Moral unberührt) |
| Lagezentrum | 2 / 4 / 7 / 11 / 16 | 0,2 / 0,4 / 0,7 / 1,0 / 1,5 | wie bisher |

- **Fan-Faktor:** (Fanbasis ÷ Schnitt aller Klubs)^0,75, weich zwischen 0,5 und 1,8. **Liga-Faktor Fanshop:** Liga 2 × 0,75 (der alte 0,8-Abschlag kommt nicht dazu). **Wirtschaftsfaktor:** Fanshop wie Tickets (halbe Elastizität), Marketing-Zentrale steckt im Marketing-Geld.
- Die Marketing-Zentrale gibt es mit diesem Stempel auch in laufenden Spielen (ab Saisonwechsel). Die alte Arena („Arena Upgrade“) ist, wo die neue Arena gilt, für Menschen und KI raus.
- **Teammarke** (`lib/marketing/teammarke-fans.ts`): je Liga dieselbe Summe wie bisher, halb gleich, halb nach Fanbasis × Beliebtheit; je Saison im Marketing-Stand eingefroren. Rückweg `OLY_TEAMMARKE=alt`, Notbremse `alt-sofort`.
- **Die Liga-Summe bleibt gleich:** beide Einnahmen stehen in `teamPlanPosten`, TV und Sponsoren zahlen entsprechend weniger (`geld-rest.md`).
- **Eine Rechenstelle:** `gebaeudeErtrag(gameState, teamId, facilityId, stufe)` (`lib/facilities/gebaeude-ertrag.ts`) für Karten und KI.
- **KI** (`lib/ai/ki-geld-bau.ts`): Fanshop und Marketing-Zentrale, sobald sich **die nächste Stufe** in höchstens 4 Saisons bezahlt und die Kasse über der Notreserve liegt (kein Luxus; nach dem Startdraft und an jedem Spieltagsabschluss, höchstens ein Bau). Nie die alte Arena, Lagezentrum höchstens Stufe 1. Entschieden wird nach dem Schritt, nicht nach der Summe: sonst bauten Klubs mit wenig Fans Stufe 2.

### Eichung

`npx tsx scripts/eiche-geldgebaeude.ts --save "<Spielstand>"` (Kopie, `OLY_APP_SQLITE_PATH`, keine Saisonläufe): Stand „Oly 0.5 S-C“ mit neuen Start-Fans. Alle 40 Klubs voll ausgebaut bringen 355 C je Saison zusätzlich (Ziel rund 360); der Anteil von TV und Sponsor-Rest an den Einnahmen fällt dann in Liga 1 von 49 auf 37 %, in Liga 2 von 39 auf 25 % (Ziel über 30 % wird in Liga 2 im Extremfall verfehlt; die KI baut dort meist nur Stufe 1 bis 2).

## Karten: Wirkung auf den eigenen Kader (24.12., reine Anzeige)

Chris 24.12.: die Gebäudekarte zeigt, was die nächste Stufe dem eigenen Kader in Attributpunkten bringt, und wie viel ein Spezialgebäude je betroffenem Spieler mehr bringt als das Trainingszentrum; Erklärtexte nur als Hover.

- Trainingsgebäude: `lib/facilities/gebaeude-wirkung.ts` (Saisonprognose je Spieler, nächste Stufe gegen jetzige; andere bezahlte Bauten zählen als fertig), geholt über `GET /api/facilities/wirkung` und je Spielstand-Stand gemerkt (rund 0,5 bis 1,2 s je Gebäude beim ersten Mal). Nur für Teams, die ein Mensch führt.
- Fanshop und Marketing-Zentrale: `gebaeudeErtrag`. Reha und Scouting-Büro: Erholung, Verletzungsminderung und Scoutpunkte aus denselben Funktionen wie die Buchung.
