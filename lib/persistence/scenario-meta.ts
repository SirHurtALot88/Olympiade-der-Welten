import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import type { GamePhase, GameState, ScenarioMeta, ScenarioType } from "@/lib/data/olyDataTypes";

const scenarioLabels: Record<ScenarioType, string> = {
  fresh_start: "Fresh Start",
  new_game: "New Game",
  ai_redraft_test: "AI Redraft Test",
  season1_simulation: "Season 1 Simulation",
  season1_completed: "Season 1 Completed",
  season_transition_test: "Season Transition Test",
  season2_start: "Season 2 Start",
  live_feature_test: "Live Feature Test",
  sandbox_multiseason_test: "Oly Sandbox Multi-Season Test",
  manager_multiplayer_test: "Manager Multiplayer Test",
  sandbox_snapshot: "Sandbox Snapshot",
  gameplay_smoke_readonly: "CI Gameplay Smoke (read-only)",
};

export function hasFinalStandings(gameState: GameState) {
  /**
   * Ein abgeschlossener Saison-Schnappschuss IST ein Endstand. Vorher prüfte die
   * Funktion nur die LAUFENDE Saison (Punkte + Ergebnis am letzten Spieltag) —
   * ein Save mitten in Season 2 bekam damit „containsFinalStandings: false",
   * obwohl sein komplettes Season-1-Archiv (`seasonSnapshots`, status
   * "completed") im Spielstand liegt und Saisonstand/Teams/Leaders es anzeigen.
   * Die Settings-Karte behauptete daraus „Dieser Save enthält keine
   * abgeschlossene Season".
   */
  const hasCompletedArchive = (gameState.seasonState.seasonSnapshots ?? []).some(
    (snapshot) => snapshot.status === "completed",
  );
  if (hasCompletedArchive) {
    return true;
  }
  const standings = gameState.seasonState.standings ?? {};
  const teamsWithPoints = Object.values(standings).filter((row) => (row.points ?? 0) > 0).length;
  const matchdayIds = gameState.season.matchdayIds ?? [];
  const lastMatchdayId = matchdayIds[matchdayIds.length - 1] ?? null;
  const hasLastResult = Boolean(
    lastMatchdayId &&
      (gameState.seasonState.matchdayResults ?? []).some(
        (result) => result.seasonId === gameState.season.id && result.matchdayId === lastMatchdayId,
      ),
  );

  return teamsWithPoints > 0 && hasLastResult;
}

export function hasSeasonHistory(gameState: GameState) {
  return (
    (gameState.seasonState.seasonSnapshots?.length ?? 0) > 0 ||
    (gameState.seasonState.matchdayResults?.length ?? 0) > 0 ||
    (gameState.seasonState.playerDisciplinePerformances?.length ?? 0) > 0 ||
    Boolean(gameState.seasonReviewState)
  );
}

export function inferScenarioType(gameState: GameState): ScenarioType {
  if (gameState.scenarioMeta?.scenarioType) {
    return gameState.scenarioMeta.scenarioType;
  }
  if (gameState.season.id === "season-2" && gameState.matchdayState.matchdayId === "matchday-1") {
    return "season2_start";
  }
  if ((gameState.gamePhase as GamePhase | undefined) === "season_completed" && hasFinalStandings(gameState)) {
    return "season1_completed";
  }
  if (gameState.transferHistory.some((entry) => entry.source === "ai_clean_redraft" || entry.source === "ai_pick_execute")) {
    return "ai_redraft_test";
  }
  return "fresh_start";
}

export function buildScenarioMeta(input: {
  gameState: GameState;
  scenarioType?: ScenarioType;
  label?: string;
  description?: string;
  sourceSaveId?: string;
  saveCategory?: ScenarioMeta["saveCategory"];
  isStableTestPoint?: boolean;
  allowTestWrites?: boolean;
  containsFinalStandings?: boolean;
  containsSeasonHistory?: boolean;
  createdAt?: string;
}): ScenarioMeta {
  const scenarioType = input.scenarioType ?? inferScenarioType(input.gameState);
  const preserveDeclaredHistory =
    scenarioType === "sandbox_multiseason_test" || scenarioType === "sandbox_snapshot";
  const activeMatchday = Number.isFinite(input.gameState.season.currentMatchday)
    ? input.gameState.season.currentMatchday
    : spieltagNummer(input.gameState.matchdayState.matchdayId) ?? undefined;

  return {
    scenarioType,
    label: input.label ?? input.gameState.scenarioMeta?.label ?? scenarioLabels[scenarioType],
    ...(input.description ?? input.gameState.scenarioMeta?.description
      ? { description: input.description ?? input.gameState.scenarioMeta?.description }
      : {}),
    createdAt: input.createdAt ?? input.gameState.scenarioMeta?.createdAt ?? new Date().toISOString(),
    ...(input.sourceSaveId ?? input.gameState.scenarioMeta?.sourceSaveId
      ? { sourceSaveId: input.sourceSaveId ?? input.gameState.scenarioMeta?.sourceSaveId }
      : {}),
    ...(input.saveCategory ?? input.gameState.scenarioMeta?.saveCategory
      ? { saveCategory: input.saveCategory ?? input.gameState.scenarioMeta?.saveCategory }
      : {}),
    /**
     * BEFUND (16.10., Battle-Mode-Untersuchung): `gameMode` fehlte hier komplett, obwohl
     * `lib/season/game-mode.ts` es ausdruecklich als "bei Anlage entschieden, aendert sich nie
     * mehr" dokumentiert. `saveGameState()` (lib/persistence/save-repository.ts) ruft diese
     * Funktion bei JEDEM Schreiben unbedingt auf und ersetzt `scenarioMeta` komplett durch ihr
     * Ergebnis -- ohne diese Zeile verlor jeder einzelne Save-Schreibvorgang (schon der ALLERERSTE,
     * direkt beim Anlegen ueber den New-Game-Wizard) ein einmal gesetztes `gameMode: "battle"`
     * wieder, und `isBattleModeSave()` las fortan "manager". Live nachgestellt: drei ueber den
     * Wizard angelegte Battle-Mode-Saves traegen nach dem ersten Schreibvorgang alle
     * `scenarioMeta.gameMode === undefined`, `leagueByTeamId` bleibt leer -- der komplette
     * Liga-Split-/Battle-Mode-Stack blieb seit PR #689 faktisch nie erreichbar.
     */
    ...(input.gameState.scenarioMeta?.gameMode ? { gameMode: input.gameState.scenarioMeta.gameMode } : {}),
    /**
     * FOG OF WAR (Spielstand-Einstellung, 30.11.): `saveGameState` baut `scenarioMeta` bei JEDEM Schreiben aus genau dieser Liste neu --
     * ein Feld, das hier fehlt, ist nach dem ersten Speichern weg. Gefunden beim Bau der neuen Startseite: der Schalter "Fog of War aus"
     * (Einstellungen und neu: beim Anlegen) wurde gesetzt, gemeldet ("gespeichert") und beim naechsten Laden still vergessen, der Nebel war wieder an.
     * Nur `true` wird gefuehrt; Standard (Nebel an) laesst das Feld weg, bestehende Spielstaende bleiben bytegleich.
     */
    ...(input.gameState.scenarioMeta?.scoutingNebelAus === true ? { scoutingNebelAus: true } : {}),
    /**
     * Weitere Felder, die beim Anlegen gesetzt und von Lesern gebraucht werden (`save-retention.ts`, `server-save-migration.ts`, `game-inbox-service.ts`),
     * aber bei jedem Speichern verloren gingen. Nur durchgereicht, wenn vorhanden: bestehende Spielstaende bleiben bytegleich.
     */
    ...(input.gameState.scenarioMeta?.newGamePresetId ? { newGamePresetId: input.gameState.scenarioMeta.newGamePresetId } : {}),
    ...(typeof input.gameState.scenarioMeta?.humanControlledTeamCount === "number" ? { humanControlledTeamCount: input.gameState.scenarioMeta.humanControlledTeamCount } : {}),
    ...(typeof input.gameState.scenarioMeta?.teamCount === "number" ? { teamCount: input.gameState.scenarioMeta.teamCount } : {}),
    ...(input.gameState.scenarioMeta?.roomId ? { roomId: input.gameState.scenarioMeta.roomId } : {}),
    ...(input.gameState.scenarioMeta?.roomCode ? { roomCode: input.gameState.scenarioMeta.roomCode } : {}),
    ...(input.gameState.scenarioMeta?.roomParticipants ? { roomParticipants: input.gameState.scenarioMeta.roomParticipants } : {}),
    ...(input.gameState.scenarioMeta?.teamOwnership ? { teamOwnership: input.gameState.scenarioMeta.teamOwnership } : {}),
    isStableTestPoint: input.isStableTestPoint ?? input.gameState.scenarioMeta?.isStableTestPoint ?? false,
    allowTestWrites: input.allowTestWrites ?? input.gameState.scenarioMeta?.allowTestWrites ?? false,
    containsFinalStandings:
      input.containsFinalStandings ??
      (preserveDeclaredHistory ? input.gameState.scenarioMeta?.containsFinalStandings : undefined) ??
      hasFinalStandings(input.gameState),
    containsSeasonHistory:
      input.containsSeasonHistory ??
      (preserveDeclaredHistory ? input.gameState.scenarioMeta?.containsSeasonHistory : undefined) ??
      hasSeasonHistory(input.gameState),
    activeSeasonId: input.gameState.season.id,
    activeMatchday,
    gamePhase: input.gameState.gamePhase ?? "season_active",
  };
}

export function withScenarioMeta(gameState: GameState, meta: Partial<ScenarioMeta> & { scenarioType?: ScenarioType; label?: string }) {
  const scenarioMeta = {
    ...buildScenarioMeta({
      gameState,
      scenarioType: meta.scenarioType,
      label: meta.label,
      description: meta.description,
      sourceSaveId: meta.sourceSaveId,
      saveCategory: meta.saveCategory,
      isStableTestPoint: meta.isStableTestPoint,
      allowTestWrites: meta.allowTestWrites,
      containsFinalStandings: meta.containsFinalStandings,
      containsSeasonHistory: meta.containsSeasonHistory,
      createdAt: meta.createdAt,
    }),
    ...meta,
  };
  return {
    ...gameState,
    scenarioMeta,
  };
}
