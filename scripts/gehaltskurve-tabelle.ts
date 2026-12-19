/**
 * Kleine Tabelle zur Gehaltskurve (L1): Gehalt alt / neu nach Marktwert-Stufen und die Liga-Summe.
 * Aufruf: npx tsx scripts/gehaltskurve-tabelle.ts [--spieler data/generated/oly-player-stats.json] [--abbild /tmp/abbild.sqlite]
 * Mit --abbild (Kopie des Spielstands, nur lesen) kommen Spieler UND Kader aus dem Abbild; die Summe wird dann auch ueber die
 * tatsaechlich unter Vertrag stehenden Spieler gebildet.
 * Nur Lesen und Rechnen, kein Spielstand wird veraendert, keine Messlaeufe.
 */
import { readFileSync } from "node:fs";
import { gehaltskurveFaktorFuer, gehaltskurveTabelleFuer } from "@/lib/contracts/gehaltskurve";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import type { Player } from "@/lib/data/olyDataTypes";

const argIndex = process.argv.indexOf("--spieler");
const pfad = argIndex > 0 ? process.argv[argIndex + 1]! : "data/generated/oly-player-stats.json";
const abbildIndex = process.argv.indexOf("--abbild");
let kaderIds: Set<string> | null = null;
let rostersRoh: unknown[] = [];
let teamsAnzahl = 0;
let spieler: Player[];
if (abbildIndex > 0) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");
  const db = new DatabaseSync(process.argv[abbildIndex + 1]!, { readOnly: true });
  spieler = (db.prepare("select payload_json from players").all() as Array<{ payload_json: string }>).map((r) => (JSON.parse(r.payload_json) as { player?: Player }).player as Player).filter(Boolean);
  rostersRoh = (db.prepare("select payload_json from rosters").all() as Array<{ payload_json: string }>).map((r) => JSON.parse(r.payload_json) as { playerId: string });
  kaderIds = new Set((rostersRoh as Array<{ playerId: string }>).map((r) => r.playerId));
  teamsAnzahl = (db.prepare("select count(*) c from teams").get() as { c: number }).c;
} else {
  const roh = JSON.parse(readFileSync(pfad, "utf8")) as unknown;
  spieler = (Array.isArray(roh) ? roh : (roh as { players: unknown[] }).players) as Player[];
}

process.env.OLY_GEHALTSKURVE = "neu";
const gs = {
  scenarioMeta: { gameMode: "battle" },
  season: { id: "season-1", matchdayIds: ["md-1"] },
  seasonState: { seasonId: "season-1", matchdayResults: [], gehaltskurve: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] } },
  players: spieler,
  rosters: rostersRoh,
  teams: Array.from({ length: teamsAnzahl }),
} as never;

const zeilen = spieler
  .map((player) => {
    const w = resolvePlayerEconomyContract({ player });
    const f = gehaltskurveFaktorFuer(gs, player);
    return { id: player.id, mw: w.marketValue ?? 0, alt: w.salary ?? 0, neu: (w.salary ?? 0) * f, f };
  })
  .filter((z) => z.mw > 0 && z.alt > 0)
  .sort((a, b) => a.mw - b.mw);

const summe = (a: typeof zeilen, k: "alt" | "neu" | "mw") => a.reduce((s, z) => s + z[k], 0);
const n = zeilen.length;
console.log(`Spieler: ${n}, Normierung n = ${gehaltskurveTabelleFuer(spieler).norm.toFixed(4)}`);
console.log("Stufe (MW-Perzentil)      | MW von-bis    | Faktor | Gehalt/MW alt | Gehalt/MW neu | Ø Gehalt alt | Ø Gehalt neu");
const stufen: Array<[string, number, number]> = [
  ["unterste 25 %", 0, 0.25],
  ["25-75 %", 0.25, 0.75],
  ["75-90 %", 0.75, 0.9],
  ["90-98 %", 0.9, 0.98],
  ["oberste 2 %", 0.98, 1],
];
for (const [name, von, bis] of stufen) {
  const teil = zeilen.slice(Math.floor(von * n), Math.ceil(bis * n));
  const f = summe(teil, "neu") / summe(teil, "alt");
  console.log(
    `${name.padEnd(25)} | ${teil[0]!.mw.toFixed(1).padStart(5)}-${teil[teil.length - 1]!.mw.toFixed(1).padEnd(6)} | ${f.toFixed(3)}  | ${(summe(teil, "alt") / summe(teil, "mw")).toFixed(3)}         | ${(summe(teil, "neu") / summe(teil, "mw")).toFixed(3)}         | ${(summe(teil, "alt") / teil.length).toFixed(2).padStart(6)}       | ${(summe(teil, "neu") / teil.length).toFixed(2).padStart(6)}`,
  );
}
const top = zeilen[n - 1]!;
console.log(`Teuerster Spieler: MW ${top.mw.toFixed(1)}, Gehalt alt ${top.alt.toFixed(1)} -> neu ${top.neu.toFixed(1)}`);
const sa = summe(zeilen, "alt");
const sn = summe(zeilen, "neu");
console.log(`Summe aller Gehaelter: alt ${sa.toFixed(0)}, neu ${sn.toFixed(0)}, Abweichung ${(((sn - sa) / sa) * 100).toFixed(2)} %`);
if (kaderIds) {
  const unter = zeilen.filter((z) => kaderIds!.has(z.id));
  console.log(`Unter Vertrag (${unter.length} Spieler): alt ${summe(unter, "alt").toFixed(0)}, neu ${summe(unter, "neu").toFixed(0)}, Abweichung ${(((summe(unter, "neu") - summe(unter, "alt")) / summe(unter, "alt")) * 100).toFixed(2)} %`);
}
