import { KI_HAEPPCHEN_MS, kiAtempause } from "@/lib/ai/ki-atempause";
import { AI_MARKET_APPLY_CONFIRM_TOKEN } from "@/lib/ai/ai-market-plan-apply-contract";
import { applyAiMarketPlanLocally } from "@/lib/ai/ai-market-plan-apply-service";
import {
  getTeamHardMinRequired,
  getTeamOptTarget,
  getTeamsBelowHardMin,
  getTeamsNeedingConvergence,
  resolveActiveConvergencePickEngine,
  resolveTeamStatus,
  teamNeedsMarketConvergence,
  teamSkipsPreseasonMarketBuys,
  type ConvergencePickEngine,
  type ConvergenceTeamResult,
  type MarketPlanConvergenceResult,
} from "@/lib/ai/ai-market-plan-convergence-service";
import { merkeGescheitert, pruefeEinigung } from "@/lib/contracts/selbstangebot-spielstand";
import { getTeamsNeedingPostOptUpgradeDeploy, teamNeedsPostOptUpgradeDeploy } from "@/lib/ai/ai-budget-deploy-service";
import { resolvePostOptUpgradeMandate } from "@/lib/ai/planner-post-opt-upgrade-policy";
import { runPreseasonBatchPickRebuild } from "@/lib/ai/preseason-batch-pick-rebuild-service";
import { isUnifiedPickEnabledForMarket } from "@/lib/ai/unified-pick-planner-service";
import { buildSeasonStrategyState } from "@/lib/ai/ai-manager-doctrine-service";
import { resolveAiEarlyPayoffDecision, resolveAiLoanDecision } from "@/lib/ai/ai-loan-decision-service";
import { pruefeKiKreditAnfrage } from "@/lib/ai/ki-kredit-anfrage";
import { applyEarlyPayoff, buildLoanOffers, originateLoan } from "@/lib/finance/loan-service";
import { entscheideKiVorstandMassnahmen } from "@/lib/finance/vorstand-budget-aktionen";
import { kiBitten, kiVerhandeltFuer } from "@/lib/finance/ki-vorstand-bitten";
import {
  createLocalTransfermarktRunContext,
  executeLocalTransfermarktBuy,
  executeLocalTransfermarktSell,
  flushLocalTransfermarktRunContext,
  listLocalTransfermarktFreeAgents,
  freieSpielerKennungen,
  type LocalTransfermarktRunContext,
} from "@/lib/market/transfermarkt-local-service";
import {
  planOrganicDraftForTeam,
  planOrganicSellsForTeam,
  resolveOrganicRenewalContractLength,
} from "@/lib/ai/organic-squad/draft-adapter";
import { applyContractRenewalAction, previewContractRenewalAction } from "@/lib/contracts/contract-renewal-service";
import { waehleStaffelLaufzeit } from "@/lib/contracts/laufzeit-plan";
import { kiLaufzeitPlanFuerVerlaengerung } from "@/lib/contracts/laufzeit-plan-spielstand";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import type { ContractStatus, GameState, Player } from "@/lib/data/olyDataTypes";
import { hatZugesagtenWechsel } from "@/lib/market/angebot-lesen";
import { isPlayerTransferBuyBlocked } from "@/lib/market/transfer-sold-cooldown";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { getTransferControlSettings } from "@/lib/ai/ki-delegierte-transfers";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { resolvePlannerRosterTargets } from "@/lib/foundation/roster-limits";
import type { LocalTransferWindowPhase } from "@/lib/market/transfer-window-policy";
import { istFensterAufOpt } from "@/lib/market/transferfenster-gemeinsam";
import { wirtschaftsRegel } from "@/lib/resolve/wirtschafts-regeln";

/**
 * `season_end`      Saisonende-Kette (alte Saison): verkaufen (alter Ablauf) bzw. nur verlaengern
 *                   (`nurVerlaengern`, gemeinsames Fenster).
 * `fenster_verkauf` Verkaufsrunde im GEMEINSAMEN Transferfenster der neuen Saison (Chris 18.11.): dieselbe
 *                   organische Verkaufslogik wie am Saisonende, danach die Vorab-Abloesung (Anti-Churn), aber
 *                   KEINE Verlaengerungen mehr — die gehoeren zum Saisonende. Gekauft wird danach im selben
 *                   Fenster (`ai-preseason-background-service`).
 * `preseason`       Kaufrunden (Konvergenz, Skripte).
 */
export type TransferWindowPhase = "preseason" | "season_end" | "fenster_verkauf";

// Optional per-run seed salt (env, default empty) so a FIXED base save can produce VARIED organic
// buy/sell composition across repeated A/B comparison runs: a different salt → a different but fully
// reproducible jitter pattern, the same salt → identical results. Empty (production default) leaves the
// draftSeed exactly as before, so nothing changes unless a run explicitly opts in.
const ORGANIC_SEED_SALT = process.env.OLY_ORGANIC_SEED_SALT?.trim() || "";
/** Exportiert fuer die Verkaufsabsicht am Saisonende (`lib/contracts/ki-verkaufsabsicht-saisonende.ts`): dieselbe Saat wie die Verkaufsrunde. */
export const saltOrganicSeed = (base: string) => (ORGANIC_SEED_SALT ? `${ORGANIC_SEED_SALT}:${base}` : base);

export type TransferWindowSessionInput = {
  saveId: string;
  seasonId: string;
  persistence?: PersistenceService;
  phase: TransferWindowPhase;
  dryRun?: boolean;
  confirmToken?: string | null;
  transferPhase?: LocalTransferWindowPhase | string;
  teamScope?: "ai" | "all";
  targetTeamIds?: string[];
  maxTeamCycles?: number;
  maxLeagueRounds?: number;
  allowBuys?: boolean;
  skipIfExistingMarketTransfers?: boolean;
  progressLog?: boolean;
  /**
   * ATEMPAUSE (23.12., `ki-atempause.ts`): nur fuer die Hintergrundrunde im Serverprozess. Nach jedem Klub wird gespeichert und abgegeben, damit der Server
   * antwortet; `vorDemSpeichern` traegt dabei den Fortschritt in denselben Schreibvorgang ein.
   */
  atempause?: {
    vorDemSpeichern: (gameState: GameState) => GameState;
    nachKlub: (stelle: { erledigt: number; gesamt: number; leagueRound: number }) => void;
  };
  /** Optional: scripts can pass their run outputDir for extra debug files. */
  outputDir?: string;
  /**
   * Preseason buy orchestration. Production/default: same path as the S1 draft (batch plan + apply).
   * `convergence_loop` keeps the legacy incremental applyAiMarketPlanLocally cycles — only for
   * unit tests / diagnostics that mock the market apply layer.
   */
  preseasonBuyMode?: "s1_draft_batch" | "convergence_loop";
  /**
   * Nur mit `phase: "season_end"`: verlaengern, aber NICHT verkaufen und nicht vorab abloesen. Das ist die
   * Saisonende-Station im gemeinsamen Transferfenster (Chris 18.11.) — verkauft wird erst im Fenster der neuen
   * Saison (`phase: "fenster_verkauf"`).
   */
  nurVerlaengern?: boolean;
};

export type TransferWindowSessionResult = MarketPlanConvergenceResult & {
  phase: TransferWindowPhase;
  leagueRounds: number;
  teamCycles: number;
};

function unique(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

// Escape hatch for A/B perf measurement only: set OLY_TW_DEFER_FLUSH=0 to restore the old
// flush-and-audit-save-per-apply behaviour. Defaults to the batched (fast) path.
function isDeferContextFlushEnabled() {
  return process.env.OLY_TW_DEFER_FLUSH !== "0";
}

function getExistingMarketTransfers(
  gameState: { transferHistory: Array<{ seasonId?: string | null; source?: string | null }> },
  seasonId: string,
) {
  return gameState.transferHistory.filter(
    (entry) =>
      entry.seasonId === seasonId &&
      (entry.source === "ai_preseason_market_buy" ||
        entry.source === "ai_preseason_market_sell" ||
        entry.source === "manual_transfer_window"),
  );
}

/**
 * Die KI-Teams, die ihre Zielgroesse NOCH NICHT erreicht haben — der Umfang eines Nachlaufs.
 *
 * Menschlich gesteuerte Teams sind nie dabei: ihr Kader gehoert dem Spieler (siehe die Meldung
 * „Wieso wird fuer mich gepickt und gedraftet???" weiter unten in dieser Datei).
 */
export function resolvePreseasonNachzueglerTeamIds(gameState: GameState): string[] {
  return gameState.teams
    .filter((team) => {
      const controlMode =
        getTransferControlSettings(gameState, team.teamId)?.controlMode ??
        (team.humanControlled ? "manual" : "ai");
      if (controlMode !== "ai") {
        return false;
      }
      return rosterCount(gameState, team.teamId) < getTeamOptTarget(gameState, team.teamId);
    })
    .map((team) => team.teamId);
}

/**
 * Der Umfang eines Laufs aus angeforderten Teams und Nachzueglern.
 *
 * Ohne Nachzueglerliste (kein vorheriger Transfer, oder Sperre abgeschaltet) bleibt es bei dem, was
 * der Aufrufer wollte. Mit Liste gilt: nennt er nichts, IST die Liste der Umfang; nennt er etwas,
 * gilt die SCHNITTMENGE — sonst liesse ein gezielter Aufruf ein bereits fertiges Team doch noch
 * einmal einkaufen, und genau das soll die Sperre verhindern.
 */
export function mischeNachzueglerInDenUmfang(
  angeforderteTeamIds: string[],
  nachzueglerTeamIds: string[] | null,
): string[] {
  if (nachzueglerTeamIds == null) {
    return angeforderteTeamIds;
  }
  if (angeforderteTeamIds.length === 0) {
    return unique(nachzueglerTeamIds);
  }
  return angeforderteTeamIds.filter((teamId) => nachzueglerTeamIds.includes(teamId));
}

function rosterCount(gameState: { rosters: Array<{ teamId: string }> }, teamId: string) {
  return gameState.rosters.filter((entry) => entry.teamId === teamId).length;
}

function rosterCountsByTeam(gameState: GameState) {
  const counts = new Map<string, number>();
  for (const entry of gameState.rosters) {
    counts.set(entry.teamId, (counts.get(entry.teamId) ?? 0) + 1);
  }
  return counts;
}

/** Buy cycles cannot exceed roster headroom — if the planner plans 10 picks, 10 rounds suffice. */
const MAX_PRESEASON_BUY_CYCLES_PER_TEAM = 14;

function resolvePreseasonBuyCycleCap(
  gameState: GameState,
  teamId: string,
  configuredMax: number,
): number {
  const roster = rosterCount(gameState, teamId);
  const targets = resolvePlannerRosterTargets(gameState, teamId);
  const optGap = Math.max(getTeamOptTarget(gameState, teamId) - roster, 0);
  const headroom = Math.max(targets.playerMax - roster, 0);
  const meaningfulGap = Math.max(optGap, headroom, 1);
  return Math.max(1, Math.min(configuredMax, meaningfulGap, MAX_PRESEASON_BUY_CYCLES_PER_TEAM));
}

async function runTeamCycle(input: {
  saveId: string;
  seasonId: string;
  teamId: string;
  persistence: PersistenceService;
  sessionRunContext: LocalTransfermarktRunContext | null;
  dryRun: boolean;
  confirmToken: string;
  transferPhase: string;
  teamScope: "ai" | "all";
  allowBuys: boolean;
  allowSells: boolean;
  /** Im Verkaufszyklus: auslaufende Vertraege der Behaltenen verlaengern (Saisonende). */
  renewInSellCycle?: boolean;
  /** Im Verkaufszyklus: wirklich verkaufen (false = nur verlaengern, gemeinsames Fenster am Saisonende). */
  sellInSellCycle?: boolean;
  /**
   * Gemeinsames Fenster, ALTER Stand (#1634, nur noch mit `OLY_FENSTER_AUF_OPT=0`): nie unter das Kader-Minimum verkaufen
   * (max(8, playerMin)). Seit „Fenster auf Opt" (Chris 18.11.: „man darf alle Spieler verkaufen, auch unter Minimum. Die KI soll
   * danach ja einfach auf Optimum füllen!") verkauft die KI frei; das Auffuellen bis Opt uebernimmt der Kaderplan im Kaufschritt.
   */
  sellNotBelowMin?: boolean;
  cycleIndex: number;
  leagueRound: number;
  excludeBuyPlayerIds: Set<string>;
  excludeSellPlayerIds: Set<string>;
  progressLog: boolean;
  /** Atempause mitten im Klub, wenn er laenger rechnet (`ki-atempause.ts`); sonst null. */
  haeppchen: (() => Promise<void>) | null;
}) {
  let appliedSells = 0;
  let appliedBuys = 0;
  const warnings: string[] = [];
  let applyResult: string | undefined;

  const liveSave = input.sessionRunContext?.save ?? input.persistence.getSaveById(input.saveId);
  if (!liveSave) throw new Error("Save missing before team cycle.");
  const mandate = resolvePostOptUpgradeMandate(liveSave.gameState, input.teamId);

  async function runSellPass(sellMandate: ReturnType<typeof resolvePostOptUpgradeMandate>) {
    const sellSave = input.sessionRunContext?.save ?? input.persistence.getSaveById(input.saveId);
    if (!sellSave || rosterCount(sellSave.gameState, input.teamId) <= 0) return;
    const sellApply = await applyAiMarketPlanLocally({
      source: "sqlite",
      saveId: input.saveId,
      seasonId: input.seasonId,
      teamId: input.teamId,
      teamScope: input.teamScope,
      dryRun: input.dryRun,
      confirmToken: input.confirmToken,
      transferPhase: input.transferPhase,
      persistence: input.persistence,
      localRunContext: input.sessionRunContext,
      options: {
        includeWarningTeams: true,
        applySellSteps: true,
        applyBuySteps: false,
        maxBuysPerTeam: 0,
        previewSellLimit: 12,
        previewBuyLimit: 4,
        progressLog: input.progressLog,
        stopOnTeamFailure: false,
        returnGateRows: true,
        excludeSellPlayerIds: [...input.excludeSellPlayerIds],
        convergenceIncrementalFill: true,
        transferWindowCycleMode: true,
        deferContextFlush: isDeferContextFlushEnabled(),
      },
    });
    if (!sellApply?.summary) {
      warnings.push("transfer_window_sell_apply_missing");
      return;
    }
    appliedSells += sellApply.summary.appliedSells;
    warnings.push(...sellApply.warnings.slice(0, 4));
    for (const team of sellApply.teams) {
      for (const step of [...team.appliedSellDetails, ...team.plannedSellDetails]) {
        if (step.stepType === "sell") input.excludeSellPlayerIds.add(step.playerId);
      }
    }
  }

  async function runBuyPass(buyMandate: ReturnType<typeof resolvePostOptUpgradeMandate> | null) {
    const afterSave = input.sessionRunContext?.save ?? input.persistence.getSaveById(input.saveId);
    if (!afterSave) return;
    const needsConvergence = teamNeedsMarketConvergence(afterSave.gameState, input.teamId);
    const needsUpgradeDeploy = teamNeedsPostOptUpgradeDeploy(afterSave.gameState, input.teamId, input.seasonId);
    const skipPreseasonBuys = teamSkipsPreseasonMarketBuys(afterSave.gameState, input.teamId);
    if (!(needsConvergence || needsUpgradeDeploy) || (skipPreseasonBuys && !needsUpgradeDeploy)) {
      return;
    }
    const buyApply = await applyAiMarketPlanLocally({
      source: "sqlite",
      saveId: input.saveId,
      seasonId: input.seasonId,
      teamId: input.teamId,
      teamScope: input.teamScope,
      dryRun: input.dryRun,
      confirmToken: input.confirmToken,
      transferPhase: input.transferPhase,
      persistence: input.persistence,
      localRunContext: input.sessionRunContext,
      options: {
        includeWarningTeams: true,
        applySellSteps: false,
        applyBuySteps: true,
        maxBuysPerTeam: buyMandate?.active ? buyMandate.maxBuys : null,
        applyBuyStepsInBatch: input.leagueRound > 1 ? 3 : 2,
        previewBuyLimit: input.leagueRound > 1 ? 144 : 112,
        previewSellLimit: 4,
        forceBuyScanTeamIds: [input.teamId],
        progressLog: input.progressLog,
        stopOnTeamFailure: false,
        returnGateRows: true,
        excludeBuyPlayerIds: [...input.excludeBuyPlayerIds],
        convergenceIncrementalFill: true,
        transferWindowCycleMode: true,
        deferContextFlush: isDeferContextFlushEnabled(),
        postOptUpgradeDeploy: buyMandate?.postOptUpgradeDeploy ?? false,
        minUpgradeBuyPrice: buyMandate?.minUpgradeBuyPrice ?? null,
      },
    });
    if (!buyApply?.summary) {
      warnings.push("transfer_window_buy_apply_missing");
      return;
    }
    appliedBuys += buyApply.summary.appliedBuys;
    warnings.push(...buyApply.warnings.slice(0, 4));
    applyResult = buyApply.teams.find((team) => team.teamId === input.teamId)?.result ?? applyResult;
    for (const row of buyApply.buyGateRows ?? []) {
      if (row.status !== "accepted") continue;
      const playerId = typeof row.playerId === "string" ? row.playerId : null;
      if (playerId) input.excludeBuyPlayerIds.add(playerId);
    }
    for (const team of buyApply.teams) {
      for (const step of [...team.appliedBuyDetails, ...team.plannedBuyDetails]) {
        if (step.stepType === "buy") input.excludeBuyPlayerIds.add(step.playerId);
      }
    }
  }

  // Organic-squad-builder cycle (flag: OLY_ORGANIC_SQUAD_BUILDER, default OFF). Same per-team unit as
  // runSellPass/runBuyPass — it returns via the same closure accumulators (appliedSells/appliedBuys/
  // applyResult/warnings) and mutates the same exclusion sets, so the outer-loop bookkeeping is
  // unchanged. Respects the hard phase separation: input.allowSells (season_end) ⇒ organic SELLS only,
  // input.allowBuys (preseason) ⇒ organic BUYS only. The outer loop never sets both in one cycle.
  function organicRosterEntries(gameState: GameState, teamId: string) {
    // Trivial replica of ai-picks-run-service.getTeamRosterPlayers (not exported): each roster entry
    // paired with its domain Player, so the sell call has the roster entry `id` (activePlayerId). Also
    // carries the entry's cost basis (purchasePrice → profit-flip term) and contract state (whether the
    // player is expiring, i.e. renewal-eligible) for the season-end renew→sell decision.
    const playersById = new Map<string, Player>(gameState.players.map((player) => [player.id, player]));
    const entries: Array<{
      activePlayerId: string;
      player: Player;
      purchasePrice: number | null;
      contractLength: number;
      contractStatus?: ContractStatus;
    }> = [];
    for (const entry of gameState.rosters) {
      if (entry.teamId !== teamId) continue;
      const player = playersById.get(entry.playerId);
      if (player) {
        entries.push({
          activePlayerId: entry.id,
          player,
          purchasePrice: entry.purchasePrice ?? null,
          contractLength: entry.contractLength,
          contractStatus: entry.contractStatus,
        });
      }
    }
    return entries;
  }

  async function runOrganicSellCycle() {
    const save = input.sessionRunContext?.save ?? input.persistence.getSaveById(input.saveId);
    if (!save) return;
    const gameState = save.gameState;
    const team = gameState.teams.find((entry) => entry.teamId === input.teamId);
    if (!team) return;
    // Wer schon an ein anderes Team zugesagt ist (angenommenes Angebot), bleibt ausserhalb der Verkaufsrunde: sonst ginge er ohne Abloese an den Markt.
    const entries = organicRosterEntries(gameState, input.teamId).filter(
      (entry) => !input.excludeSellPlayerIds.has(entry.player.id) && !hatZugesagtenWechsel(gameState, input.teamId, entry.player.id),
    );
    if (entries.length === 0) return;
    const identity = gameState.teamIdentities.find((entry) => entry.teamId === input.teamId);

    // Organic season-end economic flow: score every held player with the organic sell model (profit +
    // coverage + patience). High-sellUtility bodies are the SELLABLE surplus/profit-flips; everyone
    // else is a KEEPER. purchasePrice (cost basis) feeds the profit-flip term so a trader sheds gains.
    const purchasePriceByPlayerId: Record<string, number> = {};
    for (const entry of entries) {
      if (typeof entry.purchasePrice === "number" && Number.isFinite(entry.purchasePrice)) {
        purchasePriceByPlayerId[entry.player.id] = entry.purchasePrice;
      }
    }
    const plan = planOrganicSellsForTeam({
      gameState,
      team,
      identity,
      roster: entries.map((entry) => entry.player),
      purchasePriceByPlayerId,
      // Season-end sell cycle: allow shedding below ROSTER_MIN (empty is fine — preseason rebuilds),
      // so profit/surplus sells fire even when the draft left the team exactly at min.
      allowBelowMin: true,
      draftSeed: saltOrganicSeed(`${input.saveId}:${input.teamId}`),
    });
    warnings.push(`organic_squad_builder_sell:decisions=${plan.decisions.length}`);
    const upgradeChurnCount = plan.decisions.filter((decision) => decision.reason === "upgrade_churn").length;
    if (upgradeChurnCount > 0) {
      warnings.push(`organic_squad_builder_upgrade_swap:sheds=${upgradeChurnCount}`);
    }
    const sellPlayerIds = new Set(plan.decisions.map((decision) => decision.playerId));

    // (1) RENEW keepers BEFORE selling (product intent "renew before sell"): for each non-sold player
    // whose contract is already expiring (length 0 / renewal-eligible — the per-season −1 decrement and
    // exit are existing engine behaviour we do NOT re-apply here), extend it via the existing
    // contract-renewal service at the identity/GM-derived length. Non-eligible players (still under
    // contract) need no action; keepers the renewal gate rejects (not affordable/valid) fall through to
    // the existing contract-exit machinery. Reuses previewContractRenewalAction for the confirm token
    // and affordability/validity gate, then applyContractRenewalAction to write.
    const renewLength = resolveOrganicRenewalContractLength({ gameState, team, identity });
    let renewed = 0;
    // Im gemeinsamen Transferfenster (Chris 18.11.) gehoeren Verlaengerungen ans Saisonende: die
    // Verkaufsrunde der neuen Saison (`fenster_verkauf`) verlaengert nicht mehr.
    const renewEntries = input.renewInSellCycle === false ? [] : entries;
    for (const entry of renewEntries) {
      if (sellPlayerIds.has(entry.player.id)) continue; // surplus/profit-flip → sold below, not renewed
      const renewalEligible =
        entry.contractLength <= 0 ||
        entry.contractStatus === "renewal_pending" ||
        entry.contractStatus === "out_of_contract";
      if (!renewalEligible) continue; // still under contract → stays without action
      await input.haeppchen?.();
      const renewSave = input.sessionRunContext?.save ?? input.persistence.getSaveById(input.saveId);
      if (!renewSave) break;
      // LAUFZEIT-PLAN (Stempel `laufzeitPlan`): je Spieler nach Rolle und Alter statt einer Laenge fuer alle.
      const plan = kiLaufzeitPlanFuerVerlaengerung(renewSave.gameState, input.teamId, entry.player.id);
      const laenge = plan ? waehleStaffelLaufzeit(plan.band, plan.enden, undefined, undefined, plan.wert) : renewLength;
      const preview = previewContractRenewalAction({
        save: renewSave,
        teamId: input.teamId,
        playerId: entry.player.id,
        action: "renew",
        contractLength: laenge,
      });
      if (!preview.ok) continue; // not affordable/eligible/blocked → let contract-exit handle it
      const applied = applyContractRenewalAction({
        save: renewSave,
        teamId: input.teamId,
        playerId: entry.player.id,
        action: "renew",
        confirmToken: preview.confirmToken,
        persistence: input.persistence,
        contractLength: laenge,
        source: "ai_contract_renewal",
      });
      if (!applied.applied) continue;
      renewed += 1;
      // applyContractRenewalAction persists the full derived gameState directly (bypassing the deferred
      // run-context buffer). Re-sync the run context to that persisted state so subsequent sells build
      // on the renewed roster and the session's final flush does not clobber the renewal.
      if (input.sessionRunContext) {
        const reloaded = input.persistence.getSaveById(input.saveId);
        if (reloaded) input.sessionRunContext.save = reloaded;
      }
    }
    if (renewed > 0) warnings.push(`organic_squad_builder_renew:renewed=${renewed}:length=${renewLength}`);

    // (2) SELL the sellable surplus/profit-flips (unchanged execute path; ROSTER_MIN respected upstream
    // by planOrganicSellsForTeam). The remaining non-renewed, non-sold players are left to contract-exit.
    // Gemeinsames Transferfenster: am Saisonende (`nurVerlaengern`) wird hier NICHT verkauft — die Kandidaten
    // bleiben im Kader und kommen in der Verkaufsrunde des Fensters der neuen Saison erneut auf den Tisch.
    if (input.sellInSellCycle === false) return;
    const activePlayerIdByPlayerId = new Map(entries.map((entry) => [entry.player.id, entry.activePlayerId]));
    /**
     * KEIN VERKAUF UNTER DAS MINIMUM IM GEMEINSAMEN FENSTER (18.11.).
     *
     * Am Saisonende durfte der Verkaufsplan bis 0 abbauen (`allowBelowMin`), weil die Kaufphase danach eine
     * eigene, volle Runde war. Im gemeinsamen Fenster wurde das zum Loch: gemessen verkaufte W-L von 8 auf 7, und
     * der Kaufplan desselben Fensters holte niemanden nach. Der Verkaufsplan bleibt derselbe (inkl. Upgrade-Tausch),
     * ausgefuehrt wird aber nur, solange der Kader danach mindestens max(8, playerMin) hat.
     */
    let verkaufsSpielraum = Number.POSITIVE_INFINITY;
    // KEINE KADERGROESSEN-BREMSE (Chris 24.11., „fuer immer“): mit Stempel `verkaufSchwellen` gilt die Grenze auch im alten Stand
    // (`OLY_FENSTER_AUF_OPT=0`) nicht mehr — ob ein Spieler geht, entscheidet der Wert; die Kaufrunde des Fensters kauft nach.
    if (input.sellNotBelowMin && wirtschaftsRegel(gameState, "verkaufSchwellen") !== "neu") {
      const kaderJetzt = rosterCount(gameState, input.teamId);
      const boden = Math.max(8, identity?.playerMin ?? 0);
      verkaufsSpielraum = Math.max(0, kaderJetzt - boden);
      if (plan.decisions.length > verkaufsSpielraum) {
        warnings.push(`fenster_verkauf_bis_zum_minimum:${input.teamId}:${verkaufsSpielraum}/${plan.decisions.length}`);
      }
    }
    for (const decision of plan.decisions) {
      if (appliedSells >= verkaufsSpielraum) break;
      await input.haeppchen?.();
      const activePlayerId = activePlayerIdByPlayerId.get(decision.playerId);
      if (!activePlayerId) continue;
      const sellResult = executeLocalTransfermarktSell({
        saveId: input.saveId,
        seasonId: input.seasonId,
        teamId: input.teamId,
        activePlayerId,
        transferSource:
          decision.reason === "upgrade_churn" ? "ai_organic_squad_upgrade_sell" : "ai_organic_squad_sell",
        transferGrund: decision.abgangsGrund ?? decision.reason ?? "kosten_nutzen",
        localRunContext: input.sessionRunContext,
        deferPersist: true,
      });
      if (!sellResult.transferCreated) {
        warnings.push(...sellResult.blockingReasons.slice(0, 2));
        continue;
      }
      appliedSells += 1;
      input.excludeSellPlayerIds.add(decision.playerId);
    }
  }

  async function runOrganicBuyCycle() {
    let save = input.sessionRunContext?.save ?? input.persistence.getSaveById(input.saveId);
    if (!save) return;
    // FINANZKONZEPT V2 (Finanzseite): die KI entscheidet einmal je Fenster, was sie mit den zwei Toepfen tut
    // (Umschichten nach Charakter, Ruecklage anzapfen, „Alles auf eine Karte“ — selten und begruendet), BEVOR sie plant.
    // Dieselben Funktionen und Grenzen wie beim Menschen; geschrieben wird in den Spielstand, damit die harte Sperre sie sieht.
    const vorstandMassnahmen = entscheideKiVorstandMassnahmen(save.gameState, input.teamId, kiVerhandeltFuer(save.gameState) ? kiBitten : undefined);
    if (vorstandMassnahmen.gameState !== save.gameState) {
      const persistiert = input.persistence.saveSingleplayerState(input.saveId, vorstandMassnahmen.gameState);
      if (input.sessionRunContext) input.sessionRunContext.save = persistiert;
      save = persistiert;
      for (const m of vorstandMassnahmen.massnahmen) warnings.push(`vorstand_${m.art}:${input.teamId}`);
    }
    const gameState = save.gameState;
    const team = gameState.teams.find((entry) => entry.teamId === input.teamId);
    if (!team) return;
    const rosterPlayerIds = new Set(organicRosterEntries(gameState, input.teamId).map((entry) => entry.player.id));
    const startingSquad = organicRosterEntries(gameState, input.teamId).map((entry) => entry.player);
    const freieKennungen = freieSpielerKennungen({
      saveId: input.saveId,
      teamId: input.teamId,
      localRunContext: input.sessionRunContext,
    });
    const playersById = new Map<string, Player>(gameState.players.map((player) => [player.id, player]));
    const candidates: Player[] = [];
    for (const playerId of freieKennungen) {
      if (input.excludeBuyPlayerIds.has(playerId) || rosterPlayerIds.has(playerId)) continue;
      // Verkaufs-Sperre (Chris 22.11.): verkaufte Spieler sind fuer alle Teams gesperrt, selbst aufgeloeste nur fuer den alten Klub.
      if (isPlayerTransferBuyBlocked({ gameState, playerId, teamId: input.teamId })) continue;
      const player = playersById.get(playerId);
      if (player) candidates.push(player);
    }
    const identity = gameState.teamIdentities.find((entry) => entry.teamId === input.teamId);
    // Preseason buys reuse the draft planner with the CURRENT roster as the startingSquad.
    const plan = planOrganicDraftForTeam({
      gameState,
      team,
      identity,
      startingSquad,
      candidates,
      draftSeed: saltOrganicSeed(`${input.saveId}:${input.teamId}`),
    });
    warnings.push(`organic_squad_builder_buy:decisions=${plan.decisions.length}`);
    if (plan.stoppedBelowMin) warnings.push("organic_squad_builder_stopped_below_min");
    // KADERPLAN (Fenster auf Opt): Grund der Kadergroesse je Team ins Protokoll, wie im Saison-1-Draft (Chris: weniger als Opt
    // nur bewusst und begruendet). Format wie `ai-picks-run-service`, damit Messung und Lauf-Protokoll dieselbe Zeile lesen.
    if (plan.kaderplan) {
      warnings.push(
        `kaderplan:${input.teamId}:${plan.kaderplan.grund}:opt=${plan.kaderplan.optTarget}:kader=${plan.kaderplan.kader}` +
          `:rahmen=${plan.kaderplan.rahmenPlaetze}:gm=${plan.kaderplan.optEntscheidung?.gmDelta ?? 0}` +
          `:notwege=${plan.kaderplan.notwege.join(",") || "0"}`,
      );
      if (plan.kaderplan.optEntscheidung?.grund) warnings.push(`kaderplan_gm:${input.teamId}:${plan.kaderplan.optEntscheidung.grund}`);
    }
    // Salary-Ceiling-V2 Telemetrie auch auf dem In-Season/Preseason-Pfad (S2+) surfacen — der S1-Draft-
    // Pfad (ai-picks-run-service) tut das bereits; ohne dies bleibt das Limit im Long-Run unsichtbar.
    if (plan.salaryCeilingDebug) {
      const c = plan.salaryCeilingDebug;
      warnings.push(
        `salary_ceiling_v2:ceiling=${c.salaryCeiling}:sustainable=${c.sustainableSalary}:trend=${c.trendFactor}:` +
          `ambitionScale=${c.ambitionScale}:planSalaryAfter=${plan.finalSalaryTotal}`,
      );
    }

    // PURE BUY (clean two-phase model — see .cursor/rules/balancing-no-sell-floor-full-rebuild.mdc):
    // the preseason cycle only ever BUYS. It spends the team's CURRENT cash to fill toward min/opt with the
    // organic buy planner; it never sells. All selling happens exclusively at season end
    // (runOrganicSellCycle) — a team enters the preseason with whatever roster + cash it has and buys up
    // from there. Because this cycle only buys, the roster can only GROW here, so a preseason buy pass can
    // never shrink a team below the count it needs to field a lineup (that guarantee is what makes
    // autoprep's teams_under_7 preflight safe). The buy list is a RANKED wishlist; a single unbuyable pick
    // (raced away or priced out at apply) is SKIPPED, not fatal — the team keeps buying the rest of its
    // ranked plan, and the outer convergence loop re-plans it next cycle/round until it reaches min/opt or
    // runs out of cash. A failed pick is added to the exclude set so it is never re-proposed: earlier the
    // loop `break`d on the first failure and left the pick in play, so one plan/execute affordability
    // disagreement re-proposed the same unbuyable pick every cycle and stranded the team permanently below
    // min (the 2026-07-13 S2 buy-convergence stall). Continuing past it can only ever buy MORE of the
    // roster (each buy is validated against live cash independently), never overspend.
    // EINIGUNG (Stempel `vertragsloseAngebot`, Chris 20.12.): wie bei den Vormerkungen (`fuehreKaufVormerkungenAus`) bekommt auch der direkte Planer-Kauf einen
    // Vertragslosen nicht automatisch. Scheitert die Einigung, ist der naechste Wunsch dran (kein Fehler, kein Abbruch), und das Scheitern kommt ins Buch,
    // damit der Spieler sich frueher anbietet. Ohne aktive Regel gelingt jede Einigung wie bisher.
    const gescheiterteEinigungen: string[] = [];
    for (const decision of plan.decisions) {
      if (input.excludeBuyPlayerIds.has(decision.playerId)) continue;
      await input.haeppchen?.();
      const stand = input.sessionRunContext?.save ?? input.persistence.getSaveById(input.saveId);
      if (stand && !pruefeEinigung(stand.gameState, input.teamId, decision.playerId).gelingt) {
        gescheiterteEinigungen.push(decision.playerId);
        warnings.push(`einigung_gescheitert:${input.teamId}:${decision.playerId}`);
        input.excludeBuyPlayerIds.add(decision.playerId);
        continue;
      }
      const buyResult = executeLocalTransfermarktBuy({
        saveId: input.saveId,
        seasonId: input.seasonId,
        teamId: input.teamId,
        playerId: decision.playerId,
        transferSource: "ai_organic_squad_buy",
        transferGrund: `${plan.kaderplan?.grund ?? "kaderplan"}${plan.kaderplan ? ` kader ${plan.kaderplan.kader}/opt ${plan.kaderplan.optTarget}` : ""}; nutzen ${Math.round(decision.utility * 100) / 100}`,
        localRunContext: input.sessionRunContext,
        deferPersist: true,
      });
      if (!buyResult.transferCreated || !buyResult.transferId) {
        warnings.push(...buyResult.blockingReasons.slice(0, 2));
        // Fenster auf Opt: ein geplanter, aber abgelehnter Kauf ist eine Abweichung zwischen Plan und Ausfuehrung — mit Team und
        // Grund ins Protokoll, damit „unter Opt“ nachvollziehbar bleibt.
        warnings.push(`fenster_kauf_abgelehnt:${input.teamId}:${decision.playerId}:${buyResult.blockingReasons[0] ?? "?"}`);
        if (applyResult !== "applied") applyResult = "hold";
        input.excludeBuyPlayerIds.add(decision.playerId); // don't re-propose an unbuyable pick next cycle
        continue;
      }
      appliedBuys += 1;
      applyResult = "applied";
      input.excludeBuyPlayerIds.add(decision.playerId);
    }
    if (gescheiterteEinigungen.length > 0) {
      const spaet = input.sessionRunContext?.save ?? input.persistence.getSaveById(input.saveId);
      if (spaet) {
        const mitBuch = merkeGescheitert(spaet.gameState, gescheiterteEinigungen);
        if (mitBuch !== spaet.gameState) {
          const persistiert = input.persistence.saveSingleplayerState(input.saveId, mitBuch);
          if (input.sessionRunContext) input.sessionRunContext.save = persistiert;
        }
      }
    }
  }

  async function runOrganicTeamCycle() {
    if (input.allowSells) await runOrganicSellCycle();
    if (input.allowBuys) await runOrganicBuyCycle();
  }

  // Organic squad builder DEFAULT-ON (Cutover). Opt-out nur explizit mit OLY_ORGANIC_SQUAD_BUILDER=0.
  const useOrganic = process.env.OLY_ORGANIC_SQUAD_BUILDER !== "0";

  // Strict phase separation: season_end cycles sell-only, preseason cycles buy-only.
  // Replace-mode floor sells belong in the S1 season_end pass, not paired inside S2 buy cycles.
  if (useOrganic) {
    await runOrganicTeamCycle();
  } else {
    if (input.allowSells && input.sellInSellCycle !== false) {
      await runSellPass(mandate);
    }
    const afterSellSave = input.sessionRunContext?.save ?? input.persistence.getSaveById(input.saveId);
    const postSellMandate =
      afterSellSave != null ? resolvePostOptUpgradeMandate(afterSellSave.gameState, input.teamId) : null;
    if (input.allowBuys) {
      await runBuyPass(postSellMandate);
    }
  }

  if (input.progressLog && (appliedSells > 0 || appliedBuys > 0)) {
    // Engine label reflects the ACTUAL executor: under OLY_ORGANIC_SQUAD_BUILDER the per-team buy/sell
    // ran through the organic squad builder (runOrganicBuyCycle/runOrganicSellCycle), NOT the unified/
    // legacy convergence path — resolveActiveConvergencePickEngine only knows the unified-market flag, so
    // labelling organic runs "unified" was misleading in the log.
    const engineLabel = useOrganic ? "organic" : resolveActiveConvergencePickEngine();
    console.error(
      `[transfer-window] ${input.seasonId} ${input.teamId} round=${input.leagueRound} cycle=${input.cycleIndex} engine=${engineLabel} sells=${appliedSells} buys=${appliedBuys}`,
    );
  }

  return { appliedSells, appliedBuys, warnings, applyResult: applyResult ?? undefined };
}

export async function runTransferWindowSession(input: TransferWindowSessionInput): Promise<TransferWindowSessionResult> {
  const persistence = input.persistence ?? createPersistenceService();
  const save = persistence.getSaveById(input.saveId);
  if (!save) throw new Error("Save missing for transfer window session.");
  const sessionRunContext: LocalTransfermarktRunContext | null =
    input.dryRun === true ? null : createLocalTransfermarktRunContext({ persistence, save });

  let letzteAtempause = Date.now();
  const atmen = input.atempause && sessionRunContext
    ? async () => {
        await kiAtempause(sessionRunContext, input.atempause!.vorDemSpeichern);
        letzteAtempause = Date.now();
      }
    : null;
  const haeppchen = atmen
    ? async () => {
        if (Date.now() - letzteAtempause >= KI_HAEPPCHEN_MS) await atmen();
      }
    : null;

  const readLiveSave = (): PersistedSaveGame | null =>
    sessionRunContext?.save ?? persistence.getSaveById(input.saveId) ?? null;

  const maxTeamCycles = Math.max(1, input.maxTeamCycles ?? 5);
  const maxLeagueRounds = Math.max(1, input.maxLeagueRounds ?? 3);
  // S1 buys are permitted (course correction 2026-07-04: draft is just the first ordinary buy
  // pass; a team that sells down below hardMin/Opt in S1 must be able to rebuy in the same
  // season). Only the explicit caller-supplied `allowBuys` flag can disable buys now.
  const allowBuys = input.allowBuys ?? true;
  const teamScope = input.teamScope ?? "all";
  const confirmToken = input.confirmToken ?? AI_MARKET_APPLY_CONFIRM_TOKEN;
  const transferPhase = input.transferPhase ?? "manual_transfer_window";
  const progressLog = input.progressLog ?? false;

  /**
   * EIN ABGEBROCHENER KAUFLAUF LIESS SICH NIE WIEDER AUFNEHMEN.
   *
   * CHRIS: „schau mal warum die KI nicht nachkauft - es gab ein problem beim saisonstart der
   * koennte damit zusammenhaengen, ich musste dann auf ki picken manuell noch mal klicken vllt ist
   * da schon was kaputt gewesen und einige teams haben dann nur minimum an playern!"
   *
   * NACHGEMESSEN an seinem Spielstand (season-2, Spieltag 10) — die Kette laesst sich vollstaendig
   * belegen:
   *
   *   In `transferHistory` stehen 33 Eintraege der Saison, ALLE mit `ai_preseason_market_buy`.
   *   22 der 32 Teams haben davon mindestens einen Spieler bekommen, ZEHN gingen leer aus.
   *   Der Lauf hat also angefangen und ist auf halber Strecke stehengeblieben.
   *
   *   Danach: 25 Teams unter ihrem Ziel, 58 Spieler fehlen, SIEBEN Teams sitzen exakt auf ihrem
   *   Minimum — bei einem Spieltagsbedarf von elf Einsatzplaetzen. Genau das „nur minimum an
   *   players", das er beschreibt.
   *
   * DIE SPERRE MACHTE DEN ZUSTAND UNREPARIERBAR. Sie fragte „existiert IRGENDEIN Transfer dieser
   * Saison?" und stieg dann fuer die GANZE LIGA aus. Ein Lauf, der einen einzigen Spieler gekauft
   * hatte, galt damit als erledigt — auch fuer die zehn Teams, die noch nichts hatten. Chris'
   * manueller Klick auf „KI picken" lief in dieselbe Sperre und tat folgerichtig nichts.
   *
   * Nebenwirkung derselben Grobheit: `getExistingMarketTransfers` zaehlt auch
   * `manual_transfer_window` mit. EIN eigener Transfer des Spielers schaltete die KI-Kaeufe der
   * ganzen Liga fuer den Rest der Saison ab.
   *
   * WAS DIE SPERRE EIGENTLICH VERHINDERN SOLL, ist doppeltes Einkaufen. Das ist eine Frage JE TEAM,
   * nicht je Liga — und die ehrliche Antwort darauf ist nicht „hat schon mal gekauft", sondern „ist
   * am Ziel". Ein Team unter seiner Zielgroesse ist unerledigte Arbeit, kein abgeschlossener Fall.
   *
   * Also: Teams am Ziel bleiben unangetastet (kein Nachkauf, keine Doppelung), Teams darunter
   * werden bedient. Sind ALLE fertig, steigt die Sitzung aus wie bisher. Der Lauf konvergiert von
   * selbst, weil der Planer ohnehin nur bis zur Zielgroesse kauft.
   */
  const nachzueglerTeamIds =
    input.skipIfExistingMarketTransfers === false || input.phase !== "preseason"
      ? null
      : getExistingMarketTransfers(save.gameState, input.seasonId).length === 0
        ? null
        : resolvePreseasonNachzueglerTeamIds(save.gameState);

  if (nachzueglerTeamIds != null && nachzueglerTeamIds.length === 0) {
    const existing = getExistingMarketTransfers(save.gameState, input.seasonId);
    return {
      phase: input.phase,
      leagueRounds: 0,
      teamCycles: 0,
      passes: 0,
      rounds: 0,
      perTeam: [],
      emergencyRepairTeams: [],
      appliedBuys: 0,
      appliedSells: 0,
      warnings: [`transfer_window_skipped_existing_market_transfers:${existing.length}`],
      blockingReasons: [],
      skipped: true,
      roundHistory: [],
    };
  }

  const scopedTeamIds = mischeNachzueglerInDenUmfang(unique(input.targetTeamIds ?? []), nachzueglerTeamIds);

  /**
   * GEMELDET: „Was zur hölle ist passiert mit meinem save am season ende, dass ich plötzlich 3 neue
   * spieler habe? Wieso wird für mich gepickt und gedraftet???"
   *
   * Weil `scopeTeam` nur nach den angeforderten Team-IDs filterte und NIE nach dem Kontrollmodus.
   * Zwei Pfade dieser Datei zogen den Modus von Hand nach (Kredite, Vorab-Abloesung), die
   * Kaufpfade nicht: der Preseason-Draft-Batch (`batchTeamIds`) reichte schlicht ALLE Teams weiter,
   * inklusive des menschlich gesteuerten — und `chooseTeams` liess sie wegen
   * `allowSetupAllTeams` durch. Ergebnis: das Spiel hat fuer den Spieler eingekauft.
   *
   * Der Modus wird EINMAL aufgeloest und in `scopeTeam` erzwungen, statt an jedem Aufrufer
   * wiederholt zu werden — sonst haengt der Schutz wieder daran, dass ihn jemand nicht vergisst.
   * Damit ist er fuer JEDEN Pfad dieser Session verbindlich: Kaeufe, Verkaeufe, Konvergenz,
   * Rescue, Kredite. Das deckt auch den Koop-Fall ab, wo mehrere Teams manuell gesteuert sind —
   * kein Teilnehmer bekommt seinen Kader von der Automatik umgebaut.
   */
  const manualTeamIds = (() => {
    const gameState = readLiveSave()?.gameState;
    if (!gameState) return new Set<string>();
    return new Set(
      gameState.teams
        .filter((team) => {
          const controlMode =
            getTransferControlSettings(gameState, team.teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai");
          return controlMode !== "ai";
        })
        .map((team) => team.teamId),
    );
  })();

  const scopeTeam = (teamIds: string[]) => {
    const scoped = scopedTeamIds.length > 0 ? teamIds.filter((teamId) => scopedTeamIds.includes(teamId)) : teamIds;
    return scoped.filter((teamId) => !manualTeamIds.has(teamId));
  };

  const excludeBuyPlayerIds = new Set<string>();
  const excludeSellPlayerIds = new Set<string>();
  const warnings: string[] = [];
  const blockingReasons: string[] = [];
  let totalAppliedBuys = 0;
  let totalAppliedSells = 0;
  let totalTeamCycles = 0;
  let leagueRoundsCompleted = 0;
  const perTeamMap = new Map<string, ConvergenceTeamResult>();
  const exhaustedTeamIds = new Set<string>();
  // Design correction (2026-07-04): sell and buy are now strictly phase-separated (see
  // isSeasonEndSellPhase/isPreseasonBuyPhase below) — a team's main-loop cycles in a season_end
  // session only ever sell, and its cycles in a preseason session only ever buy. The old
  // "netNegativeStrikes"/sell-spiral-halt mechanism below existed solely to defend against the
  // previous coupled sell-then-buy-in-the-same-cycle design (a team whose buy kept failing got sold
  // down cycle after cycle with nothing to show for it). That failure mode is now structurally
  // impossible: a season_end cycle never attempts a buy, so "sell without a matching buy" is the
  // expected shape of every cycle there, not an anomaly — and a preseason cycle never attempts a
  // sell, so the roster can never shrink there. Keeping the old strike/halt logic active would
  // therefore misfire on every single season_end sell cycle and artificially cap a team at ~2 sells
  // regardless of how many legitimate sell candidates (profit/contract-end/roster-cleanup) it has —
  // an unintended intensity change, not a reordering. The mechanism is intentionally removed from
  // this loop; each team's own sell/buy preview scoring (unchanged) is the only thing that decides
  // how much it sells or buys, which naturally produces a heterogeneous per-team result. No new
  // roster floor is introduced — see .cursor/rules/balancing-no-sell-floor-full-rebuild.mdc.
  // Eine VERKAUFS-Sitzung: am Saisonende (alter Ablauf bzw. nur Verlaengerungen) oder als Verkaufsrunde im
  // gemeinsamen Transferfenster der neuen Saison (`fenster_verkauf`). Beide laufen ueber dieselben Zyklen.
  const isSeasonEndSellPhase = input.phase === "season_end" || input.phase === "fenster_verkauf";
  const nurVerlaengern = input.phase === "season_end" && input.nurVerlaengern === true;
  const renewInSellCycle = input.phase !== "fenster_verkauf";
  const sellInSellCycle = !nurVerlaengern;

  /**
   * GEMELDET: „käufe erst NACH saisonübergang!!! … eigentlich müsste hier nur verkauft werden auch
   * von den AI teams"
   *
   * `input.phase` sagt nur, was der AUFRUFER vorhat — `phase: "preseason"` steht in
   * `ai-market-plan-convergence-service` fest verdrahtet. Ob der Spielstand ueberhaupt schon in der
   * neuen Saison ist, hat niemand gefragt. Die KI konnte deshalb mitten in der Saisonende-Kette
   * einkaufen, waehrend fuer den Menschen dort seit #429 nur Verkaufen offen ist.
   *
   * Massstab ist jetzt der Spielstand selbst: `isSeasonEndPhase` deckt genau die Stationen der
   * alten Saison ab (`season_completed` bis `next_season_ready`, abgeleitet aus der Kette, nicht
   * aufgezaehlt). Solange der Uebergang nicht durch ist, verkauft die KI nur — danach kauft sie
   * wie bisher. Bewusst NICHT `isTransferBuyPhaseOpen` (die Regel des Menschen): die haette die
   * KI zusaetzlich auf „vor dem 1. Spieltag" eingeengt, und der Preseason-Workflow laeuft zum Teil
   * noch vor dem Umschalten auf `season_active` — die KI wuerde dann gar nicht mehr kaufen.
   */
  const liveGameStateForPhase = readLiveSave()?.gameState ?? null;
  const saveStehtNochInDerAltenSaison = liveGameStateForPhase
    ? isSeasonEndPhase(liveGameStateForPhase.gamePhase)
    : false;
  const isPreseasonBuyPhase = input.phase === "preseason" && !saveStehtNochInDerAltenSaison;
  if (input.phase === "preseason" && saveStehtNochInDerAltenSaison) {
    warnings.push(`ai_buys_deferred_until_after_season_transition:${liveGameStateForPhase?.gamePhase ?? "?"}`);
  }
  // Die Verkaufsrunde des gemeinsamen Fensters gehoert in die NEUE Saison. Steht der Spielstand noch in der
  // Saisonende-Kette, ist das Fenster nicht offen: nichts tun, statt am Saisonende zu verkaufen.
  if (input.phase === "fenster_verkauf" && saveStehtNochInDerAltenSaison) {
    return {
      phase: input.phase,
      leagueRounds: 0,
      teamCycles: 0,
      passes: 0,
      rounds: 0,
      perTeam: [],
      emergencyRepairTeams: [],
      appliedBuys: 0,
      appliedSells: 0,
      warnings: [`fenster_verkauf_erst_in_der_neuen_saison:${liveGameStateForPhase?.gamePhase ?? "?"}`],
      blockingReasons: [],
      skipped: true,
      roundHistory: [],
    };
  }

  // Sell-cap mechanism removed entirely (2026-07-04, explicit user correction — see
  // .cursor/rules/balancing-no-sell-floor-full-rebuild.mdc and
  // outputs/real-engine-s1s5-final/progress-log.md): the previous
  // SEASON_END_BELOW_OPT_QUALITY_SELL_CAP (originally 1, later raised to 3) and the hardMin
  // "Rebuild-mode" sell gate below it were both, on reflection, a mistaken design: the Opt target is
  // a checkpoint for the state *after* the preseason buy phase, not a gate on how much a team may
  // sell at season end. A team with 12 players is free to sell all 12 and start next preseason at 0,
  // exactly like every team starts Season 1 at 0 and rebuilds with its full cash budget via the same
  // Unified Pick Engine convergence used here — there is no conceptual difference between "team sold
  // itself down to 0 at season end" and "team enters the S1 draft at 0"; both must be fully rebuildable
  // by the buy-side engine in the following preseason pass. Capping/gating sells was treating the
  // wrong side of the pipeline as the problem. The actual, still-real question the original S3
  // incident raised — was repeated selling itself harmful, or was the real bug that the *subsequent
  // preseason buy phase* didn't reliably rebuild a heavily-sold-down team back to Opt — is now
  // re-diagnosed as the latter and tracked separately (see the progress log entry for this session);
  // fixing that properly belongs in the preseason buy convergence path, not as a sell-side limiter.

  // Organic cutover (MP-P5): when the organic squad builder is the active engine, the preseason BUYS
  // must run through the same organic per-team cycle (runOrganicBuyCycle — trade-down, salary reserve,
  // seed/strategy variance) as the S1 draft and the season-end sells, NOT the legacy Unified batch
  // rebuild. Otherwise all the organic balancing is bypassed for the main buy phase. So the batch path
  // is disabled under the organic flag and the per-team loop below (which dispatches to the organic
  // cycle) owns the preseason buys.
  // Organic squad builder DEFAULT-ON (Cutover). Opt-out nur explizit mit OLY_ORGANIC_SQUAD_BUILDER=0.
  const useOrganicEngine = process.env.OLY_ORGANIC_SQUAD_BUILDER !== "0";
  const preseasonBuyMode = input.preseasonBuyMode ?? "s1_draft_batch";
  const usePreseasonS1DraftBatch =
    isPreseasonBuyPhase &&
    allowBuys &&
    isUnifiedPickEnabledForMarket() &&
    preseasonBuyMode === "s1_draft_batch" &&
    !useOrganicEngine;

  // Phase 2 KI-Anbindung — Kreditaufnahme im ORGANIC-Preseason (docs/design/kredit-system.md,
  // "KI-Anbindung"): der Bank-/Team-Kredit-Hook lebt in runAiPicksExecutePreview (S1-Draft +
  // Legacy-Batch-Rebuild), aber unter OLY_ORGANIC_SQUAD_BUILDER laufen die S2+ Preseason-Käufe durch
  // runOrganicBuyCycle und umgehen diesen Pfad komplett — die KI würde also nie einen Kredit aufnehmen,
  // egal wie knapp die Kasse ist. Dieser Pass schließt die Lücke: EINMALIG pro Team, VOR den Kaufzyklen,
  // bedarfsgetrieben (resolveAiLoanDecision: Roster < Opt + Cash-Lücke + Kapazität frei, Season 1 hart
  // ausgenommen). Das geliehene Cash wird in die Session (persist + sessionRunContext.save) geschrieben,
  // damit die anschließende Kaufschleife das erhöhte Budget sieht. Nur im Organic-Pfad, damit es sich
  // nicht mit dem Batch-Hook (der bereits über runAiPicksExecutePreview leiht) doppelt.
  /**
   * CHRIS: „du kannst ja bei organic dann einen kredit zyklus ergänzen, der dann ab season 2
   * greift" — deshalb steht der Pass jetzt in einer Funktion und laeuft ZWEIMAL.
   *
   * WARUM ZWEIMAL: vor den Kaufzyklen liest sich fast jedes Team als `cash_sufficient` — das Geld
   * ist ja noch da. Erst danach steht fest, wer sich leergekauft hat und trotzdem unter seinem Ziel
   * steht. Am Klon von Chris' Spielstand gemessen, ab demselben Zustand nach dem Saisonwechsel:
   * ein Durchgang ergab 2 Kredite, zwei Durchgaenge 8 — und ein Team weniger unter dem Optimum.
   *
   * Saison 1 ist unberuehrt: `resolveAiLoanDecision` sperrt sie hart (`season_one_no_loans`), der
   * zweite Durchgang findet dort also genauso wenig wie der erste.
   */
  /**
   * EIN KREDIT NUR GEGEN EINEN ECHTEN KAUFPLAN.
   *
   * CHRIS: „kredite sollten eigentlich nur für investitionen oder negatives cash ausgleichen
   * aufgenommen werden! sonst kosten die unfassbar viel und machen andere teams nur noch reicher"
   *
   * BEFUND, am Spielstand gemessen: von 223.4 Mio geliehenem Geld blieben 134.7 Mio unangetastet auf
   * den Konten liegen — rund 60 Prozent. Die Kredite kamen ueberwiegend von anderen Teams zu 8 bis 17
   * Prozent Zins; das Geld wanderte also innerhalb der Liga von den Klammen zu den Reichen, ohne dass
   * ein einziger Spieler den Verein wechselte. B-P zahlte 47.7 Gesamtkosten auf 36.6 nie genutzte Mio.
   *
   * URSACHE: `resolveAiLoanDecision` schaetzt den Bedarf aus der Kaderluecke mal einem angenommenen
   * Spielerpreis. Niemand fragte, ob der kaufende Planer das Geld ueberhaupt ausgeben WUERDE.
   *
   * Deshalb wird der Plan hier vorher geprobt — derselbe Planer, dieselben Kandidaten, nur mit dem
   * hypothetischen Cash nach Kreditaufnahme. Plant er nichts, gibt es keinen Kredit; plant er weniger
   * als beantragt, wird auf die geplanten Ausgaben gedeckelt (plus einem kleinen Aufschlag, weil
   * Preise zwischen Plan und Ausfuehrung leicht steigen koennen).
   *
   * Die Liquiditaets-Ausnahme bleibt unberuehrt: wer negatives Cash ausgleicht, braucht keinen
   * Kaufplan — das Minus IST der Grund. Nur der bedarfsgetriebene Kredit muss sich rechtfertigen.
   */
  const KREDIT_AUFSCHLAG = 1.3;
  const deckleKreditAufKaufplan = (
    gameState: GameState,
    teamId: string,
    entscheidung: { loanAmount: number; reason?: string | null },
  ): { loanAmount: number } | null => {
    const liquiditaet = typeof entscheidung.reason === "string" && entscheidung.reason.includes("liquidity");
    if (liquiditaet) return { loanAmount: entscheidung.loanAmount };
    const team = gameState.teams.find((entry) => entry.teamId === teamId);
    if (!team) return { loanAmount: entscheidung.loanAmount };
    let geplant = 0;
    try {
      const probeState: GameState = {
        ...gameState,
        teams: gameState.teams.map((entry) =>
          entry.teamId === teamId ? { ...entry, cash: (entry.cash ?? 0) + entscheidung.loanAmount } : entry,
        ),
      };
      const probeTeam = probeState.teams.find((entry) => entry.teamId === teamId)!;
      const spielerNachId = new Map<string, Player>(probeState.players.map((player) => [player.id, player]));
      const startingSquad = probeState.rosters
        .filter((entry) => entry.teamId === teamId)
        .map((entry) => spielerNachId.get(entry.playerId))
        .filter((player): player is Player => Boolean(player));
      const rosterIds = new Set(startingSquad.map((player) => player.id));
      const freeAgents = listLocalTransfermarktFreeAgents({
        saveId: input.saveId,
        seasonId: input.seasonId,
        teamId,
        mode: "ai_preview",
        localRunContext: sessionRunContext,
        fullPool: true,
      }).items;
      const candidates: Player[] = [];
      for (const item of freeAgents) {
        if (rosterIds.has(item.playerId)) continue;
        const player = spielerNachId.get(item.playerId);
        if (player) candidates.push(player);
      }
      const plan = planOrganicDraftForTeam({
        gameState: probeState,
        team: probeTeam,
        identity: probeState.teamIdentities.find((entry) => entry.teamId === teamId),
        startingSquad,
        candidates,
        draftSeed: saltOrganicSeed(`${input.saveId}:${teamId}`),
      });
      // Was der Plan tatsaechlich ausgibt: Startkapital der Probe minus dem, was am Ende uebrig ist.
      // `finalCash` ist im Buy-Planner exakt Startcash minus Summe der Kaufpreise (draft-builder.ts:
      // pro Kauf nur `cash -= price`), es fliessen also keine Einnahmen oder Gehaltsposten ein.
      const probeCash = (probeTeam.cash ?? 0);
      geplant = plan.decisions.length === 0 ? 0 : Math.max(probeCash - plan.finalCash, 0);
    } catch (error) {
      // Die Probe ist eine Zusatzpruefung, kein Tor: faellt sie aus (fehlender RunContext, leerer
      // Marktcache), bleibt es beim bisherigen Verhalten statt den Kredit faelschlich zu blocken.
      // Der Rueckfall wird aber GEMELDET — sonst ist ein Programmierfehler im Planer nicht vom
      // Normalbetrieb zu unterscheiden und die Deckelung waere still wieder ausgeschaltet.
      warnings.push(`ai_loan_probe_failed:${teamId}:${error instanceof Error ? error.name : "unknown"}`);
      return { loanAmount: entscheidung.loanAmount };
    }
    const eigenes = Math.max(team.cash ?? 0, 0);
    const luecke = Math.max(geplant * KREDIT_AUFSCHLAG - eigenes, 0);
    if (luecke <= 0) return null;
    return { loanAmount: Math.min(entscheidung.loanAmount, Math.ceil(luecke * 10) / 10) };
  };

  const fuehreKreditPassAus = () => {
    if (!(useOrganicEngine && isPreseasonBuyPhase && allowBuys && !input.dryRun)) return;
    const borrowSave = readLiveSave();
    if (borrowSave) {
      const borrowTeamIds = scopeTeam(borrowSave.gameState.teams.map((team) => team.teamId)).filter(
        (teamId) => (getTeamControlSettings(borrowSave!.gameState, teamId)?.controlMode ?? "ai") === "ai",
      );
      for (const teamId of borrowTeamIds) {
        const current = readLiveSave();
        if (!current) break;
        const loanDecision = resolveAiLoanDecision(current.gameState, teamId);
        if (!loanDecision.shouldBorrow) continue;
        const geprueft = deckleKreditAufKaufplan(current.gameState, teamId, loanDecision);
        if (!geprueft) {
          warnings.push(`ai_loan_skipped_no_plan:${teamId}:${loanDecision.loanAmount}`);
          continue;
        }
        if (geprueft.loanAmount < loanDecision.loanAmount) {
          warnings.push(`ai_loan_capped:${teamId}:${loanDecision.loanAmount}->${geprueft.loanAmount}`);
        }
        // Günstigstes Angebot (Bank oder Team); buildLoanOffers ist aufsteigend nach Zinssatz sortiert
        // und enthält immer die Bank, es gibt also mindestens ein Angebot.
        const offers = buildLoanOffers(current.gameState, teamId, geprueft.loanAmount, loanDecision.termSeasons);
        // KI-KREDITANFRAGE (18.12., lib/ai/ki-kredit-anfrage.ts): waere ein menschliches Team billiger und hat das Geld, geht eine Anfrage in sein
        // Postfach; bis zur Antwort (oder dem Abschluss des Spieltags) bucht dieser Durchlauf fuer das Team nichts.
        const anfrage = pruefeKiKreditAnfrage(
          current.gameState,
          teamId,
          { loanAmount: geprueft.loanAmount, termSeasons: loanDecision.termSeasons, reason: loanDecision.reason },
          offers,
        );
        if (anfrage.wartet) {
          if (anfrage.gestellt) {
            const angefragt = persistence.saveSingleplayerState(input.saveId, anfrage.gameState);
            if (sessionRunContext) sessionRunContext.save = angefragt;
            warnings.push(`ai_loan_anfrage:${teamId}:${geprueft.loanAmount}:${loanDecision.termSeasons}s`);
          }
          continue;
        }
        const bestOffer = offers[0] ?? null;
        const loanResult = originateLoan(
          current.gameState,
          {
            borrowerTeamId: teamId,
            principal: geprueft.loanAmount,
            termSeasons: loanDecision.termSeasons,
            lenderType: bestOffer?.lenderType ?? "bank",
            lenderTeamId: bestOffer?.lenderTeamId ?? undefined,
          },
          { execute: true },
        );
        if (!loanResult.ok) continue;
        const persisted = persistence.saveSingleplayerState(input.saveId, loanResult.gameState);
        if (sessionRunContext) {
          // Nur Cash + seasonState.loans ändern sich — die Free-Agent-/Player-Caches des RunContext
          // bleiben gültig; .save so überschreiben, wie es die Buy/Sell-Executoren selbst tun.
          sessionRunContext.save = persisted;
        }
        warnings.push(`ai_loan_borrow:${teamId}:${geprueft.loanAmount}:${loanDecision.termSeasons}s:${loanDecision.reason}`);
      }
    }
  };

  fuehreKreditPassAus();

  if (usePreseasonS1DraftBatch) {
    const batchSave = readLiveSave();
    if (batchSave) {
      // Feed all teams into batch; the batch planner decides who buys (below Opt OR cash-deploy).
      // This avoids excluding cash hoarders that already sit at Opt.
      const batchTeamIds = scopeTeam(batchSave.gameState.teams.map((team) => team.teamId));
      if (batchTeamIds.length > 0) {
        if (input.progressLog) {
          console.error(
            `[transfer-window] ${input.seasonId} preseason s1-draft-batch teams=${batchTeamIds.length}`,
          );
        }
        const batchResult = await runPreseasonBatchPickRebuild({
          saveId: input.saveId,
          seasonId: input.seasonId,
          teamIds: batchTeamIds,
          persistence,
          stepsPerTeam: 14,
          draftSeedSuffix: "preseason-batch",
          outputDir: input.outputDir,
        });
        totalAppliedBuys += batchResult.appliedPicks + batchResult.topupAppliedPicks;
        leagueRoundsCompleted = 1;
        warnings.push(
          `preseason_s1_draft_batch:teams:${batchResult.batchTeamIds.length}:picks:${batchResult.appliedPicks}:topup:${batchResult.topupAppliedPicks}`,
          ...batchResult.warnings.slice(0, 8),
        );
        blockingReasons.push(...batchResult.blockingReasons.slice(0, 8));
        const afterBatchSave = readLiveSave();
        if (afterBatchSave) {
          for (const teamId of batchTeamIds) {
            const team = afterBatchSave.gameState.teams.find((entry) => entry.teamId === teamId);
            const rosterAfter = rosterCount(afterBatchSave.gameState, teamId);
            const hardMin = getTeamHardMinRequired(afterBatchSave.gameState, teamId);
            const optTarget = getTeamOptTarget(afterBatchSave.gameState, teamId);
            const needsConvergence = teamNeedsMarketConvergence(afterBatchSave.gameState, teamId);
            perTeamMap.set(teamId, {
              teamId,
              teamName: team?.name ?? teamId,
              status: resolveTeamStatus({
                team: { executedBuys: 0, executedSells: 0, result: "applied" },
                rosterAfter,
                hardMin,
                optTarget,
                needsConvergence,
                exhausted: false,
              }),
              pickEngine: "unified",
              passes: 1,
              rounds: 1,
              appliedBuys: 0,
              appliedSells: 0,
              rosterAfter,
              hardMin,
              optTarget,
              minRequired: hardMin,
              doctrineStrategy:
                buildSeasonStrategyState(afterBatchSave.gameState)[teamId]?.seasonStrategy ?? "balanced_growth",
              blockingReasons: [],
              warnings: ["preseason_s1_draft_batch"],
              roundHistory: [],
            });
          }
        }
        if (sessionRunContext && sessionRunContext.deferredWrites > 0) {
          flushLocalTransfermarktRunContext(sessionRunContext);
        }
      }
    }
  }

  if (!usePreseasonS1DraftBatch) for (let leagueRound = 1; leagueRound <= maxLeagueRounds; leagueRound += 1) {
    const latestSave = readLiveSave();
    if (!latestSave) throw new Error("Save missing during transfer window.");
    const coverageRiskBefore = getTeamsNeedingConvergence(latestSave.gameState).length;
    // Season-end sell eligibility (2026-07-04, see the sell-cap-removal note above): the buy-phase
    // "needing convergence" gate (rosterCount >= Opt -> excluded) is correct for buys — a team that
    // has already reached Opt has no need to keep buying — but is the wrong gate for sells. A team
    // at or above Opt must still be allowed into the season_end sell session; whether it actually
    // sells anything is left entirely to its own sell-preview (poor fit / profit / contract-end
    // candidates), not to a pre-filter on roster size vs. Opt. Every scoped team with at least one
    // player is therefore eligible to be considered each round; a team with nothing worth selling
    // simply nets 0 actions on its first cycle and is marked exhausted (see below), so this does not
    // meaningfully add cost for teams that have no reason to sell.
    const needing = isSeasonEndSellPhase
      ? scopeTeam(latestSave.gameState.teams.map((team) => team.teamId)).filter(
          (teamId) => rosterCount(latestSave.gameState, teamId) > 0 && !exhaustedTeamIds.has(teamId),
        )
      : unique([
          ...scopeTeam(getTeamsNeedingConvergence(latestSave.gameState).map((entry) => entry.teamId)),
          ...scopeTeam(getTeamsNeedingPostOptUpgradeDeploy(latestSave.gameState, input.seasonId)),
        ]);
    if (needing.length === 0) {
      leagueRoundsCompleted = leagueRound;
      break;
    }

    await haeppchen?.();
    let roundProgress = false;
    let roundAppliedBuys = 0;
    let roundAppliedSells = 0;
    // Strict phase separation (2026-07-04 design correction): "Verkauf findet separat statt und vor
    // allem VOR dem Kaufen" — a season_end session's main-loop cycles only ever sell (the Sell-Engine
    // pass, run at season end); a preseason session's main-loop cycles only ever buy (the Buy-Engine
    // pass, run at season start, spending cash incl. the previous phase's sell proceeds). This is the
    // direct fix for the "round=N cycle=1 engine=unified sells=1 buys=1" lateral-swap pattern (228+
    // occurrences in outputs/real-engine-s1s5-final-run2/run.log) — sell and buy no longer coexist in
    // the same cycle for either phase. The narrow "acute cash need during the buy phase" exception
    // from the task brief is handled by a separate, pre-existing mechanism upstream of this session
    // (recoverNegativeCashBeforeSeasonStart / runPreseasonProactiveCashRecovery in
    // scripts/long-run-sandbox-s1-s6.ts, which runs before the preseason buy convergence and is
    // itself sell-only) — it is intentionally not reintroduced here as a per-cycle reflex.
    for (const [klubIndex, teamId] of needing.entries()) {
      const cycleSave = readLiveSave();
      if (!cycleSave) break;
      const teamCycleCap = isPreseasonBuyPhase
        ? resolvePreseasonBuyCycleCap(cycleSave.gameState, teamId, maxTeamCycles)
        : maxTeamCycles;
      for (let cycle = 1; cycle <= teamCycleCap; cycle += 1) {
        const midSave = readLiveSave();
        // Season-end continuation check is phase-specific (2026-07-04, sell-cap removal): buy-phase
        // cycles still stop as soon as the team no longer needs convergence (unchanged). Sell-phase
        // cycles must NOT stop on that condition — teamNeedsMarketConvergence is false for any team
        // at/above Opt, which used to end a healthy team's sell attempt before it even got one cycle.
        // A sell-phase cycle only stops once the roster is empty (nothing left to sell); running out
        // of worthwhile candidates is handled by the natural "0 net actions -> exhausted" break below.
        if (!midSave) break;
        if (isSeasonEndSellPhase) {
          if (rosterCount(midSave.gameState, teamId) <= 0) break;
        } else if (
          !teamNeedsMarketConvergence(midSave.gameState, teamId) &&
          !teamNeedsPostOptUpgradeDeploy(midSave.gameState, teamId, input.seasonId)
        ) {
          break;
        }
        const rosterBeforeCycle = rosterCount(midSave.gameState, teamId);
        const allowSellsForCycle = isSeasonEndSellPhase;
        const allowBuysForCycle = isPreseasonBuyPhase && allowBuys;

        const cycleResult = await runTeamCycle({
          saveId: input.saveId,
          seasonId: input.seasonId,
          teamId,
          persistence,
          sessionRunContext,
          dryRun: input.dryRun ?? false,
          confirmToken,
          transferPhase,
          teamScope,
          allowBuys: allowBuysForCycle,
          allowSells: allowSellsForCycle,
          renewInSellCycle,
          sellInSellCycle,
          // Fenster auf Opt (Standard): frei verkaufen; nur der alte Stand (`OLY_FENSTER_AUF_OPT=0`) begrenzt auf das Minimum.
          sellNotBelowMin: input.phase === "fenster_verkauf" && !istFensterAufOpt(),
          cycleIndex: cycle,
          leagueRound,
          excludeBuyPlayerIds,
          excludeSellPlayerIds,
          progressLog,
          haeppchen,
        });
        totalTeamCycles += 1;
        totalAppliedBuys += cycleResult.appliedBuys;
        totalAppliedSells += cycleResult.appliedSells;
        roundAppliedBuys += cycleResult.appliedBuys;
        roundAppliedSells += cycleResult.appliedSells;
        warnings.push(...cycleResult.warnings);
        if (cycleResult.appliedBuys + cycleResult.appliedSells > 0) roundProgress = true;

        const afterSave = readLiveSave();
        if (!afterSave) break;
        const rosterAfter = rosterCount(afterSave.gameState, teamId);
        const effectiveRosterAfter = rosterBeforeCycle + cycleResult.appliedBuys - cycleResult.appliedSells;
        const hardMin = getTeamHardMinRequired(afterSave.gameState, teamId);
        const optTarget = getTeamOptTarget(afterSave.gameState, teamId);
        const needsConvergence = teamNeedsMarketConvergence(afterSave.gameState, teamId);
        const doctrineStrategy = buildSeasonStrategyState(afterSave.gameState)[teamId]?.seasonStrategy ?? "balanced_growth";

        if (cycleResult.appliedBuys + cycleResult.appliedSells === 0) {
          exhaustedTeamIds.add(teamId);
        } else if (!isSeasonEndSellPhase && effectiveRosterAfter === rosterBeforeCycle) {
          // Only meaningful in the buy phase: a buy cycle that applied nothing net (e.g. a blocked
          // candidate) made no forward progress. In the sell phase a shrinking roster is the expected
          // outcome of a successful sell cycle, not a stall — see the phase-separation note above.
          exhaustedTeamIds.add(teamId);
          warnings.push(`transfer_window_roster_stalled:${teamId}:round:${leagueRound}:cycle:${cycle}`);
        }

        const previous = perTeamMap.get(teamId);
        const status = resolveTeamStatus({
          team: {
            result: cycleResult.applyResult ?? (cycleResult.appliedBuys + cycleResult.appliedSells > 0 ? "applied" : "hold"),
            executedBuys: (previous?.appliedBuys ?? 0) + cycleResult.appliedBuys,
            executedSells: (previous?.appliedSells ?? 0) + cycleResult.appliedSells,
          },
          rosterAfter: rosterCount(afterSave.gameState, teamId),
          hardMin,
          optTarget,
          needsConvergence,
          exhausted: exhaustedTeamIds.has(teamId),
        });
        perTeamMap.set(teamId, {
          teamId,
          teamName: afterSave.gameState.teams.find((team) => team.teamId === teamId)?.name ?? teamId,
          status,
          pickEngine: resolveActiveConvergencePickEngine(),
          passes: Math.max(previous?.passes ?? 0, leagueRound),
          rounds: Math.max(previous?.rounds ?? 0, cycle),
          appliedBuys: (previous?.appliedBuys ?? 0) + cycleResult.appliedBuys,
          appliedSells: (previous?.appliedSells ?? 0) + cycleResult.appliedSells,
          rosterAfter,
          hardMin,
          optTarget,
          minRequired: hardMin,
          doctrineStrategy,
          blockingReasons: previous?.blockingReasons ?? [],
          warnings: unique([...(previous?.warnings ?? []), ...cycleResult.warnings]),
          roundHistory: previous?.roundHistory ?? [],
          lastApplyResult: cycleResult.applyResult ?? previous?.lastApplyResult,
        });

        if (cycleResult.appliedBuys + cycleResult.appliedSells === 0) break;
        if (exhaustedTeamIds.has(teamId)) break;
      }
      input.atempause?.nachKlub({ erledigt: klubIndex + 1, gesamt: needing.length, leagueRound });
      await atmen?.();
    }

    leagueRoundsCompleted = leagueRound;
    // Each apply now buffers its writes in the shared sessionRunContext (deferContextFlush) instead
    // of forcing a full ~1.2s GameState save per apply. Persist once per completed round so a killed
    // process only loses at most one round of transfer work, while cutting per-season saves from
    // O(teams × cycles × applies) down to O(rounds).
    if (sessionRunContext && sessionRunContext.deferredWrites > 0) {
      flushLocalTransfermarktRunContext(sessionRunContext);
    }
    const afterRoundSave = readLiveSave();
    const coverageRiskAfter = afterRoundSave ? getTeamsNeedingConvergence(afterRoundSave.gameState).length : coverageRiskBefore;
    const stalledWithUnchangedCoverage =
      roundAppliedBuys === 0 && roundAppliedSells === 0 && coverageRiskBefore === coverageRiskAfter;
    if (stalledWithUnchangedCoverage) {
      warnings.push(
        `transfer_window_stalled_coverage_risk_unchanged:round:${leagueRound}:count:${coverageRiskAfter}`,
      );
      for (const teamId of needing) exhaustedTeamIds.add(teamId);
      break;
    }
    if (!roundProgress) {
      warnings.push(`transfer_window_stalled:round:${leagueRound}`);
      for (const teamId of needing) exhaustedTeamIds.add(teamId);
      break;
    }
  }

  // Opt-gap rescue (2026-07-04): teams above hardMin but still stuck well below Opt (gap>=3) at
  // this point never get a second look — the emergency repair engine further below only fires for
  // hardMin violations, and a team can end up here simply because a pure buy-only attempt against
  // the pool as it stands after every other team's activity this session was never retried. This
  // pass is buy-only (sells fully disabled), reuses the same fit-aware pick engine (no lowered
  // standards / no emergency filler), and is bounded to the small subset of teams still gapped —
  // see outputs/real-engine-s1s5-final/progress-log.md for the S1 case study (R-C) that surfaced
  // this. It is a buying mechanism, so under the strict phase separation (2026-07-04 design
  // correction — "Käufe gehören an den SAISON-START") it only runs for the preseason/buy phase; a
  // season_end session is sell-only end to end and must not perform any buy, rescue or otherwise.
  const OPT_GAP_RESCUE_THRESHOLD = 1;
  const OPT_GAP_RESCUE_MAX_CYCLES = 2;
  // Zweiter Kredit-Durchgang: jetzt ist die Kasse leer und die Luecke sichtbar (Begruendung oben bei
  // `fuehreKreditPassAus`). Er steht VOR der Opt-Luecken-Rettung, damit die das geliehene Geld noch
  // ausgeben kann — danach waere es nur Zinslast ohne Gegenwert.
  fuehreKreditPassAus();

  const rescueSave = isPreseasonBuyPhase && !usePreseasonS1DraftBatch ? readLiveSave() : null;
  if (rescueSave) {
    const rescueCandidates = scopeTeam(
      rescueSave.gameState.teams
        .map((team) => team.teamId)
        .filter((teamId) => {
          const rosterAfter = rosterCount(rescueSave.gameState, teamId);
          const hardMin = getTeamHardMinRequired(rescueSave.gameState, teamId);
          const optTarget = getTeamOptTarget(rescueSave.gameState, teamId);
          return rosterAfter >= hardMin && optTarget - rosterAfter >= OPT_GAP_RESCUE_THRESHOLD;
        }),
    );
    for (const teamId of rescueCandidates) {
      for (let rescueCycle = 1; rescueCycle <= OPT_GAP_RESCUE_MAX_CYCLES; rescueCycle += 1) {
        const midSave = readLiveSave();
        if (!midSave || !teamNeedsMarketConvergence(midSave.gameState, teamId)) break;
        const cycleResult = await runTeamCycle({
          saveId: input.saveId,
          seasonId: input.seasonId,
          teamId,
          persistence,
          sessionRunContext,
          dryRun: input.dryRun ?? false,
          confirmToken,
          transferPhase,
          teamScope,
          allowBuys: true,
          allowSells: false,
          cycleIndex: rescueCycle,
          leagueRound: leagueRoundsCompleted + 1,
          excludeBuyPlayerIds,
          excludeSellPlayerIds,
          progressLog,
          haeppchen,
        });
        totalTeamCycles += 1;
        totalAppliedBuys += cycleResult.appliedBuys;
        const afterRescueSave = readLiveSave();
        const rosterAfter = afterRescueSave ? rosterCount(afterRescueSave.gameState, teamId) : undefined;
        const previous = perTeamMap.get(teamId);
        if (previous) {
          perTeamMap.set(teamId, {
            ...previous,
            appliedBuys: previous.appliedBuys + cycleResult.appliedBuys,
            rosterAfter: rosterAfter ?? previous.rosterAfter,
            warnings: unique([...previous.warnings, ...cycleResult.warnings, `opt_gap_rescue_pass:${teamId}:cycle:${rescueCycle}`]),
          });
        } else {
          warnings.push(`opt_gap_rescue_pass:${teamId}:cycle:${rescueCycle}`);
        }
        if (cycleResult.appliedBuys === 0) break;
      }
      await atmen?.();
    }
    if (sessionRunContext && sessionRunContext.deferredWrites > 0) {
      flushLocalTransfermarktRunContext(sessionRunContext);
    }
  }

  // Safety net: persist any writes buffered after the last round completed but before a break, so the
  // DB is authoritative before callers re-read the save via a fresh getSaveById.
  if (sessionRunContext && sessionRunContext.deferredWrites > 0) {
    flushLocalTransfermarktRunContext(sessionRunContext);
  }

  let finalSave = readLiveSave();
  if (!finalSave) throw new Error("Save missing after transfer window session.");

  // Phase 3 KI-Anbindung — Vorab-Rückzahlung (docs/design/kredit-system.md, "Vorab-Rückzahlung" /
  // "Anti-Churn-Balancing"): Timing ist die Verkaufsphase, NACH den Verkäufen (Erlöse sind im
  // Cash) und VOR dem Return der Session, damit die nächste Preseason-Kaufphase die (ggf.
  // reduzierte) Restschuld bereits sieht. Läuft nur in der season_end (Sell-)Session, nie im
  // dryRun (reine Vorschau darf nichts mutieren). Non-throwing: ein einzelner fehlschlagender
  // applyEarlyPayoff (z. B. Cash inzwischen anderweitig verbraucht) darf die Session nicht kippen.
  // Gemeinsames Fenster: die Vorab-Abloesung wandert mit den Verkaeufen ins Fenster der neuen Saison
  // (`fenster_verkauf`); die Saisonende-Station, die nur verlaengert, loest nichts ab.
  if (isSeasonEndSellPhase && !nurVerlaengern && !input.dryRun) {
    const earlyPayoffCandidateTeamIds = scopeTeam(finalSave.gameState.teams.map((team) => team.teamId)).filter(
      (teamId) => (getTeamControlSettings(finalSave!.gameState, teamId)?.controlMode ?? "ai") === "ai",
    );
    for (const teamId of earlyPayoffCandidateTeamIds) {
      const decision = resolveAiEarlyPayoffDecision(finalSave.gameState, teamId);
      for (const loanId of decision.loanIdsToPayoff) {
        const payoffResult = applyEarlyPayoff(finalSave.gameState, loanId, { execute: true });
        if (!payoffResult.ok) continue;
        finalSave = persistence.saveSingleplayerState(input.saveId, payoffResult.gameState);
      }
    }
  }

  const finalRosterCounts = rosterCountsByTeam(finalSave.gameState);

  for (const [teamId, result] of perTeamMap) {
    const rosterAfter = finalRosterCounts.get(teamId) ?? rosterCount(finalSave.gameState, teamId);
    const hardMin = getTeamHardMinRequired(finalSave.gameState, teamId);
    const optTarget = getTeamOptTarget(finalSave.gameState, teamId);
    const needsConvergence = teamNeedsMarketConvergence(finalSave.gameState, teamId);
    result.status = resolveTeamStatus({
      team: {
        executedBuys: result.appliedBuys,
        executedSells: result.appliedSells,
        result: result.lastApplyResult ?? result.status,
      },
      rosterAfter,
      hardMin,
      optTarget,
      needsConvergence,
      exhausted: exhaustedTeamIds.has(teamId),
    });
    result.rosterAfter = rosterAfter;
  }

  const stillNeedingConvergence = scopeTeam(
    getTeamsNeedingConvergence(finalSave.gameState).map((entry) => entry.teamId),
  );
  const belowMinExhausted = scopeTeam(
    getTeamsBelowHardMin(finalSave.gameState)
      .map((entry) => entry.teamId)
      .filter((teamId) => {
        const perTeam = perTeamMap.get(teamId);
        if (perTeam?.status === "valid_sell_only_below_min") return false;
        const rosterAfter = finalRosterCounts.get(teamId) ?? rosterCount(finalSave.gameState, teamId);
        const hardMin = getTeamHardMinRequired(finalSave.gameState, teamId);
        if (rosterAfter >= hardMin) return false;
        return exhaustedTeamIds.has(teamId) || perTeam?.status === "convergence_exhausted";
      }),
  );
  const repairableStillNeeding = stillNeedingConvergence.filter((teamId) => {
    const perTeam = perTeamMap.get(teamId);
    if (perTeam?.status === "valid_sell_only_below_min" || perTeam?.status === "converged") return false;
    const rosterAfter = finalRosterCounts.get(teamId) ?? rosterCount(finalSave.gameState, teamId);
    const hardMin = getTeamHardMinRequired(finalSave.gameState, teamId);
    return rosterAfter < hardMin;
  });
  const emergencyRepairTeams = unique([
    ...belowMinExhausted,
    ...(leagueRoundsCompleted >= maxLeagueRounds ? repairableStillNeeding : []),
  ]);
  const activeEngine = resolveActiveConvergencePickEngine();
  for (const [teamId, result] of perTeamMap) {
    result.pickEngine = emergencyRepairTeams.includes(teamId) ? "repair" : activeEngine;
  }
  for (const teamId of emergencyRepairTeams) {
    if (!perTeamMap.has(teamId)) {
      perTeamMap.set(teamId, {
        teamId,
        teamName: finalSave.gameState.teams.find((team) => team.teamId === teamId)?.name ?? teamId,
        status: "convergence_exhausted",
        pickEngine: "repair",
        passes: leagueRoundsCompleted,
        rounds: totalTeamCycles,
        appliedBuys: 0,
        appliedSells: 0,
        rosterAfter: rosterCount(finalSave.gameState, teamId),
        hardMin: getTeamHardMinRequired(finalSave.gameState, teamId),
        optTarget: getTeamOptTarget(finalSave.gameState, teamId),
        minRequired: getTeamHardMinRequired(finalSave.gameState, teamId),
        doctrineStrategy: buildSeasonStrategyState(finalSave.gameState)[teamId]?.seasonStrategy ?? "balanced_growth",
        blockingReasons: [],
        warnings: [],
        roundHistory: [],
      });
    }
  }

  if (input.progressLog && emergencyRepairTeams.length > 0) {
    const engineCounts = [...perTeamMap.values()].reduce(
      (counts, entry) => {
        counts[entry.pickEngine] = (counts[entry.pickEngine] ?? 0) + 1;
        return counts;
      },
      {} as Record<ConvergencePickEngine, number>,
    );
    console.error(
      `[transfer-window] ${input.seasonId} summary engine unified=${engineCounts.unified ?? 0} legacy=${engineCounts.legacy ?? 0} repair=${engineCounts.repair ?? 0}`,
    );
  }

  return {
    phase: input.phase,
    leagueRounds: leagueRoundsCompleted,
    teamCycles: totalTeamCycles,
    passes: leagueRoundsCompleted,
    rounds: totalTeamCycles,
    perTeam: [...perTeamMap.values()],
    emergencyRepairTeams,
    appliedBuys: totalAppliedBuys,
    appliedSells: totalAppliedSells,
    warnings: unique(warnings),
    blockingReasons: unique(blockingReasons),
    skipped: false,
    roundHistory: [],
  };
}
