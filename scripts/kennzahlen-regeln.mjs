// Kennzahlen-Wächter (Quelltext) von Hand fahren. Regel: docs/regeln/kennzahlen.md, Sammler: scripts/lib/kennzahlen-regeln.mjs.
//   node scripts/kennzahlen-regeln.mjs                        Beschriftungen ohne Definition nennen (Exit 1 bei neuen)
//   node scripts/kennzahlen-regeln.mjs --altlasten-schreiben  Abschnitt "ohneDefinition" in scripts/kennzahlen-altlasten.json neu schreiben
// Dieselbe Prüfung läuft in der CI als tests/kennzahlen-verzeichnis.test.ts.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { ohneDefinition, sammleAlle, schluesselVon } from "./lib/kennzahlen-regeln.mjs";

const DATEI = new URL("./kennzahlen-altlasten.json", import.meta.url);
const VERZEICHNIS = new URL("../lib/kennzahlen/verzeichnis.json", import.meta.url);
const liste = existsSync(DATEI) ? JSON.parse(readFileSync(DATEI, "utf8")) : {};
const { kennzahlen } = JSON.parse(readFileSync(VERZEICHNIS, "utf8"));
const funde = ohneDefinition(sammleAlle(process.cwd()), kennzahlen);
const schluessel = [...new Set(funde.map(schluesselVon))].sort();

if (process.argv.includes("--altlasten-schreiben")) {
  liste.ohneDefinition = schluessel;
  writeFileSync(DATEI, JSON.stringify(liste, null, 2) + "\n");
  console.log(`Abschnitt "ohneDefinition" geschrieben: ${schluessel.length} Altlasten.`);
  process.exit(0);
}
const bekannt = new Set(liste.ohneDefinition ?? []);
const neu = funde.filter((f) => !bekannt.has(schluesselVon(f)));
const gefunden = new Set(schluessel);
const weg = [...bekannt].filter((s) => !gefunden.has(s));
console.log(`Ohne Definition: ${schluessel.length}; bekannt ${bekannt.size}, neu ${neu.length}, erledigt ${weg.length}`);
for (const f of neu) console.log(`NEU     ${f.datei}:${f.zeile}  ${f.beschriftung}`);
for (const s of weg) console.log(`STREICHEN  ${s}`);
process.exit(neu.length || weg.length ? 1 : 0);
