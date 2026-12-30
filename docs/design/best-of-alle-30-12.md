# Best-of in allen Disziplinen (30.12.)

Chris: „eher 1-2 minuten bei allen diszis“. Reine Anzeige, Rechnung und Fingerabdruck unverändert.

## Baustein `arena-engine/71-09-kern-bestof.js`
- Beim Anpfiff ein stummer Vorlauf desselben Spiels (`MOTOREN[disc]`, gebuchte Saat), danach frisch aufgebaut.
- Auswahl: zuerst Verletzung, Führungswechsel, Ausgleich, Entscheidung und entscheidende Läufe (lange Läufe: erster, mittlerer,
  letzter Treffer), dann einzelne Punkte und große Wertsprünge; Start und Schluss stehen fest.
- Ist das Spiel entschieden, folgt nur noch eine Szene und der Schluss; danach steht wie bisher der Endstand mit bestem Spieler.
- Der Vorlauf räumt Pausentafel, Banner und Einblendungen ab, damit nichts das Ergebnis verrät (Test).
- Live wird zwischen den Szenen stumm vorgerechnet; nach jedem Sprung 2,2 s Lagekarte (Uhr, Stand, Führung, Abstand, Zuwachs).
- Weicht der Stand vom Vorlauf ab (z. B. künftige Eingriffe während des Spiels), läuft der Rest ganz.
- Spiele bis 125 s bleiben ganz. Knopf „Ganzes Spiel“, Rückweg `?bestof=0` oder localStorage `olyBestof="0"`.
- Test: `tests/arena-bestof.test.ts`; Stand zur Laufzeit: `window.__arena.bestofStand()`.

## Stand
Angeschlossen: Basketball, Hockey (in der echten App rund 1:40 und 1:35 bis zum Abpfiff, 30.12.). Länge vorher (k=6, ohne Countdown, `scripts/miss-spieldauer-gebucht.mjs`):
TDM 245 s, Mini-DM 264, Battlefield 216, Basketball 242, Football 185, Hockey 248, Gewichtheben 172, Eiskunstlauf 130,
Breaking 179, Wettessen 186, Speed-Schach 222, I Spy 263, Tennis 225, Fechten 112, Spurt 192.
Nicht gemessen: Showcase (Messskript bricht ab), Climbing, Staffel, Takeshi.

Nur die neuesten Fassungen anschließen (`/mnt/project-files/plan/disziplin-fassungen-30-12.md`): kein altes Takeshi, keine Hantel.

## Anschluss einer Disziplin
Eintrag in `BO_DISZ`. Zu prüfen: `MOTOREN[d].sichern()/zurueck()` trägt den Zustand, `hudErlebnisStand().seiten` liefert einen Stand
(Bahn hat keinen: eigener Stand nötig), das Ende setzt keine Anzeige, die der Vorlauf stehen lässt (Kampf: `finish()`), und
Aufnahme ansehen. Eigene Lösungen haben schon Time Trial (64-12), Football, Fechten, Tennis, Spurt-Hatz: dort nur das Zeitbudget senken.
