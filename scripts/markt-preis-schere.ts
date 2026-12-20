/**
 * Schere zwischen Verkaufserlös an den Markt und Kaufpreis am Markt (MARKT_PREIS_GLEICH, 20.12.), gerechnet am Abbild des Spielstands.
 * Aufruf (vorher): OLY_MARKT_PREIS_GLEICH=alt npx tsx scripts/markt-preis-schere.ts --abbild /tmp/abbild.sqlite
 * Aufruf (nachher): OLY_MARKT_PREIS_GLEICH=neu npx tsx scripts/markt-preis-schere.ts --abbild /tmp/abbild.sqlite
 * Reine Rechnung ohne Messlauf: jeder Kaderspieler, Verkaufspreis laut Preisstufe (`applySellPricingPolicyToBreakdown`, gleiche Funktion wie die
 * Buchung) gegen den Kaufpreis desselben Spielers (`marktKaufpreisFuer`). Schere = Verkaufserlös − Kaufpreis eines gleich teuren Ersatzes (in C).
 * Das Abbild ist eine Kopie (nur lesen). Spieler sind „verkaufbar“ wie sie sind (Kader danach = Kader − 1).
 */
import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";

const abbildIndex = process.argv.indexOf("--abbild");
if (abbildIndex < 0) {
  console.error("Aufruf: npx tsx scripts/markt-preis-schere.ts --abbild /tmp/abbild.sqlite");
  process.exit(1);
}
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (pfad: string, optionen: { readOnly: boolean }) => AbbildDb };
type AbbildDb = { prepare: (sql: string) => { all: () => unknown[] } };
const db = new DatabaseSync(process.argv[abbildIndex + 1]!, { readOnly: true });
const zeilen = <T>(sql: string): T[] => (db.prepare(sql).all() as Array<{ payload_json: string }>).map((r) => JSON.parse(r.payload_json) as T);

/** Der Spielstand-Teil `season_states` liegt im Abbild gepackt (gzip, als Byte-Objekt im JSON). */
function seasonStateAusAbbild(): GameState["seasonState"] | null {
  const roh = (db.prepare("select payload_json from season_states").all() as Array<{ payload_json: unknown }>)[0]?.payload_json;
  if (roh == null) return null;
  const text = typeof roh === "string" ? roh : null;
  try {
    const obj = text != null ? (JSON.parse(text) as unknown) : roh;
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

const players = zeilen<{ player?: Player }>("select payload_json from players").map((h) => h.player as Player).filter(Boolean);
const rosters = zeilen<RosterEntry>("select payload_json from rosters");
const teams = zeilen<Team>("select payload_json from teams");
const teamIdentities = zeilen<TeamIdentity>("select payload_json from team_identities");
const disciplines = zeilen<GameState["disciplines"][number]>("select payload_json from disciplines");
const season = zeilen<{ id: string; name: string; matchdayIds: string[] }>("select payload_json from seasons")[0]!;
const aktuellerSpieltag = db.prepare("select payload_json from matchday_states").all().map((r) => JSON.parse((r as { payload_json: string }).payload_json) as { matchdayId: string })[0]?.matchdayId ?? null;
const gewertet = aktuellerSpieltag ? Math.max(0, season.matchdayIds.indexOf(aktuellerSpieltag)) : 0;

const gs = {
  scenarioMeta: { gameMode: "battle" },
  season,
  seasonState:
    seasonStateAusAbbild() ?? {
      seasonId: season.id,
      matchdayResults: season.matchdayIds.slice(0, gewertet).map((matchdayId) => ({ seasonId: season.id, matchdayId })),
    },
  // Zeitfaktor 1 wie im Verkaufsfenster (Mitte/Wechsel): Phase „transfer_sell_phase“, damit die Schere die Fensterpreise zeigt.
  gamePhase: "transfer_sell_phase",
  matchdayState: db.prepare("select payload_json from matchday_states").all().map((r) => JSON.parse((r as { payload_json: string }).payload_json))[0] ?? { matchdayId: null, status: "pending" },
  transferHistory: [],
  players,
  rosters,
  teams,
  teamIdentities,
  disciplines,
} as unknown as GameState;

import { applySellPricingPolicyToBreakdown } from "@/lib/market/transfermarkt-sell-pricing-policy";
import { buildTransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";
import { marktKaufpreisFuer, marktPreisGleichAktivFuer } from "@/lib/market/markt-preis-gleich";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";

// Die Regel für den Spielstand erzwingen (ein Abbild ohne Stempel liefe sonst als „alt“): Schalter OLY_MARKT_PREIS_GLEICH=alt|neu.
const regelWunsch = /^(alt|aus|0|false)$/i.test(process.env.OLY_MARKT_PREIS_GLEICH ?? "neu") ? "alt" : "neu";
gs.seasonState = { ...gs.seasonState, marktPreisGleich: { seasonId: season.id, wechsel: [{ ab: null, format: regelWunsch }] } };

const spielerNachId = new Map(players.map((p) => [p.id, p] as const));
const kaderGroesse = new Map<string, number>();
for (const r of rosters) kaderGroesse.set(r.teamId, (kaderGroesse.get(r.teamId) ?? 0) + 1);

type Zeile = { bracket: number; mw: number; verkauf: number; kauf: number; rang: number };
const ergebnis: Zeile[] = [];
const rangImKader = new Map<string, number>();
const jeTeam = new Map<string, Array<{ id: string; mw: number }>>();
for (const r of rosters) {
  const p = spielerNachId.get(r.playerId);
  if (!p) continue;
  const mw = resolvePlayerEconomyContract({ player: p, rosterEntry: r }).marketValue ?? 0;
  (jeTeam.get(r.teamId) ?? jeTeam.set(r.teamId, []).get(r.teamId)!).push({ id: r.playerId, mw });
}
for (const liste of jeTeam.values()) liste.sort((a, b) => b.mw - a.mw).forEach((x, i) => rangImKader.set(x.id, i + 1));

for (const r of rosters) {
  const p = spielerNachId.get(r.playerId);
  if (!p) continue;
  const roh = buildTransfermarktSaleFactorBreakdown(gs, p, r, { saveId: null });
  if (roh.baseMarketValue == null || roh.baseMarketValue <= 0) continue;
  const preis = applySellPricingPolicyToBreakdown({ gameState: gs, teamId: r.teamId, player: p, rosterEntry: r, baseBreakdown: roh, rosterAfter: Math.max(0, (kaderGroesse.get(r.teamId) ?? 1) - 1) });
  const kauf = marktKaufpreisFuer(p) ?? roh.baseMarketValue;
  ergebnis.push({ bracket: roh.bracket ?? 0, mw: roh.baseMarketValue, verkauf: preis.breakdown.salePrice ?? roh.baseMarketValue, kauf, rang: rangImKader.get(r.playerId) ?? 99 });
}

const mittel = (l: number[]) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : NaN);
const median = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)]! : NaN; };
const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : "-");
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "-");

function block(titel: string, z: Zeile[]) {
  const verh = z.map((x) => x.verkauf / x.kauf);
  const schere = z.map((x) => x.verkauf - x.kauf);
  const ueber = z.filter((x) => x.verkauf > x.kauf + 1e-6).length;
  console.log(`| ${titel} | ${z.length} | ${f2(mittel(verh))} | ${f2(median(verh))} | ${f2(Math.max(...verh))} | ${((ueber / Math.max(1, z.length)) * 100).toFixed(0)} % | ${f2(mittel(schere))} | ${f1(mittel(schere) * 105)} |`);
}

console.log(`Abbild: ${teams.length} Teams, ${rosters.length} Kaderspieler, ${season.id}; Regel marktPreisGleich ${marktPreisGleichAktivFuer(gs) ? "NEU" : "ALT"}.\n`);
console.log("| Gruppe | Spieler | Verkauf ÷ Kauf Ø | Median | Höchstwert | Verkauf über Kauf | Schere je Verkauf (C) | Schere bei 105 Verkäufen (C) |");
console.log("| --- | --- | --- | --- | --- | --- | --- | --- |");
block("alle Kaderspieler", ergebnis);
block("Rang 7 und tiefer im Kader (Verkaufskandidaten)", ergebnis.filter((x) => x.rang >= 7));
block("Rang 1 bis 6", ergebnis.filter((x) => x.rang <= 6));
for (const [von, bis] of [[1, 3], [4, 6], [7, 9]] as const) block(`Stufe ${von} bis ${bis}`, ergebnis.filter((x) => x.bracket >= von && x.bracket <= bis));

// Die KI sucht Gewinn-Verkäufe (`hasValueSellOpportunity`: Gewinn ab 3 C und 10 %); Mitte-Fenster am Abbild: rund 105 Verkäufe je Fenster.
const gewinnVerkaeufe = [...ergebnis].sort((a, b) => b.verkauf / b.kauf - a.verkauf / a.kauf).slice(0, 105);
block("KI-Wahl: die 105 höchsten Verkaufsfaktoren", gewinnVerkaeufe);
const gesamt = gewinnVerkaeufe.reduce((sum, x) => sum + (x.verkauf - x.kauf), 0);
console.log(`\nSumme Schere der 105 KI-Verkäufe: ${f1(gesamt)} C (Verkauf minus Kauf eines gleich teuren Ersatzes).`);
