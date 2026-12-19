/**
 * Tabelle zu den Forderungs-Aufschlaegen (V4 Ego/Potenzial/Interessenten, L2 Leistung): wie gross sind sie im Schnitt, wie oft greift der Deckel.
 * Aufruf: npx tsx scripts/forderung-aufschlag-tabelle.ts --abbild /tmp/abbild.sqlite
 * Liest die KOPIE des Live-Abbilds (node:sqlite, nur lesen) und rechnet; kein Spielstand wird veraendert, keine Messlaeufe.
 * Die Interessenten kommen aus den echten Scout-Auftraegen des Abbilds (Chefscout/KI, 32 Teams), das Potenzial aus `playerPotential`.
 */
import { gunzipSync } from "node:zlib";
import type { Player } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import {
  egoAufschlag,
  interessentenAnzahlFuer,
  interessentenAufschlag,
  potenzialAbstandFuer,
  potenzialAufschlag,
  wendeForderungAufschlagAn,
} from "@/lib/contracts/forderung-aufschlag";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";

const i = process.argv.indexOf("--abbild");
if (i < 0) {
  console.error("Aufruf: npx tsx scripts/forderung-aufschlag-tabelle.ts --abbild /tmp/abbild.sqlite");
  process.exit(1);
}
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");
const db = new DatabaseSync(process.argv[i + 1]!, { readOnly: true });
const entpacke = (v: unknown): unknown => {
  const b = Buffer.from(v as Uint8Array);
  try {
    return JSON.parse(gunzipSync(b).toString("utf8"));
  } catch {
    return JSON.parse(b.toString("utf8"));
  }
};
const zeilen = (t: string) => db.prepare(`select payload_json from ${t}`).all() as Array<{ payload_json: unknown }>;
const spieler = zeilen("players").map((r) => (entpacke(r.payload_json) as { player?: Player }).player as Player).filter(Boolean);
const meta = entpacke(zeilen("game_metadata")[0]!.payload_json) as { playerPotential?: unknown[] };
const seasonState = entpacke(zeilen("season_states")[0]!.payload_json) as Record<string, unknown>;
const seasonRow = entpacke(zeilen("seasons")[0]!.payload_json) as { id: string };
const rosters = zeilen("rosters").map((r) => entpacke(r.payload_json) as { playerId: string; teamId: string });
const besitzer = new Map(rosters.map((r) => [r.playerId, r.teamId]));
const gs = { season: { id: seasonRow.id }, seasonState, playerPotential: meta.playerPotential } as never;

type Z = { mw: number; ego: number; pot: number; int: number; n: number; summe: number; gedeckelt: boolean; forderung: number };
const alle: Z[] = [];
for (const p of spieler) {
  const w = resolvePlayerEconomyContract({ player: p });
  const mw = w.marketValue ?? 0;
  const gehalt = w.salary ?? 0;
  if (!(mw > 0) || !(gehalt > 0)) continue;
  const pw = berechnePersoenlichkeitsWerte(p);
  const ego = egoAufschlag(pw.EHR, pw.RAM);
  const abstand = potenzialAbstandFuer(gs, p);
  const pot = abstand ? potenzialAufschlag(abstand.potenzial, abstand.heute) : 0;
  const n = interessentenAnzahlFuer(gs, besitzer.get(p.id) ?? null, p.id);
  const int = interessentenAufschlag(n);
  const erg = wendeForderungAufschlagAn(gehalt, { v4: true, ego, potenzial: pot, interessenten: int, interessentenAnzahl: n, gegenangebot: null, leistung: null });
  alle.push({ mw, ego, pot, int, n, summe: erg.v4Wirksam, gedeckelt: erg.gedeckelt, forderung: erg.forderung / gehalt });
}
alle.sort((a, b) => a.mw - b.mw);
const mittel = (a: Z[], k: keyof Z) => (a.reduce((s, z) => s + Number(z[k]), 0) / a.length) * 100;
const anteil = (a: Z[], f: (z: Z) => boolean) => (a.filter(f).length / a.length) * 100;
const n = alle.length;
console.log(`Spieler mit Marktwert und Gehalt: ${n} (Abbild ${seasonRow.id}, ${Object.keys((seasonState.scoutAuftraegeByTeamId as object) ?? {}).length} Teams mit Scout-Auftraegen)`);
console.log("Stufe nach MW      | Ø Ego % | Ø Talent % | Ø Interess. % | Ø Summe % | >0 Ego | >0 Talent | >0 Interess. | Deckel greift");
const stufen: Array<[string, number, number]> = [["unterste 25 %", 0, 0.25], ["25-75 %", 0.25, 0.75], ["75-90 %", 0.75, 0.9], ["90-98 %", 0.9, 0.98], ["oberste 2 %", 0.98, 1], ["alle", 0, 1]];
for (const [name, von, bis] of stufen) {
  const t = alle.slice(Math.floor(von * n), Math.ceil(bis * n));
  console.log(
    `${name.padEnd(18)} | ${mittel(t, "ego").toFixed(1).padStart(7)} | ${mittel(t, "pot").toFixed(1).padStart(10)} | ${mittel(t, "int").toFixed(1).padStart(13)} | ${mittel(t, "summe").toFixed(1).padStart(9)} | ${anteil(t, (z) => z.ego > 0.0005).toFixed(0).padStart(5)} % | ${anteil(t, (z) => z.pot > 0.0005).toFixed(0).padStart(7)} % | ${anteil(t, (z) => z.n > 0).toFixed(0).padStart(10)} % | ${anteil(t, (z) => z.gedeckelt).toFixed(1).padStart(5)} %`,
  );
}
const summen = alle.map((z) => z.summe).sort((a, b) => a - b);
const q = (p: number) => (summen[Math.min(n - 1, Math.floor(p * n))]! * 100).toFixed(1);
console.log(`Summe der Aufschlaege (V4, wirksam): Median ${q(0.5)} %, 90. Perzentil ${q(0.9)} %, 99. Perzentil ${q(0.99)} %, Maximum ${q(1)} %`);
const verteilung = [0, 1, 2, 3].map((k) => `${k}${k === 3 ? "+" : ""}: ${anteil(alle, (z) => (k === 3 ? z.n >= 3 : z.n === k)).toFixed(1)} %`).join(", ");
console.log(`Interessenten je Spieler: ${verteilung}`);
const schnitt = alle.reduce((s, z) => s + z.forderung, 0) / n;
console.log(`Ø Forderungsfaktor durch V4 (alle Spieler): ${schnitt.toFixed(3)} (Liga-Gehaltssumme wuerde bei neuen Vertraegen etwa um ${((schnitt - 1) * 100).toFixed(1)} % steigen, wenn jeder neu verhandelt)`);
