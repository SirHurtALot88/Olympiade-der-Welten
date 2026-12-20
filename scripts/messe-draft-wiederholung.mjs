/**
 * Wiederholungs-Messung Draft (Chris 20.12.): Wie oft landet derselbe Spieler in verschiedenen Drafts (andere Saat) im selben Team?
 * Liest `lauf-a.json` aus mehreren Arbeitsordnern von `scripts/vergleiche-ki-draft.ts` (je Ordner ein Draft mit eigener `--save-id`).
 * Aufruf: node scripts/messe-draft-wiederholung.mjs ordner1 ordner2 ordner3 [...]
 * Nur Messwerkzeug.
 */
import fs from "node:fs";
import path from "node:path";

const ordner = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (ordner.length < 2) {
  console.error("Aufruf: node scripts/messe-draft-wiederholung.mjs <ordner1> <ordner2> [...]");
  process.exit(1);
}
const laeufe = ordner.map((o) => JSON.parse(fs.readFileSync(path.join(o, "lauf-a.json"), "utf8")));
const n = laeufe.length;
const kader = laeufe.map((l) => new Map(l.teams.map((t) => [t.teamId, new Set(t.spieler.map((s) => s.playerId))])));
const namen = new Map();
for (const l of laeufe) for (const t of l.teams) { namen.set(t.teamId, t.teamName); for (const s of t.spieler) namen.set(s.playerId, s.name); }
const teams = [...kader[0].keys()];

// 1) Liga: in wie vielen Drafts wird ein Spieler überhaupt gezogen?
const ligaZaehler = new Map();
for (const k of kader) for (const set of k.values()) for (const id of set) ligaZaehler.set(id, (ligaZaehler.get(id) ?? 0) + 1);
const verteilung = Array.from({ length: n + 1 }, () => 0);
for (const c of ligaZaehler.values()) verteilung[c]++;
const gesamtPicks = [...ligaZaehler.values()].reduce((a, b) => a + b, 0);

// 2) Selbes Team: derselbe Spieler im selben Team in k von n Drafts
const teamZaehler = new Map();
for (const k of kader) for (const [tid, set] of k) for (const id of set) { const key = `${tid}|${id}`; teamZaehler.set(key, (teamZaehler.get(key) ?? 0) + 1); }
const teamVert = Array.from({ length: n + 1 }, () => 0);
for (const c of teamZaehler.values()) teamVert[c]++;
const teamPickGes = [...teamZaehler.values()].reduce((a, b) => a + b, 0);

// 3) Je Team: mittlere Übereinstimmung (Jaccard) über alle Paare
const jaccard = (a, b) => { let g = 0; for (const x of a) if (b.has(x)) g++; return g / (a.size + b.size - g || 1); };
const jeTeam = teams.map((t) => {
  let s = 0, c = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { s += jaccard(kader[i].get(t) ?? new Set(), kader[j].get(t) ?? new Set()); c++; }
  return { t, j: s / c };
}).sort((a, b) => b.j - a.j);

const proz = (x, y) => `${((100 * x) / y).toFixed(1)} %`;
console.log(`# Draft-Wiederholung über ${n} Drafts (je ${laeufe[0].picks.length} Picks)\n`);
console.log("## Liga: in wie vielen der Drafts wird ein Spieler gezogen?");
for (let k = 1; k <= n; k++) console.log(`- in ${k} von ${n}: ${verteilung[k]} Spieler (${proz(verteilung[k] * k, gesamtPicks)} aller Picks)`);
console.log(`\n## Selbes Team: derselbe Spieler im selben Team`);
for (let k = 1; k <= n; k++) console.log(`- in ${k} von ${n} Drafts: ${teamVert[k]} Paare (${proz(teamVert[k] * k, teamPickGes)} aller Picks)`);
console.log(`\n## Übereinstimmung je Team (Jaccard, Mittel über Paare): Ø ${(jeTeam.reduce((a, b) => a + b.j, 0) / jeTeam.length * 100).toFixed(1)} %`);
console.log("Am stabilsten (Worst Case):");
for (const x of jeTeam.slice(0, 8)) console.log(`- ${namen.get(x.t)}: ${(x.j * 100).toFixed(0)} %`);
console.log("Am abwechslungsreichsten:");
for (const x of jeTeam.slice(-4)) console.log(`- ${namen.get(x.t)}: ${(x.j * 100).toFixed(0)} %`);
console.log("\nSpieler, die in jedem Draft im selben Team landen:");
const immer = [...teamZaehler].filter(([, c]) => c === n).map(([k]) => k.split("|"));
for (const [tid, id] of immer.slice(0, 25)) console.log(`- ${namen.get(id)} → ${namen.get(tid)}`);
console.log(`(${immer.length} Paare insgesamt)`);
console.log("\nSpieler, die in jedem Draft gezogen werden (bei verschiedenen Teams):");
const immerLiga = [...ligaZaehler].filter(([, c]) => c === n).length;
console.log(`${immerLiga} Spieler`);
