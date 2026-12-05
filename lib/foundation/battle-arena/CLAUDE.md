# Battle-Arena

Bevor du hier etwas änderst, lies `docs/regeln/abnahme-arena.md`, `docs/regeln/ui-stil.md`. Wichtigste Verbote:
- Wertung nicht anfassen bei reiner Anzeige: `node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` muss gleich bleiben; absichtliche Änderung nur mit `--soll-schreiben` und Zeilen im PR.
- rho je Spiel mindestens 0,75 (Ziel über 0,80), Pp-Abweichung höchstens 25; gezeigt = gebucht; Gesamtdauer 3 bis 5 Minuten ohne Zeitlupe.
