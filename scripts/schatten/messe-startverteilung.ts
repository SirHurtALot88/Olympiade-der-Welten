/**
 * MESSUNG (21.12.): Marktwert-Verteilung der ganzen Welt nach dem ECHTEN Startdraft, je Land und Liga, in Stufen von 10 (ganz rechts 100 und mehr).
 * Dazu die Staerke-Verhaeltnisse der Auslandsligen zu uns (Chris 21.12.: Aurelien 1,6 / Solmara 1,3 / Olympiade 1,0 / Brumeval 0,85 / Vesperia 0,65, je +-0,1).
 *
 * Ein Lauf = EIN Startdraft (rund 3,5 Minuten, `kickoffLeagueSetupDraft`, Battle, 32 KI-Teams, Wegwerf-Datenbank). Danach wird die Welt mit jeder verlangten Variante
 * des Stempels `auslandVerteilung` (alt = bisherige Erstverteilung, neu = nach Reichtum) aus DEMSELBEN Stand neu angelegt: Vorher und Nachher stehen im selben Lauf.
 *
 * Aufruf:
 *   npx tsx scripts/schatten/messe-startverteilung.ts [--var=alt,neu] [--speichere=/tmp/startdraft.json]
 *   npx tsx scripts/schatten/messe-startverteilung.ts --lade=/tmp/startdraft.json [--var=alt,neu]   (ohne neuen Draft, Sekunden)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
const args = process.argv.slice(2);
const opt = (name: string, vorgabe: string): string => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? vorgabe;
const lade = opt("lade", "");
const speichere = opt("speichere", "");
const varianten = opt("var", "alt,neu").split(",");
// Eichung: --z=liga2:0.55,ruf:0.2,breiteStark:0.2,breiteSchwach:0.5,AUR:1.6,SOL:1.3,BRU:0.85,VES:0.65 (ueberschreibt die Zahlen aus schatten-parameter.ts nur fuer diesen Lauf)
const eichung = opt("z", "");
if (!lade) process.env.OLY_APP_SQLITE_PATH = `/tmp/miss-startverteilung-${Date.now()}-${process.pid}.sqlite`;

import type { GameState } from "@/lib/data/olyDataTypes";

const STUFEN = ["0-10", "10-20", "20-30", "30-40", "40-50", "50-60", "60-70", "70-80", "80-90", "90-100", "100+"];

async function holeStartdraft(): Promise<GameState> {
  if (lade && existsSync(lade)) return JSON.parse(readFileSync(lade, "utf8")) as GameState;
  const { kickoffLeagueSetupDraft } = await import("@/lib/game/league-setup-draft-service");
  const { applyNewGameSetup, previewNewGameSetup } = await import("@/lib/game/new-game-setup-service");
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const persistence = createPersistenceService();
  const input = { presetId: "solo_1", gameMode: "battle", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Startverteilung" } as never;
  const vorschau = previewNewGameSetup(input);
  const angelegt = applyNewGameSetup({ ...(input as object), confirmToken: vorschau.confirmToken } as never, persistence);
  const saveId = angelegt.save.saveId;
  kickoffLeagueSetupDraft({ persistence, saveId, seasonId: angelegt.preview.seasonSetup.seasonId, excludeTeamIds: [], logPrefix: "[mess]" });
  for (let i = 0; i < 900; i += 1) {
    const st = persistence.getSaveById(saveId)?.gameState.seasonState.leagueSetupStatus ?? null;
    if (st === "ready" || st === "failed") {
      console.log("Draft", st, "nach", i, "s");
      break;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  const gs = persistence.getSaveById(saveId)!.gameState;
  if (speichere) writeFileSync(speichere, JSON.stringify(gs));
  return gs;
}

const mittel = (a: number[]): number => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const top6 = (mws: number[]): number => [...mws].sort((a, b) => b - a).slice(0, 6).reduce((x, y) => x + y, 0);

async function bericht(gsStart: GameState, variante: string): Promise<void> {
  const { REICHTUM_GEBIET, REICHTUM_ZAHLEN } = await import("@/lib/schatten/schatten-parameter");
  for (const teil of eichung.split(",").filter(Boolean)) {
    const [k, v] = teil.split(":");
    if (k! in REICHTUM_GEBIET) (REICHTUM_GEBIET as Record<string, number>)[k!] = Number(v);
    else (REICHTUM_ZAHLEN as Record<string, number>)[k!] = Number(v);
  }
  const { legeSchattenWeltBeiStart, SCHATTEN_STAMM } = await import("@/lib/schatten/schatten-spielstand");
  const { marktwertFuer } = await import("@/lib/marktwert/marktwert-spielstand");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const ss = gsStart.seasonState as unknown as Record<string, unknown>;
  const gs0 = { ...gsStart, schattenWelt: undefined, seasonState: { ...ss, auslandVerteilung: { seasonId: gsStart.season.id, wechsel: [{ ab: null, format: variante }] } } } as unknown as GameState;
  const gs = legeSchattenWeltBeiStart(gs0);
  if (!gs.schattenWelt) throw new Error("keine Welt");
  const welt = gs.schattenWelt;
  const mwAnzeige = new Map(gs.players.map((p) => [p.id, marktwertFuer(gs, p)] as const));
  const mwLeistung = new Map(gs.players.map((p) => [p.id, p.marketValue] as const));
  const staerke = new Map(gs.players.map((p) => [p.id, Math.max(0, ...Object.values((p.currentDisciplineValues ?? {}) as Record<string, number>).filter((v) => typeof v === "number"))] as const));
  const gruppe = new Map<string, string>();
  const liste = new Map<string, string[]>();
  const add = (g: string, id: string) => {
    gruppe.set(id, g);
    liste.set(g, [...(liste.get(g) ?? []), id]);
  };
  const ros = new Map<string, string[]>();
  for (const r of gs.rosters) ros.set(r.teamId, [...(ros.get(r.teamId) ?? []), r.playerId]);
  for (const [teamId, ids] of ros) for (const id of ids) add(`Olympiade L${getLeagueOf(gs, teamId) === "liga1" ? 1 : 2}`, id);
  const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
  for (const t of welt.teams) for (const v of t.spieler) add(`${t.k} L${stammVon.get(t.id)?.ligaStufe ?? t.liga}`, v.p);
  for (const p of gs.players) if (!gruppe.has(p.id)) add("Freier Pool", p.id);
  const reihenfolge = ["Olympiade L1", "Olympiade L2", ...["AUR", "SOL", "BRU", "VES"].flatMap((k) => [`${k} L1`, `${k} L2`]), "Freier Pool"];

  console.log(`\n## Variante ${variante}: Spieler je Marktwert-Stufe (angezeigter Marktwert, ${gs.players.length} Spieler)\n`);
  console.log(`| Gruppe | n | ${STUFEN.join(" | ")} | Ø MW | Top-3 MW |`);
  console.log(`|---|---|${STUFEN.map(() => "---").join("|")}|---|---|`);
  const zeile = (name: string, ids: string[]) => {
    const mws = ids.map((id) => mwAnzeige.get(id) ?? 0);
    const stufen = STUFEN.map((_, i) => mws.filter((m) => (i === STUFEN.length - 1 ? m >= 100 : m >= i * 10 && m < (i + 1) * 10)).length);
    const top3 = [...mws].sort((a, b) => b - a).slice(0, 3).map((m) => m.toFixed(0)).join(", ");
    console.log(`| ${name} | ${ids.length} | ${stufen.join(" | ")} | ${mittel(mws).toFixed(1)} | ${top3} |`);
  };
  for (const g of reihenfolge) zeile(g, liste.get(g) ?? []);
  zeile("**Welt**", gs.players.map((p) => p.id));

  console.log(`\n## Variante ${variante}: Anteile, Staerke, Verhaeltnis zu uns\n`);
  const unsereTeams = [...ros.values()].filter((ids) => ids.length >= 6);
  const unsere = unsereTeams.map((ids) => top6(ids.map((id) => mwLeistung.get(id) ?? 0))).sort((a, b) => b - a);
  const obere = mittel(unsere.slice(0, Math.ceil(unsere.length / 2)));
  const unsereAnz = unsereTeams.map((ids) => top6(ids.map((id) => mwAnzeige.get(id) ?? 0))).sort((a, b) => b - a);
  const obereAnz = mittel(unsereAnz.slice(0, Math.ceil(unsereAnz.length / 2)));
  console.log(`Unsere Top-6 (Leistungswert) Ø ${mittel(unsere).toFixed(0)}, obere Haelfte ${obere.toFixed(0)}; angezeigt obere Haelfte ${obereAnz.toFixed(0)}.\n`);
  console.log("| Gruppe | Ø Staerke | MW ab 40 | MW ab 50 (Anteil) | MW ab 70 | Median MW | Top-6 L1-Klub Ø (Leistung) | Verhaeltnis zu unserer oberen Haelfte | Verhaeltnis angezeigt |");
  console.log("|---|---|---|---|---|---|---|---|---|");
  for (const g of reihenfolge) {
    const ids = liste.get(g) ?? [];
    if (ids.length === 0) continue;
    const mws = ids.map((id) => mwAnzeige.get(id) ?? 0).sort((a, b) => a - b);
    const teamIds: string[][] = g.startsWith("Olympiade") || g === "Freier Pool" ? [] : welt.teams.filter((t) => `${t.k} L${stammVon.get(t.id)?.ligaStufe ?? t.liga}` === g).map((t) => t.spieler.map((v) => v.p));
    const t6 = teamIds.length ? mittel(teamIds.map((x) => top6(x.map((id) => mwLeistung.get(id) ?? 0)))) : g.startsWith("Olympiade") ? mittel(unsere.slice(0, Math.ceil(unsere.length / 2))) : 0;
    const t6a = teamIds.length ? mittel(teamIds.map((x) => top6(x.map((id) => mwAnzeige.get(id) ?? 0)))) : g.startsWith("Olympiade") ? obereAnz : 0;
    console.log(
      `| ${g} | ${mittel(ids.map((id) => staerke.get(id) ?? 0)).toFixed(1)} | ${mws.filter((m) => m >= 40).length} | ${mws.filter((m) => m >= 50).length} (${((100 * mws.filter((m) => m >= 50).length) / mws.length).toFixed(1)} %) | ${mws.filter((m) => m >= 70).length} | ${mws[Math.floor(mws.length / 2)]!.toFixed(1)} | ${t6 ? t6.toFixed(0) : "–"} | ${t6 && g.endsWith("L1") ? (t6 / obere).toFixed(2) : "–"} | ${t6a && g.endsWith("L1") ? (t6a / obereAnz).toFixed(2) : "–"} |`,
    );
  }
  const ab70 = gs.players.filter((p) => (mwAnzeige.get(p.id) ?? 0) >= 70).map((p) => gruppe.get(p.id));
  console.log(`\nSpieler ab MW 70: ${ab70.length}, davon im Ausland ${ab70.filter((g) => g && !g.startsWith("Olympiade") && g !== "Freier Pool").length}, frei ${ab70.filter((g) => g === "Freier Pool").length}, bei uns ${ab70.filter((g) => g?.startsWith("Olympiade")).length}.`);
  const kader = (k: string) => mittel(welt.teams.filter((t) => t.k === k).map((t) => t.spieler.length));
  console.log(`Kader Ø: AUR ${kader("AUR").toFixed(1)}, SOL ${kader("SOL").toFixed(1)}, BRU ${kader("BRU").toFixed(1)}, VES ${kader("VES").toFixed(1)}; Kasse Ø ${["AUR", "SOL", "BRU", "VES"].map((k) => mittel(welt.teams.filter((t) => t.k === k).map((t) => t.kasse)).toFixed(0)).join(" / ")}; Klubs im Minus ${welt.teams.filter((t) => t.kasse < 0).length}.`);
  const topFrei = gs.players.filter((p) => gruppe.get(p.id) === "Freier Pool").sort((a, b) => (mwAnzeige.get(b.id) ?? 0) - (mwAnzeige.get(a.id) ?? 0)).slice(0, 3).map((p) => (mwAnzeige.get(p.id) ?? 0).toFixed(0));
  console.log(`Beste Freie (MW): ${topFrei.join(", ")}.`);
}

async function main() {
  const gs = await holeStartdraft();
  for (const v of varianten) await bericht(gs, v);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
