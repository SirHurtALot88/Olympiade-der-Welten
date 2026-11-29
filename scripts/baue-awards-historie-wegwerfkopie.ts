/* eslint-disable no-console */
/**
 * WEGWERF-KOPIE FUER DIE AWARDS-AUFNAHMEN (29.11., docs/design/awards-historie-bau-29-11.md).
 *
 * Der Live-Spielstand steht in Saison 2, es gibt kaum Historie. Dieses Skript legt ein NEUES Spiel in einer eigenen SQLite an
 * (`OLY_APP_SQLITE_PATH`), fuehrt den Liga-Draft aus und laesst den Admin-Simulationslauf N Saisons spielen -- Spieltage, Saisonende,
 * Medaillen, Awards, Saisonwechsel, Auf- und Abstieg. Schreibt NIE in einen echten Spielstand: ohne `OLY_APP_SQLITE_PATH` bricht es ab.
 *
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/awards-historie.sqlite npx tsx scripts/baue-awards-historie-wegwerfkopie.ts [saisons=2]
 * (der Simulationslauf kennt 1, 2 oder 5 Saisons)
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { startAdminSeasonSimulation, tickAdminSeasonSimulation, type AdminSeasonSimulationRunState } from "@/lib/admin/season-simulation-runner";
import { applyGameModeOwnership } from "@/lib/foundation/team-control-settings";
import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { fuehreLigaSetupDraftAus } from "@/lib/game/league-setup-draft-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

async function main() {
  const pfad = process.env.OLY_APP_SQLITE_PATH;
  if (!pfad || !/^\/(tmp|var\/tmp)\//.test(pfad)) throw new Error("OLY_APP_SQLITE_PATH muss auf eine Wegwerf-Datei unter /tmp zeigen.");
  const saisons = Number(process.argv[2] ?? 2) as 1 | 2 | 5;
  const persistence = createPersistenceService();
  persistence.bootstrapSingleplayerSave();
  const input = { presetId: "solo_1" as const, gameMode: "battle" as const };
  const preview = previewNewGameSetup(input);
  const angelegt = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence, { ownerId: null });
  const saveId = angelegt.save.saveId;
  await fuehreLigaSetupDraftAus({ persistence, saveId, seasonId: persistence.getSaveById(saveId)!.gameState.season.id, callerWritableTeamIds: null, excludeTeamIds: [], logPrefix: "[awards-kopie]" });
  const nachDraft = persistence.getSaveById(saveId)!;
  persistence.saveSingleplayerState(saveId, applyGameModeOwnership(nachDraft.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] }));
  console.log(`[awards-kopie] Spiel ${saveId} angelegt, Stempel awardsRegel: ${JSON.stringify(persistence.getSaveById(saveId)!.gameState.seasonState.awardsRegel?.regel)}`);

  let state: AdminSeasonSimulationRunState | null = startAdminSeasonSimulation({ saveId, seasonCount: saisons, mode: "apply", fullChurnStress: false, injuriesTestMode: false });
  for (let tick = 1; tick <= 2500; tick += 1) {
    if (!state || state.status !== "running") break;
    state = await tickAdminSeasonSimulation(state.runId);
    if (tick % 20 === 0 && state) console.log(`[awards-kopie] tick=${tick} ${state.status} ${state.activePhase} ${state.progressPct}%`);
  }
  console.log(`[awards-kopie] Ende: ${state?.status} ${state?.progressPct}%`);
  const gs = persistence.getSaveById(saveId)!.gameState;
  const snaps = gs.seasonState.seasonSnapshots ?? [];
  console.log(`[awards-kopie] Saison jetzt ${gs.season.id}, Archiv ${snaps.length} Saisons`);
  for (const s of snaps) console.log(`  ${s.seasonId}: Awards ${s.awardsVergabe?.spieler.length ?? "-"}, Medaillen ${s.medaillenVergabe?.medaillen.length ?? "-"}`);
  console.log(`SAVE_ID=${saveId}`);
}

main().catch((fehler) => {
  console.error(fehler);
  process.exit(1);
});
