/** PLAYOFF ANLEGEN (Teil 2, 22.12.): Paarungen und Disziplinen ab dem letzten Spieltag, Stand je Duell. Rein, ohne Arena-Engine. */
import type { GameState, PlayoffArenaDuell } from "@/lib/data/olyDataTypes";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { computeLeagueMovement, findLeagueMovementLog } from "@/lib/season/league-movement-service";
import { isLeagueSplitActive } from "@/lib/season/league-split";
import { playoffDisziplinenFuerDuell, serienStand } from "@/lib/season/playoff-serie";

/** Legt die Paarungen an (einmal je Saison). Unverändert, wenn die Regel nicht gilt oder der Wechsel schon gebucht ist. */
export function erstellePlayoffSerie(gameState: GameState): GameState {
  const seasonId = gameState.season.id;
  if (!isLeagueSplitActive(gameState) || aufstiegPlayoffFuer(gameState) !== "neu") return gameState;
  if (gameState.seasonState.playoffSerie?.seasonId === seasonId || findLeagueMovementLog(gameState, seasonId)) return gameState;
  const paarungen = computeLeagueMovement(gameState, { frischRechnen: true }).playoff ?? [];
  if (paarungen.length === 0) return gameState;
  const duelle: PlayoffArenaDuell[] = paarungen.map((p, i) => ({
    nr: p.nr,
    liga1TeamId: p.liga1.teamId,
    liga1Rang: p.liga1.rank,
    liga2TeamId: p.liga2.teamId,
    liga2Rang: p.liga2.rank,
    disziplinen: playoffDisziplinenFuerDuell(seasonId, i),
    spiele: [],
  }));
  return { ...gameState, seasonState: { ...gameState.seasonState, playoffSerie: { seasonId, duelle } } };
}

export const standDesDuells = (d: PlayoffArenaDuell) => serienStand(d.liga1TeamId, d.liga2TeamId, d.spiele);
