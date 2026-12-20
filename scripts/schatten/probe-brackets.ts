/**
 * Messung der freien Spieler (Pool) nach Anlegen der Schatten-Welt BEIM SPIELSTART und nach jedem Jahresabschluss (20.12.2026).
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-brackets.ts [saisons=1] [bremse=neu|alt]
 * Rechnet am Speicher, schreibt nichts. Zeigt Freie insgesamt, je Marktwert-Klasse, die guten Freien (MW 40+) und den Kader-Schnitt je Kontinent.
 * Der Abbild-Stand ist mitten in Saison 1; fuer die Probe werden gebuchte Spieltage und Draft ausgeblendet (so als begaenne das Spiel jetzt).
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { finalizeSeasonEndProgressionLeagueEconomy } from "@/lib/progression/season-end-xp-apply-service";
import { SCHATTEN_STAMM, entwickleNichtGefuehrteSpieler, legeSchattenWeltBeiStart, schattenSaisonende, schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { einnahmenVon, gehaltZiel } from "@/lib/schatten/schatten-kern";
import type { GameState } from "@/lib/data/olyDataTypes";

const saisons = Number(process.argv[2] ?? 1);
const bremse = (process.argv[3] ?? "neu") as "alt" | "neu";
const p = createPersistenceService();
const liste = p.listSaves();
let best = liste[0]!.saveId;
let bt = 0;
for (const s of liste) {
  const gs = p.getSaveById(s.saveId)!.gameState;
  const n = new Set(gs.rosters.map((r) => r.teamId)).size;
  if (n > bt) { bt = n; best = s.saveId; }
}
let gs: GameState = p.getSaveById(best)!.gameState;

function stempeln(g: GameState): GameState {
  const ab = { seasonId: g.season.id, wechsel: [{ ab: null, format: "neu" as const }] };
  const bre = { seasonId: g.season.id, wechsel: [{ ab: null, format: bremse }] };
  return {
    ...g,
    scenarioMeta: { ...(g.scenarioMeta as object), gameMode: "battle" } as GameState["scenarioMeta"],
    seasonState: { ...g.seasonState, schattenWelt: ab, schattenBremse: bre, schattenHandschrift: ab, auslandsAngebote: ab, geldKreislauf: ab } as GameState["seasonState"],
  };
}
gs = stempeln({ ...gs, schattenWelt: undefined, seasonState: { ...gs.seasonState, matchdayResults: [], ligaDraft: undefined } });

const BRACKETS: Array<[number, number]> = [[0, 10], [10, 20], [20, 30], [30, 40], [40, 50], [50, 60], [60, 70], [70, 1e9]];
function tabelle(titel: string): void {
  const ros = new Set(gs.rosters.map((r) => r.playerId));
  const sch = schattenSpielerIds(gs);
  const frei = gs.players.filter((x) => !ros.has(x.id) && !sch.has(x.id));
  console.log(`\n== ${titel}: frei ${frei.length} von ${gs.players.length} (${((100 * frei.length) / gs.players.length).toFixed(1)} %), gute Freie (MW 40+): ${frei.filter((x) => x.marketValue >= 40).length}`);
  console.log("MW-Klasse | gesamt | bei uns | Ausland | frei | frei %");
  for (const [a, b] of BRACKETS) {
    const ps = gs.players.filter((x) => x.marketValue >= a && x.marketValue < b);
    const uns = ps.filter((x) => ros.has(x.id)).length;
    const aus = ps.filter((x) => sch.has(x.id)).length;
    const f = ps.length - uns - aus;
    console.log(`${String(a).padStart(3)}-${b > 1e8 ? "+  " : String(b).padEnd(3)}  | ${String(ps.length).padStart(5)}  | ${String(uns).padStart(5)}   | ${String(aus).padStart(5)}   | ${String(f).padStart(4)} | ${ps.length ? ((100 * f) / ps.length).toFixed(0) : 0} %`);
  }
  const welt = gs.schattenWelt;
  if (welt) {
    const k = ["AUR", "SOL", "BRU", "VES"].map((c) => {
      const ts = welt.teams.filter((t) => t.k === c);
      const kasse = ts.reduce((a, t) => a + t.kasse, 0) / ts.length;
      return `${c} Kader ${(ts.reduce((a, t) => a + t.spieler.length, 0) / ts.length).toFixed(1)} (${Math.min(...ts.map((t) => t.spieler.length))}-${Math.max(...ts.map((t) => t.spieler.length))}) Kasse Ø ${kasse.toFixed(0)} Minus ${ts.filter((t) => t.kasse < 0).length}`;
    });
    console.log(k.join(" | "));
  }
}
function jahr(): void {
  const ent = entwickleNichtGefuehrteSpieler(gs);
  const fin = finalizeSeasonEndProgressionLeagueEconomy({ gameState: ent.gameState, seasonId: gs.season.id, progressedPlayerIds: ent.ids, disciplineBaselinesBefore: ent.vorher });
  gs = schattenSaisonende(fin);
}
tabelle("Vorher, ohne Welt");
gs = legeSchattenWeltBeiStart(gs);
tabelle(`Start der Welt (Bremse ${bremse})`);
for (let i = 0; i < saisons; i += 1) {
  jahr();
  tabelle(`Nach Jahresabschluss ${i + 1}`);
  const nr = Number(gs.season.id.match(/(\d+)$/)?.[1] ?? 1) + 1;
  gs = stempeln({ ...gs, season: { ...gs.season, id: `season-${nr}` } as GameState["season"] });
}

// Diagnose: warum bleibt ein guter Freier frei? Groesster freier Gehaltsspielraum (0,9 x Einnahmen minus Gehaltssumme) gegen sein Gehalt.
if (process.env.PROBE_DIAGNOSE) {
  const ros = new Set(gs.rosters.map((r) => r.playerId));
  const sch = schattenSpielerIds(gs);
  const gut = gs.players.filter((x) => !ros.has(x.id) && !sch.has(x.id) && x.marketValue >= 40);
  const spiel = new Map(gs.players.map((x) => [x.id, x.marketValue] as const));
  for (const g of gut.slice(0, 12)) {
    let bestSlack = -1e9; let bestK = "";
    let ersteSchwach = 1e9;
    for (const t of gs.schattenWelt!.teams) {
      const st = SCHATTEN_STAMM.find((x) => x.id === t.id)!;
      const slack = 0.9 * einnahmenVon(st, 1) - t.spieler.reduce((a, v) => a + v.g, 0) - gehaltZiel(g.marketValue, t.k);
      const schwach = Math.min(...t.spieler.map((v) => spiel.get(v.p) ?? 0));
      if (slack > bestSlack) { bestSlack = slack; bestK = `${t.id} n=${t.spieler.length} kasse=${t.kasse.toFixed(0)}`; }
      ersteSchwach = Math.min(ersteSchwach, schwach);
    }
    console.log(`frei MW ${g.marketValue.toFixed(0)}: Gehalt AUR ${gehaltZiel(g.marketValue, "AUR").toFixed(1)}, bester Spielraum ${bestSlack.toFixed(1)} bei ${bestK}`);
  }
}
