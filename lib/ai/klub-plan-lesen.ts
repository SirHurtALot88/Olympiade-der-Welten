/**
 * KLUB-PLAN LESEN (27.12., Paket K2, `docs/regeln/klub-plan.md`): die eine Stelle, an der andere Rechenwege den Plan eines Klubs fragen (Merkliste, Verlängern,
 * Fehlkauf). Ohne Regel, ohne Plan dieser Saison oder für Menschen kommt `null`; dann rechnet jeder Leser wie bisher. Importiert bewusst keinen der Leser.
 */
import type { GameState, KlubPlan, KlubPlanKaderZeile } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { klubPlanRegelAktivFuer } from "@/lib/resolve/klub-plan";

/** Der Plan EINES Klubs (nur echte KI-Klubs, nur diese Saison). */
export function klubPlanVon(gameState: GameState, teamId: string): KlubPlan | null {
  if (!klubPlanRegelAktivFuer(gameState)) return null;
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  if (!team || (getTeamControlSettings(gameState, teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai")) !== "ai") return null;
  const plan = gameState.seasonState.klubPlan?.[teamId] ?? null;
  return plan && plan.seasonId === gameState.season.id ? plan : null;
}

/** Was der Plan mit diesem eigenen Spieler vorhat; `null` = offen oder kein Plan. */
export function klubPlanZeileFuer(gameState: GameState, teamId: string, playerId: string): KlubPlanKaderZeile | null {
  return klubPlanVon(gameState, teamId)?.kader.find((zeile) => zeile.playerId === playerId) ?? null;
}
