/* eslint-disable no-console */
/**
 * MESSUNG (21.12.): Marktwert-Verteilung nach dem Startdraft je Land und Liga (Stempel `auslandReichtum`).
 *
 * Zwei Schritte, damit man am Stempel in Sekunden drehen kann:
 *   1. OLY_REICHTUM_DB=/tmp/startdraft.sqlite npx tsx scripts/schatten/messe-startdraft-mw.ts --draft
 *      legt ueber den echten Anlegeweg ein Battle-Spiel mit 32 KI-Teams an, laesst den Startdraft laufen (rund 3,5 Minuten) und druckt die Tabelle.
 *      Der Schalter OLY_AUSLAND_REICHTUM (alt|neu) gilt fuer die Welt, die dabei entsteht.
 *   2. OLY_REICHTUM_DB=/tmp/startdraft.sqlite npx tsx scripts/schatten/messe-startdraft-mw.ts --welt=alt|neu [--exponent=8 --form=2 ...]
 *      nimmt den Spielstand NACH dem Draft, wirft die Welt weg und legt sie mit dem gewaehlten Stempel neu an (gleicher Draft, nur die Erstverteilung der Welt aendert sich).
 * Ausgabe: Spieler je Marktwert-Stufe (10 breit, ab 100 zusammen) je Gruppe (Olympiade L1/L2, Kontinent L1/L2, freier Pool), Top-3, Staerke-Verhaeltnis (Top-6-Marktwert Liga 1 zu unserer Liga 1).
 * Wegwerf-Datenbank, nichts geht an einen echten Spielstand.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
const args = process.argv.slice(2);
const opt = (name: string): string | undefined => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
process.env.OLY_APP_SQLITE_PATH = process.env.OLY_REICHTUM_DB ?? `/tmp/startdraft-mw-${Date.now()}.sqlite`;

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const { schattenSpielerIds, legeSchattenWeltBeiStart } = await import("@/lib/schatten/schatten-spielstand");
  const parameter = await import("@/lib/schatten/schatten-parameter");
  const { staerkeVon } = await import("@/lib/marktwert/marktwert-spielstand");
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
  const stempel = (format: string) => ({ seasonId: gs.season.id, wechsel: [{ ab: null, format }], ursprung: "neu" });
  const welt = opt("welt");
  if (welt) {
    for (const [k, v] of Object.entries(opt("param") ? Object.fromEntries((opt("param") ?? "").split(",").map((x) => x.split(":")).map(([a, b]) => [a, Number(b)])) : {})) {
      (parameter.REICHTUM as Record<string, number>)[k] = v;
    }
    gs = { ...gs, schattenWelt: undefined, seasonState: { ...gs.seasonState, auslandReichtum: stempel(welt) } as never };
    gs = legeSchattenWeltBeiStart(gs);
    if (!gs.schattenWelt) throw new Error("keine Welt angelegt");
  }
  console.log("Stempel auslandReichtum:", JSON.stringify((gs.seasonState as unknown as Record<string, unknown>).auslandReichtum ?? null), "| REICHTUM", JSON.stringify(parameter.REICHTUM));
  const mw = new Map(gs.players.map((p) => [p.id, p.marketValue ?? 0] as const));
  const staerke = new Map(gs.players.map((p) => [p.id, staerkeVon(p) ?? 0] as const));
  const gruppen = new Map<string, string[]>();
  const add = (g: string, id: string) => gruppen.set(g, [...(gruppen.get(g) ?? []), id]);
  const jeTeam = new Map<string, string[]>();
  for (const r of gs.rosters) {
    jeTeam.set(r.teamId, [...(jeTeam.get(r.teamId) ?? []), r.playerId]);
    add(`Olympiade ${getLeagueOf(gs, r.teamId) === "liga1" ? "L1" : "L2"}`, r.playerId);
  }
  const sch = gs.schattenWelt!;
  const kontinente = ["AUR", "SOL", "BRU", "VES"] as const;
  const teamsJe = new Map<string, string[][]>();
  for (const t of sch.teams) {
    add(`${t.k} L${t.liga}`, "");
    gruppen.set(`${t.k} L${t.liga}`, [...(gruppen.get(`${t.k} L${t.liga}`) ?? []).filter(Boolean), ...t.spieler.map((v) => v.p)]);
    teamsJe.set(`${t.k} L${t.liga}`, [...(teamsJe.get(`${t.k} L${t.liga}`) ?? []), t.spieler.map((v) => v.p)]);
  }
  const ros = new Set(gs.rosters.map((r) => r.playerId));
  const belegt = schattenSpielerIds(gs);
  for (const p of gs.players) if (!ros.has(p.id) && !belegt.has(p.id)) add("Freier Pool", p.id);
  const stufen = ["0-10", "10-20", "20-30", "30-40", "40-50", "50-60", "60-70", "70-80", "80-90", "90-100", "100+"];
  const reihenfolge = ["Olympiade L1", "Olympiade L2", ...kontinente.flatMap((k) => [`${k} L1`, `${k} L2`]), "Freier Pool"];
  const zeile = (name: string, ids: string[]) => {
    const m = ids.map((i) => mw.get(i) ?? 0).sort((a, b) => b - a);
    const bin = stufen.map((_, s) => m.filter((v) => (s === 10 ? v >= 100 : v >= s * 10 && v < (s + 1) * 10)).length);
    const st = ids.map((i) => staerke.get(i) ?? 0);
    return `| ${name} | ${ids.length} | ${bin.join(" | ")} | ${(m.reduce((a, b) => a + b, 0) / Math.max(1, m.length)).toFixed(1)} | ${m.slice(0, 3).map((v) => v.toFixed(0)).join(", ")} | ${m.filter((v) => v >= 70).length} | ${(st.reduce((a, b) => a + b, 0) / Math.max(1, st.length)).toFixed(1)} |`;
  };
  console.log(`\n| Gruppe | n | ${stufen.join(" | ")} | Ø MW | Top-3 MW | ab 70 | Ø Stärke |`);
  console.log(`|---|---|${stufen.map(() => "---").join("|")}|---|---|---|---|`);
  for (const g of reihenfolge) console.log(zeile(g, gruppen.get(g) ?? []));
  const alle = gs.players.map((p) => p.id);
  console.log(zeile("**Welt**", alle));
  const top6 = (ids: string[]) => ids.map((i) => mw.get(i) ?? 0).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0);
  const mittel = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const unsere = [...jeTeam.entries()].map(([teamId, ids]) => ({ teamId, t: top6(ids) }));
  const unsereL1 = mittel(unsere.filter((u) => getLeagueOf(gs, u.teamId) === "liga1").map((u) => u.t));
  const unsereAlle = mittel(unsere.map((u) => u.t));
  console.log(`\nStärke-Verhältnis (Top-6-Marktwert Ø je Klub zu unserer Liga 1 = ${unsereL1.toFixed(0)}; unsere Teams alle Ø ${unsereAlle.toFixed(0)}):`);
  for (const k of kontinente) {
    const l1 = (teamsJe.get(`${k} L1`) ?? []).map(top6);
    const l2 = (teamsJe.get(`${k} L2`) ?? []).map(top6);
    const kader = [...(teamsJe.get(`${k} L1`) ?? []), ...(teamsJe.get(`${k} L2`) ?? [])].map((x) => x.length);
    console.log(`  ${k}: Liga 1 ${(mittel(l1) / unsereL1).toFixed(2)} (Top-6 Ø ${mittel(l1).toFixed(0)}), Liga 2 ${(mittel(l2) / unsereL1).toFixed(2)} (Ø ${mittel(l2).toFixed(0)}), Kader Ø ${mittel(kader).toFixed(1)} (min ${Math.min(...kader)}), Kasse Ø ${mittel(sch.teams.filter((t) => t.k === k).map((t) => t.kasse)).toFixed(0)}`);
  }
  const top = [...alle].sort((a, b) => (mw.get(b) ?? 0) - (mw.get(a) ?? 0));
  const ort = new Map<string, string>();
  for (const id of ros) ort.set(id, "OLY");
  for (const t of sch.teams) for (const v of t.spieler) ort.set(v.p, t.k);
  const anteil = (n: number) => ["OLY", ...kontinente, "frei"].map((o) => `${o} ${top.slice(0, n).filter((x) => (ort.get(x) ?? "frei") === o).length}`).join("  ");
  console.log(`Top 50 nach Land: ${anteil(50)}\nTop 100 nach Land: ${anteil(100)}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
