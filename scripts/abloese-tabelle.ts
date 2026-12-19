/**
 * Tabelle zum Ablöse-Modell (P1b, N12): Richtpreis ÷ Marktwert nach Restlaufzeit und Bracket-Stufe, gerechnet am Abbild des Spielstands.
 * Aufruf: npx tsx scripts/abloese-tabelle.ts --abbild /tmp/abbild.sqlite
 * Das Abbild ist eine Kopie (nur lesen, siehe CLAUDE.md „Spielstände holen“). Ohne Messläufe: reine Rechnung über alle Kaderspieler.
 *
 * Teil 1 (Ist): jeder Kaderspieler mit seiner echten Restlaufzeit, gewertete Spieltage aus dem Abbild.
 * Teil 2 (Raster): jeder Kaderspieler mit festen Restlaufzeiten, mit seinem echten Bracket-Faktor und seinem echten Abgabedruck
 *   (Rang im Kader gegen Wunschkader). Zeigt die Formel, nicht die Auswahl der Verkauften.
 * Die Lade-Hülle der Spieler im Abbild ist `{storage, player}`; Lesen mit node:sqlite (better-sqlite3 hat in der Cloud kein Binding).
 */
import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { abgabedruckImKader, abloeseFuer, abloeseKern, restSaisonenMitBruchteil } from "@/lib/market/abloese-modell";
import { buildTransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";

const abbildIndex = process.argv.indexOf("--abbild");
if (abbildIndex < 0) {
  console.error("Aufruf: npx tsx scripts/abloese-tabelle.ts --abbild /tmp/abbild.sqlite");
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
  players,
  rosters,
  teams,
  teamIdentities,
  disciplines,
} as unknown as GameState;

const spielerNachId = new Map(players.map((p) => [p.id, p] as const));
const eintraege = rosters.map((r) => ({ r, p: spielerNachId.get(r.playerId)! })).filter((x) => x.p);

const STUFEN: Array<[string, (b: number) => boolean]> = [
  ["Stufe 1 bis 3", (b) => b <= 3],
  ["Stufe 4 bis 6", (b) => b >= 4 && b <= 6],
  ["Stufe 7 bis 9", (b) => b >= 7],
];
const gesamt = (liste: number[]) => (liste.length ? liste.reduce((s, x) => s + x, 0) / liste.length : NaN);
const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : "-");

const mitBracket = eintraege.map(({ r, p }) => {
  const b = buildTransfermarktSaleFactorBreakdown(gs, p, r, { saveId: null });
  const economy = resolvePlayerEconomyContract({ player: p, rosterEntry: r });
  return { r, p, stufe: b.bracket ?? 0, bracketFaktor: b.saleFactor ?? 1, mw: economy.marketValue ?? 0, gehalt: economy.annualSalary ?? economy.salary ?? 0, druck: abgabedruckImKader(gs, p, r) };
});

console.log(`Abbild: ${teams.length} Teams, ${players.length} Spieler, ${rosters.length} im Kader, Spieltag ${gewertet} von ${season.matchdayIds.length} gewertet (${season.id}).`);
const ueberzaehlige = mitBracket.filter((x) => x.druck > 0).length;
console.log(`Überzählige mit Abgabedruck: ${ueberzaehlige} von ${mitBracket.length} Kaderspielern (${((ueberzaehlige / mitBracket.length) * 100).toFixed(1)} %).`);

// Teil 1: Ist
console.log("\n## Teil 1: Ist (echte Restlaufzeit, Richtpreis ÷ Marktwert)\n");
console.log("| Gruppe | Anzahl | Ø Rest (Saisons) | Richtpreis ÷ MW | davon ohne Druck |");
console.log("| --- | --- | --- | --- | --- |");
const ist = mitBracket
  .map((x) => ({ ...x, rest: restSaisonenMitBruchteil(gs, x.r) ?? 0, e: abloeseFuer(gs, x.p, x.r, { ohneStempel: true }) }))
  .filter((x) => x.e && x.mw > 0);
const restGruppen: Array<[string, (rest: number) => boolean]> = [
  ["Rest unter 0,5", (r) => r < 0.5],
  ["Rest 0,5 bis unter 1", (r) => r >= 0.5 && r < 1],
  ["Rest 1 bis unter 2", (r) => r >= 1 && r < 2],
  ["Rest 2 und mehr", (r) => r >= 2],
  ["alle", () => true],
];
for (const [name, passt] of restGruppen) {
  const t = ist.filter((x) => passt(x.rest));
  const ohneDruck = t.filter((x) => x.druck === 0);
  console.log(`| ${name} | ${t.length} | ${f2(gesamt(t.map((x) => x.rest)))} | ${f2(gesamt(t.map((x) => x.e!.richtpreis / x.mw)))} | ${f2(gesamt(ohneDruck.map((x) => x.e!.richtpreis / x.mw)))} |`);
}

// Teil 2: Raster
console.log("\n## Teil 2: Raster (feste Restlaufzeit, echter Bracket-Faktor und Abgabedruck, ohne Wechselwunsch), Richtpreis ÷ Marktwert\n");
const raster = [0.25, 0.5, 0.75, 1, 2, 3];
console.log(`| Gruppe | Anzahl | ${raster.map((r) => `Rest ${String(r).replace(".", ",")}`).join(" | ")} |`);
console.log(`| --- | --- | ${raster.map(() => "---").join(" | ")} |`);
const rasterZeile = (name: string, teil: typeof mitBracket) => {
  const werte = raster.map((rest) =>
    gesamt(teil.filter((x) => x.mw > 0).map((x) => abloeseKern({ marktwert: x.mw, bracketFaktor: x.bracketFaktor, restSaisons: rest, jahresgehalt: x.gehalt, abgabedruck: x.druck }).richtpreis / x.mw)),
  );
  console.log(`| ${name} | ${teil.length} | ${werte.map(f2).join(" | ")} |`);
};
for (const [name, passt] of STUFEN) rasterZeile(name, mitBracket.filter((x) => passt(x.stufe)));
rasterZeile("alle", mitBracket);
rasterZeile("alle ohne Druck", mitBracket.filter((x) => x.druck === 0));
rasterZeile("nur Überzählige", mitBracket.filter((x) => x.druck > 0));
console.log("\nFormel-Ebene (Rest ab 1 Saison, ohne Druck und Wechselwunsch) ist das Ziel etwa 0,96 × MW; tatsächlich Verkaufte liegen im Schnellmodell bei 0,7 bis 0,9 × MW.");

