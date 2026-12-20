/**
 * Probe der Auslandsangebote und des Handels am Abbild (T5 bis T7, 19.12.): EINE Saison in zwei Wellen.
 * Aufruf (auf einer KOPIE, das Skript schreibt in den Spielstand):
 *   cp /tmp/abbild.sqlite /tmp/probe.sqlite && OLY_APP_SQLITE_PATH=/tmp/probe.sqlite npx tsx scripts/schatten/probe-angebote.ts
 * Ablauf: Welt anlegen (wie am Saisonende), Welle 1 nach Spieltag 3, Menschen nehmen jedes zweite Angebot an, Welle 2 mit offenem Fenster,
 * Vollzug, Handel unter den Klubs, danach das Saisonende (Jahresabschluss und Handel). Zeigt Preise, Deckel, Kassen und Invarianten.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { finalizeSeasonEndProgressionLeagueEconomy } from "@/lib/progression/season-end-xp-apply-service";
import { entwickleNichtGefuehrteSpieler, schattenSaisonende, schattenSpielerIds, unserBestes6Von, SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { auslandsDeckel, beantworteAuslandsAngebot, entscheidetMensch, fuehreAuslandsAngeboteAus, auslandsAngebote, vollziehAngenommene } from "@/lib/schatten/auslands-angebote";
import { auslandsMoralZeilen } from "@/lib/schatten/auslands-moral";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { RUECKLAGE_ANTEIL } from "@/lib/schatten/schatten-parameter";
import type { GameState } from "@/lib/data/olyDataTypes";

const p = createPersistenceService();
const SAVE = p.listSaves().map((s) => s.saveId).find((id) => p.getSaveById(id)!.gameState.teams.length === 40);
if (!SAVE) throw new Error("kein 40er-Spielstand");
let gs: GameState = p.getSaveById(SAVE)!.gameState;
const stampNeu = { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" as const }] };

// 1. Welt anlegen (wie am Saisonende: Entwicklung der Spieler ohne Kader, Marktwerte, Welt).
{
  const ent = entwickleNichtGefuehrteSpieler(gs);
  const fin = finalizeSeasonEndProgressionLeagueEconomy({ gameState: ent.gameState, seasonId: gs.season.id, progressedPlayerIds: ent.ids, disciplineBaselinesBefore: ent.vorher });
  gs = schattenSaisonende(fin);
}
gs = { ...gs, seasonState: { ...gs.seasonState, auslandsAngebote: stampNeu, auslandsPreis: stampNeu } };
const ids = gs.season.matchdayIds ?? [];
const mitte = Math.floor(ids.length / 2);
// 2. Stand "nach Spieltag 3": nur drei gebuchte Spieltage.
const vorlage = (gs.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gs.season.id)[0]!;
function setzeGebucht(g: GameState, n: number, offen: boolean): GameState {
  const ergebnisse = ids.slice(0, n).map((id) => ({ ...vorlage, id: `probe-${id}`, matchdayId: id, status: "preview_applied" as const }));
  return {
    ...g,
    season: { ...g.season, currentMatchday: n + 1 },
    matchdayState: { ...g.matchdayState, matchdayId: ids[n] ?? ids[ids.length - 1]!, status: offen ? ("ready" as const) : ("ready" as const) },
    seasonState: { ...g.seasonState, matchdayResults: ergebnisse as GameState["seasonState"]["matchdayResults"] },
  };
}
gs = setzeGebucht(gs, 3, false);
p.saveSingleplayerState(SAVE, gs);
const kasseVorher = new Map(gs.teams.map((t) => [t.teamId, t.cash] as const));
const spielerVorher = new Set(gs.rosters.map((r) => r.playerId));

const name = (id: string) => gs.players.find((x) => x.id === id)?.name ?? id;
const teamName = (id: string) => gs.teams.find((t) => t.teamId === id)?.name ?? id;
const stammName = (id: string) => SCHATTEN_STAMM.find((s) => s.id === id)?.name ?? id;

function zeige(titel: string) {
  const g = p.getSaveById(SAVE)!.gameState;
  console.log(`\n== ${titel}: Angebote ${auslandsAngebote(g).length}`);
  for (const a of auslandsAngebote(g)) {
    const mensch = entscheidetMensch(g, a.teamId) ? "Mensch" : "KI";
    console.log(
      `  ${a.id.split(":").slice(-1)[0]!.slice(0, 8)} ${name(a.playerId).padEnd(18)} ${teamName(a.teamId).padEnd(22)} MW ${a.mw.toFixed(1)} VK ${a.vk.toFixed(1)} -> ${a.betrag.toFixed(1)} C von ${stammName(a.kaeuferId)} (${a.kontinent}), Gehalt ${a.gehaltJetzt.toFixed(1)} -> ${a.gehaltDort.toFixed(1)} [${mensch}] ${a.status}${a.grund ? ` (${a.grund})` : ""}${a.erloes != null ? ` Erloes ${a.erloes.toFixed(1)}` : ""}`,
    );
  }
  const d = auslandsDeckel(g);
  console.log(`  Deckel: Liga ${d.liga}/6, Volumen ${d.volumen.toFixed(1)} von ${d.volumenGrenze.toFixed(0)} C`);
}

// 3. Welle 1.
const kasseSumme = (g0: GameState) => g0.schattenWelt!.teams.reduce((a, t) => a + t.kasse, 0);
const kasseStart = kasseSumme(gs);
console.log("Welt:", gs.schattenWelt?.teams.length, "Klubs; unser bestes Top-6", unserBestes6Von(gs).toFixed(0));
let t0 = Date.now();
console.log("Welle 1:", fuehreAuslandsAngeboteAus({ saveId: SAVE, persistence: p }), `${Date.now() - t0} ms`);
zeige("nach Welle 1");

// 4. Menschen: jedes zweite Angebot annehmen, die anderen ablehnen.
let g = p.getSaveById(SAVE)!.gameState;
const offen = auslandsAngebote(g).filter((a) => a.status === "offen");
offen.forEach((a, i) => {
  const r = beantworteAuslandsAngebot(g, a.id, i % 2 === 0 ? "annehmen" : "ablehnen", a.teamId);
  g = r.gameState;
  console.log(`  Mensch antwortet ${i % 2 === 0 ? "annehmen" : "ablehnen"}: ${r.ok ? "ok" : r.reason}`);
});
p.saveSingleplayerState(SAVE, g);
// Moral: Zeilen fuer einen, der verweigert hat.
for (const a of auslandsAngebote(g).filter((x) => x.status === "abgelehnt").slice(0, 2)) {
  const spieler = g.players.find((x) => x.id === a.playerId)!;
  console.log(`  Moral-Zeilen ${spieler.name} (${a.entscheidung}):`, JSON.stringify(auslandsMoralZeilen(g, spieler, a.teamId)));
}

// 5. Stand "Fenster zur Saisonmitte offen" (Spieltag mitte gebucht), Welle 2, Vollzug, Handel.
g = setzeGebucht(g, mitte, true);
p.saveSingleplayerState(SAVE, g);
console.log("Fenster offen:", istMittelFensterOffen(g));
t0 = Date.now();
const welle2 = fuehreAuslandsAngeboteAus({ saveId: SAVE, persistence: p });
console.log("Welle 2 + Vollzug:", welle2, `${Date.now() - t0} ms`);
g = p.getSaveById(SAVE)!.gameState;
// Menschen im Fenster: alles Offene annehmen und vollziehen.
for (const a of auslandsAngebote(g).filter((x) => x.status === "offen")) {
  const r = beantworteAuslandsAngebot(g, a.id, "annehmen", a.teamId);
  g = r.gameState;
  console.log(`  Mensch im Fenster nimmt an: ${r.ok ? "ok" : r.reason}`);
}
p.saveSingleplayerState(SAVE, g);
console.log("Vollzug:", vollziehAngenommene({ saveId: SAVE, persistence: p }).map((v) => `${v.ergebnis}${v.grund ? ` (${v.grund})` : ""}`).join(", ") || "nichts");
zeige("nach Fenster");

// 6. Invarianten.
g = p.getSaveById(SAVE)!.gameState;
const ros = new Set(g.rosters.map((r) => r.playerId));
const sch = schattenSpielerIds(g);
const doppelt = [...sch].filter((x) => ros.has(x)).length;
const weg = [...spielerVorher].filter((x) => !ros.has(x));
console.log(`\nInvarianten: Doppelbesitz ${doppelt}, Spieler aus unseren Kadern weg ${weg.length}, davon jetzt im Ausland ${weg.filter((x) => sch.has(x)).length}`);
const handel = g.schattenWelt?.handel ?? [];
console.log("Handel:", JSON.stringify(handel), `Auslands-Kassen gesamt ${kasseStart.toFixed(0)} -> ${kasseSumme(g).toFixed(0)}`);
let minKasse = Infinity;
let unterRuecklage = 0;
for (const t of g.schattenWelt!.teams) {
  const geh = t.spieler.reduce((a, v) => a + v.g, 0);
  minKasse = Math.min(minKasse, t.kasse);
  if (t.kasse < RUECKLAGE_ANTEIL * geh * 0.5) unterRuecklage += 1;
}
console.log(`Auslands-Kassen: kleinste ${minKasse.toFixed(1)}, im Minus ${g.schattenWelt!.teams.filter((t) => t.kasse < 0).length}, Kader min ${Math.min(...g.schattenWelt!.teams.map((t) => t.spieler.length))}`);
const verkauft = auslandsAngebote(g).filter((a) => a.status === "vollzogen");
for (const a of verkauft) {
  const alt = kasseVorher.get(a.teamId) ?? 0;
  const neu = g.teams.find((t) => t.teamId === a.teamId)?.cash ?? 0;
  console.log(`  ${teamName(a.teamId)}: Kasse ${alt.toFixed(1)} -> ${neu.toFixed(1)}, Kader ${g.rosters.filter((r) => r.teamId === a.teamId).length}`);
}

// 7. Saisonende: Jahresabschluss und Handel (nur Zahlen der Welt).
{
  const ent = entwickleNichtGefuehrteSpieler(g);
  const fin = finalizeSeasonEndProgressionLeagueEconomy({ gameState: ent.gameState, seasonId: g.season.id, progressedPlayerIds: ent.ids, disciplineBaselinesBefore: ent.vorher });
  t0 = Date.now();
  const nr = Number(g.season.id.match(/(\d+)$/)?.[1] ?? 1) + 1;
  const ende = schattenSaisonende({ ...fin, season: { ...fin.season, id: `season-${nr}` } as GameState["season"] });
  console.log(`\nSaisonende: Welt ${(ende.schattenWelt?.teams.length ?? 0)} Klubs, ${Date.now() - t0} ms, Handel ${JSON.stringify(ende.schattenWelt?.handel)}, im Minus ${ende.schattenWelt!.teams.filter((t) => t.kasse < 0).length}`);
}
