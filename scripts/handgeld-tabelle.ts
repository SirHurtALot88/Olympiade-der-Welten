/**
 * Kleine Tabelle zum Handgeld (H1): je Marktklasse Anzahl, Jahresgehalt, Handgeld bei 3 Saisons und der Vergleich mit den Kassen.
 * Aufruf: npx tsx scripts/handgeld-tabelle.ts [--abbild /tmp/abbild.sqlite]
 * Ohne --abbild kommen die Spieler aus data/generated/oly-player-stats.json (dann ohne Kader und Kassen: Perzentil ueber alle Spieler).
 * Nur Lesen und Rechnen, kein Spielstand wird veraendert, keine Messlaeufe.
 */
import { readFileSync } from "node:fs";
import { HANDGELD_KLASSE_LABEL, type HandgeldKlasse } from "@/lib/contracts/handgeld";
import { handgeldFuerKauf } from "@/lib/contracts/handgeld-spielstand";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { stempleHandgeldRegel } from "@/lib/resolve/handgeld-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import type { Player } from "@/lib/data/olyDataTypes";

const LAUFZEIT = 3;
const abbildIndex = process.argv.indexOf("--abbild");
let rosters: unknown[] = [];
let kassen: number[] = [];
let spieler: Player[];
if (abbildIndex > 0) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");
  const db = new DatabaseSync(process.argv[abbildIndex + 1]!, { readOnly: true });
  // Das Abbild kann mehrere Spielstaende tragen: der mit den meisten Teams (das 40er-Spiel) zaehlt.
  const saveId = (db.prepare("select save_id from teams group by save_id order by count(*) desc limit 1").get() as { save_id: string }).save_id;
  spieler = (db.prepare("select payload_json from players where save_id = ?").all(saveId) as Array<{ payload_json: string }>).map((r) => (JSON.parse(r.payload_json) as { player?: Player }).player as Player).filter(Boolean);
  rosters = (db.prepare("select payload_json from rosters where save_id = ?").all(saveId) as Array<{ payload_json: string }>).map((r) => JSON.parse(r.payload_json) as unknown);
  kassen = (db.prepare("select payload_json from teams where save_id = ?").all(saveId) as Array<{ payload_json: string }>).map((r) => Number((JSON.parse(r.payload_json) as { cash?: number }).cash ?? 0)).filter((c) => Number.isFinite(c));
} else {
  const roh = JSON.parse(readFileSync("data/generated/oly-player-stats.json", "utf8")) as unknown;
  spieler = (Array.isArray(roh) ? roh : (roh as { players: unknown[] }).players) as Player[];
}

process.env.OLY_VERHANDLUNG = "neu";
process.env.OLY_HANDGELD = "neu";
const gs = stempleVerhandlungRegel(
  stempleHandgeldRegel({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
    players: spieler,
    rosters,
    teams: [],
  } as never),
) as never;

type Z = { klasse: HandgeldKlasse; mw: number; gehalt: number; handgeld: number };
const zeilen: Z[] = [];
for (const player of spieler) {
  const w = resolvePlayerEconomyContract({ player });
  if (!(w.marketValue && w.marketValue > 0 && w.salary && w.salary > 0)) continue;
  const h = handgeldFuerKauf(gs, player, { jahresgehalt: w.salary, laufzeit: LAUFZEIT });
  if (!h) continue;
  zeilen.push({ klasse: h.klasse, mw: w.marketValue, gehalt: w.salary, handgeld: h.betrag });
}
const summe = (a: Z[], k: "mw" | "gehalt" | "handgeld") => a.reduce((s, z) => s + z[k], 0);
console.log(`Spieler: ${zeilen.length}, Laufzeit fuer die Tabelle: ${LAUFZEIT} Saisons (Perzentil ueber alle Spieler)`);
console.log("Klasse     | Anzahl | MW von-bis    | Ø Gehalt | Ø Handgeld | Handgeld/MW | Apron-Zuschlag je Saison (Ø)");
for (const klasse of ["superstar", "star", "core", "darunter"] as HandgeldKlasse[]) {
  const teil = zeilen.filter((z) => z.klasse === klasse).sort((a, b) => a.mw - b.mw);
  if (teil.length === 0) continue;
  console.log(
    `${HANDGELD_KLASSE_LABEL[klasse].padEnd(10)} | ${String(teil.length).padStart(6)} | ${teil[0]!.mw.toFixed(1).padStart(5)}-${teil[teil.length - 1]!.mw.toFixed(1).padEnd(6)} | ${(summe(teil, "gehalt") / teil.length).toFixed(2).padStart(8)} | ${(summe(teil, "handgeld") / teil.length).toFixed(2).padStart(10)} | ${(summe(teil, "handgeld") / summe(teil, "mw")).toFixed(3)}       | ${(summe(teil, "handgeld") / teil.length / LAUFZEIT).toFixed(2)}`,
  );
}
if (kassen.length > 0) {
  const s = [...kassen].sort((a, b) => a - b);
  const med = s[Math.floor(s.length / 2)]!;
  const star = zeilen.filter((z) => z.klasse === "star");
  const sstar = zeilen.filter((z) => z.klasse === "superstar");
  console.log(`Kassen der ${s.length} Teams: kleinste ${s[0]!.toFixed(1)}, Median ${med.toFixed(1)}, groesste ${s[s.length - 1]!.toFixed(1)}`);
  if (star.length) console.log(`Ø Handgeld eines Stars = ${((summe(star, "handgeld") / star.length / med) * 100).toFixed(1)} % der Median-Kasse`);
  if (sstar.length) console.log(`Ø Handgeld eines Superstars = ${((summe(sstar, "handgeld") / sstar.length / med) * 100).toFixed(1)} % der Median-Kasse`);
}
