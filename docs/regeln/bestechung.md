# Schiris bestechen (Stempel `bestechung`, 30.12.)

Chris 30.12.: „… dass manchmal Spieler eigenmächtig versuchen, Schiris zu bestechen, was dann entweder eine Strafe geben kann oder es funktioniert.“ Und zur Freigabe: „bestechen kann manchmal auch im spiel selber passieren aber sonst klingt das schon mal nach nem guten konzept bitte umsetzen“.

Neue Spiele ab Saison 1, laufende ab dem nächsten Saisonwechsel. Rückweg `OLY_BESTECHUNG=alt`. Konzept-Seite: https://claude.ai/artifact/4yWiEHTxpfcbcJQ3C13En7

**Stand: Schritt 1 von 6.** Nur die Rechnung (`lib/bestechung/bestechung.ts`); noch liest sie kein Spielweg. Alle Zahlen sind ungemessene Vorschläge.

## Rechnung

- Kandidat: Eigenschaft „Betrügerisch“ oder Fairness bis 35. Der Manager kann nichts befehlen.
- Je Team und Spieltag 7 %, nach einer Niederlage 9 %, höchstens 2 Fälle je Saison, mal Neigung aus früheren Antworten. Käufliche Schiris locken: die Chance wächst mit (0,2 + Bestechlichkeit) / 0,41, im Mittel über alle Schiris bleibt sie gleich.
- Nur Disziplinen mit Schiri oder Jury (`tdm`, `time-trial`, die Streit-Disziplinen). Climbing erst ab 3 je Team.
- Mitten im Spiel nur bei Disziplinen mit Unterbrechung (Basketball, Football, Hockey, Speed-Schach, Climbing), dort in 75 % der Fälle. Kommt es im Spiel zu keinem Anlass, verfällt der Fall (Schritt 2).
- Preis: ein Fünftel des Jahresgehalts, 0,3 bis 3 C.
- Ausgang: Der Schiri nimmt mit seiner `bestechlichkeit`. Sonst meldet er es (unbestechlich 50 %, unter 0,5 noch 15 %) oder behält das Geld. Gewirkt fliegt in 15 % der Fälle einen Spieltag später auf. Im Spiel zusätzlich 15 % sofort, und die Wirkung gilt erst ab diesem Moment.

## Gezählt (30.12., `scripts/zaehle-bestechung.ts`, Spielstand „Vigilante Wranglers“, Spieltag 13)

Von 602 Kaderspielern kommen 208 in Frage (je Team in der Mitte 6, höchstens 10, ein Team ohne). Hochgerechnet (200 Saisons, ganzer Kader, zwei Schiri-Disziplinen je Spieltag): je Team und Saison 0 Fälle 21 %, 1 Fall 32 %, 2 Fälle 47 %; Ausgang 40 % wirkt (davon 6 Punkte mit späterem Auffliegen), 46 % Geld weg, 15 % sofort aufgeflogen.

Anlässe für die Erziehung werden noch nicht gespeichert und sind deshalb nicht gezählt. Gezählt sind die Einsätze in Disziplinen mit Schiri, auf 20 Spieltage hochgerechnet: je Spieler in der Mitte 8, im oberen Viertel 12. Vier Anlässe je Saison verlangen beim Stammspieler also an jedem dritten Einsatz einen.

## Noch nicht gebaut

2 Schiri-Anschluss und Strafe, 3 Kabinenbrief mit Geld, Moral, Prägung, 4 Bild, 5 Erziehungs-Briefe, 6 Erziehungs-Topf und Eigenschaftswechsel.
