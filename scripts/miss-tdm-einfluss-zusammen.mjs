// Fuegt die Teillaeufe von scripts/miss-tdm-fallen-sammeln.mjs (ATTR=..., AUS=<ordner>) zusammen: Soll gegen Ist je Attribut und Saatstamm.
//   node scripts/miss-tdm-einfluss-zusammen.mjs <ordner>
// Anteile und Pp rechnen wie einflussVon (arena-engine/90-01): nur positive Gewinne, je Anteil auf 0,1 gerundet.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const ordner = process.argv[2];
const staemme = new Map();
let matrix = null;
for (const datei of readdirSync(ordner).filter((d) => d.endsWith(".json"))) {
  const t = JSON.parse(readFileSync(resolve(ordner, datei), "utf8"));
  matrix = t.matrix;
  const schluessel = `${t.fassung} v${t.versatz}`;
  staemme.set(schluessel, { ...(staemme.get(schluessel) ?? {}), ...t.gewinn });
}
const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"];
const zeilen = Object.fromEntries(ATTR.map((a) => [a, { soll: matrix?.[a] ?? 0 }]));
const summen = [];
for (const [name, gewinn] of [...staemme].sort()) {
  const fertig = ATTR.filter((a) => a in gewinn);
  if (fertig.length < ATTR.length) { console.log(`${name}: ${fertig.length} von 12 Attributen fertig (${fertig.join(", ")})`); continue; }
  const summe = ATTR.reduce((s, a) => s + Math.max(0, gewinn[a]), 0) || 1;
  let pp = 0;
  for (const a of ATTR) {
    const ist = Math.round((Math.max(0, gewinn[a]) / summe) * 1000) / 10;
    zeilen[a][name] = ist;
    zeilen[a][`${name} Gewinn`] = gewinn[a];
    pp += Math.abs(ist - (matrix[a] ?? 0));
  }
  summen.push(`${name}: Pp ${Math.round(pp * 10) / 10}, Summe der Gewinne ${summe.toFixed(3)}`);
}
console.table(zeilen);
console.log(summen.join("\n"));
