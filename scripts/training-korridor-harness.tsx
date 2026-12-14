/** HARNESS Sichtprüfung Trainingsseite (13.12.): die ECHTE `FoundationTrainingCompactShellHost` mit dem Spielstand einer KOPIE (daten.json). Aufruf nur über aufnahme-training-korridor-13-12.mjs. */
import { createRoot } from "react-dom/client";

import FoundationTrainingCompactShellHost from "@/app/foundation/training-compact/FoundationTrainingCompactShellHost";
import { getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { getRosterPlayers } from "@/lib/foundation/tabs/season-stand-render-helpers";
import { PROGRESSION_CLASS_ORDER } from "@/lib/training/class-progression-config";
import type { GameState } from "@/lib/data/olyDataTypes";

const q = new URLSearchParams(location.search);

async function start() {
  const gameState = (await (await fetch("/daten.json")).json()) as GameState;
  const teamId = q.get("team") || (gameState as { activeManagerTeamId?: string }).activeManagerTeamId || gameState.teams[0]!.teamId;
  const selectedTeam = gameState.teams.find((t) => t.teamId === teamId)!;
  const roster = gameState.rosters.filter((r) => r.teamId === teamId);
  const rosterPlayers = getRosterPlayers(gameState, roster);
  document.title = "harness-laedt";
  createRoot(document.getElementById("wurzel")!).render(
    <FoundationTrainingCompactShellHost
      gameState={gameState}
      selectedTeam={selectedTeam}
      selectedTeamFacilityState={getTeamFacilityState(gameState, teamId)}
      rosterPlayers={rosterPlayers}
      playerRatingsById={new Map()}
      playerSeasonPerformanceMap={new Map()}
      trainingModeDraft={{}}
      trainingClassDraft={{}}
      trainingDevelopmentFilter={"all" as never}
      onSetTrainingDevelopmentFilter={() => {}}
      selectedTeamControlMode="human"
      seasonLabel={gameState.season?.id ?? "Saison"}
      trainingClassOptions={PROGRESSION_CLASS_ORDER.map((className) => ({ value: className, label: className })) as never}
      onSetTrainingMode={() => {}}
      onSetTrainingClass={() => {}}
    />,
  );
  setTimeout(() => (document.title = "harness-bereit"), 2500);
}
void start();
