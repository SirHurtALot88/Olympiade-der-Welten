/**
 * DAS ÜBERGANGSFENSTER (Chris 22.12., Stempel `saisonKredit`): „max 1 während der saison und einer zum übergangsfenster der saisons beim
 * verkaufen/kaufen von spielern“. Fenster = Stationen nach den Verträgen der alten Saison bzw. neue Saison ohne gewerteten Spieltag. Rein.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { WECHSEL_FENSTER_PHASEN } from "@/lib/market/transfer-wechsel-fenster";

/** Die Saison, zu der das gerade offene Übergangsfenster führt; `null` während der Saison und in Saison 1. */
export function uebergangsFensterZielSaison(gameState: GameState): number | null {
  const nummer = getCurrentSeasonNumber(gameState);
  if (nummer == null) return null;
  if (WECHSEL_FENSTER_PHASEN.has(gameState.gamePhase ?? "season_active")) return nummer + 1;
  if (nummer < 2) return null;
  const gespielt = (gameState.seasonState.matchdayResults ?? []).some((result) => result.seasonId === gameState.season.id);
  return gespielt ? null : nummer;
}

/** Hat das Team den Kredit dieses Übergangsfensters schon (egal ob schon getilgt)? */
export function uebergangsKreditVon(gameState: GameState, teamId: string, zielSaison: number) {
  return (gameState.seasonState.loans ?? []).find((loan) => loan.borrowerTeamId === teamId && loan.uebergangsFensterSaison === zielSaison) ?? null;
}
