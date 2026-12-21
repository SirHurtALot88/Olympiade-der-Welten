/* eslint-disable no-console */
/**
 * MESSUNG (21.12., Stempel `geldGebiet`): Auslandswelt nach dem ECHTEN Startdraft je Gebiet: Kader je Liga (Ø, Klubs unter 12), Ø Gehalt je Spieler, freier Pool, Staerke-Verhaeltnis zu unserer oberen Haelfte.
 *
 * Zwei Schritte, damit man die Start-Hoehen in Sekunden eichen kann:
 *   1. OLY_GELD_DB=/tmp/geld-draft.sqlite npx tsx scripts/schatten/messe-geld-gebiet.ts --draft
 *      legt ueber den echten Anlegeweg ein Battle-Spiel mit 32 KI-Teams an, laesst den Startdraft laufen (rund 3,5 Minuten) und druckt die Tabelle. Der Schalter OLY_GELD_GEBIET (alt|neu) gilt fuer die Welt, die dabei entsteht.
 *   2. OLY_GELD_DB=/tmp/geld-draft.sqlite npx tsx scripts/schatten/messe-geld-gebiet.ts --welt=alt|neu [--start=AUR:1.2,SOL:1.1,BRU:0.9,VES:0.9] [--tv=3.3,2,0.55,0.3]
 *      nimmt den Spielstand NACH dem Draft, wirft die Welt weg und legt sie mit dem gewaehlten Stempel neu an (gleicher Draft). `--start` ueberschreibt `LOHN_GEBIET.start`, `--tv` die TV-Vielfachen
 *      (AUR,SOL,BRU,VES) fuer diesen Lauf. Olympiade (OLY) in `--start` aendert den Draft selbst und braucht einen neuen Schritt 1.
 * Wegwerf-Datenbank, nichts geht an einen echten Spielstand.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
const args = process.argv.slice(2);
const opt = (name: string): string | undefined => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
process.env.OLY_APP_SQLITE_PATH = process.env.OLY_GELD_DB ?? `/tmp/geld-gebiet-${Date.now()}.sqlite`;

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const { schattenSpielerIds, legeSchattenWeltBeiStart } = await import("@/lib/schatten/schatten-spielstand");
  const { LOHN_GEBIET } = await import("@/lib/contracts/gehaltskurve");
  const { AUSLAND_TV_GEBIET } = await import("@/lib/schatten/schatten-parameter");
  // Start-Hoehen VOR dem Draft setzen: die Olympiade (OLY) bestimmt schon den Draft unserer Teams.
  const start = opt("start");
  if (start) for (const [g, v] of start.split(",").map((x) => x.split(":"))) (LOHN_GEBIET.start as Record<string, number>)[g!] = Number(v);
  const persistence = createPersistenceService();
  let saveId: string;
  if (args.includes("--draft")) {
    const { kickoffLeagueSetupDraft } = await import("@/lib/game/league-setup-draft-service");
    const { applyNewGameSetup, previewNewGameSetup } = await import("@/lib/game/new-game-setup-service");
    const input = { presetId: "solo_1", gameMode: "battle", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Draftmessung" } as never;
    const vorschau = previewNewGameSetup(input);
    const angelegt = applyNewGameSetup({ ...(input as object), confirmToken: vorschau.confirmToken } as never, persistence);
    saveId = angelegt.save.saveId;
    kickoffLeagueSetupDraft({ persistence, saveId, seasonId: angelegt.preview.seasonSetup.seasonId, excludeTeamIds: [], logPrefix: "[mess]" });
    for (let i = 0; i < 900; i += 1) {
      const st = persistence.getSaveById(saveId)?.gameState.seasonState.leagueSetupStatus ?? null;
      if (st === "ready" || st === "failed") {
        console.log("Draft", st, "nach", i, "s");
        break;
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  } else {
    saveId = persistence.listSaves().find((s) => s.name === "Draftmessung")!.saveId;
  }
  let gs = persistence.getSaveById(saveId)!.gameState;
  const welt = opt("welt");
  const tv = opt("tv");
  if (tv) {
    const [a, b, c, d] = tv.split(",").map(Number);
    Object.assign(AUSLAND_TV_GEBIET, { AUR: a, SOL: b, BRU: c, VES: d });
  }
  if (welt) {
    const stempel = { seasonId: gs.season.id, wechsel: [{ ab: null, format: welt }], ursprung: "neu" };
    gs = { ...gs, schattenWelt: undefined, seasonState: { ...gs.seasonState, geldGebiet: stempel } as never };
    gs = legeSchattenWeltBeiStart(gs);
    if (!gs.schattenWelt) throw new Error("keine Welt angelegt");
  }
  const ss = gs.seasonState as unknown as Record<string, unknown>;
  console.log("Stempel geldGebiet:", JSON.stringify(ss.geldGebiet ?? null), "| lohnGebiet:", JSON.stringify(ss.lohnGebiet ?? null), "| auslandGeld:", JSON.stringify(ss.auslandGeld ?? null));
  console.log("LOHN_GEBIET.start:", JSON.stringify(LOHN_GEBIET.start), "| TV:", JSON.stringify(AUSLAND_TV_GEBIET));
  const sw = gs.schattenWelt!;
  const mw = new Map(gs.players.map((p) => [p.id, p.marketValue ?? 0] as const));
  const top6 = (ids: string[]) => ids.map((i) => mw.get(i) ?? 0).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0);
  const mittel = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const jeTeam = new Map<string, string[]>();
  for (const r of gs.rosters) jeTeam.set(r.teamId, [...(jeTeam.get(r.teamId) ?? []), r.playerId]);
  const unsere = [...jeTeam.entries()].map(([teamId, ids]) => ({ teamId, t: top6(ids), n: ids.length }));
  const sortiert = [...unsere].sort((a, b) => b.t - a.t);
  const obereHaelfte = mittel(sortiert.slice(0, Math.ceil(sortiert.length / 2)).map((u) => u.t));
  const unsereL1 = unsere.filter((u) => getLeagueOf(gs, u.teamId) === "liga1");
  const unsereL2 = unsere.filter((u) => getLeagueOf(gs, u.teamId) === "liga2");
  const unter12 = (l: number[]) => l.filter((x) => x < 12).length;
  const f = (x: number, n = 1) => x.toFixed(n);
  console.log(`\n| Gebiet | Kader L1 | unter 12 | Kader L2 | unter 12 | Ø Gehalt | Stärke L1 (zu unserer oberen Hälfte ${f(obereHaelfte, 0)}) | Stärke L2 | Kasse Ø |`);
  console.log("|---|---|---|---|---|---|---|---|---|");
  console.log(`| Olympiade | ${f(mittel(unsereL1.map((u) => u.n)))} | ${unter12(unsereL1.map((u) => u.n))}/${unsereL1.length} | ${f(mittel(unsereL2.map((u) => u.n)))} | ${unter12(unsereL2.map((u) => u.n))}/${unsereL2.length} | - | ${f(mittel(unsereL1.map((u) => u.t)) / obereHaelfte, 2)} | ${f(mittel(unsereL2.map((u) => u.t)) / obereHaelfte, 2)} | - |`);
  for (const k of ["AUR", "SOL", "BRU", "VES"] as const) {
    const t1 = sw.teams.filter((t) => t.k === k && t.liga === 1);
    const t2 = sw.teams.filter((t) => t.k === k && t.liga === 2);
    const g = sw.teams.filter((t) => t.k === k).flatMap((t) => t.spieler.map((v) => v.g));
    const n1 = t1.map((t) => t.spieler.length);
    const n2 = t2.map((t) => t.spieler.length);
    console.log(`| ${k} | ${f(mittel(n1))} | ${unter12(n1)}/${n1.length} | ${f(mittel(n2))} | ${unter12(n2)}/${n2.length} | ${f(mittel(g), 2)} | ${f(mittel(t1.map((t) => top6(t.spieler.map((v) => v.p)))) / obereHaelfte, 2)} | ${f(mittel(t2.map((t) => top6(t.spieler.map((v) => v.p)))) / obereHaelfte, 2)} | ${f(mittel(sw.teams.filter((t) => t.k === k).map((t) => t.kasse)), 0)} |`);
  }
  const ros = new Set(gs.rosters.map((r) => r.playerId));
  const belegt = schattenSpielerIds(gs);
  console.log("\nFreier Pool (Spieler ohne Klub):", gs.players.filter((p) => !ros.has(p.id) && !belegt.has(p.id)).length);
  console.log("Buch lohnNiveau:", JSON.stringify(gs.seasonState.lohnNiveau ?? null));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
