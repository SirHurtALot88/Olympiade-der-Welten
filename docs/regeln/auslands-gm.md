# GMs der Auslandsklubs

Stempel `seasonState.auslandsGm`, nur neue Spiele, Rückweg `OLY_AUSLAND_GM=alt` (die Klubs verlieren ihren GM), Notbremse `alt-sofort`. Abfrage `auslandsGmAktivFuer(gameState)` (`lib/resolve/auslands-gm.ts`).

## Chris' Vorgabe (22.12.)

„Wir haben doch gesagt bei den Auslandsclub, dass die Powerspeed Mental Social haben, die brauchen ja auch noch einen GM. Das heißt, wir müssten eigentlich den Pool erweitern oder so einen Auslands-GM-Pool machen für deren Teams, damit die letztendlich auch Zugriff auf ein paar GMs haben mit verschiedenen Charakteren, die so ein bisschen Flow da reinbringen […] Die brauchen nicht unbedingt ein Bild. […] die dann auch mal die Stats verändern, wo die anderen Teams oder die Auslandsteams dann Wert drauf legen.“

## Pool und Zuteilung

- 300 erfundene Namen, 75 je Kontinent (`data/source/auslands-gms.json`), ohne Bild. Die GMs unserer Liga bleiben in unserer Liga.
- Gebaut wie unsere: Typ und Spielart aus den 100 Profilen, Rasse (alle 18), eigene kleine Abweichung bei den Werten. Zuteilung je neuem Spiel neu, kein GM bei zwei Klubs; sie steht am Klub (`SchattenTeam.gm`). Ohne GM rechnet alles wie vorher.
- Entlassung bei Misserfolg (Chris 22.12.: „Wenn das Team kacke und unerfolgreich ist, dann wird der rausgekickt und dann kommt ein neuer.“). Unsere Liga-Regel hängt am Vorstandsvertrauen, das es im Ausland nicht gibt; darum gemessen am erwarteten Platz (Rang der besten sechs): ab 5 Plätzen darunter 40 %, ab 8 Plätzen 80 %, Platz 18 bis 20 mit mindestens 2 darunter 35 %, Klubs mit Ruf ab 80 je 15 Punkte mehr. Höchstens ein Wechsel je Saison, ein freier GM des Kontinents übernimmt.

## Wirkung (`lib/schatten/auslands-gm.ts`, keine Deckel)

| Was | Wirkung |
|---|---|
| POW/SPE/MEN/SOC | Säulen des Klubs zur Hälfte in Richtung der GM-Vorlieben (Erstverteilung, Nachfüllen, Aufrüsten, Kauf nach Bedarf) |
| Mut (-1 bis +1, aus Risiko, Starsuche, Sparsinn) | Spielraum im Wettbieten, Preis für unsere Spieler, Anteil der Kasse je Kauf, Gehaltsrahmen zum Start, dritter Tausch |
| Rücklage (`lib/ai/gm-reserve.ts`, gemeinsam mit unserer Liga) | Startkasse, Rücklage bei Kauf und Ausbau; im Ausland ist das Sparen weich gebremst (`gmSparBremse`, ein Zehntel des Aufschlags), Mutige halten so wenig wie dort |
| Sparer (Schnäppchenjäger, Kulturbewahrer, Elite-Kurator) | kaufen günstig und öfter: mehr Breite, dritter Tausch schon für kleine Verbesserungen, etwas mehr Ausbau, kein kleinerer Gehaltsrahmen |
| Rollen (`gmRollen`) | Breite, Talente, Ersatz für alte Stars, wie viele Lücken in den vier Werten und womit er anfängt |
| Ausbau | Ausbau-Architekt verbaut deutlich mehr |
| Eigenschaften | die Wunsch-Eigenschaften des GM zählen beim Passen eines Spielers mit |

Anzeige: Spalte „GM“ in der Tabelle der Auslandsligen (Saisonstand), Charakter-Satz und Vorlieben beim Darüberfahren.

## Messung 22.12. (`scripts/schatten/messe-auslands-gm.ts`, drei Spielstände, ohne → mit GMs)

- Vorgabe Koordinator 22.12.: Sparer höchstens etwa das 1,15-Fache des Liga-Schnitts (Chris will keine Klubs, die ohne Grund auf Geld sitzen).
- Start: Aurelien Liga 1 bisher 139 bis 144 C (mittlere 80 %), jetzt 88 bis 145 C. Schnäppchenjäger und Kulturbewahrer 1,13 vom Liga-Schnitt, Star-Jäger 0,68. Der Kassen-Schnitt je Liga sinkt um etwa 9 %, Kader, Gehalt und beste Sechs bleiben.
- Ende Saison 1 (Näherung: Kassen-Unterschied aus dem Start mitgenommen): Sparer im Schnitt 0,97 bis 1,06 vom Liga-Schnitt, 58 statt 53 angenommene Käufe bei uns, niemand im Minus, kein Kader unter 12, 83 GM-Wechsel bei 480 Klub-Saisons.
