# Mockups und Arena-Engine

**`battle-mode.engine.js` nie direkt bearbeiten:** das Modul unter `arena-engine/` ändern, dann `node scripts/engine-zusammensetzen.mjs`, Modul und Gesamtdatei committen. Leseliste je Disziplin: `node scripts/engine-zusammensetzen.mjs --liste <disziplin>`; Modulkarte und Branch-Nachzug: `arena-engine/CLAUDE.md`. Wächter: `tests/engine-module-konsistent.test.ts`.

Vor jeder Änderung hier `docs/regeln/ui-stil.md` und `docs/regeln/abnahme-arena.md` lesen. Kurz: immer 2D-isometrisch, reine Anzeige darf den Fingerabdruck nicht bewegen (neue Felder in WeakMap), nur PixelLab-Assets, keine Zeitlupe.
