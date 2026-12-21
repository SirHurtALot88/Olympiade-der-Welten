import type { GamePhase, GameState } from "@/lib/data/olyDataTypes";
import { verlaengerungInSaisonAktiv } from "@/lib/contracts/verlaengerung-in-saison";
import { hasFinalMatchdayResult } from "@/lib/season/season-completion-state";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { transferImmerAktiv } from "@/lib/market/vormerk-regel";
import { baufreigabeWirktFuer } from "@/lib/resolve/vorstand-baufreigabe";
import {
  getTransferWindowStatus,
  isTransferBuyPhaseOpen,
  isTransferMarketPhaseOpen,
  isTransferSellPhaseOpen,
  isSeasonTransitionBookingRunning,
  SELL_BLOCKED_TRANSITION_RUNNING,
} from "@/lib/market/transfer-window-policy";

export type GamePhaseAction =
  | "buy_players"
  | "sell_players"
  | "renew_contract"
  | "set_training"
  | "facility_apply"
  | "facility_build"
  | "sponsor_choice"
  | "credit_borrow"
  | "credit_take"
  | "credit_early_payoff"
  | "set_lineup"
  | "resolve_matchday"
  | "complete_season"
  | "apply_progression";

export type GamePhaseActionGate = {
  action: GamePhaseAction;
  phase: GamePhase;
  allowed: boolean;
  reason: string | null;
  warnings: string[];
};


const PROGRESSION_PHASES = new Set<GamePhase>([
  "season_completed",
  "season_review",
  "season_rewards",
  "player_development",
  "karriereenden",
  "season_end_management",
  "transfer_sell_phase",
  "transfer_buy_phase",
  "lineup_setup",
  "next_season_ready",
]);

function hasCurrentMatchdayResult(gameState: GameState) {
  return (gameState.seasonState.matchdayResults ?? []).some(
    (result) => result.seasonId === gameState.season.id && result.matchdayId === gameState.matchdayState.matchdayId,
  );
}

function isEarlySeasonSetup(gameState: GameState) {
  const phase = gameState.gamePhase ?? "season_active";
  const currentMatchday = gameState.season.currentMatchday ?? 1;
  const matchdayStillOpen = gameState.matchdayState.status !== "resolved";
  return phase === "season_active" && currentMatchday <= 1 && matchdayStillOpen && !hasCurrentMatchdayResult(gameState);
}

function isPreseasonManagementOpen(gameState: GameState) {
  return isTransferMarketPhaseOpen(gameState);
}

export function evaluateGamePhaseAction(gameState: GameState, action: GamePhaseAction): GamePhaseActionGate {
  const phase = gameState.gamePhase ?? "season_active";
  const warnings: string[] = [];
  let allowed = false;
  let reason: string | null = null;

  if (action === "buy_players") {
    allowed = isTransferBuyPhaseOpen(gameState);
    reason = allowed ? null : `phase_blocked:${action}:${phase}`;
  } else if (action === "sell_players") {
    allowed = isTransferSellPhaseOpen(gameState);
    // Technisch zu, solange die Saisonwechsel-Buchung laeuft: eigener Grund-Code, damit die Oberflaeche ihn nennt.
    reason = allowed
      ? null
      : isSeasonTransitionBookingRunning(gameState)
        ? SELL_BLOCKED_TRANSITION_RUNNING
        : `phase_blocked:${action}:${phase}`;
  } else if (action === "sponsor_choice") {
    // Sponsor ist Pflicht vor der Saison-Abrechnung (P1-5). Damit der Season-Completion-Gate
    // (manual_sponsor_choice_pending) KEIN Soft-Lock erzeugt, ist die Wahl zusätzlich in den
    // Abschlussphasen (season_completed/season_review — VOR dem Sponsor-Settlement) erlaubt: der
    // Vertrag ist season-scoped und deckt damit genau die gerade abzurechnende Saison. So kann ein
    // Spieler, der am Saisonende noch keinen Sponsor hat, ihn dort nachholen und dann abschließen.
    allowed =
      isPreseasonManagementOpen(gameState) ||
      isEarlySeasonSetup(gameState) ||
      phase === "season_completed" ||
      phase === "season_review";
    reason = allowed ? null : `phase_blocked:${action}:${phase}`;
  } else if (
    action === "renew_contract" ||
    action === "set_training" ||
    action === "facility_apply" ||
    action === "credit_borrow" ||
    // `credit_early_payoff` (Vorab-Ablösung) is documented as a "Verkaufsphase"
    // action (docs/design/kredit-system.md, funded from sell proceeds), but
    // `isPreseasonManagementOpen` already covers `transfer_sell_phase` as one
    // of its member phases — reusing the identical `credit_borrow` gate here
    // (rather than inventing a sell-phase-only variant) keeps borrow/payoff
    // symmetric and avoids a second bespoke phase predicate for one action.
    action === "credit_early_payoff" ||
    action === "credit_take"
  ) {
    allowed = isPreseasonManagementOpen(gameState) || isEarlySeasonSetup(gameState);
    // KREDITE IN DER SAISON (Chris 16.12.): aufnehmen (`credit_take`) und vorzeitig zurueckzahlen (`credit_early_payoff`) gehen auch zwischen den
    // Spieltagen. `credit_borrow` bleibt das reine Fenster: das Vorstandsgespraech und der Ziel-Tausch fragen es und bleiben im Fenster.
    if (!allowed && (action === "credit_take" || action === "credit_early_payoff") && phase === "season_active") {
      allowed = true;
      warnings.push("in_season_credit_window");
    }
    // Verlaengern auch zwischen den Spieltagen (Chris 21.11., docs/design/verlaengerung-in-saison-21-11.md). Die
    // Einzelregeln (Mindestlaufzeit, einmal je Saison, S1-Draft) prueft der Vertragsdienst; Rueckweg
    // `OLY_VERLAENGERUNG_IN_SAISON=0`.
    if (!allowed && action === "renew_contract" && phase === "season_active" && verlaengerungInSaisonAktiv()) {
      allowed = true;
      warnings.push("in_season_renewal_window");
    }
    // TRANSFERS IMMER (19.12., Stempel `transferImmer`): auch nach den Vertraegen des Saisonwechsels (Fenster offen) wird weiter verlaengert, kein grauer Knopf.
    if (!allowed && action === "renew_contract" && transferImmerAktiv(gameState) && istWechselFensterOffen(gameState)) {
      allowed = true;
      warnings.push("transfer_immer_wechsel_fenster");
    }
    reason = allowed ? null : `phase_blocked:${action === "credit_take" ? "credit_borrow" : action}:${phase}`;
  } else if (action === "facility_build") {
    // BAU UND AUSBAU (13.12., Regel `vorstandBaufreigabe`): im Management-Fenster wie `facility_apply`, mit der Regel zusaetzlich zwischen den
    // Spieltagen einer laufenden Saison. Wartung und Rueckbau bleiben bei `facility_apply`. Nicht waehrend der Saisonabrechnung (`phase !== season_active`).
    allowed = isPreseasonManagementOpen(gameState) || isEarlySeasonSetup(gameState);
    if (!allowed && phase === "season_active" && baufreigabeWirktFuer(gameState)) {
      allowed = true;
      warnings.push("in_season_build_window");
    }
    reason = allowed ? null : `phase_blocked:facility_apply:${phase}`;
  } else if (action === "set_lineup") {
    allowed = phase === "season_active" || phase === "lineup_setup" || phase === "next_season_ready";
    reason = allowed ? null : `phase_blocked:set_lineup:${phase}`;
  } else if (action === "resolve_matchday") {
    allowed = phase === "season_active" || phase === "lineup_setup";
    reason = allowed ? null : `phase_blocked:resolve_matchday:${phase}`;
  } else if (action === "complete_season") {
    // Bewusst die schwaechste Lesart (`hasFinalMatchdayResult`, nicht `isSeasonComplete`): die
    // strenge Variante wuerde jede Phase ausserhalb `season_active` durchlassen — also auch die
    // Vorsaison-Phasen der FOLGE-Saison, in denen der Saisonabschluss ein zweites Mal liefe.
    allowed = phase === "season_completed" || phase === "season_review" || hasFinalMatchdayResult(gameState);
    reason = allowed ? null : `phase_blocked:complete_season:${phase}`;
  } else if (action === "apply_progression") {
    allowed = PROGRESSION_PHASES.has(phase);
    reason = allowed ? null : `phase_blocked:apply_progression:${phase}`;
  }

  if (
    isEarlySeasonSetup(gameState) &&
    [
      "buy_players",
      "sell_players",
      "renew_contract",
      "set_training",
      "facility_apply",
      "facility_build",
      "sponsor_choice",
      "credit_borrow",
      "credit_take",
      "credit_early_payoff",
    ].includes(action)
  ) {
    warnings.push("early_season_setup_allowed_before_first_result");
  }

  if ((action === "buy_players" || action === "sell_players") && !allowed) {
    warnings.push(getTransferWindowStatus(gameState).reason ?? "transfer_window_closed");
  }

  return {
    action,
    phase,
    allowed,
    reason,
    warnings,
  };
}

/**
 * Anti-cheese Teil B (B.5): the season-long training-intensity LOCK is REMOVED.
 *
 * The lock existed because training intensity used to feed a single season-end batch calculation, so a
 * team could run "leicht" all season and flip to "hart" right before the season-end booking. That cheese
 * no longer works: training is now accumulated PER MATCHDAY (see `seasonTrainingAccumulator` /
 * `buildOrganicSeasonProgression`'s `accumulatedBaseTrainingBudget`) — a late "hart" switch only affects
 * the few matchdays it is actually active for. Mid-season intensity changes are therefore now allowed
 * for the human player; the AI's change cadence is throttled separately (see ai-manager-apply-service).
 *
 * Kept (always `false`) so existing callers / UI hints degrade gracefully to "never locked".
 */
export function isTrainingIntensityLockedForSeason(_gameState: GameState): boolean {
  return false;
}
