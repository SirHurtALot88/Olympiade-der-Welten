# Basketball-Rebounds nach Kraft und Größe (19.12., Fehlerklasse F16)

**Anlass (Chris, 19.12.):** Rebounds gehen an den Medic, unabhängig von seiner Stärke. Ein Spieler mit 18 Punkten bekam nur Rating 1,4. Dazu 17:03: „beim Basketball könnte man auch mit einem kleinen Anteil die Größe (1 bis 10) einbeziehen.“

## Was vorher galt

Das Rebound-Gerangel (`arena-engine/34-03`, Lotterie `losGewicht(ZWEITCHANCE, rebKappa 5)`) kannte nur die Zweitchance (torment 20, intelligence 24, spirit 23, awareness 22, speed 9, stamina 2). Keine Kraft, keine Größe. Kleine Spieler holten mehr Rebounds als große (Messung unten: Größe ≥ 7 im Schnitt 1,6 Rebounds, Größe ≤ 3 dagegen 3,4).

## Was jetzt gilt (Stempel `seasonState.basketballRebound`)

Im Gerangel zählt `bbRebWert(u)` (`arena-engine/31-05`): ein Mischwert aus
- **70 %** Zweitchance (unverändert, bleibt auch für Screener, Alley-Oop, Slots),
- **20 %** Kraft = Power 70 / Health 30 (die Matrix gibt Basketball Power 7 und Health 0, darum führt Power),
- **10 %** Größe (1 bis 10, auf 0 bis 100 gestreckt; ohne Größenangabe neutral).

Die drei Teilwerte werden je Spiel auf gleiche Streuung gebracht (Abstand vom Spielmittel in Streuungen), dann gemischt und auf die Streuung der Zweitchance zurückgerechnet. Ohne das Angleichen hätte die weitere Streuung von Power/Health die Zweitchance verdrängt (erster Versuch: rho Rebounds zu Zweitchance 0,03). Die Steilheit der Lotterie bleibt, nur wer vorn liegt ändert sich. Die Matrix und `ZWEITCHANCE` selbst sind nicht angefasst.

Der Impact ist nicht geändert: Er rechnet aus den gezählten Werten (Rebounds ×1,2). Wer mit 14 Rebounds hoch bewertet wurde, bekommt künftig nur noch die Rebounds, die seine Stärke hergibt; damit sinkt auch die Schere zu Spielern mit vielen Punkten.

## Stempel und Rückweg

- Stempel `seasonState.basketballRebound` (`lib/resolve/basketball-rebound.ts`), Umschlag `formatByDisciplineId.basketballRebound = "kraft"`, im Eingabe-Hash nur unter „neu“.
- Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, gebuchte Spieltage behalten ihren Wert.
- Rückweg `OLY_BASKETBALL_REBOUND=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `aus-sofort`. Fehlt das Umschlagfeld (Sonden, alte Stände), rechnet der Motor die reine Zweitchance: **der Fingerabdruck der Wertung bleibt unverändert**.
- Messhebel `window.__arena.basketballKraft("aus"|"an"|{kraft,groesse,rezept}|null)`.

## Kleiner Vergleich (kein Saisonlauf, kein Abnahmelauf)

35 Spiele je Seite, 6 gegen 6, Kaderfamilie aus dem Live-Save (`/tmp`-Skript, nicht im Repo). Reine Zweitchance gegen die Regel:

| | vorher | nachher |
|---|---|---|
| Rangkorrelation Rebounds zu Kraft | −0,12 | +0,16 |
| Rangkorrelation Rebounds zu Größe | −0,19 | +0,04 |
| Rangkorrelation Rebounds zu Zweitchance | 0,64 | 0,46 |
| Rebounds je Spiel, 20 kräftigste / 20 schwächste | 2,94 / 2,91 | 3,69 / 2,35 |
| Rebounds je Spiel, Größe ≥ 7 / ≤ 3 | 1,61 / 3,37 | 2,15 / 2,40 |
| Spitzenwert Rebounds je Spiel eines Spielers | 7,4 | 8,5 |

**Offener Punkt:** die grobe Einzelspiel-Rangtreue (Wert gegen Eignung, beide Seiten zusammen) fiel von 0,771 auf etwa 0,725 (Rauschen bei 35 Spielen rund 0,02). Das liegt unter der Mindestschranke 0,75, wenn es sich in der echten Abnahme bestätigt. Ursache: Eignung und Rebounds sind weniger deckungsgleich, wenn Power zählt, das die Matrix mit 7 gewichtet. Die Abnahme (`miss-alle-disziplinen.mjs basketball`, Pp-Abweichung, `rhoJeSpiel`) ist **nicht** gelaufen (Chris: keine Messläufe ohne Ja). Vor einer Bestätigung kann der Rückweg `OLY_BASKETBALL_REBOUND=alt` den Stand sofort zurückholen; Stellschrauben sind `kraft` und `groesse` in `BB_KRAFT_KONSTANTE`.
