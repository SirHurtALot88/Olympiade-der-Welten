import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getRecoveryTrainingFatigueReductionPct, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { FATIGUE_LOAD_BY_MODE } from "@/lib/training/training-mode-presentation";

/** Die Trainingsschicht der Erschöpfung: was sie je Spieltag dazulegt und wo sie VOR einem Spieltag stand. */

export function resolveSeasonTotalMatchdays(gameState: GameState): number {
  const declared = gameState.season.totalMatchdays;
  if (typeof declared === "number" && Number.isFinite(declared) && declared > 0) return Math.floor(declared);
  const fromIds = gameState.season.matchdayIds?.length ?? 0;
  return fromIds > 0 ? fromIds : 10;
}

/** Wie viel Erschöpfung das Training diesem Spieler je Spieltag dazulegt (dieselbe Rechnung wie `shareOf` in der Buchung). */
export function trainingsErschoepfungJeSpieltag(gameState: GameState, player: Pick<Player, "trainingMode">, teamId: string): number {
  const reduktion = gameState.seasonState ? getRecoveryTrainingFatigueReductionPct(getTeamFacilityState(gameState, teamId)) : 0;
  const faktor = Math.max(0, Math.min(1, 1 - reduktion / 100));
  const modus = player.trainingMode === "leicht" || player.trainingMode === "hart" ? player.trainingMode : "mittel";
  return (FATIGUE_LOAD_BY_MODE[modus] / resolveSeasonTotalMatchdays(gameState)) * faktor;
}

/**
 * Trainingsschicht, mit der der Spieler IN diesen Spieltag gegangen ist. Die Arena bucht je Disziplin: Der D1-Commit legt die
 * Last des Tages schon auf, der Verletzungswurf des Spieltags darf sie aber nicht sehen — sonst kippt er nach D1 (gezeigt
 * "gesund", gebucht "verletzt", und der fertige D2-Lauf gilt als veraltet). Vor der ersten Buchung ist es schlicht der Kontostand.
 */
export function trainingsSchichtVorSpieltag(gameState: GameState, player: Player, teamId: string, matchdayId: string): number {
  const konto = player.seasonTrainingAccumulator;
  if (!konto || konto.seasonId !== gameState.season.id) return 0;
  if (konto.vorSpieltag?.m === matchdayId) return konto.vorSpieltag.wert;
  const stand = Number.isFinite(konto.accumulatedTrainingFatigue) ? konto.accumulatedTrainingFatigue : 0;
  const modus = konto.modeByMatchday?.[matchdayId];
  const schonAufgelegt = modus ? trainingsErschoepfungJeSpieltag(gameState, { trainingMode: modus }, teamId) : 0;
  return Math.max(0, Number((stand - schonAufgelegt).toFixed(2)));
}
