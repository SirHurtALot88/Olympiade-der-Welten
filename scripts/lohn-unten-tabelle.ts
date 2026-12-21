/**
 * Tabelle zu `lohnUnten` (21.12.): Gehalt je Marktwert vor und nach dem Abflachen des unteren Endes (Stempel `lohnUnten`, Doku `docs/regeln/lohn-unten.md`).
 * Spalten: Gehalt ohne Kurve (heute im alten Spiel), mit Lohnklassen (Stand vor lohnUnten), mit lohnUnten, Faktor, Anteil am Marktwert.
 * Aufruf: npx tsx scripts/lohn-unten-tabelle.ts [--spieler data/generated/oly-player-stats.json] [--hoehe 1]
 * Nur Lesen und Rechnen (kein Spielstand, kein Messlauf).
 */
import { readFileSync } from "node:fs";
import { gehaltskurveFaktorFuer, lohnUntenFaktor } from "@/lib/contracts/gehaltskurve";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";
import { stempleLohnUntenNeuesSpiel } from "@/lib/resolve/lohn-unten";
import type { Player } from "@/lib/data/olyDataTypes";

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const roh = JSON.parse(readFileSync(arg("--spieler") ?? "data/generated/oly-player-stats.json", "utf8")) as unknown;
const spieler = (Array.isArray(roh) ? roh : (roh as { players: unknown[] }).players) as Player[];
const hoehe = Number(arg("--hoehe") ?? 1);

delete process.env.OLY_LOHN_KLASSEN;
delete process.env.OLY_LOHN_UNTEN;
const grund = {
  scenarioMeta: { gameMode: "battle" },
  season: { id: "season-1", matchdayIds: ["md-1"] },
  seasonState: { seasonId: "season-1", matchdayResults: [], ...(hoehe !== 1 ? { lohnNiveau: { saison: "season-0", niveau: [0.909, 0.962, 1.019, 1.11], hoehe } } : {}) },
  players: spieler,
  rosters: [],
  teams: [],
} as never;
const ohne = stempleLohnKlassenNeuesSpiel(grund);
const mit = stempleLohnUntenNeuesSpiel(ohne);

const zeilen = spieler
  .map((player) => {
    const w = resolvePlayerEconomyContract({ player });
    return { player, mw: w.marketValue ?? 0, alt: w.salary ?? 0 };
  })
  .filter((z) => z.mw > 0 && z.alt > 0)
  .sort((a, b) => a.mw - b.mw);

console.log(`MW  | Gehalt ohne Kurve | Lohnklassen (vorher) | mit lohnUnten (nachher) | Faktor unten | nachher / MW`);
for (const mw of [10, 15, 20, 25, 30, 40, 50, 60, 80]) {
  const z = zeilen.reduce((b, x) => (Math.abs(x.mw - mw) < Math.abs(b.mw - mw) ? x : b), zeilen[0]!);
  const vor = z.alt * gehaltskurveFaktorFuer(ohne, z.player);
  const nach = z.alt * gehaltskurveFaktorFuer(mit, z.player);
  console.log(
    `${String(mw).padStart(3)} | ${z.alt.toFixed(1).padStart(8)}          | ${vor.toFixed(1).padStart(8)}             | ${nach.toFixed(1).padStart(8)}                | ${lohnUntenFaktor(z.mw).toFixed(2).padStart(6)}       | ${(nach / z.mw).toFixed(3)}`,
  );
}

// Kader gegen feste Einnahmen (Liga 2: Startbudget ~170, feste Einnahmen ~30): n Spieler mit gleichem Marktwert, Gehaltssumme vorher und nachher.
const einnahmen = Number(arg("--einnahmen") ?? 30);
console.log(`\nKader gegen feste Einnahmen ${einnahmen} C (Basis des Vorstands 100 %, harte Sperre 110 %)`);
console.log(`Spieler x MW | Summe vorher | in % | Summe nachher | in %`);
for (const [n, mw] of [[10, 10], [10, 15], [12, 15], [12, 20], [12, 25], [12, 30], [14, 20]] as const) {
  const z = zeilen.reduce((b, x) => (Math.abs(x.mw - mw) < Math.abs(b.mw - mw) ? x : b), zeilen[0]!);
  const vor = n * z.alt * gehaltskurveFaktorFuer(ohne, z.player);
  const nach = n * z.alt * gehaltskurveFaktorFuer(mit, z.player);
  console.log(`${String(n).padStart(2)} x MW ${String(mw).padStart(2)}   | ${vor.toFixed(1).padStart(8)}     | ${((100 * vor) / einnahmen).toFixed(0).padStart(3)} % | ${nach.toFixed(1).padStart(8)}      | ${((100 * nach) / einnahmen).toFixed(0).padStart(3)} %`);
}
