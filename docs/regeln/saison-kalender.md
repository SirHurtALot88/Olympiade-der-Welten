# Saisonkalender in Wochen (26.12., Gesamtkonzept Etappe 1)

Chris, 26.12., wörtlich: „Ein Kalender in Wochen statt Tag für Tag? Ja, in Wochen“, „Preseason, Winterpause und Postseason mit je drei Wochen? Ja, je drei Wochen“, „Soll Etappe 1 schon in deinem jetzigen Spiel gelten? Nein, nur in neuen Spielen“.

## Aufbau

3 Wochen Preseason, erste Hälfte der Spieltage, 3 Wochen Winterpause, zweite Hälfte, 3 Wochen Postseason. 20 Spieltage sind 29 Wochen; die Zahl folgt `season.matchdayIds` (Winterpause nach `Math.floor(Spieltage / 2)` wie das Fenster zur Saisonmitte, unter 4 Spieltagen keine).

## Stempel

`seasonState.saisonKalender`, ein gemeinsamer Stempel für die ganze Etappe 1. Nur neue Spiele (`ursprung: "neu"`), Rückweg `OLY_SAISON_KALENDER=alt`.

## Abfragen (`lib/season/saison-kalender.ts`)

- `kalenderFuer(gameState)`: `null` = kein Kalender, dann alles wie bisher. Sonst `wochen`, `aktuell` (`nr`, `art`, `imBlock`, `spieltag`, `matchdayId`), `naechsteWoche`, `naechsterHalt`, `abgeschlossen`.
- `istHaltWoche(woche)`: Woche ohne Spiel (gemeinsamer Halt).
- `schliesseKalenderWocheAb(gameState, wocheNr)`: der einzige Weg, eine Halt-Woche zu beenden. Wirkt nur, wenn genau diese Woche dran ist (doppelter Klick oder Mitspieler überspringt nichts). Wer wann fertig ist, entscheidet der Aufrufer.
- Spieltag-Wochen ergeben sich aus dem Spielstand; niemand pflegt sie nach. `seasonState.kalender.erledigtBis` merkt nur die Halt-Wochen.
- Ein gespielter Spieltag beendet die Pause davor. Wer Spieltag 1 oder den ersten Spieltag der Rückrunde bis zum Ende der Pause sperren will, muss das selbst tun (P4, P5).
- Nie `seasonState.kalender` direkt lesen und keine neuen `GamePhase`-Werte.

## Gemeinsame Halte (P3, `lib/season/kalender-halt.ts`)

Eine Halt-Woche endet, wenn jeder Mensch „Fertig“ gemeldet oder die Bereiche dieser Woche an die KI abgegeben hat. Allein genügt ein Klick, ohne Klick geht nie etwas weiter. Bildschirme dazu gibt es noch nicht (P4 bis P6).

- `kalenderHaltStand(gameState, raum?)`: `null` = gerade kein Halt. Sonst `woche`, `menschen` (`name`, `teamIds`, `status` fertig | offen | delegiert, `offline`), `wartetAuf`, `gesperrt` (`"draft"`). Rein, läuft im Browser und auf dem Server.
- Schreiben nur über `POST /api/kalender/fertig` (`saveId`, `teamId`, `wocheNr`, `fertig`, dazu der Raum-Kontext). Antwort `weiter`, `wartetAuf`; 409 `woche_vorbei`, `draft_laeuft`, `kein_halt`.
- Was beim Ende einer Woche passieren soll (P4 bis P6), hängt an `weiter: true` aus `meldeKalenderFertig`, nie an einem eigenen zweiten Weg.
- Gemerkt je Team in `seasonState.kalender.fertig` (übersteht Neuladen, Wiederverbinden, neuen Raum).
- Mensch = im Raum der Sitz; Teams eines Menschen, der nicht im Raum sitzt, zählen als abwesend und halten ohne Delegation auf. Ein Raum hat heute zwei Sitze, ein dritter Mensch zählt also als abwesend.
- Bereiche je Woche (`bereicheDerWoche`): Preseason 1 Vorstand + Sponsor, 2 Käufe/Verträge, 3 Training + Gebäude + Kapitän; Winterpause Käufe/Verträge; Postseason 1 Taktik, 2 alle Bereiche (nur Voll KI wird nicht abgewartet), 3 Käufe/Verträge.
- Solange der Startdraft offen ist, endet keine Woche. Ein noch offenes Playoff sperrt Postseason Woche 1 nicht (Aufgabe P6).

## Assistentin für die Routine (P12, `lib/assistent/`)

Ausbau der Delegation, nur Spiele mit Kalender. Der Mensch setzt je Team Grenzen: Gebäude reparieren bis X C je Woche, auslaufende Verträge bis X C Gehalt für Y Saisons verlängern, „Müde trainieren leicht“ (ab „überlastet“, 50). Ohne Vorgaben tut sie nichts.

- Sie hilft nur in Bereichen, die der Mensch **selbst** führt; an die KI abgegebene fasst sie nicht an.
- Gleiche Dienste und Phasen-Riegel wie der Mensch (Reparieren also nur im Management-Fenster zwischen den Saisons), nur Wissen aus dessen Dialogen.
- Grenzfälle bleiben beim Menschen: Gehalt über der Grenze, fremde Angebote, Abschiedsgedanken, Ablehnung, Gehaltsbudget, Apron, „lohnt sich nicht“.
- Sie läuft nach jedem gewerteten Spieltag und jeder Woche ohne Spiel, **nie beim Klick auf eine Vorgabe** (nur die Trainingsregel wirkt sofort, sie ist umkehrbar). Wer eine Stufe selbst setzt, behält recht, bis der Spieler wieder frisch ist.
- Anzeige bis P8 bei der Delegation (Einstellungen). Texte aus `assistent-stand.ts` (`erledigtZeilen`, `assistentinSatz`), damit die Startseite dasselbe sagt. Schreibweg `POST /api/assistent`.
