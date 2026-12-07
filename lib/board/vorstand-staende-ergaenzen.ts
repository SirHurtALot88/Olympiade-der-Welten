/**
 * NEBEL-KASSE (07.12.): Vorstandsziele und -vertrauen aller Teams muessen von Anfang an auf dem SERVER existieren. Ein neues Spiel legt sie leer an
 * (`teamSeasonObjectives: []`, `boardConfidence: {}`); bisher schrieb der Browser sie mit dem ersten PUT. Seit der Schreibweg fremde Vorstandsstaende
 * vom Server nimmt (`uebernehmeServerKassen`), ergaenzt der Server fehlende Staende selbst: nur fuer Teams, die in der laufenden Saison KEINE Ziele
 * oder kein Vertrauen haben; vorhandene Staende bleiben unberuehrt. Rechnung = `refreshTeamObjectiveState` (dieselbe wie im Browser, aber auf exakten Kassen).
 */
import { refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import type { GameState } from "@/lib/data/olyDataTypes";

export function ergaenzeVorstandsStaende(gameState: GameState): GameState {
  const seasonId = gameState.season.id;
  const vorhandene = gameState.seasonState.teamSeasonObjectives ?? [];
  const mitZielen = new Set(vorhandene.filter((o) => o.seasonId === seasonId).map((o) => o.teamId));
  const vertrauen = gameState.seasonState.boardConfidence ?? {};
  const fehlend = new Set(gameState.teams.filter((t) => !mitZielen.has(t.teamId) || !(t.teamId in vertrauen)).map((t) => t.teamId));
  if (fehlend.size === 0) return gameState;
  const frisch = refreshTeamObjectiveState(gameState);
  const neueZiele = (frisch.seasonState.teamSeasonObjectives ?? []).filter((o) => o.seasonId === seasonId && fehlend.has(o.teamId) && !mitZielen.has(o.teamId));
  const boardConfidence = { ...vertrauen } as NonNullable<GameState["seasonState"]["boardConfidence"]>;
  for (const teamId of fehlend) {
    if (!(teamId in vertrauen) && frisch.seasonState.boardConfidence?.[teamId] !== undefined) boardConfidence[teamId] = frisch.seasonState.boardConfidence[teamId]!;
  }
  return {
    ...gameState,
    seasonState: { ...gameState.seasonState, teamSeasonObjectives: [...vorhandene, ...neueZiele], boardConfidence },
  };
}
