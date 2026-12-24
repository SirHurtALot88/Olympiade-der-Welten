# Trainingsgebäude: Akademie und Spezialtrakt (Stempel `gebaeudeWerte`, 24.12.)

**Anlass (Chris 24.12.):** ein spezialisiertes Gebäude soll je betroffenem Spieler deutlich mehr bringen als das allgemeine Trainingszentrum. Freigabe 12:47: „prüfe das gebäude konzupt und das mit der wirtschaft dann kannst du die auch einbauen“. Befund: der Spezialtrakt brachte dem ganzen Kader nur 0,6 bis 2,8 Punkte je Saison, die Akademie traf jeden Spieler mit Wertung unter 45 (78 %) ohne Blick auf das Alter.

## Regel

- **Akademie:** wirkt auf Spieler bis 23 Jahre (auch auf den Entwicklungsplätzen) mit **20 / 40 / 60 / 80 / 100 %** Trainingsaufschlag (Stufe 1 bis 5). Ohne Altersregel im Spielstand bleibt das alte Kriterium (F/E/D).
- **Spezialtrakt:** wirkt auf Spieler, deren Trainingsziel zur gewählten Richtung passt, mit **45 / 80 / 115 / 150 / 190 %**. Das ersetzt den Routenbonus und den Team-Schwerpunkt von 8 %, beides wird nicht doppelt gezählt.
- **Trainingszentrum:** unverändert (+14 bis +70 %).
- **Stapelbremse** (weich, kein Deckel): wirken mehrere Trainingsgebäude auf denselben Spieler, zählt das stärkste ganz und jedes weitere nur mit 20 % (`stapelAnteil`). Ein Gebäude allein bringt genau seine Zahl. Ohne die Bremse läge der Liga-Korridor „alle voll ausgebaut“ bei rund +5,7 statt höchstens +3,0. Potenzial, Alter, Attribut-Decke und weiche Bremse wirken danach wie bisher auf alles.
- Kosten, Unterhalt und Bauzeit der Gebäude bleiben.

## Wann es gilt

`seasonState.gebaeudeWerte` (`lib/resolve/gebaeude-werte.ts`, Abfrage nur `gebaeudeWerteAktivFuer`). Neue Spiele ab Saison 1, laufende Spielstände **erst ab dem nächsten Saisonwechsel** (nie mitten in der Saison, auch nicht ohne gewerteten Spieltag). Rückweg `OLY_GEBAEUDE_WERTE=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Keine Wertungsänderung.

Unter demselben Stempel sollen die Werte der Geldgebäude (Fanshop, Marketing) dazukommen.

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
