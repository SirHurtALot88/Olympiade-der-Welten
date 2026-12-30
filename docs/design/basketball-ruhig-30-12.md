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

## Nicht gebaut (Wertung, nur Vorschlag)

Echtes ruhigeres Spiel (Laufen ohne Ball langsamer, Ball länger halten, Finte bringt Vorteil) ändert Ergebnisse und
braucht Stempel und Abnahme.
