# Zeitfahren-Rundfahrt: Buchung und Arena auf derselben Karte (22.12.)

## Problem
Die Buchung (Node, ohne Bild) rechnete die Rundfahrt auf einer festen, flachen Strecke von 126 m. Die sichtbare Arena rechnete auf der gemalten Karte
(238 bis 276 m). Die gezeigten Punkte wichen ab, in 1 von 3 Testrennen sogar der Sieger. Das einzelne Zeitfahren war nicht betroffen.

## Lösung
Beide rechnen auf der echten Karte. Der Motor baut den Weg der Karte jetzt auch ohne Bild, als reine Zahlen (`zfSimWelt()` in
`arena-engine/61-09-zeitfahren-iso-welt.js`; derselbe Weg-Code `zfHWeg` wie in der gemalten Welt, nur ohne Bodenraster und Requisiten). Die Karte
hängt nur an Rennsaat und Etappe, nicht an Teams, Spieltag oder Ansicht.

## Stempel
`seasonState.zeitfahrenEchteKarte` (`lib/resolve/zeitfahren-echte-karte.ts`), Umschlagfeld `zeitfahrenKarte: "echt"`, nur in einer Rundfahrt.
- Neue Spiele ab Saison 1. Ein laufender Spielstand wechselt ab dem nächsten noch nicht gebuchten Spieltag. Gebuchte Spieltage behalten ihre Regel.
- Rückweg `OLY_ZEITFAHREN_KARTE=alt`, Notbremse `aus-sofort`.
- Auf der echten Karte gelten immer die Regeln der echten Nähe (`zeitfahrenKontaktNaehe`), auch wenn der Spielstand diese Regel noch nicht hat.
  Sonst entstünden Kontakte zwischen Fahrern, die im Bild weit auseinander stehen.

## Gezeigt gegen gebucht
- 28 von 28 Spielen gleich, Punkte je Spieler und Endstand (Team und Solo, alle vier Gebiete, mit und ohne die neueren Zeitfahr-Regeln).
- Playoff 8 von 8 gleich (Kopie des Server-Spielstands, `spieleNaechstesPlayoffSpiel` gegen die Arena).
- Wächter: `tests/zeitfahren-echte-karte-gezeigt-gebucht.test.ts`.

## Vergleich kleiner Einzelspiele (je 60 Spiele, Buchung)
„Server“ = mit Etappenprofil, Etappenlänge und Kontaktnähe neu. „Chris“ = diese drei noch alt, wie in seinem laufenden Spielstand.

| Wert | Server vorher | Server nachher | Chris vorher | Chris nachher |
|---|---|---|---|---|
| Stärkeres Team gewinnt | 52 von 60 | 51 von 60 | 52 von 60 | 51 von 60 |
| Rangtreue zur Eignung (rho) | 0,65 | 0,75 | 0,74 | 0,76 |
| Zusammenhang Ausdauer und Platz (rho) | 0,11 | 0,16 | 0,07 | 0,10 |
| Abpraller je Spiel | 8,8 | 5,5 | 6,5 | 4,8 |
| Anschieben je Spiel | 25,4 | 17,4 | 20,7 | 15,1 |
| Platz machen je Spiel | 81,7 | 65,5 | 59,1 | 46,6 |
| Ausfälle (raus) je Spiel | 12,3 | 8,3 | 9,1 | 6,3 |
| Stürze je Spiel | 0,57 | 0,73 | 0,42 | 0,45 |
| Überholungen je Spiel | 4,8 | 7,8 | 4,0 | keine eigene Zahl |
| Größter Kontaktabstand (Figurenhöhen) | 2,91 auf der Karte | 0,80 | nicht gemessen | 0,79 |
| Streckenlänge | 126 m | 164 bis 288 m | 126 m | 164 bis 288 m |

„Vorher“ ist die alte Buchung. Ihr Kontaktabstand ist auf die gemalte Karte umgerechnet (520 von 2824 über 1 Figurenhöhe).
164 m ist die feste Ersatzstrecke, wenn die Wegsuche keinen Weg findet.

Die längere Strecke macht Ausdauer etwas stärker, aber nur leicht. Weniger Kontakte und Ausfälle kommen daher, dass auf der längeren Strecke die
Fahrer weiter auseinander sind und Kontakte nur bei echter Nähe zählen.

## Rechenzeit
Gemessen mit zwei parallelen Prozessen auf 4 Kernen: die neue Buchung ist nicht langsamer (Median je Spiel 7,9 s statt 8,1 s). Das Bodenraster wird
in der Buchung nicht gebaut.
