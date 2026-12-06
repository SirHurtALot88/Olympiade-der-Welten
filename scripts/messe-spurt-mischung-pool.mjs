// Spurt-Mischung Pp gepoolt (06.12., docs/design/spurt-mischung-pp-06-12.md): Node-Motor, echte Karten, Kader eingehaengt
// (Format je Saat per Hash), einflussVon("spurt") je Strom; Anteile je Pool (0/1e7/2e7 und 3e7/4e7/5e7) gemittelt, dann
// Abweichung gegen die Matrix. Eine JSON-Zeile je Pool. Dauer etwa 10 Minuten bei 48 Laeufen.
//   env -u NODE_OPTIONS node scripts/messe-spurt-mischung-pool.mjs [laeufe=48] [engine-datei]
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ladeKaderFamilieAusDatei } from "./lib/rangtreue-messung.mjs";
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [n = "48", enginePfad] = process.argv.slice(2);
const g = ladeKaderFamilieAusDatei(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
const pools = [[0, 1e7, 2e7], [3e7, 4e7, 5e7]];
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"), { kader: g.familie[0], enginePfad: enginePfad || undefined });
await seite.evaluate((m) => window.__arena.formModusMessung(m), "echt");
const matrix = await seite.evaluate((d) => window.__arena.matrix(d), "spurt");
const ergebnis = [];
for (const pool of pools) {
  const summe = {}; const einzel = [];
  for (const v of pool) {
    const e = await seite.evaluate(([n, v]) => { const st = window.setTimeout; window.setTimeout = () => 0;
      try { return window.__arena.einflussVon("spurt", n, undefined, v); } finally { window.setTimeout = st; } }, [Number(n), v]);
    einzel.push(e.abweichungPp);
    for (const r of e.reihen) summe[r.attribut] = (summe[r.attribut] || 0) + r.anteil / pool.length;
  }
  const attrs = new Set([...Object.keys(summe), ...Object.keys(matrix)]);
  let pp = 0; const diff = {};
  for (const a of attrs) { const d = (summe[a] || 0) - (matrix[a] || 0); pp += Math.abs(d); if (Math.abs(d) >= 0.05) diff[a] = Math.round(d * 10) / 10; }
  ergebnis.push({ pool, einzel, ppGepoolt: Math.round(pp * 10) / 10, diff });
  console.log(JSON.stringify(ergebnis.at(-1)));
}
seite.schliessen();
