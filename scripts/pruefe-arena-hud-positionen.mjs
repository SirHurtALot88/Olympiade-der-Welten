// node scripts/pruefe-arena-hud-positionen.mjs <ordner>/messung.jsonl
// Rot (Exit 1), sobald ein fester Knopf oder eine feste Anzeige zwischen Disziplinen verrutscht. Die Messung entsteht mit
// scripts/arena-alle-disziplinen-aufnahmen.mjs an der laufenden App (Bildschirmgrößen über AHD_VPS).
import { readFileSync } from "node:fs";

import { findeVerschiebungen } from "./lib/arena-hud-positionen.mjs";

const datei = process.argv[2];
if (!datei) {
  console.error("Aufruf: node scripts/pruefe-arena-hud-positionen.mjs <messung.jsonl>");
  process.exit(2);
}
const zeilen = readFileSync(datei, "utf8").split("\n").filter(Boolean).map((z) => JSON.parse(z));
const disziplinen = new Set(zeilen.filter((z) => z.fest).map((z) => z.d));
const funde = findeVerschiebungen(zeilen);
for (const f of funde) console.log(`${f.art}: ${f.element} (${f.kante}) in ${f.disziplin} bei ${f.ist}, sonst ${f.soll}`);
console.log(`${disziplinen.size} Disziplinen geprüft, ${funde.length} Verschiebungen.`);
process.exit(funde.length || disziplinen.size === 0 ? 1 : 0);
