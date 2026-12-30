/* eslint-disable no-console */
/**
 * MESSUNG RESTGELD (30.12., Stempel `draftRestgeld`, `docs/regeln/draft-geld.md`): ein Startdraft, bei dem sechs Teams (drei je Liga) von Menschen
 * gefuehrt und vom GM gedraftet werden. Druckt je Menschen-Team Kader, Ausgaben, freies Transferbudget und Staerke, dazu die KI-Klubs im Schnitt.
 * Wegwerf-Datenbank, nichts geht an einen echten Spielstand. Rund 4 Minuten je Lauf.
 *
 * Aufruf: npx tsx scripts/miss-draft-restgeld.ts <saat>          (Regel an)
 *         OLY_DRAFT_RESTGELD=alt npx tsx scripts/miss-draft-restgeld.ts <saat>
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_APP_SQLITE_PATH = `/tmp/miss-draft-restgeld-${Date.now()}-${process.pid}.sqlite`;

async function main() {
  const { applyNewGameSetup, previewNewGameSetup } = await import("@/lib/game/new-game-setup-service");
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { starteLigaDraft, laufeKiZuege } = await import("@/lib/draft/liga-draft-dienst");
  const { kaufRahmen } = await import("@/lib/finance/vorstand-budgetfreigabe");
  const { getLeagueOf } = await import("@/lib/season/league-split");

  const saat = process.argv[2] ?? "a";
  const persistence = createPersistenceService();
  const input = { presetId: "solo_1", gameMode: "battle", chrisTeamIds: ["M-M"], sandbox: true, saveName: "Restgeldmessung" } as never;
  const vorschau = previewNewGameSetup(input);
  const angelegt = applyNewGameSetup({ ...(input as object), confirmToken: vorschau.confirmToken } as never, persistence);
  const saveId = angelegt.save.saveId;

  const start = persistence.getSaveById(saveId)!;
  const ids = start.gameState.teams.map((t) => t.teamId);
  const menschen = ["M-M", ...(["liga1", "liga2"] as const).flatMap((liga) => ids.filter((id) => id !== "M-M" && getLeagueOf(start.gameState, id) === liga).slice(0, liga === getLeagueOf(start.gameState, "M-M") ? 2 : 3))];
  const settings = { ...(start.gameState.seasonState.teamControlSettings ?? {}) } as Record<string, Record<string, unknown>>;
  for (const id of menschen) settings[id] = { ...(settings[id] ?? {}), teamId: id, controlMode: "manual", ownerId: "user_local" };
  persistence.saveSingleplayerState(saveId, { ...start.gameState, seasonState: { ...start.gameState.seasonState, teamControlSettings: settings as never } });

  starteLigaDraft({ persistence, saveId, seed: `restgeld-${saat}` });
  const { setzeMenschAutoPick } = await import("@/lib/draft/liga-draft-dienst");
  const { baueLigaDraftAnsicht } = await import("@/lib/draft/liga-draft-ansicht");
  // Die Zahl, die im Draft steht („Transfer frei“): darf sich durch das Einschalten nicht aendern.
  const freiAlle = () => menschen.map((id) => `${id} ${baueLigaDraftAnsicht({ gameState: persistence.getSaveById(saveId)!.gameState, saveId, betrachterTeamId: id } as never)?.mein?.transferFrei}`).join(", ");
  console.log(`  Transfer frei vor Auto-Draft: ${freiAlle()}`);
  const { autoDraftPlanFuer: planVorher } = await import("@/lib/draft/liga-draft-ki");
  const basisJe = new Map(menschen.map((id) => {
    const g = persistence.getSaveById(saveId)!.gameState;
    const p = planVorher(g, g.seasonState.ligaDraft!, id);
    return [id, p ? p.planKasse + p.rest : 0] as const;
  }));
  for (const teamId of menschen) setzeMenschAutoPick({ persistence, saveId, teamId, an: true } as never);
  console.log(`  Transfer frei nach Einschalten: ${freiAlle()}`);
  for (let i = 0; i < 2000; i += 1) {
    const stand = persistence.getSaveById(saveId)!.gameState.seasonState.ligaDraft;
    if (!stand || stand.status !== "laeuft") break;
    const vorher = stand.verlauf.length;
    laufeKiZuege({ persistence, saveId, maxPicks: 40 });
    if ((persistence.getSaveById(saveId)!.gameState.seasonState.ligaDraft?.verlauf.length ?? 0) === vorher) break;
  }
  const gs = persistence.getSaveById(saveId)!.gameState;
  const draft = gs.seasonState.ligaDraft!;
  console.log(`saat ${saat} | Status ${draft.status} | Regel ${process.env.OLY_DRAFT_RESTGELD ?? "neu"}`);
  const spieler = new Map(gs.players.map((p) => [p.id, p]));
  const { autoDraftPlanFuer } = await import("@/lib/draft/liga-draft-ki");
  const { lesBudgetVereinbarung } = await import("@/lib/finance/vorstand-budget-gespraech");
  for (const id of menschen) console.log(`  Budget ${id}: unterschrieben ${lesBudgetVereinbarung(gs, id)?.transferTopf ?? "-"} | Plan ${JSON.stringify(autoDraftPlanFuer(gs, draft, id))} | Mindestkader ${draft.regeln.minKader}`);
  const zeile = (teamId: string) => {
    const kader = gs.rosters.filter((r) => r.teamId === teamId);
    const mw = kader.map((r) => spieler.get(r.playerId)?.marketValue ?? 0);
    const beste6 = [...mw].sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0) / 6;
    const rahmen = kaufRahmen(gs, teamId);
    const cash = gs.teams.find((t) => t.teamId === teamId)!.cash ?? 0;
    const startKasse = draft.teams[teamId]!.startKasse;
    return { kader: kader.length, aus: startKasse - cash, startKasse, cash, frei: Number.isFinite(rahmen.abloeseFrei) ? rahmen.abloeseFrei : cash, mw: mw.reduce((a, b) => a + b, 0), beste6 };
  };
  for (const id of menschen) {
    const z = zeile(id);
    console.log(`  Mensch ${id} ${getLeagueOf(gs, id)} | Kader ${z.kader} | ausgegeben ${z.aus.toFixed(1)} von Kasse ${z.startKasse.toFixed(0)} | Kasse ${z.cash.toFixed(1)} | Transfer frei ${z.frei.toFixed(1)} | Budget ${(basisJe.get(id) ?? 0).toFixed(0)}, davon frei ${basisJe.get(id) ? (((basisJe.get(id)! - z.aus) / basisJe.get(id)!) * 100).toFixed(0) : "?"} % | MW Kader ${z.mw.toFixed(0)} | beste 6 Ø ${z.beste6.toFixed(1)}`);
  }
  const ki = ids.filter((id) => !menschen.includes(id)).map(zeile);
  const schnitt = (f: (z: (typeof ki)[number]) => number) => (ki.reduce((s, z) => s + f(z), 0) / ki.length).toFixed(1);
  console.log(`  KI (${ki.length}) | Kader Ø ${schnitt((z) => z.kader)} | Kasse Ø ${schnitt((z) => z.cash)} | Transfer frei Ø ${schnitt((z) => z.frei)} | frei unter 1 C: ${ki.filter((z) => z.frei < 1).length} | Kasse unter 5 % der Startkasse: ${ki.filter((z) => z.cash < 0.05 * z.startKasse).length}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
