// SUB-SKILL-EINFLUSS HOCKEY (Hockey-Rollen Pp-Runde 28.11., docs/design/hockey-rollen-bau-28-11.md Abschnitt 4).
//
// einflussVon() (messe-arena-einfluss.mjs) hebt je ATTRIBUT an und braucht fuer jede Rezeptfassung einen neuen Lauf (rund 75 Minuten
// je Pool). Diese Sonde hebt je SUB-SKILL an (window.__arena.subskillEinflussVon, Rezept plus KOERPER der Hockey-Rollen): der
// mittlere Wertgewinn je +15 ist das mechanische Gewicht des Sub-Skills. Daraus folgen die Attributanteile jedes Rezepts linear
// (Anteil_a ~ Summe_S Gewinn_S * w_Sa / Summe w_S), also auch die Pp-Abweichung einer Rezeptfassung ohne neuen Motorlauf. Die
// Naeherung ist linear; die Abnahme bleibt die gepoolte einflussVon-Messung.
//
//   OLY_FORM_MODUS=echt node scripts/sondiere-hockey-subskill-einfluss.mjs [n=24] [--saat=0] [--hockey-rollen=<json>] [--json=<datei>]
//   node scripts/sondiere-hockey-subskill-einfluss.mjs --modell=<json-datei> [--rezept=<json>] [--koerper=<json>]
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const wert = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };

export function modell(sonde, rezept, koerper) {
  const R = { ...sonde.rezept, ...(rezept || {}) };
  const K = koerper || sonde.koerper;
  const gew = {};
  for (const r of sonde.reihen) {
    const w = r.skill === "KOERPER" ? K : R[r.skill];
    if (!w) continue;
    const summe = Object.values(w).reduce((a, b) => a + b, 0);
    for (const [at, x] of Object.entries(w)) gew[at] = (gew[at] || 0) + r.gewinn * x / summe;
  }
  const pos = Object.values(gew).reduce((a, b) => a + Math.max(0, b), 0) || 1;
  const anteil = {};
  for (const at of new Set([...Object.keys(gew), ...Object.keys(sonde.matrix)])) anteil[at] = Math.max(0, gew[at] || 0) / pos * 100;
  let pp = 0;
  for (const at of new Set([...Object.keys(anteil), ...Object.keys(sonde.matrix)])) pp += Math.abs((anteil[at] || 0) - (sonde.matrix[at] || 0));
  return { anteil, pp };
}

const ausgabe = (sonde, m) => {
  console.log(`Pp (Modell) ${m.pp.toFixed(1)}`);
  console.log("Attribut        Anteil  Matrix  Differenz");
  for (const at of Object.keys(sonde.matrix).sort((a, b) => (sonde.matrix[b] || 0) - (sonde.matrix[a] || 0)))
    console.log(`${at.padEnd(14)} ${(m.anteil[at] || 0).toFixed(1).padStart(6)} ${String(sonde.matrix[at] || 0).padStart(7)} ${((m.anteil[at] || 0) - (sonde.matrix[at] || 0)).toFixed(1).padStart(9)}`);
};

if (wert("modell")) {
  const sonde = JSON.parse(readFileSync(wert("modell"), "utf8"));
  const m = modell(sonde, wert("rezept") ? JSON.parse(wert("rezept")) : null, wert("koerper") ? JSON.parse(wert("koerper")) : null);
  ausgabe(sonde, m);
} else if (process.argv[1] && process.argv[1].endsWith("sondiere-hockey-subskill-einfluss.mjs")) {
  const { oeffneNodeSeite } = await import("./lib/node-arena-seite.mjs");
  const N = Number(args.find((a) => !a.startsWith("--")) || 24);
  const SAAT = Number(wert("saat") || 0);
  const REGEL = wert("hockey-rollen");
  const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
  try {
    if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
    if (REGEL) await seite.evaluate((w) => window.__arena.hockeyRollen(w), REGEL.startsWith("{") ? JSON.parse(REGEL) : REGEL);
    // --spielzeit=alt|kurz|<json> (01.12., additiv): Messhebel `spielzeit` (Hockey kuerzer, docs/design/hockey-kuerzer-01-12.md).
    const SZ = wert("spielzeit");
    if (SZ) await seite.evaluate((w) => window.__arena.spielzeit(w), SZ.startsWith("{") ? JSON.parse(SZ) : SZ.startsWith("@") ? JSON.parse(readFileSync(SZ.slice(1), "utf8")) : SZ);
    // --plus=N (Hebung je Sub-Skill, Standard 15), --vor (05.12.): Hebung vor der Zweikampf-Schaerfe (wirkt wie eine Attribut-Hebung).
    const PLUS = Number(wert("plus") || 15), VOR = args.includes("--vor");
    const sonde = await seite.evaluate(([n, s, p, v]) => window.__arena.subskillEinflussVon("hockey", n, p, s, v), [N, SAAT, PLUS, VOR]);
    console.log(`Sub-Skill-Einfluss hockey, n=${N}, Saat ${SAAT}, Regel ${REGEL || "Motor-Vorgabe"}`);
    for (const r of sonde.reihen) console.log(`${r.skill.padEnd(12)} ${r.gewinn.toFixed(3).padStart(8)}`);
    ausgabe(sonde, modell(sonde));
    if (wert("json")) writeFileSync(wert("json"), JSON.stringify(sonde, null, 1));
  } finally {
    seite.schliessen();
  }
}
