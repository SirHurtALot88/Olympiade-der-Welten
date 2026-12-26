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

## Truhen für Heldentaten (26.12., Paket P11)

Chris, 26.12., zu den Ideen 1 bis 6, wörtlich: „alles mit rein!“

- Zusätzlich zu den Ruhm-Truhen: eine **Sensation** (`lib/season/sensation.ts`, dieselbe Funktion wie der Arenabote) bringt einen Gutschein für eine Eisentruhe, ein **Derbysieg** (`derbyAm`) einen für eine Holztruhe. Der Anlass steht auf der Truhe.
- Ein **gehaltenes Versprechen** (Einsätze oder Rolle) bringt einen für eine Holztruhe, je Spieler einmal je Saison, gebucht beim Spieltagswechsel nach der Abrechnung. Das zugesagte Vertragsgespräch zählt nicht: jedes Angebot erfüllt es.
- Nur Spiele mit Saisonkalender. Nie für Geld, KI-Klubs gleich. Sensation und Derby werden gebucht, wenn beide Disziplinen des Spieltags stehen (`lib/ausruestung/ausruestung-helden.ts`).
- Gemessen am 26.12. am laufenden Spiel (12 Spieltage, 40 Teams): 14 Sensationen und 24 Derbysiege, rund 1,6 zusätzliche Truhen je Team und Saison (hochgerechnet, ohne Versprechen).
