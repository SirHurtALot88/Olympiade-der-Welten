/**
 * Druck der Arbeitgeber je Leistungsklasse am Abbild (Schritt 4 des Gehaltskonzepts, 20.12.): was `aktualisiereLohnKlassen` am Saisonende messen wuerde, mit den Klubs im Spielstand
 * (die Auslandswelt liegt nicht im Abbild-Lader, sie fehlt hier). Nur Lesen und Rechnen, nichts wird geschrieben, kein Messlauf.
 * Aufruf: npx tsx scripts/lohn-klassen-druck.ts --abbild /tmp/abbild.sqlite [--save <save_id>]
 * Lesen mit node:sqlite (better-sqlite3 hat in der Cloud kein Binding).
 */
import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { aktualisiereLohnKlassen, messeLohnDruck } from "@/lib/contracts/lohn-klassen-spielstand";
import { resolveTeamApronAmbition } from "@/lib/ai/ai-cash-salary-target-service";
import { estimateTeamAnnualRevenue } from "@/lib/finance/loan-service";
import { stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";

const args = process.argv.slice(2);
const wertNach = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const abbild = wertNach("--abbild");
if (!abbild) {
  console.error("Aufruf: npx tsx scripts/lohn-klassen-druck.ts --abbild /tmp/abbild.sqlite [--save <id>]");
  process.exit(1);
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (pfad: string, optionen: { readOnly: boolean }) => AbbildDb };
type AbbildDb = { prepare: (sql: string) => { all: (...p: unknown[]) => unknown[]; get: (...p: unknown[]) => unknown } };
const db = new DatabaseSync(abbild, { readOnly: true });
const aktiv = (db.prepare("select save_id from active_saves limit 1").get() as { save_id?: string } | undefined)?.save_id;
const saveId = wertNach("--save") ?? aktiv ?? (db.prepare("select save_id from saves limit 1").get() as { save_id: string }).save_id;
const zeilen = <T>(tabelle: string): T[] =>
  (db.prepare(`select payload_json from ${tabelle} where save_id = ?`).all(saveId) as Array<{ payload_json: string }>).map((r) => JSON.parse(r.payload_json) as T);

/** `season_states` liegt im Abbild gepackt (gzip, als Byte-Objekt im JSON). */
function seasonStateAusAbbild(): GameState["seasonState"] | null {
  const roh = (db.prepare("select payload_json from season_states where save_id = ?").all(saveId) as Array<{ payload_json: unknown }>)[0]?.payload_json;
  if (roh == null) return null;
  try {
    const obj = typeof roh === "string" ? (JSON.parse(roh) as unknown) : roh;
    if (obj && typeof obj === "object" && !Array.isArray(obj) && "0" in (obj as object)) {
      const bytes = Buffer.from(Object.values(obj as Record<string, number>));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      return JSON.parse((require("node:zlib") as typeof import("node:zlib")).gunzipSync(bytes).toString("utf8")) as GameState["seasonState"];
    }
    return obj as GameState["seasonState"];
  } catch {
    return null;
  }
}

const players = zeilen<{ player?: Player }>("players").map((h) => h.player as Player).filter(Boolean);
const rosters = zeilen<RosterEntry>("rosters");
const teams = zeilen<Team>("teams");
const teamIdentities = zeilen<TeamIdentity>("team_identities");
const disciplines = zeilen<GameState["disciplines"][number]>("disciplines");
const season = zeilen<{ id: string; name: string; matchdayIds: string[] }>("seasons")[0]!;
const aktuellerSpieltag = zeilen<{ matchdayId: string }>("matchday_states")[0]?.matchdayId ?? null;
const gewertet = aktuellerSpieltag ? Math.max(0, season.matchdayIds.indexOf(aktuellerSpieltag)) : 0;

const roh = {
  scenarioMeta: { gameMode: "battle" },
  season,
  seasonState:
    seasonStateAusAbbild() ?? {
      seasonId: season.id,
      matchdayResults: season.matchdayIds.slice(0, gewertet).map((matchdayId) => ({ seasonId: season.id, matchdayId })),
    },
  players,
  rosters,
  teams,
  teamIdentities,
  disciplines,
} as unknown as GameState;



const gs = stempleLohnKlassenNeuesSpiel(roh);
const { druck, zahl } = messeLohnDruck(gs);
console.log(`Spielstand ${saveId} | ${season.id} | gewertete Spieltage ${gewertet} | Teams ${teams.length} | Spieler ${players.length} | Kader ${rosters.length}`);
console.log("Klasse (schwach bis stark) | Spieler | Druck-Mittel (+1 Kader zu klein oder ueber Budget, −1 Luft)");
druck.forEach((d, k) => console.log(`${k + 1}                          | ${String(zahl[k]).padStart(7)} | ${(zahl[k] ? d / zahl[k]! : 0).toFixed(3)}`));
const neu = aktualisiereLohnKlassen(gs);
console.log("Niveaus vorher / nach einer Saison:", JSON.stringify(gs.seasonState.lohnNiveau ?? "Start"), "->", JSON.stringify(neu.seasonState.lohnNiveau));

if (args.includes("--teams")) {
  console.log("\nTeam | Kader | Gehaltssumme | Einnahmen (Schaetzung) | Budget (0,72 + 0,12 × Ehrgeiz) | Quote");
  for (const t of teams) {
    const r = rosters.filter((x) => x.teamId === t.teamId);
    const g = r.reduce((a, x) => a + (x.negotiatedAnnualSalary ?? x.salary ?? 0), 0);
    const e = estimateTeamAnnualRevenue(gs, t.teamId);
    const b = (0.72 + 0.12 * Math.min(1, resolveTeamApronAmbition(gs, t.teamId) / 10)) * e;
    console.log(`${t.teamId} | ${r.length} | ${g.toFixed(1)} | ${e.toFixed(1)} | ${b.toFixed(1)} | ${(g / b).toFixed(2)}`);
  }
}
if (args.includes("--keys")) console.log(Object.keys(roh.seasonState).slice(0, 60).join(", "), "| Sponsorvertraege:", Object.keys(roh.seasonState.sponsorContractsByTeamId ?? {}).length, "| Logs:", (roh.seasonState.sponsorPayoutLogs ?? []).length);
