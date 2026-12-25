/**
 * STARTSTUFE = WUNSCH DES SPIELERS (Chris, 24.12.: „trainging startet auf dem levle was der spieler erstmal grundsätzlich geerne hätte").
 *
 * Gilt nur fuer Teams, die ein Mensch fuehrt und deren Training nicht an die KI abgegeben ist:
 *  - wer neu in den Kader kommt (Draft, Kauf, vereinslos, Nachwuchs), startet auf seinem Wunsch, ohne Wunsch auf „mittel";
 *  - eine von Hand gesetzte Stufe bleibt, auch ueber den Saisonwechsel (der alle Stufen leert);
 *  - mitten in der Saison wird nichts nachgezogen, auch wenn sich der Wunsch aendert.
 * KI-Teams bleiben unberuehrt.
 *
 * Gemerkt wird in `seasonState.trainingStartStufe[teamId][playerId]`: ein Eintrag heisst „war schon da", der Wert ist die Handstufe
 * (`null` = nie von Hand gesetzt). Ein Team ohne Eintrag (laufender Spielstand) wird nur aufgenommen, seine Stufen bleiben, wie sie
 * sind; was dort von „mittel" abweicht, gilt als von Hand gesetzt.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { resolvePlayerPotentialScoreFromGameState } from "@/lib/scouting/player-attribute-ceiling-service";
import { resolvePreferredTrainingMode } from "@/lib/training/training-mode-demand-service";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";

type TeamEintraege = Record<string, PlayerTrainingMode | null>;

/** Teams, deren Trainingsstufen ein Mensch setzt. */
function handTeamIds(gameState: GameState): string[] {
  if (!gameState.teams?.length) return [];
  const settings = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState?.teamControlSettings);
  return gameState.teams
    .map((team) => team.teamId)
    .filter((teamId) => settings[teamId]?.controlMode === "manual" && !isBereichDelegiert(settings[teamId], "training"));
}

/** Der Wunsch, wie ihn die Trainingsseite als Punkt zeigt (dieselbe Funktion, dasselbe Potenzial). */
function startStufe(gameState: GameState, player: Player): PlayerTrainingMode {
  const potentialScore = resolvePlayerPotentialScoreFromGameState({ gameState, playerId: player.id });
  return resolvePreferredTrainingMode({ player: { ...player, potentialScore } }) ?? "mittel";
}

function gleich(a: TeamEintraege | undefined, b: TeamEintraege): boolean {
  if (!a) return false;
  const keys = Object.keys(b);
  return keys.length === Object.keys(a).length && keys.every((key) => key in a && a[key] === b[key]);
}

/** Setzt fehlende Startstufen und fuehrt die Merkliste nach. Rein und idempotent (ohne Aenderung dieselbe Referenz). */
export function setzeStartStufen(gameState: GameState): GameState {
  const teamIds = handTeamIds(gameState);
  const bisher = gameState.seasonState?.trainingStartStufe ?? {};
  if (teamIds.length === 0 && Object.keys(bisher).length === 0) return gameState;

  const playerById = new Map(gameState.players.map((player) => [player.id, player] as const));
  const naechste: Record<string, TeamEintraege> = {};
  const stufen = new Map<string, PlayerTrainingMode>();
  // Ein Team, das die KI (wieder) fuehrt, faellt aus der Liste und wird spaeter neu aufgenommen, ohne etwas zu verstellen.
  let listeGeaendert = Object.keys(bisher).some((teamId) => !teamIds.includes(teamId));

  for (const teamId of teamIds) {
    const alt = bisher[teamId];
    const eintraege: TeamEintraege = {};
    for (const roster of gameState.rosters) {
      if (roster.teamId !== teamId) continue;
      const player = playerById.get(roster.playerId);
      if (!player) continue;
      const bekannt = alt != null && player.id in alt;
      const hand = bekannt
        ? alt[player.id]
        : !alt && player.trainingMode && player.trainingMode !== "mittel"
          ? player.trainingMode
          : null;
      eintraege[player.id] = hand;
      const neuDabei = alt != null && !bekannt;
      if (neuDabei || !player.trainingMode) {
        const stufe = hand ?? startStufe(gameState, player);
        if (stufe !== player.trainingMode) stufen.set(player.id, stufe);
      }
    }
    if (!gleich(alt, eintraege)) listeGeaendert = true;
    naechste[teamId] = eintraege;
  }

  if (!listeGeaendert && stufen.size === 0) return gameState;
  return {
    ...gameState,
    players: stufen.size
      ? gameState.players.map((player) => (stufen.has(player.id) ? { ...player, trainingMode: stufen.get(player.id)! } : player))
      : gameState.players,
    seasonState: { ...gameState.seasonState, trainingStartStufe: naechste },
  };
}

/** Ein Mensch hat die Stufe dieses Spielers gesetzt: merken, damit sie auch den Saisonwechsel uebersteht. Rein. */
export function merkeHandStufe(gameState: GameState, playerId: string, stufe: PlayerTrainingMode): GameState {
  const teamId = gameState.rosters.find((entry) => entry.playerId === playerId)?.teamId;
  if (!teamId || !handTeamIds(gameState).includes(teamId)) return gameState;
  const bisher = gameState.seasonState.trainingStartStufe ?? {};
  // Ohne Eintrag fuer das Team erst den Bestand aufnehmen, sonst gaelten alle anderen beim naechsten Lauf als neu dabei.
  const basis = bisher[teamId] ? gameState : setzeStartStufen(gameState);
  const liste = basis.seasonState.trainingStartStufe ?? {};
  return {
    ...basis,
    seasonState: {
      ...basis.seasonState,
      trainingStartStufe: { ...liste, [teamId]: { ...(liste[teamId] ?? {}), [playerId]: stufe } },
    },
  };
}
