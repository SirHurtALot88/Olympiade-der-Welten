// BUCHUNG GEGEN ANZEIGE (30.11., docs/design/lange-disziplinen-kuerzen-30-11.md): der Seitenstand, den die Buchung fuer dieselbe Saat und denselben
// Kader-Umschlag wie die Bildfolge (scripts/pruefe-spielzeit-bildfolge.mjs: k=6, Saat 7, Kader-Familie Variante 0) rechnet -- ohne Browser ueber den
// Node-Motor. Der Endstand der Bildfolge (letztes Bild, `score`) muss dieselben beiden Zahlen zeigen.
// Aufruf: node scripts/pruefe-spielzeit-buchung.mjs [basketball|gewichtheben|hockey ...]
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { baueMotorKontext, ladeMotorSkripte } from "../lib/battle/arena-node-motor.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const ZIELE = process.argv.slice(2).length ? process.argv.slice(2) : ["basketball", "gewichtheben"];
for (const d of ZIELE) {
  const skripte = ladeMotorSkripte(path.join(WURZEL, "public", "mockups"));
  const kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ heim: v[0].heim.slice(0, 6), gast: v[0].gast.slice(0, 6), seedByDisciplineId: { [d]: 7 } });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
  const A = kontext.fenster.__arena;
  const r = d === "gewichtheben" ? A.spieleBuehneHeben(d, 7) : A.spieleFeldspiel(d, 7);
  console.log(d.padEnd(14), "Buchung (Seitenstand):", JSON.stringify(r && r.seiten));
}
