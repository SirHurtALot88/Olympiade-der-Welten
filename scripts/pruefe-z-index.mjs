// Aufruf: node scripts/pruefe-z-index.mjs [--schreiben]
// Ohne Schalter: meldet Dateien, die mehr nackte z-index-Werte (ab 11) haben als scripts/z-index-altlasten.json erlaubt (Exit 1).
// Mit --schreiben: schreibt die Altlasten neu (nur nach Abbau, nie um einen neuen Wert durchzuwinken).
import { readFileSync, writeFileSync } from "node:fs";
import { ueberschreitungen, zaehleNackteZIndex } from "./lib/z-index-regeln.mjs";

const DATEI = "scripts/z-index-altlasten.json";
const ist = zaehleNackteZIndex(".");
if (process.argv.includes("--schreiben")) {
  writeFileSync(DATEI, `${JSON.stringify(ist, null, 2)}\n`);
  console.log(`${DATEI}: ${Object.keys(ist).length} Dateien, ${Object.values(ist).reduce((a, b) => a + b, 0)} Werte`);
} else {
  const alt = JSON.parse(readFileSync(DATEI, "utf8"));
  const zuviel = ueberschreitungen(ist, alt);
  for (const z of zuviel) console.error(`z-index: ${z.datei} hat ${z.ist} nackte Werte, erlaubt ${z.erlaubt}. Stattdessen var(--z-hover) usw. (app/z-skala.css).`);
  process.exit(zuviel.length ? 1 : 0);
}
