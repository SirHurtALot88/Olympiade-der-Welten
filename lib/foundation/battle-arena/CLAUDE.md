# Battle-Arena

Bevor du hier etwas änderst, lies `docs/regeln/abnahme-arena.md`, `docs/regeln/ui-stil.md`. Wichtigste Verbote:
- **Immer 2D-isometrisch** (Chris, 13.12.): Iso-Raute mit Höhenstufen, Welt größer als der Schirm, Regie-Kamera (`docs/design/iso-alle-20-konzept-12-12.md`, Mockup `public/mockups/iso-alle-20-12-12.html`, Kern `arena-engine/61-00`). Nie eine flache Seiten- oder Draufsicht bauen, auch nicht im Mockup; an der alten flachen Bühne nichts verschönern, nur Blocker beheben und den Rest im Bericht melden.
- Wertung nicht anfassen bei reiner Anzeige: `node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` muss gleich bleiben; absichtliche Änderung nur mit `--soll-schreiben` und Zeilen im PR.
- rho je Spiel mindestens 0,75 (Ziel über 0,80), Pp-Abweichung höchstens 25; gezeigt = gebucht; Gesamtdauer 3 bis 5 Minuten ohne Zeitlupe.
