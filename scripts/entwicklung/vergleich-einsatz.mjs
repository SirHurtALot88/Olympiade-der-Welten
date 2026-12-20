/**
 * Vergleich Benchmark mit/ohne Einsatz-Regel (Mittel ueber Saaten): Spitze, Rating, Netto der Teams, Jungtalente.
 *   node scripts/entwicklung/vergleich-einsatz.mjs <ordner-mit> <ordner-ohne>
 */
import fs from "node:fs";
const [mitD, ohneD] = process.argv.slice(2);
const lade = (d) => JSON.parse(fs.readFileSync(`${d}/kennzahlen.json`, "utf8"));
const mit = lade(mitD);
const ohne = lade(ohneD);
const m = (k, f) => k.map((e) => e.zeilen.map(f)).reduce((a, r) => a.map((x, i) => x + r[i]), new Array(k[0].zeilen.length).fill(0)).map((x) => x / k.length);
const reihen = {
  "Top-100-MW": (z) => z.top100Mw,
  "Top-100-Rating": (z) => z.entw.ratingTop100,
  "Top-10-Rating": (z) => z.entw.ratingTop10,
  "Rating Kader": (z) => z.entw.ratingKader,
  "Team-Netto": (z) => z.entw.teamNetto,
  "Thermostat": (z) => z.entw.thermostat,
  "Jungtalent-Rating": (z) => z.entw.jungTalent,
  "Anteil >40 Netto (<=21)": (z) => z.entw.schub40,
};
const saisons = [1, 5, 10, 15, 20, 25, 30, 35, 40];
console.log(`| Kennzahl | ${saisons.map((s) => `S${s}`).join(" | ")} | Mittel S11-S40 |`);
console.log(`|---|${saisons.map(() => "---:").join("|")}|---:|`);
for (const [name, f] of Object.entries(reihen)) {
  for (const [label, k] of [["mit", mit], ["ohne", ohne]]) {
    const r = m(k, f);
    const mi = r.slice(10).reduce((a, b) => a + b, 0) / Math.max(1, r.slice(10).length);
    console.log(`| ${name} (${label}) | ${saisons.map((s) => (r[s - 1] ?? NaN).toFixed(name.includes("Anteil") ? 3 : 1)).join(" | ")} | ${mi.toFixed(name.includes("Anteil") ? 3 : 1)} |`);
  }
}
