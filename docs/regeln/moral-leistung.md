# Moral nach eigener Leistung (Stempel `moralLeistung`, 23.12.)

Anlass: die Moral zog für „schwache eigene Saison“ 5 ab (ab 3 Einsätzen unter 5 PP je Einsatz) und gab Boni ab 12 und 18 PP. Auf der heutigen
PP-Skala liegt jeder Spieler unter 5, also bekam jeder den Abzug und niemand den Bonus.

Regel `neu`: PP je Einsatz gegen den Liga-Median der Marktwert-Klasse (dieselbe Rechnung wie die Neuzugangs-Bilanz im Office,
`lib/board/marktwert-band-vergleich.ts`), ab 3 Einsätzen. Höhe der Wirkung unverändert.

| Anteil am Soll | Moral |
|---|---|
| ab 2,0 | +9 |
| ab 1,5 | +6 |
| 0,5 bis unter 1,5 | 0 |
| unter 0,5 | −5 |

Nur neue Spiele. Rückweg `OLY_MORAL_LEISTUNG=alt` (nächster Spieltag), Notbremse `alt-sofort`. Stufe: `lib/morale/leistung-vergleich.ts`.
