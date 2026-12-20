/**
 * Probe des Auslands-Topfs am Abbild (Stempel `auslandTopf`, 20.12.2026): Kader, Kasse und Einnahmen je Kontinent ueber mehrere Jahresabschluesse.
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-topf.ts [saisons=5] [topf=neu|alt]
 * Rechnet am Speicher, schreibt nichts. Wie `probe-brackets.ts`: gebuchte Spieltage und Draft werden ausgeblendet, das Spiel beginnt "jetzt".
 * Eigene Teams entwickeln sich nicht (nur die ohne Kader), die Zahlen zeigen also die Auslandswelt, nicht das Gesamtspiel.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { finalizeSeasonEndProgressionLeagueEconomy } from "@/lib/progression/season-end-xp-apply-service";
import { SCHATTEN_STAMM, entwickleNichtGefuehrteSpieler, legeSchattenWeltBeiStart, schattenSaisonende } from "@/lib/schatten/schatten-spielstand";
import { einnahmenPlanVon, einnahmenStartVon } from "@/lib/schatten/schatten-kern";
import type { GameState } from "@/lib/data/olyDataTypes";

const saisons = Number(process.argv[2] ?? 5);
const topf = (process.argv[3] ?? "neu") as "alt" | "neu";
const p = createPersistenceService();
const liste = p.listSaves();
let best = liste[0]!.saveId;
let bt = 0;
for (const s of liste) {
  const n = new Set(p.getSaveById(s.saveId)!.gameState.rosters.map((r) => r.teamId)).size;
  if (n > bt) { bt = n; best = s.saveId; }
}
let gs: GameState = p.getSaveById(best)!.gameState;

function stempeln(g: GameState): GameState {
  const neu = (format: "alt" | "neu") => ({ seasonId: g.season.id, wechsel: [{ ab: null, format }] });
  return {
    ...g,
    scenarioMeta: { ...(g.scenarioMeta as object), gameMode: "battle" } as GameState["scenarioMeta"],
    seasonState: { ...g.seasonState, schattenWelt: neu("neu"), schattenBremse: neu("neu"), schattenHandschrift: neu("neu"), auslandsAngebote: neu("neu"), geldKreislauf: neu("neu"), auslandTopf: neu(topf) } as GameState["seasonState"],
  };
}
gs = stempeln({ ...gs, schattenWelt: undefined, seasonState: { ...gs.seasonState, matchdayResults: [], ligaDraft: undefined } });

function zeile(titel: string): void {
  const welt = gs.schattenWelt;
  if (!welt) return;
  const o = ["AUR", "SOL", "BRU", "VES"].map((k) => {
    const ts = welt.teams.filter((t) => t.k === k);
    const ein = ts.reduce((a, t) => a + einnahmenPlanVon(SCHATTEN_STAMM.find((s) => s.id === t.id)!, welt), 0) / ts.length;
    const start = ts.reduce((a, t) => a + einnahmenStartVon(SCHATTEN_STAMM.find((s) => s.id === t.id)!, topf), 0) / ts.length;
    const kasse = ts.reduce((a, t) => a + t.kasse, 0) / ts.length;
    const geh = ts.reduce((a, t) => a + t.spieler.reduce((b, v) => b + v.g, 0), 0) / ts.length;
    return `${k} Kader ${(ts.reduce((a, t) => a + t.spieler.length, 0) / ts.length).toFixed(1)} Ein ${ein.toFixed(0)} (Start ${start.toFixed(0)}) Geh ${geh.toFixed(0)} Kasse ${kasse.toFixed(0)} Minus ${ts.filter((t) => t.kasse < 0).length}`;
  });
  console.log(`${titel}: ${o.join(" | ")}`);
}
gs = legeSchattenWeltBeiStart(gs);
console.log(`Topf ${topf}`);
zeile("Start");
for (let i = 0; i < saisons; i += 1) {
  const ent = entwickleNichtGefuehrteSpieler(gs);
  const fin = finalizeSeasonEndProgressionLeagueEconomy({ gameState: ent.gameState, seasonId: gs.season.id, progressedPlayerIds: ent.ids, disciplineBaselinesBefore: ent.vorher });
  gs = schattenSaisonende(fin);
  zeile(`Jahr ${i + 1}`);
  const nr = Number(gs.season.id.match(/(\d+)$/)?.[1] ?? 1) + 1;
  gs = stempeln({ ...gs, season: { ...gs.season, id: `season-${nr}` } as GameState["season"] });
}
