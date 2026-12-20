/**
 * Tabelle zu den Lohnklassen (Schritt 4 des Gehaltskonzepts, 20.12.): Gehalt je Marktwert beim Start (heutige Kurve) und im Endzustand des Modells (Niveaus 0,68 / 0,96 / 1,05 / 1,31, Konzept 15.9)
 * gegen die Ziel-Gehaelter (MW 20 = 4,1 / 30 = 7,3 / 40 = 11,7 / 50 = 15,6 / 80 = 24,6). Der Endzustand ist ein Rechenbeispiel: im Spiel laufen die Niveaus je Saison hoechstens 4 % dorthin.
 * Aufruf: npx tsx scripts/lohn-klassen-tabelle.ts [--spieler data/generated/oly-player-stats.json] [--ende 0.68,0.96,1.05,1.31]
 * Nur Lesen und Rechnen (kein Spielstand, keine Messlaeufe).
 */
import { readFileSync } from "node:fs";
import { gehaltskurveFaktorFuer, lohnNiveauStart } from "@/lib/contracts/gehaltskurve";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";
import type { Player } from "@/lib/data/olyDataTypes";

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const roh = JSON.parse(readFileSync(arg("--spieler") ?? "data/generated/oly-player-stats.json", "utf8")) as unknown;
const spieler = (Array.isArray(roh) ? roh : (roh as { players: unknown[] }).players) as Player[];
const ende = (arg("--ende") ?? "0.68,0.96,1.05,1.31").split(",").map(Number) as [number, number, number, number];
const endeMittel = ende.reduce((a, b) => a + b, 0) / 4;
const endeNorm = ende.map((x) => x / endeMittel) as [number, number, number, number];

delete process.env.OLY_LOHN_KLASSEN;
const basis = stempleLohnKlassenNeuesSpiel({
  scenarioMeta: { gameMode: "battle" },
  season: { id: "season-1", matchdayIds: ["md-1"] },
  seasonState: { seasonId: "season-1", matchdayResults: [] },
  players: spieler,
  rosters: [],
  teams: [],
} as never) as never as { seasonState: Record<string, unknown> };
const mitBuch = (niveau: number[]) => ({ ...basis, seasonState: { ...basis.seasonState, lohnNiveau: { saison: "season-0", niveau } } }) as never;

const zeilen = spieler
  .map((player) => {
    const w = resolvePlayerEconomyContract({ player });
    return { player, mw: w.marketValue ?? 0, alt: w.salary ?? 0 };
  })
  .filter((z) => z.mw > 0 && z.alt > 0)
  .sort((a, b) => a.mw - b.mw);

const gs0 = mitBuch(lohnNiveauStart());
const gs1 = mitBuch(endeNorm);
const ziel: Record<number, number> = { 20: 4.1, 30: 7.3, 40: 11.7, 50: 15.6, 80: 24.6 };
console.log(`Start-Niveaus ${lohnNiveauStart().map((x) => x.toFixed(3)).join(" / ")}, Ende (Mittel 1) ${endeNorm.map((x) => x.toFixed(3)).join(" / ")}`);
console.log("MW  | Gehalt heute (ohne Kurve) | Start (Lohnklassen) | Ende (Beispiel) | Ziel Konzept 15.9");
for (const mw of [10, 15, 20, 25, 30, 40, 50, 60, 80]) {
  const z = zeilen.reduce((b, x) => (Math.abs(x.mw - mw) < Math.abs(b.mw - mw) ? x : b), zeilen[0]!);
  const f0 = gehaltskurveFaktorFuer(gs0, z.player);
  const f1 = gehaltskurveFaktorFuer(gs1, z.player);
  console.log(`${String(mw).padStart(3)} | ${z.alt.toFixed(1).padStart(8)} (MW ${z.mw.toFixed(1)})      | ${(z.alt * f0).toFixed(1).padStart(8)}            | ${(z.alt * f1).toFixed(1).padStart(8)}        | ${ziel[mw] ? ziel[mw]!.toFixed(1) : "–"}`);
}
