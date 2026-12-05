# public/mockups

## battle-mode.engine.js wird zusammengesetzt (seit 05.12.)

**Die Engine nie direkt bearbeiten**, sondern das passende Modul unter `arena-engine/`; danach
`node scripts/engine-zusammensetzen.mjs` und Modul plus Gesamtdatei committen. Welches Modul was enthält und wie
alte Branches nachgezogen werden: `arena-engine/CLAUDE.md`. Der Wächter `tests/engine-module-konsistent.test.ts`
prüft, dass beide Byte für Byte übereinstimmen.
