# Football: Zusammenschnitt (29.12.)

Chris (28.12.): Football wirkt „sehr starr“, man muss erst verstehen, was man sieht.

## Was jetzt passiert
- Modul `arena-engine/33-05-football-regie.js`: reine Anzeige, die Rechnung bleibt gleich (Fingerabdruck gleich Soll).
- Gezeigt wird rund ein Viertel der Züge, zusammen etwa 2:30. Jeder Punkt und jeder Ballverlust ist dabei.
- Je Szene: Ansage-Karte (Team, Versuch, Plan, Abwehr, Stand), Laufwege, Wurf mit Flugbahn, Tackle, Ergebnis mit dem Grund aus der Rechnung.
- Übersprungene Züge stehen als eine Zeile auf der nächsten Ansage-Karte.
- Knopf „Ganzes Spiel“ zeigt jeden Zug. Rückweg zur alten Darstellung: `?footballregie=0` oder localStorage `olyFootballRegie="0"`.
- Goal Line bleibt unverändert.

## Für andere Disziplinen nutzbar
- `regieWaehle(merk,o)`: Auswahl nach Stufe (immer, wichtig, nur bei Luft) und Zeitbudget, ohne Football-Wissen.
- Anhalten, sobald das Ergebnis feststeht, die Szene spielen, dann weiterrechnen (`fbRegieTakt`, eine Zeile in `loop()`).
- Die Zeile für Übersprungenes (`fbRgLueckenText`) und die Ansage- und Ergebnis-Karte (`fbRgTafel`).
