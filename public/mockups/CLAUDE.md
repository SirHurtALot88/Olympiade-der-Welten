# Mockups und Arena-Engine

Bevor du hier etwas änderst, lies `docs/regeln/ui-stil.md`, `docs/regeln/abnahme-arena.md`. Wichtigste Verbote:
- `battle-mode.engine.js` ist die Wertung: reine Anzeige (Zeichnen, HUD, Kamera, Effekte) darf `data/generated/wertung-fingerabdruck-soll.json` nicht bewegen; neue Felder an Läufer-/Spielerobjekten nur in WeakMap bzw. modulweiten Arrays.
- Neuer Stil wie die Mockups vom 17.11., nach dem Bau Abgleich Mockup gegen App; nur PixelLab-Assets, keine neuen Figuren oder Animationen ohne Freigabe; keine Zeitlupe.
