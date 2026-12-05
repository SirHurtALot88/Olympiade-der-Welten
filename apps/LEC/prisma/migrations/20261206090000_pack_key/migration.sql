-- Pack und Einzelkarte sind verschiedene Artikel (Chris, 02.12.2026): der Match-Key (nameNormalized) traegt bei einem Pack die Menge ("3x ...").
-- Bestehende Packs behalten ihre Zeile (Id, Bilder, Verlaeufe); nur der Key bekommt den Praefix, damit der naechste Abruf sie wiederfindet.
-- Reine Datenaenderung, keine Spalte wird angelegt, geloescht oder umbenannt.
UPDATE "Article"
SET "nameNormalized" = CAST("packQty" AS TEXT) || 'x ' || "nameNormalized"
WHERE "packQty" > 1
  AND "nameNormalized" NOT LIKE CAST("packQty" AS TEXT) || 'x %';
