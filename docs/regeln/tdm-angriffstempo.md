# TDM: seltener und härter (Stempel `tdmAngriffstempo`)

Chris, 31.12., wörtlich: „dex könnte noch atk speed beeinflussen oder so damit assassinen schneller angreifen zb aber ja gefällt mir besser wenn man nicht 20x schlägt bis einer down geht“.
Davor (31.12.): Die Figuren griffen „super schnell“ an, es sollte gemächlicher werden.

## Regel
- Jede Figur nutzt nur einen Teil ihrer Angriffs- und Heil-Gelegenheiten (im Schnitt 2 von 3) und wirkt dafür um den Kehrwert stärker. Schaden je Zeit bleibt.
- Rhythmus: Dexterity (+0,4 % je Punkt über dem Schnitt), Assassine (+30 %), Rüstung (−6 % je Stufe über dem Schnitt). Es verteilt nur den Rhythmus, keine Stärke (Dex hat in TDM Matrixgewicht 0).
- Anzeige: Schadenszahl nach Anteil am Leben in drei Stufen; schwere Treffer mit Rückstoß, Aufprall, kurzem Bildstillstand (keine Zeitlupe).
- Motor `arena-engine/82-13-tdm-angriffstempo.js`, Stempel `lib/resolve/tdm-angriffstempo.ts`. Laufende Spielstände ab dem nächsten gewerteten Spieltag. Rückweg `OLY_TDM_ANGRIFFSTEMPO=alt`.
- Mini-DM und Battlefield haben die Regel nicht.
