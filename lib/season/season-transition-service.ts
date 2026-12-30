import { randomUUID } from "node:crypto";

import { buchePraegungSaisonende } from "@/lib/persoenlichkeit/praegung";
import { fuehreNachrueckRunden } from "@/lib/ai/mehr-wechsel-runden";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { gleicheTransferGeldAbUndSpeichere } from "@/lib/market/transfer-geld-sofort";
import { fuehreAuslandsKaufRunde } from "@/lib/ai/ki-ausland-runde";
import { allesOderNichts, gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import { auslandMarktAktivFuer } from "@/lib/resolve/ausland-markt";
import { fuehreAuslandsKaderSicherungAus } from "@/lib/schatten/schatten-spielstand";
import { fuehreAuslandsWechselFensterAus } from "@/lib/schatten/auslands-angebote";
import { fuehreKaufVormerkungenAus } from "@/lib/market/kauf-vormerkung";
import { fuehreVerkaufsVormerkungenAus } from "@/lib/market/verkauf-vormerkung";
import { fuehreVerlaengerungVormerkungenAus } from "@/lib/contracts/verlaengerung-vormerkung";
import { transferImmerAktiv } from "@/lib/market/vormerk-regel";
import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { istWechselFensterOffen, transferWechselAktiv } from "@/lib/market/transfer-wechsel-fenster";
import { vertragsentscheidungSperrgruende } from "@/lib/contracts/vertragsentscheidung";
import { fuehreNachkaufNachAusland } from "@/lib/ai/nachkauf-nach-ausland";
import type { GamePhase, GameState, SeasonTransitionState } from "@/lib/data/olyDataTypes";
import { AI_MARKET_APPLY_CONFIRM_TOKEN } from "@/lib/ai/ai-market-plan-apply-contract";
import { runTransferWindowSession } from "@/lib/ai/ai-transfer-window-session-service";
import { zieheSaisonstandGuvNachImSaisonendfenster } from "@/lib/finance/season-guv-nachbuchung";
import { buildFormCardSeasonUsageAudit } from "@/lib/lineups/legacy-lineup-modifiers";
import { isTransferMarketPhaseOpen } from "@/lib/market/transfer-window-policy";
import { istTransferfensterGemeinsam } from "@/lib/market/transferfenster-gemeinsam";
import { persistGameStateWithMaterializedDerivations } from "@/lib/foundation/materialize-season-derivations";
import { isSeasonComplete } from "@/lib/season/season-completion-state";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { applySeasonEndPotentialUpdates } from "@/lib/progression/player-potential-service";
import { runSeasonEndProgressionBatch } from "@/lib/progression/season-end-progression-batch";
import { computeSeasonEndContractTickMitVerkaufsabsicht } from "@/lib/contracts/ki-verkaufsabsicht-saisonende";
import { patchSeasonSnapshotMarketValueAfterProgression } from "@/lib/season/season-snapshot-service";
import { buildSeasonReview, type SeasonReview } from "@/lib/season/season-review-service";
import { getNextStepAfter, getPhaseAfterStep, isStepBehind } from "@/lib/season/season-transition-chain";
import { getSeasonEndPayoutStatus } from "@/lib/season/season-end-sponsor-payout-status";
import { SEASON_TRANSITION_STEPS, type SeasonTransitionStepId } from "@/lib/season/season-transition-steps";
import { applyDefaultTrainingFieldsToRosteredPlayers } from "@/lib/training/player-training-backfill";
import { meldeWechselSchritt } from "@/lib/season/wechsel-fortschritt";
import { kiKauftErstInDerPreseason } from "@/lib/season/nachhol-runden";
import { fuehreKarriereEndenAus, karriereendenZeigen } from "@/lib/alter/karriere-ende";

// Audit R2/V1: Phasen, die der Saisonübergang NICHT auf "season_review" zurücksetzen darf (der User ist im
// Saisonende-Wizard bereits über den Review hinaus). undefined/season_active/season_completed/season_review
// sind NICHT enthalten → dort wird korrekt auf "season_review" gesetzt.
const SEASON_TRANSITION_POST_REVIEW_PHASES = new Set<GamePhase>([
  "season_rewards",
  "player_development",
  "karriereenden",
  "season_end_management",
  "transfer_sell_phase",
  "transfer_buy_phase",
  "lineup_setup",
  "next_season_ready",
]);

// Die Liste ist nach `season-transition-steps.ts` gewandert, damit die Kette sie nutzen kann,
// ohne einen Zyklus ueber diesen Service zu bauen. Re-Export, damit die bestehenden Importeure
// dieses Moduls unveraendert weiterlaufen.
export { SEASON_TRANSITION_STEPS };
export type { SeasonTransitionStepId };

export type SeasonTransitionStepPreview = {
  stepId: SeasonTransitionStepId;
  label: string;
  status: "open" | "ready" | "applied" | "blocked";
  preview: string;
  warnings: string[];
  blockingReasons: string[];
  canApply: boolean;
};

export type SeasonTransitionPreview = {
  ok: boolean;
  dryRun: boolean;
  applied?: boolean;
  productiveWrites: false;
  gamePhase: GamePhase;
  canCompleteSeason: boolean;
  disabledReason: string | null;
  transition: SeasonTransitionState;
  steps: SeasonTransitionStepPreview[];
  seasonReview: SeasonReview;
  warnings: string[];
  blockingReasons: string[];
  saveContext: {
    saveId: string;
    fromSeasonId: string;
    toSeasonId: string;
  };
};

const STEP_LABELS_GEMEINSAM: Partial<Record<SeasonTransitionStepId, string>> = {
  // Gemeinsames Transferfenster (Chris 18.11.): an diesen beiden Stationen wird nicht mehr gehandelt.
  transfer_sell_phase: "Verträge",
  transfer_buy_phase: "Transferfenster folgt",
};

function stepLabel(stepId: SeasonTransitionStepId): string {
  return (istTransferfensterGemeinsam() ? STEP_LABELS_GEMEINSAM[stepId] : undefined) ?? STEP_LABELS[stepId];
}

const STEP_LABELS: Record<SeasonTransitionStepId, string> = {
  season_check: "Saison prüfen",
  season_review: "Saisonrückblick",
  season_rewards: "Finanzen",
  player_development: "Spielerentwicklung",
  karriereenden: "Karriereenden",
  season_end_management: "Training / Ziele",
  transfer_sell_phase: "Verkäufe",
  transfer_buy_phase: "Käufe",
  lineup_setup: "Setup neue Saison",
  next_season_ready: "Neue Saison starten",
};

const PHASE_TO_STEP: Partial<Record<GamePhase, SeasonTransitionStepId>> = {
  season_completed: "season_check",
  season_review: "season_review",
  season_rewards: "season_rewards",
  player_development: "player_development",
  karriereenden: "karriereenden",
  season_end_management: "season_end_management",
  transfer_sell_phase: "transfer_sell_phase",
  transfer_buy_phase: "transfer_buy_phase",
  lineup_setup: "lineup_setup",
  next_season_ready: "next_season_ready",
};

export function resolveGamePhase(gameState: Pick<GameState, "gamePhase">): GamePhase {
  return gameState.gamePhase ?? "season_active";
}

/**
 * DER FINANZ-RIEGEL VOR DER SPIELERENTWICKLUNG.
 *
 * GEMELDET VON CHRIS: „natürlich muss die auszahlung und das ganze cash thema erzwungen sein
 * ohne das kommt man nicht in die neue season!"
 *
 * Der Schritt „Finanzen" (`season_rewards`) hat bisher nur die Phase weitergeschaltet. Die
 * eigentliche Buchung — Sponsorgeld, Preisgeld, Apron-Abrechnung, Kredite — läuft über den
 * eigenen, bestätigten Weg (`cash-prize-apply-service`) und war damit ÜBERSPRINGBAR: ein Klick
 * weiter, und die Kette lief bis in die neue Saison, ohne dass je Geld geflossen wäre. In der
 * Saisonbilanz fehlten dann Sponsoreinnahme und Gehaltsabzug, und der eingefrorene Cash-Stand
 * (`cashSeasonEnd`, direkt vor den Verkäufen) hielt einen Kontostand fest, den es so nie gab.
 *
 * Warum GENAU hier und nicht direkt vor der Verkaufsphase: Der Freeze der Saisonwerte hängt am
 * Ende von `player_development`, also eine Station HINTER diesem Schritt. Ein Riegel erst vor
 * `transfer_sell_phase` käme zu spät — der Kontostand wäre dann schon eingefroren, bevor das
 * Sponsorgeld drauf ist.
 *
 * Warum `getSeasonEndPayoutStatus` und nicht das Audit-Log: „der Schritt wurde ausgelöst" und
 * „das Geld liegt auf dem Konto" sind zwei verschiedene Dinge (siehe
 * `season-end-sponsor-payout-status.ts`) — und der Unterschied ist auf einem echten Spielstand
 * schon einmal aufgetreten. `pending_payout` zählt hier als NICHT erledigt.
 */
export const SEASON_REWARDS_PENDING_REASON = "season_end_cash_settlement_pending";

export function isSeasonEndCashSettlementPending(gameState: GameState): boolean {
  return getSeasonEndPayoutStatus(gameState, gameState.season.id) !== "paid";
}

function parseSeasonNumber(gameState: GameState) {
  const idNumber = gameState.season.id.match(/(\d+)$/)?.[1];
  const nameNumber = gameState.season.name.match(/(\d+)$/)?.[1];
  return Math.max(1, Number(idNumber ?? nameNumber ?? gameState.season.year ?? 1) || 1);
}

function getNextSeasonId(gameState: GameState) {
  return `season-${parseSeasonNumber(gameState) + 1}`;
}

// Die Definition steht in `lib/season/season-completion-state.ts` — hier nur der Re-Export, damit die
// bisherigen Importpfade (Season-Completion, Debug-Bootstrap, Tests) unveraendert bleiben.
export { isSeasonComplete };

function buildTransitionState(save: PersistedSaveGame, input?: { status?: SeasonTransitionState["status"]; currentStep?: SeasonTransitionStepId }) {
  const existing = save.gameState.seasonTransition;
  return {
    transitionId: existing?.transitionId ?? `season-transition-${randomUUID()}`,
    fromSeasonId: save.gameState.season.id,
    toSeasonId: existing?.toSeasonId ?? getNextSeasonId(save.gameState),
    currentStep: input?.currentStep ?? existing?.currentStep ?? "season_check",
    status: input?.status ?? existing?.status ?? "preview",
    completedSteps: existing?.completedSteps ?? [],
    warnings: existing?.warnings ?? [],
    errors: existing?.errors ?? [],
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    appliedAt: existing?.appliedAt,
    // Die Erledigt-Marker muessen den Neuaufbau ueberleben, sonst laufen ihre Schritte erneut. Der
    // Entwicklungs-Marker wurde bisher weiter unten von Hand nachgereicht; hier stehen beide an
    // derselben Stelle, damit der naechste Marker nicht wieder vergessen wird.
    progressionAppliedForSeasonId: existing?.progressionAppliedForSeasonId ?? null,
    aiSeasonEndSellsAppliedForSeasonId: existing?.aiSeasonEndSellsAppliedForSeasonId ?? null,
  } satisfies SeasonTransitionState;
}

function buildStepPreviews(save: PersistedSaveGame, transition: SeasonTransitionState, seasonComplete: boolean) {
  const currentStep = transition.currentStep as SeasonTransitionStepId;
  const currentIndex = Math.max(0, SEASON_TRANSITION_STEPS.indexOf(currentStep));
  const completed = new Set(transition.completedSteps);
  const rosterCount = save.gameState.rosters.length;
  const transferCount = save.gameState.transferHistory.length;
  const lineupCount = save.gameState.seasonState.lineupDrafts?.length ?? 0;
  const formCardCount = save.gameState.seasonState.formCards?.length ?? 0;
  const formCardUsageAudit = buildFormCardSeasonUsageAudit(save.gameState, save.gameState.season.id);
  const cashSettlementPending = isSeasonEndCashSettlementPending(save.gameState);

  return SEASON_TRANSITION_STEPS.map((stepId, index) => {
    const blockingReasons =
      stepId === "season_check" && !seasonComplete
        ? ["last_matchday_not_completed"]
        : stepId === "season_rewards" && cashSettlementPending
          ? [SEASON_REWARDS_PENDING_REASON]
          : [];
    const warnings = [
      stepId === "season_rewards" ? "uses_existing_prize_facility_cash_sources_only" : null,
      stepId === "season_rewards" && formCardUsageAudit.unusedNegativeCards > 0
        ? `unused_negative_formcards_penalty:${formCardUsageAudit.negativePenaltyPoints}`
        : null,
      stepId === "season_rewards" && formCardUsageAudit.unusedPositiveCards > 0
        ? `unused_positive_formcards_expire:${formCardUsageAudit.unusedPositiveCards}`
        : null,
      stepId === "player_development" ? "preview_only_no_attribute_writes" : null,
      stepId === "transfer_sell_phase" ? "human_teams_manual_only" : null,
      stepId === "transfer_buy_phase" ? "buy_after_sell_only" : null,
      stepId === "next_season_ready" ? "next_season_apply_requires_preseason_confirm" : null,
    ].filter((entry): entry is string => Boolean(entry));
    const previewByStep: Record<SeasonTransitionStepId, string> = {
      season_check: seasonComplete ? "Letzter Spieltag ist abgeschlossen." : "Letzter Spieltag ist noch nicht abgeschlossen.",
      season_review: `Rückblick liest Saisonstand, ${transferCount} Transfers und Kaderdaten.`,
      season_rewards: cashSettlementPending
        ? "Preisgeld, Sponsorgeld, Facility-Unterhalt und Apron sind noch nicht gebucht. Erst die Saisonende-Abrechnung ausführen — danach geht es weiter."
        : formCardUsageAudit.unusedCards > 0
          ? `Preview liest Preisgeld, Sponsor, Facilities; Formkarten offen: ${formCardUsageAudit.unusedCards} (${formCardUsageAudit.unusedNegativeCards} negative = ${formCardUsageAudit.negativePenaltyPoints} Strafpunkte, positive verfallen).`
          : "Preview liest Preisgeld, Sponsor, Facility-Unterhalt und Facility-Income. Alle Formkarten wurden verbraucht.",
      player_development: `Preview berechnet die organische Saisonende-Entwicklung für ${rosterCount} aktive Spieler (identisch zum Apply, ohne Attribut-Writes bis zur Bestätigung).`,
      karriereenden: "Zeigt, wer die Karriere beendet und wer als Wiedergeburt zurückkommt. Die Verträge der Karriereenden sind ohne Zahlung beendet.",
      season_end_management: `Training, Gebäude, Scouting und Board-Hinweise als Vorschau; ${formCardCount} Formkarten im Save.`,
      transfer_sell_phase: istTransferfensterGemeinsam()
        ? "KI-Teams verlängern ihre Verträge; verkauft wird erst im Transferfenster der neuen Saison. Human-Teams bleiben manuell."
        : "AI-Verkäufe werden später über Sell-Service vorbereitet; Human-Teams bleiben manuell.",
      transfer_buy_phase: istTransferfensterGemeinsam()
        ? "Reine Durchgangsstation: am Saisonende wird nicht gehandelt. Kaufen und Verkaufen (Mensch wie KI) laufen gemeinsam im Transferfenster der neuen Saison, vor Spieltag 1; Verkaufserlöse sind dort sofort frei."
        : "Reine Durchgangsstation: am Saisonende kauft niemand mehr. Käufe (Mensch wie KI) laufen erst im Kauffenster der neuen Saison; die Verkaufserlöse sind dort das Budget.",
      lineup_setup: `${lineupCount} gespeicherte Lineups würden für neue Season geprüft/resetet.`,
      next_season_ready: "Neue Saison startet ueber den bestaetigten Pre-Season Workflow.",
    };
    // Ein Schritt ist erledigt, sobald die PHASE ueber ihn hinaus ist — nicht erst, wenn er in
    // `completedSteps` steht. Die Phase liegt im Save und steuert alle Gates; `completedSteps` ist
    // nur die Beschriftung und fehlt z. B. bei Saves aus dem Admin-Runner oder aus einem Import.
    const behind = isStepBehind(stepId, currentStep);
    // HIER stand `canApply: false` — fest verdrahtet fuer JEDEN Schritt. Das war die Sackgasse:
    // der Assistent zeigte die komplette Kette an, aber kein Schritt war je anwendbar, also blieb
    // die Phase auf `season_review` stehen. Verkaufen (nur in `preseason_management` und
    // `transfer_sell_phase` offen) und die Awards (`season_rewards`) waren damit unerreichbar.
    const canApply = blockingReasons.length === 0 && index === currentIndex && getPhaseAfterStep(stepId) !== null;
    return {
      stepId,
      label: stepLabel(stepId),
      status:
        blockingReasons.length > 0
          ? "blocked"
          : behind || completed.has(stepId)
            ? "applied"
            : index === currentIndex
              ? "ready"
              : "open",
      preview: previewByStep[stepId],
      warnings,
      blockingReasons,
      canApply,
    } satisfies SeasonTransitionStepPreview;
  });
}

export function buildSeasonTransitionPreview(save: PersistedSaveGame): SeasonTransitionPreview {
  const gamePhase = resolveGamePhase(save.gameState);
  const seasonComplete = isSeasonComplete(save.gameState);
  const currentStep = PHASE_TO_STEP[gamePhase] ?? "season_check";
  const transition = buildTransitionState(save, { status: "preview", currentStep });
  const disabledReason = seasonComplete ? null : "last_matchday_not_completed";
  const steps = buildStepPreviews(save, transition, seasonComplete);
  const seasonReview = buildSeasonReview(save.gameState);
  const warnings = [...new Set([...steps.flatMap((step) => step.warnings), ...seasonReview.warnings])];
  const blockingReasons = disabledReason ? [disabledReason] : [];

  return {
    ok: blockingReasons.length === 0,
    dryRun: true,
    productiveWrites: false,
    gamePhase,
    canCompleteSeason: seasonComplete,
    disabledReason,
    transition,
    steps,
    seasonReview,
    warnings,
    blockingReasons,
    saveContext: {
      saveId: save.saveId,
      fromSeasonId: save.gameState.season.id,
      toSeasonId: transition.toSeasonId,
    },
  };
}

type SeasonTransitionStartCompute =
  | { blocked: SeasonTransitionPreview }
  | { nextGameState: GameState; transition: SeasonTransitionState };

/**
 * Rechnet den Einstieg der Kette (`season_check` → `season_review`) im Speicher — OHNE zu
 * schreiben. `startSeasonTransition` haengt nur noch den einen Persistenz-Aufruf dran;
 * `advanceSeasonTransitionToTransferWindow` ruft diese Funktion direkt und reicht das Ergebnis
 * im Speicher weiter, statt jeden Hop einzeln zu schreiben und neu zu laden (siehe dort).
 */
function computeStartSeasonTransition(save: PersistedSaveGame): SeasonTransitionStartCompute {
  const preview = buildSeasonTransitionPreview(save);
  if (!preview.canCompleteSeason) {
    return {
      blocked: {
        ...preview,
        dryRun: false,
        applied: false,
        transition: {
          ...preview.transition,
          status: "failed",
          errors: [...preview.transition.errors, "last_matchday_not_completed"],
        },
      },
    };
  }
  const transition = buildTransitionState(save, { status: "preview", currentStep: "season_review" });
  // Idempotenz-Guard (mirror von season-completion-service): die Season-End-Potenzial-Updates driften die
  // hiddenPotentialScore deterministisch um einen seed-basierten Delta. `isSeasonComplete` bleibt nach dem
  // ersten Übergang WEITERHIN true (gamePhase = "season_review"), sodass ein erneuter Aufruf (Doppelklick,
  // Reload, zweiter Tab, API-Retry, oder das Nebeneinander von „Saison abschließen" und „Abschluss-Run")
  // die Drift SONST ligaweit ein zweites Mal anwenden würde. Ist der Übergang bereits gelaufen
  // (gamePhase === "season_review"), das Potenzial NICHT erneut driften — der bestehende Wert bleibt stehen.
  const alreadyTransitioned = save.gameState.gamePhase === "season_review";
  const updatedPlayerPotential = alreadyTransitioned
    ? save.gameState.playerPotential
    : applySeasonEndPotentialUpdates({
        saveId: save.saveId,
        seasonId: save.gameState.season.id,
        gameState: save.gameState,
      });
  const nextGameState: GameState = {
    ...save.gameState,
    // Audit R2/V1: NICHT hart auf "season_review" zurücksetzen, wenn der User im Wizard schon WEITER ist.
    // Der Übergang setzt "season_review" nur, solange die Phase noch nicht über den Review hinaus ist
    // (undefined/season_active/season_completed/season_review). Ist sie bereits in einer Post-Review-Phase
    // (season_rewards, player_development, …), bleibt sie erhalten — ein erneuter Abschluss-Trigger wirft
    // den Fortschritt sonst zurück.
    gamePhase: SEASON_TRANSITION_POST_REVIEW_PHASES.has(save.gameState.gamePhase as GamePhase)
      ? save.gameState.gamePhase
      : "season_review",
    seasonTransition: transition,
    playerPotential: updatedPlayerPotential,
  };
  return { nextGameState, transition };
}

export function startSeasonTransition(
  save: PersistedSaveGame,
  persistence: PersistenceService = createPersistenceService(),
): SeasonTransitionPreview {
  const computed = computeStartSeasonTransition(save);
  if ("blocked" in computed) {
    return computed.blocked;
  }
  persistGameStateWithMaterializedDerivations(persistence, save.saveId, computed.nextGameState);

  return {
    ...buildSeasonTransitionPreview({ ...save, gameState: computed.nextGameState }),
    dryRun: false,
    applied: true,
    transition: computed.transition,
  };
}

/**
 * Einen Schritt des Saisonende-Assistenten anwenden und die Phase auf die naechste Station
 * schalten.
 *
 * DAS WAR DIE LUECKE. Die Kette existierte als Liste, die Zuordnung Phase→Schritt existierte,
 * nur schaltete nichts je weiter — `canApply` stand fest auf `false`, und die einzige schreibende
 * Funktion (`startSeasonTransition`) kam nie ueber `season_review` hinaus. Dadurch waren
 * `preseason_management` und `transfer_sell_phase` unerreichbar, und weil VERKAUFEN genau an
 * diesen beiden Phasen haengt, war es nach dem ersten Spieltag einer Saison dauerhaft zu.
 *
 * Der erste Schritt (`season_check`) laeuft bewusst weiter ueber `startSeasonTransition`: dort
 * haengt der Idempotenz-Guard fuer die Potenzial-Drift, den ein zweiter Weg sonst umgehen wuerde.
 *
 * KEIN Schritt fuehrt hier wirtschaftliche Effekte aus (Preisgeld, XP). Die haben eigene, jeweils
 * bestaetigte Wege (`cash-prize-apply-service`, `season-end-xp-apply-service`); sie hier
 * mitlaufen zu lassen hiesse, dieselbe Buchung an zwei Stellen ausloesen zu koennen. Das
 * Weiterschalten ist deshalb absichtlich NICHT an sie gekoppelt — es oeffnet die Phase, in der
 * sie stattfinden.
 */
type SeasonTransitionAdvanceCompute =
  | { status: "blocked" | "chain_complete"; preview: SeasonTransitionPreview }
  | { status: "advanced"; appliedStep: SeasonTransitionStepId; nextGameState: GameState; transition: SeasonTransitionState };

/**
 * Rechnet EINEN Schritt der Kette im Speicher — OHNE zu schreiben. `advanceSeasonTransitionStep`
 * haengt nur noch den einen Persistenz-Aufruf dran; die Mehrfach-Schleife
 * (`advanceSeasonTransitionToTransferWindow`) ruft diese Funktion direkt und reicht den
 * Zwischenstand im Speicher weiter, statt nach jedem Hop zu schreiben und den Save per
 * `getSaveById` neu einzulesen. Bei bis zu sechs Hops auf einem grossen Save (32 Teams, ~3000
 * Spieler, ~16 MB) waren das mehrere Sekunden reine Persistenz, bevor ueberhaupt Fachlogik lief —
 * siehe Perf-Befund im PR.
 *
 * Fachlich unveraendert gegenueber vorher: dieselbe Reihenfolge an Pruefungen und derselbe Inhalt
 * pro Zweig, nur ohne den Schreib-Aufruf am Ende.
 */
function computeSeasonTransitionAdvance(
  save: PersistedSaveGame,
  persistence: PersistenceService,
): SeasonTransitionAdvanceCompute {
  const preview = buildSeasonTransitionPreview(save);
  const currentStep = preview.transition.currentStep as SeasonTransitionStepId;

  // Solange der letzte Spieltag nicht durch ist, faengt die Kette gar nicht erst an.
  if (!preview.canCompleteSeason) {
    return {
      status: "blocked",
      preview: {
        ...preview,
        ok: false,
        dryRun: false,
        applied: false,
        blockingReasons: [...new Set([...preview.blockingReasons, "last_matchday_not_completed"])],
      },
    };
  }

  /**
   * DER RIEGEL GREIFT HIER, nicht nur in der Vorschau.
   *
   * `buildStepPreviews` setzt zwar `canApply: false`, aber diese Funktion hat die
   * Schritt-Blocker nie gelesen — sie prueft nur `canCompleteSeason`. Ein Aufruf der Route
   * (oder die Mehrfach-Schleife weiter unten) waere also glatt durchgelaufen, waehrend die
   * Oberflaeche den Knopf ausgraut. Ein Riegel, der nur den Knopf sperrt, ist keiner.
   */
  if (currentStep === "season_rewards" && isSeasonEndCashSettlementPending(save.gameState)) {
    return {
      status: "blocked",
      preview: {
        ...preview,
        ok: false,
        dryRun: false,
        applied: false,
        blockingReasons: [...new Set([...preview.blockingReasons, SEASON_REWARDS_PENDING_REASON])],
      },
    };
  }

  // Der Einstieg behaelt seinen eigenen Weg — wegen des Drift-Guards, siehe oben.
  if (currentStep === "season_check") {
    const started = computeStartSeasonTransition(save);
    if ("blocked" in started) {
      return { status: "blocked", preview: started.blocked };
    }
    return { status: "advanced", appliedStep: currentStep, nextGameState: started.nextGameState, transition: started.transition };
  }

  const nextPhase = getPhaseAfterStep(currentStep);
  if (!nextPhase) {
    // Ende der Kette: ab hier legt der Pre-Season-Workflow die neue Saison an, nicht dieser Weg.
    return {
      status: "chain_complete",
      preview: {
        ...preview,
        ok: false,
        dryRun: false,
        applied: false,
        blockingReasons: [...new Set([...preview.blockingReasons, "season_transition_chain_complete"])],
      },
    };
  }

  const nextStep = getNextStepAfter(currentStep) ?? currentStep;

  /**
   * DER SCHRITT „SPIELERENTWICKLUNG" RECHNET JETZT WIRKLICH.
   *
   * GEMELDET: „Kannst du dafuer sorgen, dass nach MD10 bevor man verkaufen kann die
   * Trainingsupgrades der spieler schon durch laufen und die neuen Marktwerte dann verfuegbar
   * sind? erst DANN darf wirklich verkauft werden."
   *
   * Vorher schaltete dieser Schritt nur die Phase weiter — die Entwicklung lief erst beim Start
   * der NEUEN Saison, also hinter dem Transferfenster. Man verkaufte damit zu Marktwerten, die
   * der Spieler zu diesem Zeitpunkt schon nicht mehr hatte: ein Spieler, der ueber den Sommer
   * zulegt, ging zum alten Preis weg.
   *
   * Die Reihenfolge in der Kette stimmte laengst (`player_development` liegt VOR
   * `transfer_sell_phase`) — es fehlte nur, dass der Schritt seine eigene Arbeit tut.
   *
   * Der Marker sorgt dafuer, dass es bei EINEM Mal bleibt: der Pre-Season-Workflow ueberspringt
   * die Materialisierung, wenn sie fuer diese Saison schon gelaufen ist. Ohne ihn liefe die
   * Entwicklung zweimal und jeder Spieler bekaeme seinen Saisonsprung doppelt.
   */
  let progressionSave = save;
  let progressionWarnings: string[] = [];
  const abgeschlosseneSaisonId = save.gameState.season.id;
  const entwicklungSchonGelaufen =
    save.gameState.seasonTransition?.progressionAppliedForSeasonId === abgeschlosseneSaisonId;

  let entwicklungGelaufen = entwicklungSchonGelaufen;

  if (currentStep === "player_development" && !entwicklungSchonGelaufen) {
    /**
     * SCHEITERT DIE ENTWICKLUNG, SPERRT SIE DEN WEG TROTZDEM NICHT.
     *
     * Die naheliegende Fassung waere, bei Blockern abzubrechen — dann bliebe die Phase stehen,
     * bis die Entwicklung sauber durchlaeuft. Genau das waere hier aber die schlechtere
     * Entscheidung: dieser Ablauf hatte schon einmal eine Sackgasse ("ich haenge in MD10, wie
     * komme ich sauber in den naechsten schritt"), und ein blockierter Saisonuebergang sperrt
     * Vertragsverlaengerungen und Verkaeufe gleich mit aus.
     *
     * Also: weiterschalten, aber ehrlich. Der Marker wird NUR gesetzt, wenn wirklich gerechnet
     * wurde — so holt der Saisonstart die Entwicklung nach, statt sie stillschweigend zu
     * verlieren, und die Warnung sagt, dass die Marktwerte in diesem Durchgang noch die alten
     * sind.
     */
    try {
      const batch = runSeasonEndProgressionBatch({ save, persistence, persistFinalState: false });
      if (batch.blockingReasons.length > 0) {
        progressionWarnings = [
          ...batch.warnings,
          `season_end_progression_deferred:${batch.blockingReasons.join("|")}`,
        ];
      } else {
        progressionSave = batch.save;
        progressionWarnings = batch.warnings;
        entwicklungGelaufen = true;
      }
    } catch (error) {
      progressionWarnings = [
        `season_end_progression_failed:${error instanceof Error ? error.message : "unknown"}`,
      ];
    }
  }

  /**
   * DEN SAISONSTAND EINFRIEREN — am Ende von `player_development`, IMMER.
   *
   * Chris' Regel: „der richtige snapshot Wert fuer marktwert und Cash am ende von season 1 ist nach
   * MD10 aber vor Eroeffnung des transfermarktes! quasi in dem Schritt wo die Sponsoren gebucht
   * werden gehaelter abgehen etc. am ende davon wird der snapshot fuer die history gemacht."
   *
   * Dieser Hop ist genau dieser Punkt: die Abrechnung liegt hinter uns (der Riegel auf
   * `season_rewards` laesst niemanden ohne sie hierher), die Entwicklung ist gerechnet — und die
   * naechste Phase (`season_end_management`) OEFFNET den Transfermarkt
   * (`TRANSFER_SELL_PHASES`, transfer-window-policy.ts). Was danach eingefroren wird, ist der Stand
   * nach den ersten Verkaeufen.
   *
   * Fuer den MARKTWERT hatte Chris denselben Punkt gewaehlt: „MW Werte können gerne NACH Apply von
   * Training und MW-Neuberechnung übernommen werden, weil Training soll übernommen werden bevor
   * Spieler verkauft werden." Genau das ist hier passiert — `runSeasonEndProgressionBatch` (oben)
   * rechnet Entwicklung UND Marktwerte neu, und verkauft ist noch nichts.
   *
   * WARUM AUSSERHALB DES ERFOLGSZWEIGS. Der Freeze hing bisher IM `else` der Entwicklung — er lief
   * also nur, wenn die Entwicklung in genau diesem Hop erfolgreich rechnete. Drei reale Faelle
   * fielen damit durch:
   *   • Die Entwicklung lief in einem frueheren Anlauf schon (`progressionAppliedForSeasonId`) —
   *     dann ueberspringt der Block oben alles, inklusive Freeze.
   *   • Sie meldet Blocker (`season_end_progression_deferred`).
   *   • Sie wirft.
   * In allen dreien blieb nur das Netz eine Station spaeter (`transfer_sell_phase`) — und da ist
   * der Markt schon offen. Der Freeze ist write-once je Feld und legt bei Bedarf selbst einen
   * Schnappschuss an; ihn immer laufen zu lassen kostet nichts und schliesst das Fenster.
   */
  if (currentStep === "player_development") {
    const eingefroren = patchSeasonSnapshotMarketValueAfterProgression(
      progressionSave.gameState,
      abgeschlosseneSaisonId,
    );
    if (eingefroren.patched) {
      progressionSave = { ...progressionSave, gameState: eingefroren.gameState };
    } else {
      progressionWarnings = [
        ...progressionWarnings,
        `season_end_market_value_freeze_skipped:${abgeschlosseneSaisonId}`,
      ];
    }
  }

  /**
   * DIE VERTRAEGE ALTERN, BEVOR UEBER SIE ENTSCHIEDEN WIRD.
   *
   * GEMELDET VON CHRIS: „zum zeitpunkt der verlängerung müsste wenn da vertrag läuft aus die
   * vertragslänge von allen doch schon um 1 reduziert sein oder nicht?"
   *
   * Ja — und genau das passierte nicht. Der Schritt, der das tut (`applySeasonEndContractTick`),
   * war vollstaendig gebaut: Dienst da, Route da (`stepId: "contract_renewal"`), im Cockpit als
   * Karte „Verlaengern" sichtbar. Nur konnte ihn NIEMAND ausloesen. Die Karte ist reine Anzeige
   * ohne Knopf, und im Client gibt es genau zwei Aufrufe der Workflow-Route: die Vorschau und
   * „Neue Saison starten". Keinen mit `contract_renewal`.
   *
   * Der Tick lief dadurch nur noch als Nebenwirkung IM Saisonstart (`buildNextSeasonGameState`)
   * — also erst, wenn die Verlaengerungsphase laengst vorbei war. Am gemeldeten Spielstand
   * gemessen: 288 von 339 Vertraegen standen auf Laufzeit 1, kein einziger auf 0, und
   * `hasSeasonEndContractTickApplied` war false. „Laeuft aus" stand ueberall, entschieden werden
   * konnte nichts.
   *
   * WARUM HIER: dieser Hop schaltet auf `season_end_management` — die Phase, in der verlaengert
   * und verkauft wird. Danach steht jeder auslaufende Vertrag eines menschlichen Teams auf
   * Laufzeit 0 mit Status `renewal_pending`, und eine Verlaengerung ueber N Saisons gibt auch N.
   * Es ist derselbe Gedanke, aus dem eine Zeile weiter oben die Spielerentwicklung in diesem
   * Schritt rechnet statt im naechsten: der Schritt tut seine eigene Arbeit, statt sie dem
   * Saisonstart zu ueberlassen, hinter dem Fenster, in dem sie gebraucht wird.
   *
   * NACH dem Marktwert-Freeze und nicht davor: der Freeze haelt den Stand VOR der Marktoeffnung
   * fest, und der Tick beruehrt keine Marktwerte — aber er bucht Abgangs-Cash. Erst einfrieren,
   * dann buchen haelt die Reihenfolge, die `patchSeasonSnapshotCashCarryOver` im Saisonstart
   * ohnehin voraussetzt.
   *
   * EINMAL, GARANTIERT: `computeSeasonEndContractTick` prueft selbst
   * (`hasSeasonEndContractTickApplied`) und ist ein Nichtstun, wenn die Alterung fuer diese
   * Saison schon gelaufen ist. Der Aufruf im Saisonstart bleibt deshalb unveraendert stehen und
   * faengt Spielstaende ab, die diesen Hop nie gesehen haben.
   */
  /**
   * PRAEGUNG (30.12., Stempel `praegung`): einmal je Saison, solange Kader, Kapitaen, Ergebnisse und Gespraeche noch stehen, also VOR Karriereende,
   * Vertrags-Tick und Verkaeufen. Idempotent; ohne Regel dieselbe Referenz. Ein Fehler sperrt den Weg nicht (der Saisonstart holt es nach).
   */
  if (currentStep === "player_development") {
    try {
      const gepraegt = buchePraegungSaisonende(progressionSave.gameState);
      if (gepraegt !== progressionSave.gameState) progressionSave = { ...progressionSave, gameState: gepraegt };
    } catch (error) {
      progressionWarnings = [...progressionWarnings, `praegung_failed:${error instanceof Error ? error.message : "unknown"}`];
    }
  }

  /**
   * KARRIEREENDE (A4, 21.12., Stempel `karriereEnde`): die Charaktere, die am Spieltag 10 ihr Karriereende gezogen haben, verlassen jetzt Kader und Auslandsklub. Der Vertrag endet OHNE
   * Zahlung. Es steht VOR dem Vertrags-Tick (ein Rentner wird nie verlaengert oder mit Abloese verkauft) und NACH der Entwicklung und dem Marktwert-Freeze (seine letzte Staerke steht fest).
   * Idempotent ueber das Buch; ohne Regel dieselbe Referenz. Scheitert es, sperrt es den Weg nicht (wie die Alterung darunter), die Warnung sagt es.
   */
  if (currentStep === "player_development") {
    try {
      const mitKarriereEnden = fuehreKarriereEndenAus(save.saveId, progressionSave.gameState);
      if (mitKarriereEnden !== progressionSave.gameState) progressionSave = { ...progressionSave, gameState: mitKarriereEnden };
    } catch (error) {
      progressionWarnings = [...progressionWarnings, `karriere_ende_failed:${error instanceof Error ? error.message : "unknown"}`];
    }
  }

  let vertragsWarnungen: string[] = [];
  if (currentStep === "player_development") {
    try {
      // Mit der Verkaufsabsicht der KI (24.11., verkauf-restgehalt-24-11.md): wer im Fenster ohnehin verkauft wuerde, wird
      // nicht erst verlaengert und dann mit dem Restgehalt des neuen Vertrags abgeloest — sein Vertrag endet hier.
      const alterung = computeSeasonEndContractTickMitVerkaufsabsicht(progressionSave);
      if (alterung.applied) {
        progressionSave = { ...progressionSave, gameState: alterung.gameState };
        vertragsWarnungen = [
          `season_end_contract_tick_applied:${alterung.releasedPlayers}_freigegeben:${alterung.renewedPlayers}_verlaengert`,
        ];
      }
    } catch (error) {
      /**
       * SCHEITERT DIE ALTERUNG, SPERRT SIE DEN WEG NICHT — dieselbe Entscheidung wie bei der
       * Spielerentwicklung eine Zeile darueber. Ein blockierter Saisonuebergang sperrt
       * Verlaengerungen und Verkaeufe gleich mit aus, und der Saisonstart holt den Tick ohnehin
       * nach. Die Warnung sagt, dass die Vertraege in diesem Durchgang noch ungealtert sind.
       */
      vertragsWarnungen = [
        `season_end_contract_tick_failed:${error instanceof Error ? error.message : "unknown"}`,
      ];
    }
  }

  const transition: SeasonTransitionState = {
    ...preview.transition,
    status: "preview",
    currentStep: nextStep,
    completedSteps: [...new Set([...preview.transition.completedSteps, currentStep])],
    warnings: [...new Set([...preview.transition.warnings, ...progressionWarnings, ...vertragsWarnungen])],
    // Nur setzen, wenn wirklich gerechnet wurde — sonst holt der Saisonstart es nach.
    progressionAppliedForSeasonId: entwicklungGelaufen
      ? abgeschlosseneSaisonId
      : save.gameState.seasonTransition?.progressionAppliedForSeasonId ?? null,
  };
  /**
   * BEIM BETRETEN DER PHASE EINMAL NACHZIEHEN — der dritte Haken zu Meldung `1rh8lx`.
   *
   * Die beiden anderen hängen an den Buchungen selbst (Transfermarkt, Verträge). Der hier fängt
   * ab, was vor ihnen liegt: die Saisonende-Kette bucht Sponsor, Apron und Vorstandsziele NACH
   * dem Zeitpunkt, an dem `writeLocalCashPrizeApply` die GuV-Zeile schreibt. Wer die Phase betritt
   * und noch gar nichts getan hat, sähe im Finanzen-Reiter sonst weiterhin die eingefrorene
   * Hochrechnung — ohne dass eine Buchung den Nachzieher je ausgelöst hätte.
   *
   * Der Aufruf hängt am Phasenwechsel und nicht am Lesen, weil die Ableitung teuer ist (siehe die
   * Messungen in `season-guv-nachbuchung.ts`). Er ist idempotent und außerhalb des
   * Saisonende-Fensters ein Nichtstun — die Prüfung sitzt in der Funktion, nicht hier, damit es
   * nur EINE Stelle gibt, die entscheidet, was „Saisonende-Fenster" heißt.
   */
  /**
   * TRAININGSFELDER FÜR NEUE KADERSPIELER — Meldung `j53iox`: „der Flow hängt bei Training prüfen
   * fest - weiß nicht warum dabei müsste er auf die Einsatzliste verweisen, training ist erledigt."
   *
   * `isTeamTrainingComplete` verlangt, dass JEDER Kaderspieler einen `trainingMode` trägt. Gesetzt
   * wurde der bis hierher nur auf dem MARKT-Weg (`transfermarkt-local-service.ts` ruft
   * `applyDefaultTrainingFieldsToRosteredPlayers`). Wer über Draft, KI-Picks oder den
   * Saisonwechsel in einen Kader kommt, hatte keinen — und der Schritt konnte nie fertig werden,
   * ohne dass irgendetwas sagte, an welchem Spieler es liegt.
   *
   * NACHGEMESSEN an den fünf Live-Spielständen: T-G steht mit 8 von 8 Kaderspielern ohne
   * Trainingsmodus da, C-C mit 2 von 9 — beide mit Vertragsstatus `active`, es sind also keine
   * Karteileichen.
   *
   * HIER UND NICHT IM ALLGEMEINEN SCHREIBWEG: der Helfer kostet auf einem echten Spielstand
   * 611 µs je Aufruf (2984 Spieler) und ist KEIN Nichtstun — er füllt zusätzlich `trainingClass`
   * und lieferte selbst auf einem Stand mit vollständigem Training einen neuen Zustand zurück.
   * Beides verbietet den Einbau in `saveSingleplayerState`. Am Phasenwechsel fällt er einmal je
   * Saison an, genau wie die GuV-Nachbuchung eine Zeile weiter.
   */
  const nextGameState: GameState = zieheSaisonstandGuvNachImSaisonendfenster(
    applyDefaultTrainingFieldsToRosteredPlayers({
      ...progressionSave.gameState,
      gamePhase: nextPhase,
      seasonTransition: transition,
    }),
  );

  return { status: "advanced", appliedStep: currentStep, nextGameState, transition };
}

/**
 * Einen Schritt des Saisonende-Assistenten anwenden (Route-Aktion `advance_step`, ein Klick im Cockpit). Die Arbeit selbst steht in
 * `wendeStationAn`; hier nur: alles in einem Schreibvorgang, und ein zweiter Klick wartet (`allesOderNichts`).
 */
export async function advanceSeasonTransitionStep(
  save: PersistedSaveGame,
  persistence: PersistenceService = createPersistenceService(),
): Promise<SeasonTransitionPreview> {
  return allesOderNichts(save.saveId, () => wendeStationAn(persistence.getSaveById?.(save.saveId) ?? save, persistence));
}

/**
 * EINE STATION SAMT ALLEM, WAS AN IHR HAENGT — der einzige Weg, die Kette weiterzuschalten. Einzelschritt, „Verträge öffnen“ und
 * „Transferfenster öffnen“ rufen alle diese Funktion (vorher rechnete der Sammel-Knopf nur die Stationen ohne Nebenwirkungen: der
 * ganze Transfermarkt zum Saisonwechsel fiel aus).
 */
async function wendeStationAn(save: PersistedSaveGame, persistence: PersistenceService): Promise<SeasonTransitionPreview> {
  const computed = computeSeasonTransitionAdvance(save, persistence);
  if (computed.status !== "advanced") {
    return computed.preview;
  }
  /**
   * LETZTE GELEGENHEIT, DIE SAISON EINZUFRIEREN — direkt vor den Verkaeufen.
   *
   * Der Freeze laeuft eigentlich am Ende von `player_development`. Haengt er nur
   * dort, faellt er bei jeder gescheiterten oder uebersprungenen Entwicklung
   * ersatzlos aus — und genau das ist auf dem Live-Spielstand passiert: kein Team
   * trug `marketValueSeasonEnd`, die Historie fiel auf Werte der FOLGE-Saison
   * zurueck.
   *
   * Deshalb hier noch einmal, idempotent (write-once je Feld) und unabhaengig
   * davon, ob die Entwicklung durchlief. Ab der naechsten Zeile verkauft die KI;
   * was danach eingefroren wuerde, waere nicht mehr der Saisonstand.
   */
  const gameStateVorVerkaeufen =
    computed.appliedStep === "transfer_sell_phase"
      ? (patchSeasonSnapshotMarketValueAfterProgression(computed.nextGameState, save.gameState.season.id).gameState ??
        computed.nextGameState)
      : computed.nextGameState;
  persistGameStateWithMaterializedDerivations(persistence, save.saveId, gameStateVorVerkaeufen);

  /**
   * FENSTER ZUM SAISONWECHSEL OEFFNET (19.12., Stempel `transferWechsel`, lib/market/transfer-wechsel-fenster.ts): mit dem Schritt
   * `season_end_management` sind die Vertraege entschieden, die Phase steht jetzt auf `transfer_sell_phase`. Kauf-Vormerkungen aus der
   * zweiten Saisonhaelfte laufen hier, zum Preis von jetzt (Ablösefreie liegen schon auf dem Markt). Ohne Vormerkung oder ohne Regel ein
   * No-Op; ein Fehler kippt den bereits geschriebenen Schritt nicht.
   */
  /**
   * TRANSFERS IMMER (19.12., Stempel `transferImmer`, lib/market/vormerk-regel.ts): Verkaufs-Vormerkungen aus der zweiten Saisonhaelfte gehen, sobald die
   * Station ein Verkaufsfenster ist (jede Station der Saisonende-Kette); Verlaengerungs-Vormerkungen laufen, sobald die Vertraege offen sind (Hop
   * `player_development` -> `season_end_management`, nach der Alterung). Erst die Verkaeufe, dann die Verlaengerungen. Ohne Vormerkung ein No-Op
   * (nur der Spielstand im Speicher wird gefragt); ein Fehler kippt den bereits geschriebenen Schritt nicht.
   */
  /** Ein gescheiterter Block sperrt den Weg nicht, steht aber als Warnung im Spielstand. */
  const fehler: string[] = [];
  const merkeFehler = (block: string, error: unknown) => {
    console.error(`saisonwechsel: ${block} fehlgeschlagen`, error);
    fehler.push(`${block}_failed:${error instanceof Error ? error.message : "unknown"}`);
  };
  let gameStateNachVormerkung = gameStateVorVerkaeufen;
  const hatVormerkung =
    (gameStateVorVerkaeufen.seasonState.verkaufVormerkungen?.length ?? 0) > 0 ||
    (gameStateVorVerkaeufen.seasonState.verlaengerungVormerkungen?.length ?? 0) > 0;
  if (hatVormerkung && transferImmerAktiv(gameStateVorVerkaeufen)) {
    try {
      fuehreVerkaufsVormerkungenAus({ saveId: save.saveId, persistence });
      // Prueft selbst auf `season_end_management`. Nicht an den Schritt haengen: seit den Karriereenden liegt eine Station dazwischen.
      fuehreVerlaengerungVormerkungenAus({ saveId: save.saveId, persistence });
      gameStateNachVormerkung = persistence.getSaveById(save.saveId)?.gameState ?? gameStateVorVerkaeufen;
    } catch (error) {
      merkeFehler("saisonwechsel_vormerkungen", error);
    }
  }
  let gameStateNachFensterOeffnung = gameStateNachVormerkung;
  if (computed.appliedStep === "season_end_management" && istWechselFensterOffen(gameStateVorVerkaeufen)) {
    try {
      mitRechenMerker(() => {
      meldeWechselSchritt(1);
      const ausfuehrungen = fuehreKaufVormerkungenAus({ saveId: save.saveId, persistence, durchgang: "vor_angeboten", abgangFolgt: true });
      // ANGEBOTE ZWISCHEN TEAMS (20.12., Stempel `angebotVorgang`): im Fenster zum Saisonwechsel laufen die angenommenen Wechsel nach den Kaeufen der Vormerkliste.
      meldeWechselSchritt(2);
      const angebotsWechsel = fuehreAngeboteAus({ saveId: save.saveId, persistence, abschluss: false, auslandFolgt: true });
      // Mit Saisonkalender kaufen die KI-Klubs erst in Preseason Woche 2 (`lib/season/nachhol-runden.ts`); hier laufen nur die abgemachten Wechsel.
      const kauftSpaeter = kiKauftErstInDerPreseason(gameStateVorVerkaeufen);
      meldeWechselSchritt(3);
      if (!kauftSpaeter) angebotsWechsel.push(...fuehreNachrueckRunden({ saveId: save.saveId, persistence }));
      // AUSLAND_MARKT (22.12.): wie im Spieltagsabschluss schauen danach die KI-Klubs ins Ausland, und die Auslandsklubs bieten fuer unsere Spieler.
      let auslandsWechsel = 0;
      const stand = persistence.getSaveById(save.saveId)?.gameState;
      meldeWechselSchritt(4);
      if (stand && auslandMarktAktivFuer(stand)) {
        gesammeltSpeichern(save.saveId, () => {
          if (!kauftSpaeter) auslandsWechsel += fuehreAuslandsKaufRunde({ saveId: save.saveId, persistence }).length;
          auslandsWechsel += fuehreAuslandsWechselFensterAus({ saveId: save.saveId, persistence }).neu;
          // KAUF_BEDARF: wer eben ans Ausland verkauft hat, sucht noch in diesem Fenster Ersatz (lib/ai/nachkauf-nach-ausland.ts).
          if (!kauftSpaeter) auslandsWechsel += fuehreNachkaufNachAusland({ saveId: save.saveId, persistence });
        });
      }
      // FESTE VERKÄUFE (22.12.): auch Einigungen, die auf einen angenommenen Verkauf gewartet haben, laufen in diesem zweiten Durchgang.
      // KADER_AM_WECHSEL (22.12.): jetzt sind alle Abgaenge des Fensters gebucht; Kaeufe, die nur am vollen Kader hingen, kommen noch dran.
      // Danach sichert sich das Ausland noch einmal auf den Mindestkader (der Jahresabschluss lief vor diesem Fenster).
      meldeWechselSchritt(5);
      angebotsWechsel.push(...fuehreAngeboteAus({ saveId: save.saveId, persistence, abschluss: false, nurAusfuehren: true }));
      ausfuehrungen.push(...fuehreKaufVormerkungenAus({ saveId: save.saveId, persistence }));
      fuehreAuslandsKaderSicherungAus({ saveId: save.saveId, persistence });
      if (ausfuehrungen.length > 0 || angebotsWechsel.length > 0 || auslandsWechsel > 0) {
        gameStateNachFensterOeffnung = persistence.getSaveById(save.saveId)?.gameState ?? gameStateVorVerkaeufen;
      }
      });
    } catch (error) {
      merkeFehler("saisonwechsel_fenster", error);
    }
  }

  if (computed.appliedStep === "transfer_sell_phase") meldeWechselSchritt(6);
  const nachVerkaeufen = await runSeasonEndAiSellsIfDue({
    saveId: save.saveId,
    appliedStep: computed.appliedStep,
    seasonId: save.gameState.season.id,
    gameStateAfterHop: gameStateNachFensterOeffnung,
    transitionAfterHop: computed.transition,
    persistence,
  });

  // TRANSFER_GELD_SOFORT: nach dem Schritt abgleichen (geplatzte Wechsel zurueckzahlen, neu geeinigte bezahlen).
  gleicheTransferGeldAbUndSpeichere({ saveId: save.saveId, persistence });
  let abgeglichen = persistence.getSaveById(save.saveId)?.gameState ?? nachVerkaeufen.gameState;
  let transition = nachVerkaeufen.transition;
  if (fehler.length > 0) {
    transition = { ...transition, warnings: [...new Set([...transition.warnings, ...fehler])] };
    abgeglichen = { ...abgeglichen, seasonTransition: transition };
    persistence.saveSingleplayerState(save.saveId, abgeglichen);
  }

  return {
    ...buildSeasonTransitionPreview({ ...save, gameState: abgeglichen }),
    dryRun: false,
    applied: true,
    transition,
  };
}

/**
 * DER SCHRITT „VERKAEUFE" VERKAUFT JETZT WIRKLICH.
 *
 * Die Station `transfer_sell_phase` trug bis hierher nur eine Ankuendigung: „AI-Verkaeufe werden
 * spaeter ueber Sell-Service vorbereitet". Der Sell-Service existierte laengst und war getestet
 * (`runTransferWindowSession` mit `phase: "season_end"`) — er wurde von der Kette nur nie
 * aufgerufen. Ergebnis: die KI-Teams gingen mit unveraendertem Kader und ohne frisches Geld in die
 * neue Saison, und auf dem Markt lag nichts, was der Spieler haette kaufen koennen.
 *
 * WARUM HIER UND NICHT IN `computeSeasonTransitionAdvance`: die Compute-Funktion ist bewusst rein —
 * sie rechnet nur die Station. `runTransferWindowSession` liest und schreibt ueber die Persistenz,
 * deshalb laeuft es in `wendeStationAn`, NACH dem Schreiben der Station.
 *
 * MANUELL GEFUEHRTE TEAMS: hier steht bewusst KEIN eigener Filter. Der Schutz sitzt in
 * `runTransferWindowSession` selbst (`scopeTeam`, eingezogen nach „Wieso wird für mich gepickt und
 * gedraftet???"). Ihn hier zu wiederholen hiesse, ihn an zwei Stellen pflegen zu muessen — und
 * genau daran ist er beim letzten Mal gescheitert.
 */
async function runSeasonEndAiSellsIfDue(input: {
  saveId: string;
  appliedStep: SeasonTransitionStepId;
  seasonId: string;
  gameStateAfterHop: GameState;
  transitionAfterHop: SeasonTransitionState;
  persistence: PersistenceService;
}): Promise<{ gameState: GameState; transition: SeasonTransitionState }> {
  const unveraendert = { gameState: input.gameStateAfterHop, transition: input.transitionAfterHop };

  if (input.appliedStep !== "transfer_sell_phase") return unveraendert;
  if (input.transitionAfterHop.aiSeasonEndSellsAppliedForSeasonId === input.seasonId) return unveraendert;

  /**
   * SCHEITERN DARF DIE KETTE NICHT SPERREN — dieselbe Entscheidung wie bei der Spielerentwicklung
   * oben, aus demselben Grund: ein blockierter Saisonuebergang sperrt Verkaeufe und
   * Vertragsverlaengerungen des Spielers gleich mit aus, und dieser Ablauf hatte schon einmal eine
   * Sackgasse. Der Marker wird nur gesetzt, wenn die Sitzung wirklich durchlief — ein Fehlschlag
   * bleibt also nachholbar, statt still als erledigt zu gelten.
   */
  try {
    const sitzung = await runTransferWindowSession({
      saveId: input.saveId,
      seasonId: input.seasonId,
      persistence: input.persistence,
      phase: "season_end",
      dryRun: false,
      confirmToken: AI_MARKET_APPLY_CONFIRM_TOKEN,
      transferPhase: "manual_transfer_window",
      teamScope: "all",
      // Am Saisonende wird nur verkauft. Gekauft wird in der neuen Saison — der Riegel dafuer sitzt
      // zusaetzlich in der Sitzung selbst (`isSeasonEndPhase`), hier ist er die Absicht des Aufrufs.
      allowBuys: false,
      // GEMEINSAMES TRANSFERFENSTER (Chris 18.11.): am Saisonende wird nur noch verlaengert. Verkauft wird im
      // Fenster der neuen Saison, zusammen mit dem Kaufen (`fuehreKiPreseasonLaufAus`, Verkaufsrunde zuerst).
      nurVerlaengern: istTransferfensterGemeinsam(),
      skipIfExistingMarketTransfers: false,
      progressLog: false,
    });

    const frisch = input.persistence.getSaveById(input.saveId);
    if (!frisch) {
      return {
        gameState: input.gameStateAfterHop,
        transition: {
          ...input.transitionAfterHop,
          warnings: [...new Set([...input.transitionAfterHop.warnings, "ai_season_end_sells_save_missing_after_session"])],
        },
      };
    }

    const transition: SeasonTransitionState = {
      ...input.transitionAfterHop,
      warnings: [
        ...new Set([
          ...input.transitionAfterHop.warnings,
          `ai_season_end_sells_applied:${sitzung.appliedSells}`,
          ...sitzung.warnings.slice(0, 8),
        ]),
      ],
      aiSeasonEndSellsAppliedForSeasonId: input.seasonId,
    };
    const gameState: GameState = { ...frisch.gameState, seasonTransition: transition };
    persistGameStateWithMaterializedDerivations(input.persistence, input.saveId, gameState);
    return { gameState, transition };
  } catch (error) {
    return {
      gameState: input.gameStateAfterHop,
      transition: {
        ...input.transitionAfterHop,
        warnings: [
          ...new Set([
            ...input.transitionAfterHop.warnings,
            `ai_season_end_sells_failed:${error instanceof Error ? error.message : "unknown"}`,
          ]),
        ],
      },
    };
  }
}

/**
 * Bis zum Transferfenster durchschalten — so weit, dass Verkaufen und Verlaengern offen sind.
 *
 * GEMELDET: "wenn hier gesagt wird sponsoren + preisgeld dann training und dann kader, wuerde
 * ich erwarten dass wenn ich da drauf gehe auch meine vertraege verlaengern und spieler
 * verkaufen kann! sonst ist das n fehler im system"
 *
 * Der Saisonabschluss-Bildschirm nannte vier Schritte und schickte zum Kader ("Im Kader kannst
 * du verhandeln"). Am echten Spielstand war in Phase `season_completed` aber JEDE dieser
 * Handlungen gesperrt — `renew_contract`, `sell_players`, `buy_players`, `set_training`
 * (`game-phase-action-policy`). Die Checkliste beschrieb einen Ablauf, den die Phase nicht
 * zuliess.
 *
 * Warum eine Schleife und kein einzelner Schritt: zwischen `season_completed` und der ersten
 * Phase mit offenem Transferfenster liegen VIER Stationen. Sie einzeln anklicken zu lassen ist
 * der Wizard-Weg (Cockpit); die Checkliste stellt eine andere Frage — "ich will jetzt meine
 * Vertraege machen" — und beantwortet sie in einem Zug.
 *
 * Die Schleife erfindet dabei nichts: sie ruft dieselbe `wendeStationAn` auf, die auch am
 * Einzelschritt haengt. Welche Station auf welche folgt, entscheidet weiterhin allein die Kette —
 * hier steht nur, WANN aufgehoert wird.
 *
 * `applied: true` heisst hier "das Fenster ist jetzt offen", nicht "es wurde etwas geschrieben".
 * War es schon offen, ist das Ergebnis dasselbe und der Aufrufer soll es nicht als Fehler
 * anzeigen — ein zweiter Klick auf denselben Knopf ist kein Fehlschlag. Geschrieben wird dann
 * nichts; die Phase rutscht insbesondere NICHT weiter Richtung neuer Saison.
 *
 * PERF UND SICHERHEIT: die Stationen laufen im Speicher, geschrieben wird EINMAL am Ende (`allesOderNichts`). Bricht der Server
 * mittendrin ab, steht der Save exakt auf dem Stand vor dem Klick; derselbe Klick rechnet alles neu.
 */
export async function advanceSeasonTransitionToTransferWindow(
  save: PersistedSaveGame,
  persistence: PersistenceService = createPersistenceService(),
): Promise<SeasonTransitionPreview> {
  return allesOderNichts(save.saveId, () =>
    schalteWeiterBis(persistence.getSaveById?.(save.saveId) ?? save, persistence, (gameState, ersterSchritt) => {
      if (isTransferMarketPhaseOpen(gameState)) return true;
      // KARRIEREENDEN (21.12.): gibt es welche, hält der Zug an der Übersicht an, damit sie nicht überrauscht wird. Der nächste Klick ("Weiter zu den Verträgen")
      // startet hier, der Halt gilt nur NACH einem Schritt und greift deshalb nicht noch einmal.
      return !ersterSchritt && gameState.gamePhase === "karriereenden" && karriereendenZeigen(gameState);
    }),
  );
}

/** Sperrgrund: das Fenster zum Saisonwechsel oeffnet erst nach den Vertraegen. */
export const WECHSEL_FENSTER_ERST_NACH_VERTRAEGEN = "wechsel_fenster_erst_nach_den_vertraegen";

/**
 * „TRANSFERFENSTER ÖFFNEN“ (23.12.): ab den Vertraegen (`season_end_management`) alle restlichen Stationen samt Nebenwirkungen bis
 * `next_season_ready`, dieselben wie Schritt fuer Schritt. Danach ist das Fenster zum Saisonwechsel offen, bis die neue Saison
 * startet. Ein eigener Knopf und nicht Teil von „Verträge öffnen“: erst muss jeder Mensch ueber seine auslaufenden Vertraege
 * entschieden haben (sonst sperrt es mit denselben Gruenden wie der Saisonwechsel). Ein zweiter Aufruf tut nichts.
 */
export async function advanceSeasonTransitionToWechselFenster(
  save: PersistedSaveGame,
  persistence: PersistenceService = createPersistenceService(),
): Promise<SeasonTransitionPreview> {
  return allesOderNichts(save.saveId, async () => {
    const aktuell = persistence.getSaveById?.(save.saveId) ?? save;
    const gesperrt = wechselFensterSperre(aktuell.gameState);
    if (gesperrt.length > 0) {
      const preview = buildSeasonTransitionPreview(aktuell);
      return { ...preview, ok: false, dryRun: false, applied: false, blockingReasons: [...new Set([...preview.blockingReasons, ...gesperrt])] };
    }
    const ergebnis = await schalteWeiterBis(aktuell, persistence, (gameState) => gameState.gamePhase === "next_season_ready");
    // Die Marke des Hintergrundlaufs faellt im selben Schreibvorgang wie sein Ergebnis.
    const danach = persistence.getSaveById?.(save.saveId);
    if (danach?.gameState.gamePhase === "next_season_ready" && danach.gameState.seasonState.wechselFensterLauf) {
      const { wechselFensterLauf: _marke, ...seasonState } = danach.gameState.seasonState;
      persistence.saveSingleplayerState(save.saveId, { ...danach.gameState, seasonState });
    }
    return ergebnis;
  });
}

/** Warum das Fenster zum Saisonwechsel jetzt nicht geoeffnet werden darf (leer = darf bzw. ist schon offen). */
export function wechselFensterSperre(gameState: GameState): string[] {
  if (!transferWechselAktiv(gameState)) return ["transfer_wechsel_nicht_aktiv"];
  if (resolveGamePhase(gameState) === "season_end_management") return vertragsentscheidungSperrgruende(gameState);
  return istWechselFensterOffen(gameState) ? [] : [WECHSEL_FENSTER_ERST_NACH_VERTRAEGEN];
}

/** Stationen nacheinander anwenden, bis `halt` greift oder die Kette nicht weitergeht. War schon beim Aufruf Halt, wird nichts geschrieben. */
async function schalteWeiterBis(
  save: PersistedSaveGame,
  persistence: PersistenceService,
  halt: (gameState: GameState, ersterSchritt: boolean) => boolean,
): Promise<SeasonTransitionPreview> {
  let current = save;
  let lastTransition = buildSeasonTransitionPreview(current).transition;

  // Obergrenze = Laenge der Kette: Schutz gegen eine Endlosschleife, falls ein Schritt je aufhoert weiterzuschalten.
  for (let hop = 0; hop < SEASON_TRANSITION_STEPS.length; hop += 1) {
    if (halt(current.gameState, hop === 0)) break;
    const schritt = await wendeStationAn(current, persistence);
    // Kein weiterer Schritt moeglich (blockiert oder Kette zu Ende). Was bis hierher gelaufen ist, bleibt.
    if (!schritt.applied) return schritt;
    current = persistence.getSaveById(save.saveId) ?? current;
    lastTransition = schritt.transition;
  }

  return {
    ...buildSeasonTransitionPreview(current),
    dryRun: false,
    applied: true,
    transition: lastTransition,
  };
}
