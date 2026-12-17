// Statische Seiten-Regeln von Hand fahren (Regel und Arten: Kopf von scripts/lib/seiten-regeln.mjs, docs/regeln/ui-stil.md).
//   node scripts/seiten-regeln-waechter.mjs                    Funde nennen, neue gegen die Altlastenliste markieren (Exit 1 bei neuen)
//   node scripts/seiten-regeln-waechter.mjs --altlasten-schreiben   Abschnitt "statisch" in scripts/seiten-waechter-altlasten.json neu schreiben
// Dieselbe Pruefung laeuft in der CI als tests/seiten-regeln-waechter.test.ts.
import { readFileSync, writeFileSync } from "node:fs";
import { pruefeAlleSeiten, schluesselVon } from "./lib/seiten-regeln.mjs";

const DATEI = new URL("./seiten-waechter-altlasten.json", import.meta.url);
const liste = JSON.parse(readFileSync(DATEI, "utf8"));
const funde = pruefeAlleSeiten(process.cwd());
const schluessel = [...new Set(funde.map(schluesselVon))].sort();

if (process.argv.includes("--altlasten-schreiben")) {
  liste.statisch = schluessel;
  writeFileSync(DATEI, JSON.stringify(liste, null, 2) + "\n");
  console.log(`Abschnitt "statisch" geschrieben: ${schluessel.length} Altlasten.`);
  process.exit(0);
}
const bekannt = new Set(liste.statisch ?? []);
const neu = funde.filter((f) => !bekannt.has(schluesselVon(f)));
const zahlen = {};
for (const f of funde) zahlen[f.art] = (zahlen[f.art] ?? 0) + 1;
console.log(`Funde je Art: ${JSON.stringify(zahlen)}; bekannt ${bekannt.size}, neu ${neu.length}`);
for (const f of neu) console.log(`NEU ${f.art}  ${f.datei}:${f.zeile}  ${f.hinweis}`);
process.exit(neu.length ? 1 : 0);
