# I-Spy: ruhige Schatzsuche (Regel `ispyRuhe`, 27.12.)

Chris am 27.12.: „i spy sachen müssen etwas länger dauern und ggf. auch mal fehlschlagen damit die punkte sich nicht krass
überschlagen sodnern man dem geschehen auch mal folgen kann“

## Was die Regel tut

- Ein Fund braucht mehrere Züge (Aufwand 2 / 3,2 / 5 für Notiz / Akte / Tresor). Weiterrätseln bringt kein Ereignis und keine Ticker-Zeile.
- Bei Akte und Tresor wird der Knackversuch angekündigt („setzt am Tresor an … gelingt es?“), erst im nächsten Zug fällt das Ergebnis.
  In der Halle sieht man Ring und Fragezeichen, dann „✔ geknackt!“ oder „✘ Grund“.
- Versuche können misslingen. Die Chance kommt aus dem Sub-Skill des Rätsels und den Nerven, müde und geschubste Spieler sind schlechter.
  Der Grund steht dabei: Nerven flattern, Konzentration weg, wird gestört, verrechnet sich, Zeuge macht dicht, Schloss klemmt.
- Punkte gibt es erst mit dem Ergebnis: der Fortschritt sammelt sich still an; beim Fehlversuch entfällt der Knackbonus (15 %) und
  ein Zehntel des Angesammelten, der Balken fällt auf die Hälfte (für den zweiten Anlauf dort gibt es nur, was darüber hinausgeht).
- 2 Hallen zu je 16 statt 22 Zügen.
- Anzeige (Sichtung 27.12.): Ergebnis, Grund und Punkte stehen in einem Schild direkt an der Figur (mit Bodenring), ohne die
  Stationsschilder zu verdecken. Weichen die Punkte vom Schildwert ab, steht darunter warum („Fund 25 · Tempo +11“, „Rest 8 ·
  Vorarbeit +13“). Die Zug-Anzeige sitzt unter dem Punktestand.

Werte: `ISPY_RUHE` in `arena-engine/40-17`, Ablauf `ispyRuhigZug` in `arena-engine/42-01`.

## Stempel und Rückweg

`seasonState.ispyRuhe` (`lib/resolve/ispy-ruhe.ts`), **nur neue Spiele** (`ursprung: "neu"`): laufende Spielstände bleiben beim alten
Ablauf, auch über den Saisonwechsel. Umschlag `formatByDisciplineId.ispyRuhe = "ruhig"`. Rückweg `OLY_ISPY_RUHE=alt`
(nächster Spieltag), Notbremse `aus-sofort`. PP: eigener Quantil-Faktor `i-spy-ruhe` in `data/generated/dauer-wert-faktor.json`
(`scripts/miss-dauer-wert-faktor.mjs 24 --nur=i-spy-ruhe --saaten=12 --schreibe`; ein einzelner Saatstrom
schwankt am oberen Ende um rund 4 %).

## Messung (27.12., Node-Motor, Kaderfamilie `kaderfamilie-live-save.json`, Gast sortiert)

| | bisher | ruhig |
|---|---|---|
| Ereignisse mit Punkten je Spiel (12 Spieler) | 473 bis 486 | 74 bis 88 |
| Fehlversuche unter den Ergebnissen | keine echten | 19 bis 37 % |
| rho in einem Spiel (n=48) | 0,81 | 0,77 (Schranke 0,75) |
| Pp-Abweichung, zwei Saatströme (n=48) | 11,3 / 8,9 | 14,7 / 16,0 (Schranke 25) |
| klar besseres Team gewinnt (386 Spiele) | 94 % | 84 % |

`data/generated/disziplin-abnahme.json` und die HUD-Rangtreue beschreiben weiter den bisherigen Ablauf.
