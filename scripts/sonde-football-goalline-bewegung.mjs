// BEWEGUNGS-SONDE DES GOAL-LINE-STANDS OHNE BROWSER (30.11.): Node-Motor, je Feldgroesse 2..6 und Saat 1/7/42 Spruenge, Zittern,
// Stapeln (< 6 px und < 10 px) und Dauer; schreibt optional die Zahlen als JSON. Keine Aufnahme-Sperre noetig.
//   node scripts/sonde-football-goalline-bewegung.mjs [--json=datei]
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const json = process.argv.find((a) => a.startsWith("--json="))?.slice(7);
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
const sonde = await seite.evaluate(() => [2, 3, 4, 5, 6].flatMap((js) => [1, 7, 42].map((saat) => ({ js, saat, ...window.__arena.footballGoallineBewegung(saat, js) }))));
let zi = 0, s6 = 0, s10 = 0, tk = 0, minD = 1e9;
for (const s of sonde) {
  const z = s.spieler.reduce((a, x) => a + x.zittern, 0), sp = s.spieler.reduce((a, x) => a + x.spruenge, 0);
  zi += z; s6 += s.stapel; s10 += s.stapel10 ?? 0; tk += s.ticks; minD = Math.min(minD, s.dauer);
  console.log(`${s.js} je Seite, Saat ${s.saat}: Dauer ${s.dauer} s, Spruenge ${sp}, Zittern ${z}, Stapel <6px ${s.stapel} (${(s.stapel / s.ticks * 100).toFixed(2)} %), <10px ${s.stapel10 ?? "?"}`);
}
console.log(`SUMME: Zittern ${zi}, Stapel <6px ${(s6 / tk * 100).toFixed(2)} %, <10px ${(s10 / tk * 100).toFixed(2)} %, kuerzeste Dauer ${minD} s`);
if (json) writeFileSync(json, JSON.stringify(sonde.map((s) => ({ ...s, spieler: undefined, zittern: s.spieler.reduce((a, x) => a + x.zittern, 0) })), null, 1));
