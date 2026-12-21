/**
 * BILANZ des Auslands je Kontinent und Liga (20.12.2026, Chris: keine 40er-Kader, nicht alle Stars im Top-Kontinent).
 * Aufruf (nur lesen, auf die KOPIE des Abbilds richten):
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/bilanz.ts [--saison] [--top=100,300] [--save=<id>] [--json]
 * Ohne Schalter: Bilanz des Stands, wie er im Spielstand liegt. Mit `--saison`: danach EIN Saisonende im Speicher rechnen (Entwicklung der
 * Spieler ohne Kader, Marktwerte, Jahresabschluss und Handel der Welt; unsere Teams entwickeln sich dabei NICHT) und die Bilanz noch einmal
 * zeigen. Schreibt nie in den Spielstand. Mehrere Saisons nur nach Chris' Ja (`scripts/schatten/probe-welt.ts <Saisons>`).
 * Beendet sich mit Code 1, wenn eine harte Regel verletzt ist (Kaderziel, Doppelbesitz, Kappe, Deckel der Angebote).
 */
import { auslandKaderAktivFuer } from "@/lib/resolve/ausland-kader";
import { KADER_MAX_GEBIET } from "@/lib/schatten/schatten-parameter";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { finalizeSeasonEndProgressionLeagueEconomy } from "@/lib/progression/season-end-xp-apply-service";
import { bilanzAlsText, schattenBilanz, type Bilanz } from "@/lib/schatten/schatten-bilanz";
import { SCHATTEN_STAMM, entwickleNichtGefuehrteSpieler, schattenSaisonende, unserBestes6Von } from "@/lib/schatten/schatten-spielstand";
import type { GameState } from "@/lib/data/olyDataTypes";

const args = process.argv.slice(2);
const wert = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const mitSaison = args.includes("--saison");
const alsJson = args.includes("--json");
const topGroessen = (wert("top") ?? "100,300").split(",").map(Number).filter((n) => n > 0);

const p = createPersistenceService();
let besterSave: { id: string; teams: number } | null = null;
for (const s of p.listSaves()) {
  const gs = p.getSaveById(s.saveId)!.gameState;
  const teams = new Set(gs.rosters.map((r) => r.teamId)).size;
  if (wert("save") ? s.saveId === wert("save") : !besterSave || teams > besterSave.teams) besterSave = { id: s.saveId, teams };
}
if (!besterSave) throw new Error("kein Spielstand gefunden");
let gs: GameState = p.getSaveById(besterSave.id)!.gameState;
if (gs.scenarioMeta?.gameMode !== "battle") gs = { ...gs, scenarioMeta: { ...(gs.scenarioMeta as object), gameMode: "battle" } as GameState["scenarioMeta"] };

function bilanz(stand: GameState): Bilanz | null {
  if (!stand.schattenWelt) return null;
  const besetzt = new Set(stand.rosters.map((r) => r.playerId));
  const mw = new Map(stand.players.map((x) => [x.id, x.marketValue] as const));
  return schattenBilanz({
    welt: stand.schattenWelt,
    stamm: SCHATTEN_STAMM,
    spieler: stand.players.map((x) => ({ id: x.id, mw: x.marketValue })),
    besetzt,
    unserBestes6: unserBestes6Von(stand),
    unsereKaderSumme: [...besetzt].reduce((a, id) => a + (mw.get(id) ?? 0), 0),
    angebote: stand.seasonState.auslandsAngebotListe ?? [],
    unsereTeams: new Set(stand.rosters.map((r) => r.teamId)).size,
    topGroessen,
    kaderMax: auslandKaderAktivFuer(stand) ? KADER_MAX_GEBIET : undefined,
  });
}

function zeige(titel: string, stand: GameState): Bilanz | null {
  const b = bilanz(stand);
  console.log(`\n=== ${titel} (${stand.season.id}, ${stand.teams.length} Teams, ${stand.players.length} Spieler) ===`);
  if (!b) {
    console.log("Keine Schatten-Welt im Spielstand (entsteht beim nächsten Saisonwechsel).");
    return null;
  }
  console.log(alsJson ? JSON.stringify(b, null, 1) : bilanzAlsText(b));
  // Die zehn besten Spieler der Welt und wo sie stehen (Chris: „Stars wie Tyrael brauchen ein Zuhause“).
  const klubVon = new Map(stand.schattenWelt.teams.flatMap((t) => t.spieler.map((v) => [v.p, t.id] as const)));
  const bei = new Map(stand.rosters.map((r) => [r.playerId, r.teamId] as const));
  const zehn = [...stand.players].sort((a, c) => c.marketValue - a.marketValue).slice(0, 10);
  console.log(`Die zehn Besten: ${zehn.map((x) => `${x.name} ${x.marketValue.toFixed(0)} ${bei.has(x.id) ? "bei uns" : klubVon.get(x.id) ?? "ohne Verein"}`).join(" | ")}`);
  return b;
}

console.log(`Spielstand ${besterSave.id}, Welt: ${gs.schattenWelt ? `angelegt nach Saison ${gs.schattenWelt.angelegtNach}, letzter Abschluss ${gs.schattenWelt.letzterAbschluss}` : "keine"}`);
const vorher = zeige("Stand im Spielstand", gs);

let nachher: Bilanz | null = null;
if (mitSaison) {
  const t0 = Date.now();
  const ent = entwickleNichtGefuehrteSpieler(gs);
  const fin = finalizeSeasonEndProgressionLeagueEconomy({ gameState: ent.gameState, seasonId: gs.season.id, progressedPlayerIds: ent.ids, disciplineBaselinesBefore: ent.vorher });
  const nr = Number(gs.season.id.match(/(\d+)$/)?.[1] ?? 1) + 1;
  // Die Welt rechnet EINEN Abschluss: erst ab der Saison NACH dem letzten Abschluss. Nummer so wählen, dass genau einer fällig ist.
  const gesetzt = { ...fin, season: { ...fin.season, id: `season-${Math.max(nr, (gs.schattenWelt?.letzterAbschluss ?? 0) + 1)}` } } as GameState;
  gs = schattenSaisonende(gesetzt);
  console.log(`\n(ein Saisonende gerechnet in ${Date.now() - t0} ms)`);
  nachher = zeige("Nach EINEM Saisonende", gs);
}

const verstoesse = [...(vorher?.verstoesse ?? []), ...(nachher?.verstoesse ?? [])];
if (verstoesse.length > 0) {
  console.error(`\n${verstoesse.length} harte Verstöße.`);
  process.exit(1);
}
