# Mockups und Arena-Engine

**`battle-mode.engine.js` nie direkt bearbeiten** (seit 05.12.): das passende Modul unter `arena-engine/` ändern, dann
`node scripts/engine-zusammensetzen.mjs` und Modul plus Gesamtdatei committen. Leseliste je Disziplin:
`node scripts/engine-zusammensetzen.mjs --liste <disziplin>`; welches Modul was enthält und wie alte Branches nachgezogen werden:
`arena-engine/CLAUDE.md`. Wächter: `tests/engine-module-konsistent.test.ts`.

Bevor du hier etwas änderst, lies `docs/regeln/ui-stil.md`, `docs/regeln/abnahme-arena.md`. Wichtigste Verbote:
- Die Engine ist die Wertung: reine Anzeige (Zeichnen, HUD, Kamera, Effekte) darf `data/generated/wertung-fingerabdruck-soll.json` nicht bewegen; neue Felder an Läufer-/Spielerobjekten nur in WeakMap bzw. modulweiten Arrays.
- Neuer Stil wie die Mockups vom 17.11., nach dem Bau Abgleich Mockup gegen App; nur PixelLab-Assets, keine neuen Figuren oder Animationen ohne Freigabe; keine Zeitlupe.
