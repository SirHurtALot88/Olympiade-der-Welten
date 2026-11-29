/* eslint-disable no-console */
/**
 * WEGWERF-KOPIE FUER DIE AUFNAHMEN DER SAISONENDE-FEIER (29.11., docs/design/saisonende-feier-bau-29-11.md).
 *
 * Legt ein NEUES Spiel in einer eigenen SQLite an (`OLY_APP_SQLITE_PATH`, nur unter /tmp), fuehrt den Liga-Draft aus, macht zwei Teams zu
 * menschlichen Teams (Chris in Liga 1, Franky in Liga 2, damit zwei Mannschaftsfotos entstehen) und laesst den Admin-Simulationslauf N Saisons
 * spielen: Spieltage, Saisonabschluss (Schnappschuss MIT Erinnerungsfotos), Auf- und Abstieg, Saisonwechsel. Schreibt NIE in einen echten
 * Spielstand: ohne `OLY_APP_SQLITE_PATH` unter /tmp bricht es ab.
 *
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/feier-kopie.sqlite npx tsx scripts/baue-feier-wegwerfkopie.ts [saisons=2]
 * (der Simulationslauf kennt 1, 2 oder 5 Saisons)
 *
 * Zweiter Aufruf fuer den Stand DIREKT NACH DEM LETZTEN SPIELTAG (die Feier ist live, der Schnappschuss noch nicht geschrieben):
 *   OLY_APP_SQLITE_PATH=/tmp/live-abbild-kopie.sqlite npx tsx scripts/baue-feier-wegwerfkopie.ts live <saveId>
 * Danach den echten Saisonabschluss auf einer weiteren Kopie laufen lassen (Schnappschuss mit Erinnerungsfotos im Archiv):
 *   OLY_APP_SQLITE_PATH=/tmp/abschluss-kopie.sqlite npx tsx scripts/baue-feier-wegwerfkopie.ts abschluss <saveId>
 * Die Kopie ist ein Abbild des Servers (Branch live-save) mit einem abgeschlossenen, noch nicht archivierten Spielstand. Das Skript setzt dort den
 * Feier-Stempel der laufenden Saison auf "an" (so, als waere das Spiel mit dieser Version angelegt worden) und macht ein zweites Team zum
 * menschlichen Team (Franky), damit zwei Mannschaftsfotos entstehen.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { startAdminSeasonSimulation, tickAdminSeasonSimulation, type AdminSeasonSimulationRunState } from "@/lib/admin/season-simulation-runner";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createDefaultTeamControlSettings, getManualControlTeamIds } from "@/lib/foundation/team-control-settings";
import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { fuehreLigaSetupDraftAus } from "@/lib/game/league-setup-draft-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { runLocalSeasonCompletion, SEASON_COMPLETION_CONFIRM_TOKEN } from "@/lib/season/season-completion-service";
import { getDatabase } from "@/lib/persistence/sqlite";

/** Chris (Liga 1) und Franky (Liga 2) bekommen je ein Team: direkt in `teamControlSettings` (`controlMode: "manual"`), wie der Besitz im Spiel gefuehrt wird. */
function setzeMenschen(gs: GameState) {
  const liga = gs.seasonState.leagueByTeamId ?? {};
  const settings = { ...(gs.seasonState.teamControlSettings ?? {}) };
  const schonMensch = new Set(Object.values(settings).filter((x) => x.controlMode === "manual").map((x) => x.teamId));
  const waehle = (tier: string) => gs.teams.find((t) => (liga[t.teamId] ?? "liga1") === tier && !schonMensch.has(t.teamId)) ?? gs.teams.find((t) => !schonMensch.has(t.teamId))!;
  const chris = schonMensch.size > 0 ? null : waehle("liga1");
  const franky = waehle("liga2");
  for (const [team, ownerId] of [[chris, "user_local"], [franky, "franky_local"]] as const) {
    if (!team) continue;
    settings[team.teamId] = { ...(settings[team.teamId] ?? createDefaultTeamControlSettings(team)), teamId: team.teamId, controlMode: "manual", ownerId } as (typeof settings)[string];
    schonMensch.add(team.teamId);
  }
  // Auch die Voreinstellung des neuen Spiels (ein Team mit `humanControlled`) wird ueberschrieben, sonst waere sie der aktive Manager der Kopie.
  const teams = gs.teams.map((t) => ({ ...t, humanControlled: schonMensch.has(t.teamId) }));
  return { gs: { ...gs, teams, seasonState: { ...gs.seasonState, teamControlSettings: settings } } as GameState, chris, franky };
}

async function main() {
  const pfad = process.env.OLY_APP_SQLITE_PATH;
  if (!pfad || !/^\/(tmp|var\/tmp)\//.test(pfad)) throw new Error("OLY_APP_SQLITE_PATH muss auf eine Wegwerf-Datei unter /tmp zeigen.");
  const persistence = createPersistenceService();
  if (process.argv[2] === "live") {
    const id = process.argv[3];
    const save = id ? persistence.getSaveById(id) : null;
    if (!id || !save) throw new Error("Spielstand-ID als zweites Argument angeben.");
    const mit = setzeMenschen(save.gameState);
    persistence.saveSingleplayerState(id, { ...mit.gs, seasonState: { ...mit.gs.seasonState, feierRegel: { seasonId: mit.gs.season.id, regel: "an" } } });
    const nach = persistence.getSaveById(id)!.gameState;
    console.log(`[feier-kopie] live: ${id}, Saison ${nach.season.id}, Chris ${mit.chris?.name ?? "(schon vergeben)"}, Franky ${mit.franky.name}, Menschen: ${Array.from(getManualControlTeamIds(nach)).join(", ")}, Stempel an`);
    return;
  }
  if (process.argv[2] === "abschluss") {
    // Den echten Saisonabschluss (Schnappschuss, Auf- und Abstieg ...) auf der Kopie ausfuehren: dort entstehen die Erinnerungsfotos im Archiv.
    const id = process.argv[3];
    if (!id || !persistence.getSaveById(id)) throw new Error("Spielstand-ID als zweites Argument angeben.");
    const ergebnis = await runLocalSeasonCompletion({ saveId: id, execute: true, confirmToken: SEASON_COMPLETION_CONFIRM_TOKEN }, persistence);
    const snap = persistence.getSaveById(id)!.gameState.seasonState.seasonSnapshots?.find((x) => x.seasonId === persistence.getSaveById(id)!.gameState.season.id);
    console.log(`[feier-kopie] Abschluss: ${ergebnis.status}, Schnappschuss ${snap ? "da" : "FEHLT"}, Fotos: ${(snap?.erinnerungsfotos ?? []).map((f) => `${f.id}=${JSON.stringify(f).length}B`).join(", ")}`);
    return;
  }
  const saisons = Number(process.argv[2] ?? 2) as 1 | 2 | 5;
  persistence.bootstrapSingleplayerSave();
  const input = { presetId: "solo_1" as const, gameMode: "battle" as const };
  const preview = previewNewGameSetup(input);
  const angelegt = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence, { ownerId: null });
  const saveId = angelegt.save.saveId;
  await fuehreLigaSetupDraftAus({ persistence, saveId, seasonId: persistence.getSaveById(saveId)!.gameState.season.id, callerWritableTeamIds: null, excludeTeamIds: [], logPrefix: "[feier-kopie]" });
  const nachDraft = persistence.getSaveById(saveId)!;
  const mit = setzeMenschen(nachDraft.gameState);
  persistence.saveSingleplayerState(saveId, mit.gs);
  const start = persistence.getSaveById(saveId)!.gameState;
  console.log(`[feier-kopie] Spiel ${saveId}, Chris ${mit.chris?.name} (Liga 1), Franky ${mit.franky.name} (Liga 2), Menschen: ${Array.from(getManualControlTeamIds(start)).join(", ")}, Stempel feierRegel: ${JSON.stringify(start.seasonState.feierRegel)}`);

  let state: AdminSeasonSimulationRunState | null = startAdminSeasonSimulation({ saveId, seasonCount: saisons, mode: "apply", fullChurnStress: false, injuriesTestMode: false });
  let liveKopie = false;
  for (let tick = 1; tick <= 2500; tick += 1) {
    if (!state || state.status !== "running") break;
    // Direkt nach dem letzten Spieltag der ersten Saison, VOR dem Saisonabschluss: eine zweite Kopie fuer die Aufnahmen der LIVE-Feier
    // (die Fotos entstehen dann aus dem Spielstand, der Schnappschuss fehlt noch). `VACUUM INTO` nimmt die WAL sauber mit.
    if (!liveKopie && state.activePhase === "season_end_cash") {
      const ziel = `${pfad.replace(/\.sqlite$/, "")}.live.sqlite`;
      getDatabase().exec(`VACUUM INTO '${ziel.replace(/'/g, "''")}'`);
      liveKopie = true;
      console.log(`[feier-kopie] Live-Kopie (Saison fertig, Abschluss steht aus): ${ziel}`);
    }
    state = await tickAdminSeasonSimulation(state.runId);
    if (tick % 20 === 0 && state) console.log(`[feier-kopie] tick=${tick} ${state.status} ${state.activePhase} ${state.progressPct}%`);
  }
  console.log(`[feier-kopie] Ende: ${state?.status} ${state?.progressPct}%`);
  const gs = persistence.getSaveById(saveId)!.gameState;
  const snaps = gs.seasonState.seasonSnapshots ?? [];
  console.log(`[feier-kopie] Saison jetzt ${gs.season.id}, Archiv ${snaps.length} Saisons`);
  for (const s of snaps) {
    const f = s.erinnerungsfotos ?? [];
    console.log(`  ${s.seasonId}: ${f.length} Fotos ${f.map((x) => `${x.id}=${JSON.stringify(x).length}B`).join(", ")}`);
  }
  console.log(`SAVE_ID=${saveId}`);
}

main().catch((fehler) => {
  console.error(fehler);
  process.exit(1);
});
