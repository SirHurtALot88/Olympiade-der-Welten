// Sonde (06.12., Spurt-Mischung Pp): Pp-Abweichung je Spurt-Format ohne Browser (Node-Motor).
//   node scripts/sonde-spurt-format-pp.mjs <format|mischung> [laeufe=48] [saatVersatz=0]
// OLY_FORM_MODUS (Standard echt) wie miss-spurt-mischung.mjs. "mischung" haengt den Kader ein
// (Format je Saat per Hash), die Einzelformate setzen bahnFlags({spurtFormat}).
import path from "node:path";
import { fileURLToPath } from "node:url";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";
import { ladeKaderFamilieAusDatei } from "./lib/rangtreue-messung.mjs";
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [format = "mischung", n = "48", v = "0"] = process.argv.slice(2);
const opt = {};
if (format === "mischung") {
  const g = ladeKaderFamilieAusDatei(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
  opt.kader = g.familie[0];
}
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"), opt);
await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS || "echt");
if (format !== "mischung") await seite.evaluate((f) => window.__arena.bahnFlags({ spurtFormat: f }), format);
const t0 = Date.now();
const e = await seite.evaluate(([n, v]) => { const st = window.setTimeout; window.setTimeout = () => 0;
  try { return window.__arena.einflussVon("spurt", n, undefined, v); } finally { window.setTimeout = st; } }, [Number(n), Number(v)]);
const matrix = await seite.evaluate((d) => window.__arena.matrix(d), "spurt");
console.log(`${format} n=${n} versatz=${v} Pp=${e.abweichungPp} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
for (const r of e.reihen) { const s = matrix[r.attribut] || 0; const d = r.anteil - s;
  console.log(`  ${r.attribut.padEnd(14)} ${String(r.anteil).padStart(6)}  Matrix ${String(s).padStart(4)}  ${(d > 0 ? "+" : "") + d.toFixed(1)}`); }
seite.schliessen();
