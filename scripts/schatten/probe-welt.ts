/**
 * Probe der Schatten-Welt am Abbild (T1, 19.12.): legt die Welt an und rechnet danach EINEN Jahresabschluss.
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-welt.ts [saisons=1]
 * Ohne Spielstand-Schreibzugriff (nur Lesen). Entwicklung unserer Teams ist NICHT dabei, nur die der Spieler ohne Kader.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { finalizeSeasonEndProgressionLeagueEconomy } from "@/lib/progression/season-end-xp-apply-service";
import { entwickleNichtGefuehrteSpieler, schattenSaisonende, schattenSpielerIds, unserBestes6Von } from "@/lib/schatten/schatten-spielstand";
import type { GameState } from "@/lib/data/olyDataTypes";

const saisons = Number(process.argv[2] ?? 1);
const p = createPersistenceService();
const liste = p.listSaves();
let besterSave: { id: string; teams: number } | null = null;
for (const s of liste) {
  const gs = p.getSaveById(s.saveId)!.gameState;
  const rosterTeams = new Set(gs.rosters.map((r) => r.teamId)).size;
  console.log(`Spielstand ${s.saveId} ${s.name}: Saison ${gs.season.id}, Teams ${gs.teams.length}, Kader-Teams ${rosterTeams}, Spieler ${gs.players.length}, Modus ${gs.scenarioMeta?.gameMode}`);
  if (!besterSave || rosterTeams > besterSave.teams) besterSave = { id: s.saveId, teams: rosterTeams };
}
let gs: GameState = p.getSaveById(besterSave!.id)!.gameState;
console.log(`-> benutze ${besterSave!.id}`);
if (gs.scenarioMeta?.gameMode !== "battle") gs = { ...gs, scenarioMeta: { ...(gs.scenarioMeta as object), gameMode: "battle" } as GameState["scenarioMeta"] };

function schritt(name: string): void {
  const t0 = Date.now();
  const ent = entwickleNichtGefuehrteSpieler(gs);
  const t1 = Date.now();
  const fin = finalizeSeasonEndProgressionLeagueEconomy({ gameState: ent.gameState, seasonId: gs.season.id, progressedPlayerIds: ent.ids, disciplineBaselinesBefore: ent.vorher });
  const t2 = Date.now();
  gs = schattenSaisonende(fin);
  const t3 = Date.now();
  console.log(`\n== ${name}: Entwicklung ${ent.ids.length} Spieler ${t1 - t0} ms (Mittel roh ${ent.mittelRoh.toFixed(2)} -> nach ${ent.mittelNach.toFixed(2)}), Marktwerte ${t2 - t1} ms, Schatten-Schritt ${t3 - t2} ms`);
  const welt = gs.schattenWelt;
  if (!welt) { console.log("keine Welt"); return; }
  const ros = new Set(gs.rosters.map((r) => r.playerId));
  const sch = schattenSpielerIds(gs);
  const frei = gs.players.filter((x) => !ros.has(x.id) && !sch.has(x.id)).length;
  const mw = new Map(gs.players.map((x) => [x.id, x.marketValue] as const));
  console.log(`Welt: ${welt.teams.length} Klubs, ${sch.size} Spieler im Ausland, frei ${frei}, unser bestes Top-6 ${unserBestes6Von(gs).toFixed(0)}, Doppelbesitz ${[...sch].filter((i) => ros.has(i)).length}`);
  const bezug = unserBestes6Von(gs);
  for (const k of ["AUR", "SOL", "BRU", "VES"] as const) {
    const ts = welt.teams.filter((t) => t.k === k);
    const t6 = ts.map((t) => t.spieler.map((v) => mw.get(v.p) ?? 0).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0) / bezug).sort((a, b) => b - a);
    const kader = ts.reduce((a, t) => a + t.spieler.length, 0) / ts.length;
    const kasse = ts.reduce((a, t) => a + t.kasse, 0) / ts.length;
    const minus = ts.filter((t) => t.kasse < 0).length;
    console.log(`${k}: Kader ${kader.toFixed(1)}, Top-6/unser Bestes: bester ${t6[0]!.toFixed(2)}, Top3 ${(t6.slice(0, 3).reduce((a, b) => a + b, 0) / 3).toFixed(2)}, Schnitt ${(t6.reduce((a, b) => a + b, 0) / t6.length).toFixed(2)}, Kasse Ø ${kasse.toFixed(0)}, im Minus ${minus}`);
  }
  const z = welt.verlauf.filter((r) => r.saison === welt.letzterAbschluss);
  if (z.length) console.log("Verlauf:", z.map((r) => `${r.k} Verm ${r.vermoegen.toFixed(0)} Schuld ${r.schulden.toFixed(0)} Gehalt/Ein ${r.gehaltsquote} F ${r.faktor}`).join(" | "));
}

schritt("Saisonende 1 (Welt anlegen)");
for (let i = 0; i < saisons; i += 1) {
  const nr = Number(gs.season.id.match(/(\d+)$/)?.[1] ?? 1) + 1;
  gs = { ...gs, season: { ...gs.season, id: `season-${nr}` } as GameState["season"] };
  schritt(`Saisonende ${i + 2} (Jahresabschluss)`);
}
