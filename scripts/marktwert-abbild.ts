/**
 * MARKTWERT AM ABBILD (21.12., Marktwert-Rework, Doku `docs/regeln/marktwert.md`): was das neue Modell fuer die Spieler eines Spielstands ergaebe. Nur Lesen und Rechnen,
 * nichts wird geschrieben, kein Messlauf. Die Spielstand-Kopie kommt aus `live-save` (nie der Live-Store).
 *
 * Aufruf: npx tsx scripts/marktwert-abbild.ts --abbild /tmp/abbild.sqlite [--save <id>] [--namen Dorga,Greybeard] [--top 15] [--spieltage 4]
 * Ausgabe: Summe Leistungswert gegen Summe Marktwert, Mittel je Altersband (Marktwert / Leistungswert), die genannten Spieler und die groessten Gewinner und Verlierer.
 */
import { createRequire } from "node:module";
import { zlibGunzip } from "./marktwert-abbild-hilfe";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { marktwertZerlegungFuer } from "@/lib/marktwert/marktwert-spielstand";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";

const args = process.argv.slice(2);
const wertNach = (n: string) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const abbild = wertNach("--abbild");
if (!abbild) {
  console.error("Aufruf: npx tsx scripts/marktwert-abbild.ts --abbild /tmp/abbild.sqlite [--save <id>] [--namen A,B] [--top 15] [--spieltage 4]");
  process.exit(1);
}
const require = createRequire(import.meta.url);
type Db = { prepare: (sql: string) => { all: (...p: unknown[]) => unknown[]; get: (...p: unknown[]) => unknown } };
const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (pfad: string, optionen: { readOnly: boolean }) => Db };
const db = new DatabaseSync(abbild, { readOnly: true });
const aktiv = (db.prepare("select save_id from active_saves limit 1").get() as { save_id?: string } | undefined)?.save_id;
const saveId = wertNach("--save") ?? aktiv ?? (db.prepare("select save_id from saves limit 1").get() as { save_id: string }).save_id;
const zeilen = <T>(tabelle: string): T[] => (db.prepare(`select payload_json from ${tabelle} where save_id = ?`).all(saveId) as Array<{ payload_json: string }>).map((r) => JSON.parse(r.payload_json) as T);
const einzel = <T>(tabelle: string): T | null => {
  const roh = (db.prepare(`select payload_json from ${tabelle} where save_id = ?`).all(saveId) as Array<{ payload_json: unknown }>)[0]?.payload_json;
  if (roh == null) return null;
  const obj = typeof roh === "string" ? (JSON.parse(roh) as unknown) : roh;
  if (obj && typeof obj === "object" && !Array.isArray(obj) && "0" in (obj as object)) return JSON.parse(zlibGunzip(Buffer.from(Object.values(obj as Record<string, number>)))) as T;
  return obj as T;
};

const players = zeilen<{ player?: Player }>("players").map((h) => h.player as Player).filter(Boolean);
const season = zeilen<{ id: string; name: string; matchdayIds: string[] }>("seasons")[0]!;
const meta = einzel<{ playerLifecycle?: GameState["playerLifecycle"]; playerPotential?: GameState["playerPotential"] }>("game_metadata") ?? {};
const seasonState = einzel<GameState["seasonState"]>("season_states");
const gewertet = Number(wertNach("--spieltage") ?? 0);
const roh = {
  scenarioMeta: { gameMode: "battle" },
  season,
  seasonState: {
    ...(seasonState ?? { seasonId: season.id }),
    matchdayResults: season.matchdayIds.slice(0, gewertet).map((matchdayId) => ({ seasonId: season.id, matchdayId })),
  },
  players,
  rosters: zeilen("rosters"),
  playerLifecycle: meta.playerLifecycle,
  playerPotential: meta.playerPotential,
} as unknown as GameState;
const gs = stempleMarktwertModellNeuesSpiel(roh) as GameState;

const reihe = players.map((p) => ({ p, z: marktwertZerlegungFuer(gs as never, p) })).filter((r) => r.z.lw > 0);
const summe = (f: (r: (typeof reihe)[number]) => number) => reihe.reduce((a, r) => a + f(r), 0);
console.log(`Spielstand ${saveId} | ${season.id} | Spieler ${players.length} (mit Leistungswert ${reihe.length}) | Lebenslauf ${meta.playerLifecycle?.length ?? 0} | Potenzial ${meta.playerPotential?.length ?? 0}`);
console.log(`Summe Leistungswert ${summe((r) => r.z.lw).toFixed(0)} | Summe Marktwert ${summe((r) => r.z.ziel).toFixed(0)} | Verhaeltnis ${(summe((r) => r.z.ziel) / summe((r) => r.z.lw)).toFixed(3)}`);
const imKader = new Set((gs.rosters ?? []).map((r) => r.playerId));
const kader = reihe.filter((r) => imKader.has(r.p.id));
console.log(`Im Kader: ${kader.length} Spieler | Leistungswert ${kader.reduce((a, r) => a + r.z.lw, 0).toFixed(0)} | Marktwert ${kader.reduce((a, r) => a + r.z.ziel, 0).toFixed(0)} | Verhaeltnis ${(kader.reduce((a, r) => a + r.z.ziel, 0) / kader.reduce((a, r) => a + r.z.lw, 0)).toFixed(3)}`);
console.log("\nAlter | Spieler | Marktwert / Leistungswert (Mittel) | Zukunft (Mittel)");
for (const [von, bis] of [[0, 20], [21, 23], [24, 26], [27, 29], [30, 32], [33, 35], [36, 99]] as const) {
  const g = reihe.filter((r) => r.z.alter != null && r.z.alter >= von && r.z.alter < bis + 1);
  if (g.length === 0) continue;
  console.log(`${von}-${bis} | ${String(g.length).padStart(5)} | ${(g.reduce((a, r) => a + r.z.ziel / r.z.lw, 0) / g.length).toFixed(3)} | ${(g.reduce((a, r) => a + r.z.zukunft, 0) / g.length).toFixed(3)}`);
}
const zeile = (r: (typeof reihe)[number]) =>
  `${r.p.name.padEnd(22)} Alter ${String(r.z.alter?.toFixed(1) ?? "-").padStart(4)} Staerke ${String(r.z.staerke?.toFixed(1) ?? "-").padStart(5)} Luecke ${r.z.luecke.toFixed(1).padStart(5)} | LW ${r.z.lw.toFixed(1).padStart(6)} -> MW ${r.z.ziel.toFixed(1).padStart(6)} (Zukunft ${r.z.zukunft.toFixed(2)} Leistung ${r.z.leistung.toFixed(2)})`;
const namen = (wertNach("--namen") ?? "").split(",").map((n) => n.trim().toLowerCase()).filter(Boolean);
if (namen.length) {
  console.log("\nGenannte Spieler:");
  for (const r of reihe.filter((x) => namen.some((n) => x.p.name.toLowerCase().includes(n)))) console.log(zeile(r));
}
const top = Number(wertNach("--top") ?? 10);
const nachVerh = [...reihe].filter((r) => r.z.lw >= 10).sort((a, b) => b.z.ziel / b.z.lw - a.z.ziel / a.z.lw);
console.log(`\nGroesste Gewinner (LW ab 10):`);
for (const r of nachVerh.slice(0, top)) console.log(zeile(r));
console.log(`\nGroesste Verlierer (LW ab 10):`);
for (const r of nachVerh.slice(-top).reverse()) console.log(zeile(r));
console.log(`\nTeuerste nach Marktwert:`);
for (const r of [...reihe].sort((a, b) => b.z.ziel - a.z.ziel).slice(0, top)) console.log(zeile(r));
