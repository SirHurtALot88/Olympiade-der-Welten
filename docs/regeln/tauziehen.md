# Tauziehen („Das Seil“, Gewichtheben-Format, 30.12.)

Anlass: Disziplinen ohne eigene Anzeige haben Vorrang (Chris, 30.12.: „wenn dann diszis keine anzeige haben ist das top prio die zu bauen“).

## Ablauf
Drei Züge: alle am Seil (3,0 m), Einzelduell (2,0 m), Entscheidung (3,0 m). Alle drei werden gezogen; wer mehr Züge holt, gewinnt. Ergebnis in gewonnenen Zügen. Nur Team (kein Solo).

## Regel (`lib/resolve/tauziehen.ts`, Stempel `seasonState.tauziehen`)
- Nur neue Spiele (`ursprung: "neu"`): „Tauziehen“ nimmt dort an der Format-Ziehung von Gewichtheben teil. Alte Spielstände ziehen Byte für Byte wie vorher.
- Rückweg `OLY_TAUZIEHEN=alt`: neue Spiele ohne das Format; schon gezogene Spiele laufen ab dem nächsten Spieltag als Schicht. Notbremse `=aus-sofort`.

## Wertung
Spielerwert = Zugarbeit je Zugzeit, auf 60 s gerechnet (Spieldauer hebt niemanden). PP-Referenz `feldgroessenSeil`, Anker `gewichthebenSeil` und `duellSeil`, gemessen mit
`node scripts/miss-gewichtheben-schicht-anker.mjs 48 --format=seil --json=…` und `scripts/gewichtheben-schicht-anker-eintragen.py`.
rho je Spiel 0,859 (30.12., kleine Kontrolle, 24 Spiele); Pp-Abweichung noch nicht gemessen.

## Code
Regel `arena-engine/41-05-heben-seil.js`, Bild `arena-engine/46-16-heben-seil-iso.js`. Messhebel `window.__arena.gewichthebenFormat("seil")`.
