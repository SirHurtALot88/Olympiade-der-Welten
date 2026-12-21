/* eslint-disable no-console */
/**
 * MESSUNG (21.12.): Gehalt nach dem ECHTEN Startdraft gegen die festen Einnahmen (Stempel `draftGehaltRahmen`).
 * Legt ueber den echten Anlegeweg ein Battle-Spiel mit 32 KI-Teams an, laesst `kickoffLeagueSetupDraft` laufen (rund 4 Minuten, der Admin-Runner misst den Draft NICHT)
 * und druckt je Liga: Kader, Ø Marktwert der Spieler, Stars (MW >= 40), Gehaltssumme gegen feste Einnahmen, Teams ueber der Sperre, Restkasse.
 * Wegwerf-Datenbank, nichts geht an einen echten Spielstand.
 *
 * Aufruf: OLY_DRAFT_GEHALT_RAHMEN=alt|neu npx tsx scripts/miss-draft-gehalt.ts
 * (Schalter VOR dem Aufruf setzen; ein Lauf je Variante, Rauschen etwa +-5 Punkte Quote.)
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_APP_SQLITE_PATH = `/tmp/miss-draft-gehalt-${Date.now()}-${process.pid}.sqlite`;

async function main() {
  const { kickoffLeagueSetupDraft } = await import("@/lib/game/league-setup-draft-service");
  const { applyNewGameSetup, previewNewGameSetup } = await import("@/lib/game/new-game-setup-service");
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const { festeEinnahmenFuer, GEHALT_HARTE_SPERRE } = await import("@/lib/finance/gehalt-nach-einnahmen");

  const persistence = createPersistenceService();
  const input = { presetId: "solo_1", gameMode: "battle", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Draftmessung" } as never;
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
  console.log("Stempel draftGehaltRahmen:", JSON.stringify((gs.seasonState as unknown as Record<string, unknown>).draftGehaltRahmen ?? null));
  const mw = new Map((gs.players ?? []).map((p) => [p.id, p.marketValue ?? 0] as const));
  const ids = gs.teams.map((t) => t.teamId);
  for (const liga of ["liga1", "liga2"] as const) {
    const z = ids
      .filter((id) => getLeagueOf(gs, id) === liga)
      .map((id) => {
        const k = gs.rosters.filter((r) => r.teamId === id);
        const mws = k.map((r) => mw.get(r.playerId) ?? 0);
        return { n: k.length, mw: mws.reduce((a, b) => a + b, 0), stars: mws.filter((m) => m >= 40).length, gehalt: k.reduce((s, r) => s + (r.salary ?? 0), 0), fest: festeEinnahmenFuer(gs, id), kasse: gs.teams.find((t) => t.teamId === id)?.cash ?? 0 };
      });
    const sum = (f: (x: (typeof z)[number]) => number) => z.reduce((s, x) => s + f(x), 0);
    const N = Math.max(1, z.length);
    const spieler = Math.max(1, sum((x) => x.n));
    const quoten = z.map((x) => x.gehalt / Math.max(0.1, x.fest)).sort((a, b) => a - b);
    console.log(
      `${liga}: Teams ${z.length} | Kader Ø ${(spieler / N).toFixed(2)} (min ${Math.min(...z.map((x) => x.n))}, max ${Math.max(...z.map((x) => x.n))}, unter 12: ${z.filter((x) => x.n < 12).length}) | Ø MW je Spieler ${(sum((x) => x.mw) / spieler).toFixed(1)} | Stars Ø ${(sum((x) => x.stars) / N).toFixed(2)}/Team | Gehalt Ø ${(sum((x) => x.gehalt) / N).toFixed(1)} | feste Ø ${(sum((x) => x.fest) / N).toFixed(1)} | Gehalt/feste ${((sum((x) => x.gehalt) / Math.max(0.1, sum((x) => x.fest))) * 100).toFixed(0)} % (Median ${(quoten[Math.floor(N / 2)]! * 100).toFixed(0)} %, ueber ${Math.round(GEHALT_HARTE_SPERRE * 100)} %: ${quoten.filter((q) => q > GEHALT_HARTE_SPERRE).length}/${z.length}) | Ø Gehalt je Spieler ${(sum((x) => x.gehalt) / spieler).toFixed(2)} | Restkasse Ø ${(sum((x) => x.kasse) / N).toFixed(1)}`,
    );
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
