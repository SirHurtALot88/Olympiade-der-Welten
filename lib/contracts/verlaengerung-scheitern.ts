/**
 * GESCHEITERTE VERLAENGERUNGEN (Stempel `verlaengerungPlan`, Chris 22.12.): gezaehlt wird, was am Geld oder am Spieler haengt. Wen der Klub nicht will, der zaehlt nicht.
 * Je Saison, Team und Spieler nur einmal (in der Saison gescheitert und beim Saisonwechsel noch einmal = ein Fall).
 */
import type { GameState } from "@/lib/data/olyDataTypes";

export function scheiterGrundDerZeile(renewalBlockReason: string | null | undefined): string | null {
  return renewalBlockReason === "cash_gate" || renewalBlockReason === "laufzeit" || renewalBlockReason === "morale" ? renewalBlockReason : null;
}

export function mitGescheiterterVerlaengerung(
  gameState: GameState,
  fall: { teamId: string; playerId: string; spieltag: number | null; grund: string },
): GameState {
  const liste = gameState.seasonState.gescheiterteVerlaengerungen ?? [];
  const seasonId = gameState.season.id;
  if (liste.some((f) => f.seasonId === seasonId && f.teamId === fall.teamId && f.playerId === fall.playerId)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, gescheiterteVerlaengerungen: [...liste, { seasonId, ...fall }] } };
}
