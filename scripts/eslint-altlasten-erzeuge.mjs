/**
 * Schreibt eslint-altlasten.mjs aus einem ESLint-JSON-Lauf OHNE Altlast-Ausnahmen.
 * Nur zum Neuaufbau nötig; im Normalfall wird die Liste per Hand verkleinert.
 *
 *   ESLINT_OHNE_ALTLASTEN=1 npx eslint app lib components -f json -o /tmp/lint.json --quiet
 *   node scripts/eslint-altlasten-erzeuge.mjs /tmp/lint.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";

const wurzel = resolve(import.meta.dirname, "..");
const ergebnis = JSON.parse(readFileSync(process.argv[2], "utf8"));
const REGELN = [
  "oly/spielregel-env",
  "oly/kein-teams-null",
  "oly/kein-user-local",
  "oly/kein-online-4v4-vergleich",
  "oly/kein-browser-dialog",
  "oly/determinismus",
];
const liste = Object.fromEntries(REGELN.map((r) => [r, new Set()]));
for (const f of ergebnis)
  for (const m of f.messages)
    if (liste[m.ruleId]) liste[m.ruleId].add(relative(wurzel, f.filePath).split("\\").join("/"));

const kopf = `/**
 * Ausnahmeliste der Projektregeln (eslint-regeln/oly-regeln.mjs): Dateien, die eine Regel
 * heute schon verletzen. Die Regel greift für alle anderen Dateien. Die Liste darf nur
 * SCHRUMPFEN (Wächter: tests/eslint-altlasten-waechter.test.ts). Abbau: docs/regeln/lint-regeln.md
 */
export default `;
const obj = Object.fromEntries(REGELN.map((r) => [r, [...liste[r]].sort()]));
writeFileSync(resolve(wurzel, "eslint-altlasten.mjs"), `${kopf}${JSON.stringify(obj, null, 2)};\n`);
for (const r of REGELN) console.log(r, liste[r].size);
