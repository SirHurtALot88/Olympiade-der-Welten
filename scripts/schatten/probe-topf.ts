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
    seasonState: { ...g.seasonState, schattenWelt: neu("neu"), schattenBremse: neu("neu"), schattenHandschrift: neu("neu"), auslandsAngebote: neu("neu"), geldKreislauf: neu("neu"), auslandTopf: neu(topf), auslandNiveau: neu("neu") } as GameState["seasonState"],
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

// Staerke: Top-6-Marktwert je Kontinent relativ zum besten eigenen Team (Verlauf der Schattenwelt), Rangfolge AUR > SOL > OLY > BRU > VES.
{
  const v = gs.schattenWelt?.verlauf ?? [];
  const saisonen = [...new Set(v.map((x) => x.saison))].sort((a, b) => a - b);
  for (const s of saisonen) {
    console.log(`Staerke Saison ${s}: ${v.filter((x) => x.saison === s).map((x) => `${x.k} top1 ${x.top1.toFixed(2)} top3 ${x.top3.toFixed(2)} Schnitt ${x.schnitt.toFixed(2)}`).join(" | ")}`);
  }
}

// Absolute Top-6-Marktwerte: Auslandsklubs je Kontinent gegen unsere Teams (Schnitt und bestes).
{
  const mwVon = new Map(gs.players.map((q) => [q.id, q.marketValue] as const));
  const sechs = (l: number[]) => [...l].sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0);
  const eigene = new Map<string, number[]>();
  for (const r of gs.rosters) eigene.set(r.teamId, [...(eigene.get(r.teamId) ?? []), mwVon.get(r.playerId) ?? 0]);
  const e = [...eigene.values()].filter((l) => l.length >= 6).map(sechs).sort((a, b) => b - a);
  const ms = (a: number[]) => (a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)).toFixed(0);
  const teile = ["AUR", "SOL", "BRU", "VES"].map((k) => {
    const t = (gs.schattenWelt?.teams ?? []).filter((x) => x.k === k && x.liga === 1).map((x) => sechs(x.spieler.map((v) => mwVon.get(v.p) ?? 0))).sort((a, b) => b - a);
    return `${k}-1 Schnitt ${ms(t)} bestes ${t[0]?.toFixed(0)}`;
  });
  console.log(`Top6-MW absolut: OLY Schnitt ${ms(e)} (alle ${e.length}) bestes ${e[0]?.toFixed(0)} | ${teile.join(" | ")}`);
}

// Verteilung: Gesamtwert des Kaders und Anteil der besten sechs (Spitzenlastigkeit), eigene Ligen gegen Ausland.
{
  const mwVon = new Map(gs.players.map((q) => [q.id, q.marketValue] as const));
  const sechs = (l: number[]) => [...l].sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0);
  const eigene = new Map<string, number[]>();
  for (const r of gs.rosters) eigene.set(r.teamId, [...(eigene.get(r.teamId) ?? []), mwVon.get(r.playerId) ?? 0]);
  const zeile2 = (n: string, listen: number[][]) => {
    const g = listen.reduce((a, l) => a + l.reduce((x, y) => x + y, 0), 0) / listen.length;
    const s = listen.reduce((a, l) => a + sechs(l), 0) / listen.length;
    console.log(`Verteilung ${n}: Kader-MW gesamt ${g.toFixed(0)} Top6 ${s.toFixed(0)} Anteil ${(s / g).toFixed(2)} (${listen.length} Teams)`);
  };
  const ligaVon = (id: string) => gs.teams.find((t) => t.id === id)?.leagueId ?? gs.teams.find((t) => t.id === id)?.division;
  const l = [...eigene.entries()].filter(([, v]) => v.length >= 6);
  zeile2("OLY alle", l.map(([, v]) => v));
  const sortiert = l.map(([id, v]) => ({ id, v, s: sechs(v) })).sort((a, b) => b.s - a.s);
  zeile2("OLY obere 20 (nach Top6)", sortiert.slice(0, 20).map((x) => x.v));
  void ligaVon;
  for (const k of ["AUR", "SOL", "BRU", "VES"]) {
    for (const lg of [1, 2]) zeile2(`${k}-${lg}`, (gs.schattenWelt?.teams ?? []).filter((x) => x.k === k && x.liga === lg).map((x) => x.spieler.map((v) => mwVon.get(v.p) ?? 0)));
  }
}
{
  const mwVon = new Map(gs.players.map((q) => [q.id, q.marketValue] as const));
  const sal = gs.rosters.reduce((a, r) => a + r.salary, 0);
  const mws = gs.rosters.reduce((a, r) => a + (mwVon.get(r.playerId) ?? 0), 0);
  console.log(`Gehalt je Marktwert (eigene): ${(sal / mws).toFixed(3)} (Gehalt ${sal.toFixed(0)}, MW ${mws.toFixed(0)}, Teams ${new Set(gs.rosters.map((r) => r.teamId)).size})`);
  for (const k of ["AUR", "SOL", "BRU", "VES"]) {
    const ts = (gs.schattenWelt?.teams ?? []).filter((x) => x.k === k);
    const g = ts.reduce((a, x) => a + x.spieler.reduce((b, v) => b + v.g, 0), 0);
    const m = ts.reduce((a, x) => a + x.spieler.reduce((b, v) => b + (mwVon.get(v.p) ?? 0), 0), 0);
    console.log(`Gehalt je Marktwert ${k}: ${(g / m).toFixed(3)}`);
  }
}
