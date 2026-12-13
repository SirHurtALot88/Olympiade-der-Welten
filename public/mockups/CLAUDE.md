# Mockups und Arena-Engine

**`battle-mode.engine.js` nie direkt bearbeiten** (seit 05.12.): das passende Modul unter `arena-engine/` ändern, dann
`node scripts/engine-zusammensetzen.mjs` und Modul plus Gesamtdatei committen. Leseliste je Disziplin:
`node scripts/engine-zusammensetzen.mjs --liste <disziplin>`; welches Modul was enthält und wie alte Branches nachgezogen werden:
`arena-engine/CLAUDE.md`. Wächter: `tests/engine-module-konsistent.test.ts`.

Bevor du hier etwas änderst, lies `docs/regeln/ui-stil.md`, `docs/regeln/abnahme-arena.md`. Wichtigste Verbote:
- **Immer 2D-isometrisch** (Chris, 13.12.): Iso-Raute mit Höhenstufen, Welt größer als der Schirm, Regie-Kamera (`docs/design/iso-alle-20-konzept-12-12.md`, Mockup `public/mockups/iso-alle-20-12-12.html`, Kern `arena-engine/61-00`). Nie eine flache Seiten- oder Draufsicht bauen, auch nicht im Mockup; an der alten flachen Bühne nichts verschönern, nur Blocker beheben und den Rest im Bericht melden.
- Die Engine ist die Wertung: reine Anzeige (Zeichnen, HUD, Kamera, Effekte) darf `data/generated/wertung-fingerabdruck-soll.json` nicht bewegen; neue Felder an Läufer-/Spielerobjekten nur in WeakMap bzw. modulweiten Arrays.
- Neuer Stil wie die Mockups vom 17.11., nach dem Bau Abgleich Mockup gegen App; nur PixelLab-Assets, keine neuen Figuren oder Animationen ohne Freigabe; keine Zeitlupe.
