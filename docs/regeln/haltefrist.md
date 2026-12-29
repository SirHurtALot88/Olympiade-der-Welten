# Haltefrist: gegen das ständige Hin und Her (Stempel `haltefrist`, 29.12.)

**Chris, wörtlich (29.12.):** „Ja, 438 Spieler, kaufen, wieder verkaufen, das ist ja legit eigentlich. Darf nur jetzt nicht ein Schema sein, dass man ständig hin und her kauft.“

Nur neue Spiele, Rückweg `OLY_HALTEFRIST=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage `haltefristAktivFuer(gameState)`. Bausteine: `lib/market/haltefrist.ts` (`haltefristSperrt`, `kiRueckholSperre`), Zahlen `HALTEFRIST_WERTE`. Auch „Stars halten“ soll diese Stelle nutzen.

## Höchstens ein Wechsel je Spieler und Fenster (alle Klubs, auch Menschen)
Chris: ein Spieler wechselt höchstens im Sommer und im Winter, also zweimal je Saison. `schonGewechseltImFenster` hängt an `frischVerlaengertGrund` und gilt damit auf jedem Verkaufsweg. Wer in diesem Fenster angekommen (oder ins Ausland gegangen) ist, geht erst im nächsten weiter; Vertrag auflösen bleibt.

## Tausch nur mit Nutzen (KI)
Ein Gehalts-Tausch kommt nur zustande, wenn der Neue mindestens 15 % wertvoller oder mindestens 15 % billiger (Gehalt ÷ 1,15) ist als der Abgang.

## Haltefrist (KI)
- Wer kauft (auch eigener Nachwuchs, Vertragslose, Vorvertrag), hält **zwei Transferfenster** (rund eine Saison). Spieler aus dem Startkader sind frei: ohne Zugang im Verlauf, und ebenso der Draft bzw. das Auffüllen in Saison 1 vor dem ersten Spieltag (steht als Kauf im Verlauf, zählt aber nicht). Späteres Auffüllen zählt wie jeder Kauf.
- Ein KI-Klub holt einen Spieler, den er selbst verkauft hat, in derselben Frist **nicht zurück** (Ausnahmen wie bisher: Notauffüllen auf den Mindestkader, Rückkaufrecht).
- **Trotzdem abgeben darf er** bei Kasse im Minus, als Händler-Klub (Gewinn-Drang ab 8: C-C, L-D, W-L), bei einem erkannten Fehlkauf (`ki-fehlkauf.md`) bei einem Angebot mit Gewinn (ab 1,15 × dessen, was er gekostet hat, mindestens Marktwert beim Kauf) oder wenn seine Gehälter über der Gehaltsgrenze des Geldplans oder über den festen Einnahmen liegen (`gehaltUeberGrenze`).
- KI-Klubs bieten weiter auf gehaltene Spieler; `legeAngebotAn` lässt nur Gebote durch, die eine Ausnahme erfüllen.
- Menschen-Klubs sind frei, auch als Käufer bei der KI (Angebote von Menschen beantwortet der KI-Klub wie bisher). Auslandsklubs bleiben unberührt. Schuldenverkauf und Vertragsauflösung bleiben, wie sie sind.

## Offen
- Kein Ausnahmeweg für auslaufende Verträge: über die Hälfte der KI-Käufe läuft nur eine Saison. Ob dadurch mehr Spieler ablösefrei gehen, zeigt erst ein Saisonlauf.
