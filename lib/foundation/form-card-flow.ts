import type { GameState } from "@/lib/data/olyDataTypes";

export function getActiveTeamLineupDraft(gameState: GameState, activeTeamId: string | null) {
  if (!activeTeamId) return null;
  return (
    (gameState.seasonState.lineupDrafts ?? []).find(
      (draft) =>
        draft.seasonId === gameState.season.id &&
        draft.matchdayId === gameState.matchdayState.matchdayId &&
        draft.teamId === activeTeamId,
    ) ?? null
  );
}

/**
 * Hat DIESES Team seinen Formkarten-Pool der laufenden Saison? Das ist im ganzen Spiel die
 * Definition von „hat die Transfers finalisiert" (siehe `activeTeamTransfersFinalized` unten).
 *
 * Herausgelöst, weil nicht nur der Flow danach fragt: der Apron friert seine Linien genau dann ein,
 * wenn alle menschlichen Teams hier durch sind (`haveSeasonTransfersBeenFinalized`,
 * lib/season/apron-service.ts). Zwei Nachbauten derselben Frage wären wieder der alte Fehler.
 */
export function teamHasFormCardPool(gameState: GameState, teamId: string) {
  return (gameState.seasonState.formCards ?? []).some(
    (card) => card.seasonId === gameState.season.id && card.teamId === teamId,
  );
}

/** Ist der Liga-Draft DIESER Saison zu Ende? Der Draft-Zustand bleibt auch in späteren Saisons im Spielstand stehen. */
export function ligaDraftDieserSaisonFertig(gameState: GameState) {
  const draft = gameState.seasonState.ligaDraft;
  return draft?.status === "fertig" && draft.saisonId === gameState.season.id;
}

/**
 * Wie viele Spieler fehlen diesem Team nach dem Liga-Draft noch zum Mindestkader? 0 ohne fertigen Draft. Solange es welche sind,
 * schließt das Draft-Ende die Transfers nicht selbst ab (`schliesseTransfersNachDraftAb`), und der Ablauf nennt das als Grund.
 */
export function offenePflichtplaetzeNachDraft(gameState: GameState, teamId: string | null) {
  const draft = gameState.seasonState.ligaDraft;
  if (!teamId || !draft || !ligaDraftDieserSaisonFertig(gameState)) return 0;
  const kader = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).length;
  return Math.max(0, draft.regeln.minKader - kader);
}

export function activeTeamHasFormCardPool(gameState: GameState, activeTeamId: string | null) {
  if (!activeTeamId) return false;
  return teamHasFormCardPool(gameState, activeTeamId);
}

/**
 * "Transfers finalisieren": the confirm gate that fires the fixed, unchanged
 * form-card pool distribution before the active team is allowed to field a
 * lineup. The signal is identical to `activeTeamHasFormCardPool` -- pool
 * presence *is* "finalized" -- so the gate is idempotent by construction:
 * once a team's season pool exists, re-confirming is a no-op.
 */
export function activeTeamTransfersFinalized(gameState: GameState, activeTeamId: string | null) {
  return activeTeamHasFormCardPool(gameState, activeTeamId);
}

export function activeTeamHasFormCardModifierSelections(gameState: GameState, activeTeamId: string | null) {
  const draft = getActiveTeamLineupDraft(gameState, activeTeamId);
  const modifiers = draft?.modifiers;
  if (!modifiers) return false;
  return [modifiers.d1, modifiers.d2].some(
    (side) => Boolean(side?.primaryFormCardId || side?.secondaryFormCardId),
  );
}

export function activeTeamHasFormCardPlanSelections(gameState: GameState, activeTeamId: string | null) {
  if (!activeTeamId) return false;
  const matchdayId = gameState.matchdayState.matchdayId;
  return (gameState.seasonState.formCardPlans ?? []).some(
    (plan) =>
      plan.teamId === activeTeamId &&
      plan.matchdayId === matchdayId &&
      Boolean(plan.primaryFormCardId || plan.secondaryFormCardId),
  );
}

export function getFormCardFlowStatus(gameState: GameState, activeTeamId: string | null) {
  const hasPool = activeTeamHasFormCardPool(gameState, activeTeamId);
  const hasModifierSelections = activeTeamHasFormCardModifierSelections(gameState, activeTeamId);
  const hasPlanSelections = activeTeamHasFormCardPlanSelections(gameState, activeTeamId);
  const hasSelections = hasModifierSelections || hasPlanSelections;
  return {
    hasPool,
    hasModifierSelections,
    hasPlanSelections,
    hasSelections,
    skipped: hasPool && !hasSelections,
    isReady: hasPool,
    blocker: !hasPool ? "missing_formcard_pool" : null,
  };
}

export function isFormCardFlowReadyForMatchday(
  gameState: GameState,
  activeTeamId: string | null,
  _options?: { lineupSubmitted?: boolean },
) {
  return getFormCardFlowStatus(gameState, activeTeamId).isReady;
}

/** @deprecated Use activeTeamHasFormCardModifierSelections */
export function activeTeamHasFormCardSelections(gameState: GameState, activeTeamId: string | null) {
  return activeTeamHasFormCardModifierSelections(gameState, activeTeamId);
}
