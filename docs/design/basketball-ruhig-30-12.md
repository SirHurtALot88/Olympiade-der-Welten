# Basketball: ruhiger Aufbau (30.12.)

Chris 30.12.: „basketball wirkt noch etwas zu rasant auf dem court keiner nimmt sich mal zeit schaut sich um passt etc oder versucht fakes usw“.

## Befund (Node-Motor, 3 Spiele)

Ein Angriff dauert im Mittel 4 s mit 2,2 Ballwechseln, ein Spieler hält den Ball rund 1 s, alle laufen fast ständig rund 5 m/s.

## Gebaut: nur Anzeige (`arena-engine/61-37-basketball-ruhe.js`)

Bei der ersten Ballannahme im Angriffs-Halbfeld hält die Rechnung 1,7 s an: der Ballführer dribbelt und schaut sich um,
zwei Mitspieler lösen sich, ihre Verteidiger gehen mit. Steht ein Verteidiger nah (unter 2,4 m), folgt oft eine Wurf-, Pass-
oder Schrittfinte (1 s). Im selben Angriff höchstens eine weitere Finte. Kein Halt im Gegenstoß, Freiwurf, Streit,
Schnelldurchlauf oder beim Vorrechnen. Ergebnis und Statistik bleiben gleich; während des Halts stehen Spiel- und Wurfuhr.

Rückweg: `?bbruhe=0` bzw. `localStorage.olyBbRuhe="0"`.

## Zweiter Schritt (Chris 30.12.: „tempo 1x ist immer noch viel zu schnell, alle wuseln wild rum“)

- `ZEIT_DEHNUNG.basketball` 0,93 → 2 (Wiedergabe halb so schnell; Ball prellt weiter im normalen Takt). Ganzes Spiel dadurch
  rund 12 min plus Halte; die Länge fängt das Best-of ab.
- Stellung ohne Ball: die Figur bleibt stehen, bis die Rechnung sie mehr als 1,8 m weiter hat, und läuft dann gerade durch
  (höchstens 2,6 m Abweichung). Ballführer, naher Verteidiger, Passempfänger, loser Ball und Zweikämpfe stehen exakt.
- Sprungball: zwei Center im Mittelkreis quer im Bild gegenüber, Ball hoch, beide springen (schon vor dem Anpfiff so).

| je Figur bei 1x | vorher | nachher | echtes Basketball (grob) |
| --- | --- | --- | --- |
| Lauftempo im Median | 6,0 m/s | rund 2,4 m/s | rund 2 m/s |
| Kehrtwenden je Minute | 27 | rund 2 | wenige |

## Nicht gebaut (Wertung, nur Vorschlag)

Echtes ruhigeres Spiel (Laufen ohne Ball langsamer, Ball länger halten, Finte bringt Vorteil) ändert Ergebnisse und
braucht Stempel und Abnahme.
