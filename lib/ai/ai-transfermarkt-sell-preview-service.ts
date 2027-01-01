import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { haltefristSperrt } from "@/lib/market/haltefrist";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { nachwuchsSchutzIds } from "@/lib/ai/ki-nachwuchs";
import { evaluateAiNeeds } from "@/lib/ai/aiNeedsEngine";
import { recordSellPreview } from "@/lib/ai/transfer-window-profiler";
import type {
  GameState,
  Player,
  PlayerDisciplinePerformanceRecord,
  RosterEntry,
  SeasonSnapshotRecord,
  Team,
  TeamControlMode,
  TeamStrategyProfile,
} from "@/lib/data/olyDataTypes";
import { loadFoundationSnapshotFromPrisma } from "@/lib/db/read/foundation-read-repository";
import { projectFoundationStateFromPrisma } from "@/lib/db/read/foundation-read-projection";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { getSeasonDerivations } from "@/lib/foundation/get-season-derivations";
import { buildPlayerRatingContractMap, type PlayerRatingContractRow } from "@/lib/foundation/player-rating-contract";
import { mvsRangGrenzeFuer } from "@/lib/resolve/mvs-skala";
import { bewerteGehalt, ordneGehaltEin } from "@/lib/contracts/salary-benchmark";
import {
  buildLeagueSalaryBenchmarks,
  leseLeistung,
  modellFuerSpieler,
  type LeagueSalaryBenchmarks,
} from "@/lib/contracts/salary-benchmark-league";
import { withNormalizedTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { getTransferControlSettings as getTeamControlSettings } from "@/lib/ai/ki-delegierte-transfers";
import { getTeamStrategyProfile, withNormalizedTeamStrategyProfiles } from "@/lib/foundation/team-strategy-profiles";
import { normalizeTransfermarktToken } from "@/lib/market/transfermarkt-fit";
import type { LocalTransfermarktRunContext } from "@/lib/market/transfermarkt-local-service";
import { buildTransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";
import { marktAbgabeMitVerzicht } from "@/lib/market/aufloesung-verzicht";
import { deckeleVerkaufAnMarkt } from "@/lib/market/markt-preis-gleich";
import { resolveTransfermarktSellProceeds } from "@/lib/market/transfermarkt-sell-proceeds";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { assessTeamSellRunwayPressure, estimateBuyoutLikelihood, isAttractiveProfitSell } from "@/lib/ai/team-sell-runway-pressure";
import { resolveOpenBuyoutCostForRoster } from "@/lib/market/transfermarkt-sell-proceeds";
import { assessPlayerBoardTrust, type PlayerBoardTrustRenewalPolicy } from "@/lib/ai/player-board-trust-service";
import { evaluateAiSellDecision } from "@/lib/ai/ai-sell-decision-engine";
import { verkaufsLeistungFuer } from "@/lib/ai/verkaufs-leistung";
import { apronReliefFuerGehalt, buildApronAbbauZiel } from "@/lib/ai/apron-abbau-ziel";
import { resolveTransferDoctrine } from "@/lib/ai/ai-transfer-doctrine-layer";
import type { AiKeepReasonCode, AiSellReasonCode } from "@/lib/ai/ai-transfer-reason-codes";
import { applyGmArchetypeSellScoreModifier } from "@/lib/ai/gm-sell-archetype-modifier";
import { bewerteFatigueTiefenNot } from "@/lib/ai/ai-fatigue-depth-distress";
import { buildPlayerDemands } from "@/lib/morale/player-demands-service";
import { applyGmPressureDemandConcession, resolveGmPressureBehavior } from "@/lib/foundation/gm-pressure-behavior";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";

export type AiSellPreviewSource = "sqlite" | "prisma";
export type AiSellPreviewTeamScope = "ai" | "all";
/**
 * CHRIS' MELDUNG `33c172`: „anscheinend wurden verkaeufe gestoppt wegen spieler minimum ->
 * diesen grund darf es nicht geben der muss sauber entfernt werden weil beim verkauf gibt es ja
 * kein spieler minimum - das hatten wir jetzt schon so oft!"
 *
 * `low_roster_depth` ist deshalb WEG. Er war der Status hinter dem Etikett „kader zu klein" und
 * damit genau der Grund, den er meint. Der Compiler erzwingt ueber diesen Typ, dass keine Stelle
 * ihn wieder einfuehrt.
 *
 * WAS BLEIBT, und das ist kein Widerspruch: der Kader-Mindestwert steuert weiter das KAUFEN — der
 * Planer fuellt auf `playerMin` auf. Ein Team, das sich unter das Minimum verkauft, kauft in der
 * naechsten Runde nach. Das ist die Selbstheilung, die den Wegfall der Verkaufsbremse traegt.
 */
export type AiSellPreviewTeamStatus =
  | "ready"
  | "no_sell_need"
  | "no_candidates"
  | "warning"
  | "blocked";
export type AiSellPreviewBudgetPressure = "healthy" | "tight" | "critical" | "unknown";

export type AiSellPreviewParams = {
  source?: AiSellPreviewSource;
  saveId?: string | null;
  seasonId?: string | null;
  teamId?: string | null;
  teamScope?: AiSellPreviewTeamScope;
  limit?: number | null;
  /** Score and return every roster player for AI market-plan selection (no preview slice). */
  fullRosterCandidates?: boolean;
  /** AI/market-plan paths may sell below roster min and refill later. Default keeps UI advisory warning. */
  allowSellBelowRosterMin?: boolean;
  localRunContext?: LocalTransfermarktRunContext | null;
};

export type AiSellPreviewCandidate = {
  activePlayerId: string;
  playerId: string;
  playerName: string;
  className: string;
  race: string;
  raceName: string;
  ovr: number | null;
  mvs: number | null;
  salary: number | null;
  marketValue: number | null;
  purchasePrice?: number | null;
  expectedSellValue: number | null;
  grossSalePrice?: number | null;
  buyoutCost?: number | null;
  contractLength: number | null;
  rosterAfter: number | null;
  salaryAfter: number | null;
  cashAfter: number | null;
  sportValueSummary: string;
  performanceSummary: string;
  strategyFitSummary: string;
  reasonToSell: string[];
  reasonToKeep: string[];
  sellReasonCodes?: AiSellReasonCode[];
  keepReasonCodes?: AiKeepReasonCode[];
  reasonsToSell: string[];
  reasonsToKeep: string[];
  warnings: string[];
  boardTrustScore: number | null;
  boardTrustSmiley: string | null;
  boardTrustPolicy: PlayerBoardTrustRenewalPolicy;
  boardTrustReasons: string[];
  boardTrustWarnings: string[];
  salaryCapMultiplier: number | null;
  sellPriority: number;
  sellPriorityScore: number;
  sellIntentScore?: number | null;
  keepIntentScore?: number | null;
  strategicSellScore?: number | null;
  sellDecisionLabel?: string | null;
  productiveElite?: boolean;
};

export type AiSellPreviewTeamEntry = {
  teamId: string;
  teamCode: string;
  teamName: string;
  controlMode: TeamControlMode;
  aiSellPreviewEnabled: boolean;
  status: AiSellPreviewTeamStatus;
  strategySummary: string;
  cash: number | null;
  rosterCount: number | null;
  salaryTotal: number | null;
  marketValueTotal: number | null;
  rosterSize: number | null;
  playerMin: number | null;
  playerOpt: number | null;
  targetRosterMin: number | null;
  targetRosterOpt: number | null;
  budgetPressure: AiSellPreviewBudgetPressure;
  sellCandidates: AiSellPreviewCandidate[];
  keepCore: AiSellPreviewCandidate[];
  warnings: string[];
  blockingReasons: string[];
  explanation: string;
};

export type AiSellPreviewResult = {
  readOnly: true;
  source: AiSellPreviewSource;
  scope: {
    saveId: string;
    seasonId: string;
    teamId: string | null;
    teamScope: AiSellPreviewTeamScope;
  };
  totalTeams: number;
  aiTeams: number;
  skippedManual: number;
  skippedPassive: number;
  skippedDisabled: number;
  readyTeams: number;
  warningTeams: number;
  blockedTeams: number;
  teams: AiSellPreviewTeamEntry[];
  debugPerformance?: {
    durationMs: number;
    candidateCount: number;
    sellValuePreviewCount: number;
    needsEvaluationCount: number;
    snapshotLookupCount: number;
  };
};

type ResolvedPreviewContext = {
  source: AiSellPreviewSource;
  saveId: string;
  seasonId: string;
  gameState: GameState;
};

type PlayerPerformanceSummary = {
  appearances: number;
  averageContribution: number | null;
  averageFinalScore: number | null;
  top10Count: number;
  mvpCount: number;
};

type SellPreviewRunCache = {
  latestSnapshot: SeasonSnapshotRecord | null;
  performanceByTeamPlayer: Map<string, PlayerPerformanceSummary>;
  needsByTeamId: Map<string, ReturnType<typeof evaluateAiNeeds>>;
  /**
   * Verkaufsdruck je TEAM — der Wert haengt nur an Team, Cash und Gehaltssumme, wurde aber je
   * KANDIDAT neu berechnet, also bis zu 14-mal pro Team. Seit die Schulden-Fruehwarnung mit
   * drinhaengt, kostet das richtig: sie zieht den Kreditrahmen, und `resolveTeamRosterMarketValue`
   * baut dafuer jedes Mal eine Map ueber alle ~3000 Spieler der Liga. Gemessen kostete das die
   * ligaweite Verkaufsvorschau rund 10 % Laufzeit fuer lauter identische Ergebnisse.
   */
  sellRunwayByTeam: Map<string, ReturnType<typeof assessTeamSellRunwayPressure>>;
};

/**
 * Team-Wert, einmal je Lauf. Der Schluessel traegt die Gehaltssumme mit, weil derselbe Lauf ein
 * Team mit veraenderter Summe erneut befragen kann — ohne sie waere der Cache still falsch.
 */
function getSellRunwayPressure(
  cache: SellPreviewRunCache,
  gameState: GameState,
  team: Team,
  salaryTotal: number,
): ReturnType<typeof assessTeamSellRunwayPressure> {
  const key = `${team.teamId}|${salaryTotal}|${team.cash ?? 0}`;
  const bekannt = cache.sellRunwayByTeam.get(key);
  if (bekannt) return bekannt;
  const frisch = assessTeamSellRunwayPressure({ gameState, team, salaryTotal });
  cache.sellRunwayByTeam.set(key, frisch);
  return frisch;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function roundValue(value: number, digits = 1) {
  return Number(value.toFixed(digits));
}

/** Beträge in den Begründungen stehen in C mit deutschem Komma (Einheit C, Chris 18.11.), nie als „8.2M“. */
function zahlC(value: number) {
  return value.toFixed(1).replace(".", ",");
}

/** „season-1“ → „Saison 1“: rohe Kennungen gehören nicht in einen Satz für Menschen. */
function saisonLabelFuerGrund(seasonId: string) {
  const nr = /(\d+)\s*$/.exec(seasonId)?.[1];
  return nr ? `Saison ${nr}` : seasonId;
}

function normalizeGameState(gameState: GameState) {
  return withNormalizedTeamStrategyProfiles(withNormalizedTeamControlSettings(gameState));
}

/**
 * FATIGUE-TIEFEN-NOT HEBT AUF "tight" — Chris: „wenn fatigue ihnen zu hoch ist ggf. spieler
 * verkaufen um cash zu schaffen und günstigere spieler zu holen aber sich mehr dem eigenen opt zu
 * nähern." Bis hierher kannte dieser Dienst Kadertiefe NUR als Bremse, nie als Auslöser: ein
 * erschöpftes Team ohne Cash galt als „healthy" und verkaufte nichts — obwohl genau ihm das Geld
 * fuer Ergaenzungen fehlt. (Die Bremse selbst ist inzwischen weg, Meldung `33c172`; dieser
 * Auslöser bleibt davon unberührt.)
 *
 * BEWUSST NUR BIS "tight", NICHT "critical". Die Not ist eine Kader-, keine Zahlungsnot; „critical"
 * ist fuer Teams reserviert, die ihre Gehaelter nicht decken. Ein cash-kritisches Team bleibt
 * kritisch — die Not kann eine Einstufung nur ANHEBEN, nie absenken.
 */
function getBudgetPressure(
  team: Team,
  salaryTotal: number,
  fatigueTiefenNot = false,
): AiSellPreviewBudgetPressure {
  const basis = getBudgetPressureAusCash(team, salaryTotal);
  if (!fatigueTiefenNot) return basis;
  return basis === "healthy" ? "tight" : basis;
}

function getBudgetPressureAusCash(team: Team, salaryTotal: number): AiSellPreviewBudgetPressure {
  if (!Number.isFinite(team.cash)) {
    return "unknown";
  }
  const cash = team.cash;
  const salary = Math.max(0, Number.isFinite(salaryTotal) ? salaryTotal : 0);

  // Cash-vs-Gehalt statt Cash/Startbudget: ein cash-reiches Team (z.B. 85M Cash > 66M
  // Gehalt) ist gesund, nicht "tight". Druck entsteht erst, wenn das Cash die Gehaltslast
  // einer Saison nicht mehr (gut) abdeckt. Deckt sich mit assessTeamSellRunwayPressure.
  if (salary <= 0) {
    return cash < 0 ? "critical" : "healthy";
  }
  if (cash <= 0) {
    return "critical";
  }
  const coverage = cash / salary;
  if (coverage < 0.5) return "critical";
  if (coverage < 1) return "tight";
  return "healthy";
}

function getTeamRoster(gameState: GameState, teamId: string) {
  return gameState.rosters
    .filter((entry) => entry.teamId === teamId)
    .map((entry) => ({
      roster: entry,
      player: gameState.players.find((candidate) => candidate.id === entry.playerId) ?? null,
    }))
    .filter((item): item is { roster: RosterEntry; player: Player } => Boolean(item.player));
}

type TeamWeaknessInfo = {
  /** 0 (strongest roster in the league) .. 1 (weakest). */
  weaknessScore: number;
  /** Bottom third of the league by roster market value. */
  isWeakTeam: boolean;
  rank: number;
  teamCount: number;
};

const NEUTRAL_TEAM_WEAKNESS: TeamWeaknessInfo = { weaknessScore: 0, isWeakTeam: false, rank: 1, teamCount: 1 };

/**
 * Team-weakness signal for the proactive "strong offer" profit-sell path: bottom-table teams
 * should be readier to cash in a clear premium than top-table ones. Reuses the same
 * roster-market-value total already computed per team below (no separate ranking engine) and
 * ranks it across the WHOLE league (not just the requested scope), so a single-team lookup still
 * reflects true league standing.
 */
function buildTeamWeaknessByTeamId(gameState: GameState): Map<string, TeamWeaknessInfo> {
  const teams = gameState.teams;
  const teamCount = teams.length;
  const marketValueTotalByTeamId = new Map<string, number>();
  for (const team of teams) {
    const roster = getTeamRoster(gameState, team.teamId);
    const total = roster.reduce(
      (sum, item) => sum + (resolvePlayerEconomyContract({ player: item.player, rosterEntry: item.roster }).marketValue ?? 0),
      0,
    );
    marketValueTotalByTeamId.set(team.teamId, total);
  }

  const sorted = [...teams].sort((left, right) => {
    const leftValue = marketValueTotalByTeamId.get(left.teamId) ?? 0;
    const rightValue = marketValueTotalByTeamId.get(right.teamId) ?? 0;
    if (rightValue !== leftValue) {
      return rightValue - leftValue;
    }
    return left.teamId.localeCompare(right.teamId);
  });

  const result = new Map<string, TeamWeaknessInfo>();
  sorted.forEach((team, index) => {
    const rank = index + 1; // 1 = strongest (highest roster market value)
    const weaknessScore = teamCount > 1 ? roundValue((rank - 1) / (teamCount - 1), 3) : 0;
    const isWeakTeam = rank > Math.ceil((teamCount * 2) / 3);
    result.set(team.teamId, { weaknessScore, isWeakTeam, rank, teamCount });
  });
  return result;
}

function getLatestCompletedSeasonSnapshot(gameState: GameState): SeasonSnapshotRecord | null {
  return [...(gameState.seasonState.seasonSnapshots ?? [])]
    .filter((snapshot) => snapshot.status !== "dry_run" && snapshot.playerPerformances.length > 0)
    .sort((left, right) => {
      const leftTime = Date.parse(left.archivedAt ?? left.createdAt ?? "");
      const rightTime = Date.parse(right.archivedAt ?? right.createdAt ?? "");
      if (Number.isFinite(rightTime) && Number.isFinite(leftTime) && rightTime !== leftTime) {
        return rightTime - leftTime;
      }
      return right.seasonId.localeCompare(left.seasonId, "de", { numeric: true });
    })[0] ?? null;
}

function teamPlayerKey(teamId: string, playerId: string) {
  return `${teamId}::${playerId}`;
}

function buildSellPreviewRunCache(gameState: GameState): SellPreviewRunCache {
  const latestSnapshot = getLatestCompletedSeasonSnapshot(gameState);
  const appliedResultIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((result) => result.seasonId === gameState.season.id && result.status === "preview_applied")
      .map((result) => result.id),
  );
  const hasAppliedPerformances = appliedResultIds.size > 0;
  const grouped = new Map<string, PlayerDisciplinePerformanceRecord[]>();
  for (const performance of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (hasAppliedPerformances && !appliedResultIds.has(performance.matchdayResultId)) {
      continue;
    }
    const key = teamPlayerKey(performance.teamId, performance.playerId);
    const rows = grouped.get(key) ?? [];
    rows.push(performance);
    grouped.set(key, rows);
  }
  const performanceByTeamPlayer = new Map<string, PlayerPerformanceSummary>();
  for (const [key, performances] of grouped) {
    performanceByTeamPlayer.set(key, {
      appearances: performances.length,
      averageContribution: roundValue(
        performances.reduce((sum, entry) => sum + entry.scoreContribution, 0) / performances.length,
        1,
      ),
      averageFinalScore: roundValue(
        performances.reduce((sum, entry) => sum + entry.finalPlayerScore, 0) / performances.length,
        1,
      ),
      top10Count: performances.filter((entry) => entry.isTop10).length,
      mvpCount: performances.filter((entry) => entry.isMvpCandidate).length,
    });
  }
  return {
    latestSnapshot,
    performanceByTeamPlayer,
    needsByTeamId: new Map(),
    sellRunwayByTeam: new Map(),
  };
}

function getPlayerPerformanceSummary(cache: SellPreviewRunCache, teamId: string, playerId: string): PlayerPerformanceSummary {
  const cached = cache.performanceByTeamPlayer.get(teamPlayerKey(teamId, playerId));
  if (cached) return cached;

  const snapshotPerformance = cache.latestSnapshot?.playerPerformances.find(
    (entry) => entry.playerId === playerId && (entry.teamId == null || entry.teamId === teamId),
  ) ?? null;

  if (snapshotPerformance) {
    return {
      appearances: snapshotPerformance.appearances,
      averageContribution: snapshotPerformance.averageContribution,
      averageFinalScore: snapshotPerformance.averageFinalScore,
      top10Count: snapshotPerformance.top10Count,
      mvpCount: snapshotPerformance.mvpCount,
    };
  }

  return {
    appearances: 0,
    averageContribution: null,
    averageFinalScore: null,
    top10Count: 0,
    mvpCount: 0,
  };
}

function getProfileTokens(player: Player) {
  return [
    player.className,
    player.race,
    ...player.subclasses,
    ...player.traitsPositive,
    ...player.traitsNegative,
  ]
    .map(normalizeTransfermarktToken)
    .filter(Boolean);
}

function countMatches(values: string[] | undefined, candidateTokens: string[]) {
  const normalizedValues = (values ?? []).map(normalizeTransfermarktToken).filter(Boolean);
  return normalizedValues.filter((token) => candidateTokens.some((candidate) => candidate === token || candidate.includes(token) || token.includes(candidate))).length;
}

function getPlayerAxisLabel(player: Player) {
  const entries = Object.entries(player.coreStats) as Array<["pow" | "spe" | "men" | "soc", number]>;
  const top = [...entries].sort((left, right) => right[1] - left[1])[0];
  return top?.[0] ?? null;
}

function matchesHardNoGo(profile: TeamStrategyProfile | null, player: Player) {
  if (!profile || profile.hardNoGos.length === 0) {
    return false;
  }

  const tokens = getProfileTokens(player);
  const normalizedRace = normalizeTransfermarktToken(player.race);
  return profile.hardNoGos.some((entry) => {
    const normalized = normalizeTransfermarktToken(entry);
    if (!normalized) {
      return false;
    }
    if (normalized.includes("nonhuman") && normalizedRace !== "human") {
      return true;
    }
    if (normalized.includes("human") && normalized.includes("anti") && normalizedRace === "human") {
      return true;
    }
    return tokens.some((token) => token === normalized || token.includes(normalized) || normalized.includes(token));
  });
}

function buildStrategySummary(profile: TeamStrategyProfile | null, player: Player) {
  if (!profile) {
    return {
      summary: "Kein Teamprofil vorhanden.",
      preferredHits: 0,
      avoidedHits: 0,
      preferredTraitHits: 0,
      avoidedTraitHits: 0,
    };
  }

  const tokens = getProfileTokens(player);
  const preferredRaceHits = countMatches(profile.preferredRaces, [normalizeTransfermarktToken(player.race)]);
  const avoidedRaceHits = countMatches(profile.avoidedRaces, [normalizeTransfermarktToken(player.race)]);
  const preferredClassHits = countMatches(profile.preferredClasses, [normalizeTransfermarktToken(player.className)]);
  const avoidedClassHits = countMatches(profile.avoidedClasses, [normalizeTransfermarktToken(player.className)]);
  const preferredTraitHits = countMatches(profile.preferredTraits, tokens);
  const avoidedTraitHits = countMatches(profile.dislikedTraits, tokens);
  const preferredArchetypeHits = countMatches(profile.preferredArchetypes, tokens);
  const avoidedArchetypeHits = countMatches(profile.avoidedArchetypes, tokens);

  const preferredHits = preferredRaceHits + preferredClassHits + preferredTraitHits + preferredArchetypeHits;
  const avoidedHits = avoidedRaceHits + avoidedClassHits + avoidedTraitHits + avoidedArchetypeHits;

  let summary = "Profil neutral.";
  if (preferredHits > avoidedHits) {
    summary = "Passt eher zum Teamprofil.";
  } else if (avoidedHits > preferredHits) {
    summary = "Widerspricht eher dem Teamprofil.";
  }

  return {
    summary,
    preferredHits,
    avoidedHits,
    preferredTraitHits,
    avoidedTraitHits,
  };
}

function buildSportValueSummary(player: Player, performance: PlayerPerformanceSummary) {
  if (performance.appearances === 0) {
    return `Noch keine lokale Performance-Historie. Kern: POW ${Math.round(player.coreStats.pow)} · SPE ${Math.round(player.coreStats.spe)} · MEN ${Math.round(player.coreStats.men)} · SOC ${Math.round(player.coreStats.soc)}.`;
  }

  return `${performance.appearances} Einsaetze · Beitrag Ø ${performance.averageContribution ?? "—"} · Final Score Ø ${performance.averageFinalScore ?? "—"} · Top 10 ${performance.top10Count}.`;
}

function buildExpectedSellValue(context: ResolvedPreviewContext, player: Player, roster: RosterEntry) {
  const economy = resolvePlayerEconomyContract({ player, rosterEntry: roster });
  if (context.source !== "sqlite") {
    return {
      grossSalePrice: economy.marketValue,
      buyoutCost: 0,
      expectedSellValue: economy.marketValue,
    };
  }

  // ABGABE_AUFLOESUNG (Stempel `abgabeAufloesung`): die Abgabe an den freien Markt bringt nichts und kostet die Abfindung; die KI plant mit dem, was die Buchung zahlt.
  const aufloesung = marktAbgabeMitVerzicht(context.gameState, roster);
  if (aufloesung) {
    return { grossSalePrice: 0, buyoutCost: aufloesung.abfindung, expectedSellValue: -aufloesung.abfindung };
  }

  // MARKT_PREIS_GLEICH: die KI plant mit dem Preis, den die Buchung zahlt (Deckel am Kaufpreis desselben Spielers).
  const saleFactorBreakdown = deckeleVerkaufAnMarkt(context.gameState, buildTransfermarktSaleFactorBreakdown(context.gameState, player, roster), player, null, roster);
  const grossSalePrice = saleFactorBreakdown.salePrice ?? economy.marketValue ?? null;
  if (grossSalePrice == null) {
    return { grossSalePrice: null, buyoutCost: null, expectedSellValue: null };
  }

  const proceeds = resolveTransfermarktSellProceeds({
    rosterEntry: roster,
    grossSalePrice,
    purchasePrice: economy.purchasePrice,
    gameState: context.gameState,
  });

  return {
    grossSalePrice: proceeds.grossSalePrice,
    buyoutCost: proceeds.buyoutCost,
    expectedSellValue: proceeds.netProceeds,
  };
}

function buildCandidate(
  context: ResolvedPreviewContext,
  playerRatingsById: Map<string, PlayerRatingContractRow>,
  team: Team,
  roster: RosterEntry,
  player: Player,
  rosterSize: number,
  salaryTotal: number,
  playerMin: number | null,
  playerOpt: number | null,
  cache: SellPreviewRunCache,
  teamWeakness: TeamWeaknessInfo = NEUTRAL_TEAM_WEAKNESS,
  allowSellBelowRosterMin = false,
  /** Gehaltskurven je Marktwert-Bracket; null, wenn die Stichprobe dafuer nicht reicht. */
  salaryBenchmarks: LeagueSalaryBenchmarks | null = null,
) {
  const profile = getTeamStrategyProfile(context.gameState, team.teamId);
  const playerRating = playerRatingsById.get(player.id) ?? null;
  const performance = getPlayerPerformanceSummary(cache, team.teamId, player.id);
  const needs = cache.needsByTeamId.get(team.teamId) ?? evaluateAiNeeds(context.gameState, team.teamId);
  cache.needsByTeamId.set(team.teamId, needs);
  const identity = context.gameState.teamIdentities.find((entry) => entry.teamId === team.teamId) ?? null;
  const sellValue = buildExpectedSellValue(context, player, roster);
  const expectedSellValue = sellValue.expectedSellValue;
  const grossSalePrice = sellValue.grossSalePrice;
  const buyoutCost = sellValue.buyoutCost;
  const economy = resolvePlayerEconomyContract({ player, rosterEntry: roster });
  const marketValue = economy.marketValue;
  const purchasePrice = economy.purchasePrice;
  const strategy = buildStrategySummary(profile, player);
  const salary = economy.salary;
  const reasonToSell: string[] = [];
  const reasonToKeep: string[] = [];
  const sellReasonCodes: AiSellReasonCode[] = [];
  const keepReasonCodes: AiKeepReasonCode[] = [];
  const pushSell = (code: AiSellReasonCode, reason: string) => {
    sellReasonCodes.push(code);
    reasonToSell.push(reason);
  };
  const pushKeep = (code: AiKeepReasonCode, reason: string) => {
    keepReasonCodes.push(code);
    reasonToKeep.push(reason);
  };
  const unshiftSell = (code: AiSellReasonCode, reason: string) => {
    sellReasonCodes.unshift(code);
    reasonToSell.unshift(reason);
  };
  const warnings: string[] = [];
  const hardNoGoHit = matchesHardNoGo(profile, player);
  const rosterAfter = Math.max(rosterSize - 1, 0);

  // HIER STANDEN ZWEI WARNUNGEN ZUR KADERGROESSE („Verkauf wuerde den Kader unter das
  // Team-Minimum druecken." / „Kader ist bereits sehr klein.") — beide entfernt, Meldung `33c172`.
  // Eine Warnung an einem Verkaufskandidaten faerbt seinen Status auf „warning" und liest sich in
  // der Uebersicht wie ein Hindernis. Beim Verkauf gibt es kein Spielerminimum.
  if (expectedSellValue != null && expectedSellValue <= 0) {
    warnings.push("Netto-Verkaufserlös deckt den offenen Buyout nicht.");
    pushKeep("negative_net_proceeds", "Verkauf bringt nach Buyout keinen positiven Cash-Zufluss");
  } else if (
    buyoutCost != null &&
    buyoutCost > 0 &&
    roster.contractLength >= 3 &&
    expectedSellValue != null &&
    expectedSellValue < (salary ?? 0) * 0.5
  ) {
    warnings.push("Mehrjahresvertrag: Netto-Erlös nach Buyout ist zu gering.");
  }
  if (expectedSellValue == null) {
    warnings.push("Kein belastbarer Verkaufswert aus der aktuellen Sell-Preview vorhanden.");
  }
  if (performance.appearances === 0) {
    warnings.push("Noch keine lokale Leistungs-Historie für diesen Spieler.");
  }

  const budgetPressure = getBudgetPressure(team, salaryTotal, bewerteFatigueTiefenNot(context.gameState, team.teamId).inNot);
  const boardPressure = clamp((10 - (identity?.boardConfidence ?? 5)) / 10, 0, 1);
  const teamSalaryPressure = team.cash > 0 ? clamp(salaryTotal / Math.max(team.cash, 1), 0, 3) / 3 : salaryTotal > 0 ? 1 : 0;
  const salaryShare = salary != null && salaryTotal > 0 ? clamp(salary / salaryTotal, 0, 1) : 0;
  const cashShare = salary != null && team.cash > 0 ? clamp(salary / team.cash, 0, 1) : 0;
  const wagePressureScore = clamp(salaryShare * 0.7 + cashShare * 0.3, 0, 1);
  const profitDelta = expectedSellValue != null && purchasePrice != null ? expectedSellValue - purchasePrice : null;
  const profitScore = profitDelta != null && purchasePrice != null && purchasePrice > 0 ? clamp(profitDelta / purchasePrice, -1, 1) : null;
  // Premium vs. market value (not purchase price) — used to grade how strong a profit-window
  // offer is: a huge overpay should pull harder than a barely-strong one.
  const vsMarketRatio =
    expectedSellValue != null && marketValue != null && marketValue > 0
      ? (expectedSellValue - marketValue) / marketValue
      : null;
  // KI_VERKAUF_LEISTUNG (23.12.): "neu" misst die Leistung am Liga-Median der Marktwert-Klasse, "alt" an festen PP-Zahlen.
  const leistung = verkaufsLeistungFuer(context.gameState, player.id, performance.averageContribution);
  const lowPerformanceScore = leistung.tief;
  const keepPerformanceScore = leistung.hoch;
  const hasMeaningfulPerformanceSample = performance.appearances >= 3;
  const underperformed =
    hasMeaningfulPerformanceSample &&
    leistung.unterErwartung &&
    performance.averageFinalScore != null &&
    playerRating?.ovrNormalized != null &&
    performance.averageFinalScore < playerRating.ovrNormalized * 0.72;
  // Nachwuchs (und Entwicklungsplaetze) zaehlen nicht zum Druck „Kader zu gross“: sie selbst haben keinen, die anderen rechnen ohne sie.
  const nachwuchs = nachwuchsSchutzIds(context.gameState, team.teamId);
  const kaderOhneNachwuchs = rosterSize - nachwuchs.size;
  const rosterPressureScore =
    playerOpt != null && !nachwuchs.has(player.id) && kaderOhneNachwuchs > playerOpt ? clamp((kaderOhneNachwuchs - playerOpt) / Math.max(playerOpt, 1), 0, 1) : 0;
  const playerAxis = getPlayerAxisLabel(player);
  const coversNeedAxis = playerAxis ? needs.uncoveredNeedAxes.includes(playerAxis) : false;
  // Bis 25.11. nur ohne Etikett „Stammspieler“ — das trug kein Eintrag, der Bonus galt immer (Etikett entfernt, Chris 25.11.).
  const nonStarterBonus = 0.15;
  const shortContractScore = roster.contractLength <= 1 ? 0.16 : roster.contractLength === 2 ? 0.08 : 0;
  const sellAggression = (profile?.bias.sellForProfitAggression ?? 5) / 10;
  const wageSensitivity = (profile?.bias.wageSensitivity ?? 5) / 10;
  const loyaltyBias = (profile?.bias.loyaltyBias ?? 5) / 10;
  const starProtection =
    (playerRating?.ovrRank != null && playerRating.ovrRank <= 10) ||
    (playerRating?.ppsSeasonRank != null && playerRating.ppsSeasonRank <= 10) ||
    (playerRating?.mvsRank != null && playerRating.mvsRank <= mvsRangGrenzeFuer(context.gameState, 10));
  const gmPressure = resolveGmPressureBehavior(context.gameState, team.teamId);
  const gmProfile = getTeamGeneralManager(context.gameState, team.teamId)?.profile ?? null;
  const playerDemands = buildPlayerDemands(context.gameState, player.id, team.teamId);
  const openDemands = playerDemands.filter((demand) => demand.status === "open" || demand.status === "at_risk");
  const demandPressureScore = openDemands.reduce((sum, demand) => {
    const priority = demand.priority === "high" ? 0.18 : demand.priority === "medium" ? 0.1 : 0.04;
    const risk = demand.status === "at_risk" ? 0.08 : 0;
    const typePressure = demand.type === "appearances" ? 0.05 : demand.type === "captaincy" ? 0.03 : 0;
    return sum + priority + risk + typePressure;
  }, 0);
  const demandKeepScore = openDemands.reduce((sum, demand) => {
    const coreDemand = demand.type === "discipline_start" || demand.type === "captaincy" || demand.type === "facility";
    if (!coreDemand) return sum;
    const priority = demand.priority === "high" ? 0.12 : demand.priority === "medium" ? 0.07 : 0.03;
    return sum + priority;
  }, 0);
  const negativeCashPressure = Number.isFinite(team.cash) && team.cash < 0;
  const lowCashReservePressure =
    budgetPressure === "critical" ||
    (Number.isFinite(team.cash) && team.cash > 0 && salaryTotal > 0 && team.cash < Math.max(8, salaryTotal * 0.18));
  const weakTeamFit = strategy.avoidedHits > strategy.preferredHits || hardNoGoHit;
  const boardTrust = assessPlayerBoardTrust({
    boardConfidence: identity?.boardConfidence ?? null,
    appearances: performance.appearances,
    averageContribution: performance.averageContribution,
    averageFinalScore: performance.averageFinalScore,
    expectedPerformanceValue: playerRating?.ovrNormalized ?? player.rating ?? null,
    contractLength: roster.contractLength,
    salary,
    marketValue,
    purchasePrice,
    currentValue: expectedSellValue,
    ovrRank: playerRating?.ovrRank ?? null,
    actualPpsRank: playerRating?.ppsSeasonRank ?? null,
    actualMvsRank: playerRating?.mvsRank ?? null,
    rankPoolSize: playerRatingsById.size,
    weakTeamFit,
    hardNoGoHit,
  });

  if (salary != null && wagePressureScore >= 0.28) {
    pushSell("high_wage_burden", "hohes Gehalt im Verhältnis zum aktuellen Teambudget");
  } else if (salary != null && wagePressureScore <= 0.12) {
    pushKeep("low_wage_burden", "geringe Gehaltslast");
  }

  // GEHALT GEGEN UEBLICH — eine ANDERE Frage als der Block darueber. Dort geht es darum, ob das
  // Team sich den Spieler leisten kann (Gehalt gegen Budget); hier darum, ob er sein Geld wert
  // ist (Gehalt gegen das, was Spieler seiner Leistung ueblicherweise kosten). Bewusst als
  // Abweichung und nicht als Quotient aus Gehalt und Leistung: der Quotient wird von der
  // Leistungsspanne dominiert und wuerde schwache Spieler unabhaengig von ihrem Gehalt nach
  // unten sortieren — die KI gaebe sie dann ab, weil sie schwach sind, nicht weil sie zu teuer
  // sind (Begruendung und Nachweis in lib/contracts/salary-benchmark.ts).
  // Verglichen wird innerhalb des eigenen Marktwert-Brackets (bei duenner Besetzung um die
  // Nachbar-Brackets erweitert), nicht gegen die ganze Liga: Spitzenspieler werden ueber-
  // proportional bezahlt, eine einzige Gerade liesse sie faelschlich ueberbezahlt aussehen.
  const gehaltsbewertung = bewerteGehalt(salaryBenchmarks ? modellFuerSpieler(salaryBenchmarks, player.id) : null, {
    salary,
    leistung: leseLeistung(playerRating, "mvs"),
    // Ohne die Laufzeit gaelte ein langfristig gebundener Spieler als ueberbezahlt, nur weil
    // lange Vertraege ueblicherweise besser dotiert sind.
    laufzeit: Number.isFinite(roster.contractLength) ? roster.contractLength : null,
  });
  const gehaltsEinordnung = ordneGehaltEin(gehaltsbewertung);
  if (gehaltsEinordnung === "teuer") {
    pushSell("overpaid_for_output", "teurer als für diese Leistung üblich");
  } else if (gehaltsEinordnung === "guenstig") {
    pushKeep("bargain_contract", "günstiger als für diese Leistung üblich");
  }

  const sellRunway = getSellRunwayPressure(cache, context.gameState, team, salaryTotal);
  const cashPressureGate = sellRunway.cashPressureScore >= 0.45;
  const cashPressureProfitAttractive = isAttractiveProfitSell({
    expectedSellValue,
    marketValue,
    purchasePrice,
    cashPressureScore: sellRunway.cashPressureScore,
  });
  // Proactive "strong offer" path: even WITHOUT cash pressure, a genuinely strong (well above
  // market value) offer should be able to tempt a team into cashing in — this previously only
  // fired once a team was already bleeding cash, so a bottom-table team sitting on a big premium
  // offer never converted it into cash unless it was also cash-distressed. Weaker teams need a
  // smaller (but still real, ~15%+) premium; stronger teams need a much bigger one (~25%+) — see
  // getProactiveStrongOfferPremiumBar. Star protection still fully applies.
  const proactiveOfferGate = !cashPressureGate && !starProtection;
  const proactiveProfitAttractive = proactiveOfferGate
    ? isAttractiveProfitSell({
        expectedSellValue,
        marketValue,
        purchasePrice,
        cashPressureScore: sellRunway.cashPressureScore,
        teamWeaknessScore: teamWeakness.weaknessScore,
      })
    : false;

  if (cashPressureGate && !starProtection) {
    if (sellRunway.salaryExceedsCash) {
      pushSell("cash_runway_pressure", "Gehaltslast übersteigt verfügbares Cash — Verkauf entlastet den Etat");
    }
    if (cashPressureProfitAttractive) {
      pushSell("profit_window", "Verkaufspreis liegt über Marktwert — lukrativer Exit möglich");
    }
  }

  /**
   * SCHULDEN-GEHALTS-FRÜHWARNUNG (siehe `schuldenlast-fruehwarnung.ts`) — bewusst AUSSERHALB des
   * `cashPressureGate`: sie soll gerade dann warnen, wenn die Kasse heute noch nicht brennt, die
   * kommende Saisonend-Abbuchung (Gehalt + Kreditrate) aber schon absehbar ungedeckt ist. Die
   * Star-Protection bleibt respektiert — dieselbe Grenze wie beim Cash-Druck: warnen und Bereitschaft
   * erhöhen ja, den Star-Kern dafür aufbrechen nein.
   */
  const schuldenlast = sellRunway.schuldenlast;
  /**
   * DIESER GRUND STEHT BEWUSST BEI JEDEM NICHT-STAR DES TEAMS.
   *
   * Gemeldet als Rauschen (Gegenpruefung): in der Vorschau lesen sich damit praktisch alle Spieler
   * der acht gewarnten Teams als Verkaufskandidaten — 85 Nennungen ueber 340 Kandidaten. Ein
   * Filter „nur wo der Verkauf die Luecke spuerbar schliesst" (Erloes + freiwerdendes Gehalt gegen
   * die Notverkaufs-Reserve) wurde gebaut und wieder verworfen: gemessen trimmte er 85 auf 85 —
   * die Reserve ist mit 5 % der Gehaltslast zu klein, um irgendetwas auszuschliessen.
   *
   * Fachlich ist die breite Nennung auch richtig: die Schuldenlage haengt am TEAM, nicht am
   * Spieler, genauso wie der Cash-Druck daneben. WELCHE Spieler wirklich gehen, entscheidet die
   * Verkaufsschwelle in `selectCompositeSellCandidates` — bei Mayhem Mavericks zwei von zehn,
   * trotz acht Nennungen. Eine engere Nennung braeuchte eine Groesse, die es hier nicht gibt
   * (die teamweite Schwelle), und waere damit eine erfundene zweite Rangfolge.
   */
  if (schuldenlast.score > 0 && !starProtection) {
    pushSell(
      "debt_salary_runway",
      // Der Kreditrahmen steht bewusst IM Text: „noch X Kreditrahmen" heisst, die Luecke liesse
      // sich zur Not ueberbruecken und ein abgegebener Platz waere nachbesetzbar; „kein
      // Kreditrahmen mehr" heisst, es bleibt nur der Verkauf. Chris: „berücksichtigen ob ein team
      // überhaupt noch kredit zur Not nehmen kann für Käufe und nicht schon am Maximum ist."
      `Restschuld und Gehaltslast übersteigen die Einnahmen — der nächsten Saisonend-Abrechnung fehlen rund ${roundValue(schuldenlast.fehlbetrag, 1)}${
        schuldenlast.kreditrahmen > 0
          ? `, noch ${roundValue(schuldenlast.kreditrahmen, 1)} Kreditrahmen`
          : `, und der Kreditrahmen ist ausgeschöpft`
      }, frühe Verkäufe verhindern den Engpass`,
    );
  }

  // `proactiveOfferGate` schliesst `cashPressureGate` bereits aus — kein zusätzlicher Wächter nötig.
  if (proactiveOfferGate && proactiveProfitAttractive) {
    pushSell(
      "profit_window",
      teamWeakness.isWeakTeam
        ? "Verkaufspreis liegt deutlich über Marktwert — starkes Angebot für ein Team im unteren Tabellendrittel nutzen"
        : "Verkaufspreis liegt weit über Marktwert — ein derart starkes Angebot lohnt sich auch ohne Cash-Druck",
    );
  }

  if (profitDelta != null && profitDelta > 0) {
    pushSell("profit_window", `realisierbarer Netto-Gewinn von ${zahlC(profitDelta)} C`);
  } else if (profitDelta != null && profitDelta < 0) {
    pushKeep("sell_below_purchase", "aktueller Netto-Verkauf würde unter Einkauf liegen");
    const isFreshPurchase =
      roster.joinedSeasonId != null && roster.joinedSeasonId === context.gameState.season.id;
    if (isFreshPurchase && purchasePrice != null && purchasePrice > 0) {
      pushKeep(
        "sell_below_purchase",
        `frisch gekauft (${saisonLabelFuerGrund(roster.joinedSeasonId)}) — Netto-Verlust ${zahlC(-profitDelta)} C würde Teamwert schnell zerstören`,
      );
    }
  }

  if (underperformed) {
    pushSell("underperformance", "Performance blieb unter Erwartung");
  } else if (leistung.schwach) {
    pushSell("weak_contribution", "schwache lokale Score-Beiträge");
  }
  if (leistung.stark) {
    pushKeep("strong_contribution", "starke lokale Score-Beiträge");
  }
  if (performance.top10Count > 0) {
    pushKeep("top10_presence", `Top-10-Präsenz in ${performance.top10Count} Diszi-Einsätzen`);
  }

  if (strategy.avoidedHits > strategy.preferredHits) {
    pushSell("poor_team_fit", "passt nur schwach zum Teamprofil");
  }
  if (strategy.preferredHits > strategy.avoidedHits) {
    pushKeep("good_team_fit", "passt gut zum Teamprofil");
  }
  if (starProtection) {
    pushKeep("star_core_protection", "Star-/Core-Spieler wird nur bei echtem Finanz- oder Boarddruck bewegt");
  }
  const isFloorPlayer =
    playerRating?.ovrRank != null &&
    rosterSize >= 4 &&
    playerRating.ovrRank >= Math.ceil((rosterSize * 2) / 3);
  const premiumQualityGm =
    gmProfile?.archetype === "elite_curator" || gmProfile?.archetype === "star_chaser";
  if (premiumQualityGm && isFloorPlayer && !starProtection && !coversNeedAxis) {
    pushSell("roster_quality_floor", "unteres Kader-Drittel — GM will Qualität upgraden");
  }
  // Graduierter GM-Concession-Kanal unter Druck: der Hot-Seat-/Archetyp-Multiplikator
  // (concedeDemandsMultiplier) moduliert jetzt WIE STARK der GM auf offene Forderungen eingeht —
  // nicht mehr nur ein An/Aus-Flag. 0 wenn nicht unter Druck (acceptPlayerDemandsUnderPressure=false).
  let demandConcessionKeepBoost = 0;
  if (openDemands.length > 0) {
    const demandLabels = openDemands.slice(0, 2).map((demand) => demand.label).join(", ");
    const highPriorityDemand = openDemands.some((demand) => demand.priority === "high");
    const topDemandPriority: "high" | "medium" | "low" = highPriorityDemand
      ? "high"
      : openDemands.some((demand) => demand.priority === "medium")
        ? "medium"
        : "low";
    // Basis-Keep-Neigung aus den offenen Forderungen (0..1, gedeckelt); die Concession hebt sie an.
    const demandConcessionBase = Math.min(1, demandKeepScore + demandPressureScore * 0.5);
    const demandConcessionScore = applyGmPressureDemandConcession({
      baseScore: demandConcessionBase,
      pressure: gmPressure,
      demandPriority: topDemandPriority,
    });
    demandConcessionKeepBoost = Math.max(0, demandConcessionScore - demandConcessionBase);
    const gmConcedesToDemands =
      gmPressure.acceptPlayerDemandsUnderPressure && (highPriorityDemand || demandConcessionKeepBoost >= 0.02);
    if (gmConcedesToDemands) {
      pushKeep(
        "player_demand_keep",
        `GM unter Druck geht eher auf Forderungen ein: ${demandLabels}`,
      );
    } else if (demandPressureScore >= 0.18 && !starProtection && !coversNeedAxis) {
      pushSell("player_demand_pressure", `offene Spielerforderung erzeugt Kaderdruck: ${demandLabels}`);
    } else {
      pushKeep("player_demand_keep", `offene Forderung muss eingeplant werden: ${demandLabels}`);
    }
  }
  if (hardNoGoHit) {
    pushSell("hard_no_go", "fällt in ein Team-Hard-No-Go");
  }
  // Board-Renewal-Signale sind reine Anzeige (Drawer-UI) und treiben keine Verkäufe mehr.
  // Verkauf/Entlassung liegt allein beim Team/GM.
  if (coversNeedAxis) {
    pushKeep("covers_need_axis", `deckt die aktuelle Achsenlücke ${playerAxis?.toUpperCase() ?? ""}`);
  }
  if (roster.contractLength <= 1) {
    if (strategy.avoidedHits >= strategy.preferredHits || underperformed || hardNoGoHit) {
      pushSell("short_contract", "Vertrag läuft aus und Fit/Leistung rechtfertigt keine automatische Verlängerung");
    } else {
      pushSell("short_contract", "kurze Restvertragslänge");
    }
  } else if (roster.contractLength >= 3) {
    pushKeep("long_contract", "längerer Restvertrag");
  }
  const expiringStrategicPressure = roster.contractLength <= 1 && !coversNeedAxis && keepPerformanceScore < 0.7;
  const expiringCoreDecisionPressure =
    roster.contractLength <= 1 &&
    (boardPressure >= 0.45 || teamSalaryPressure >= 0.3 || lowCashReservePressure || negativeCashPressure);
  if (expiringCoreDecisionPressure) {
    pushSell("expiring_contract", "auslaufender Vertrag braucht vor Ablauf eine aktive Marktentscheidung");
  }

  // Proactive early buyout: also runs under cash/board pressure (2026-07-04 fix — previously
  // expiringCoreDecisionPressure zeroed buyoutLikelihood entirely, blocking proactive_early_buyout
  // for exactly the teams that need contract-year liquidity most).
  const buyoutPressureOverride =
    rosterPressureScore > 0 ||
    lowCashReservePressure ||
    negativeCashPressure ||
    sellRunway.cashPressureScore >= 0.35;
  const buyoutLikelihood =
    roster.contractLength === 1
      ? estimateBuyoutLikelihood({
          buyoutCost: resolveOpenBuyoutCostForRoster({
            rosterEntry: roster,
            gameState: context.gameState,
          }),
          teamCash: team.cash,
          baseLikelihood: 0.35 + sellAggression * 0.25,
          pressureOverride: buyoutPressureOverride,
        })
      : 0;
  if (buyoutLikelihood >= 0.32) {
    pushSell(
      "proactive_early_buyout",
      `letztes Vertragsjahr — vorzeitiger Marktverkauf lohnt sich (Buyout-Wahrscheinlichkeit ${Math.round(buyoutLikelihood * 100)}%)`,
    );
  }

  const scoreRaw =
    18 +
    (negativeCashPressure ? 24 : 0) +
    (lowCashReservePressure ? 10 : 0) +
    teamSalaryPressure * 18 * wageSensitivity +
    boardPressure * 12 +
    wagePressureScore * 30 * wageSensitivity +
    Math.max(profitScore ?? 0, 0) * 24 * sellAggression +
    lowPerformanceScore * 18 +
    (underperformed ? 12 : 0) +
    rosterPressureScore * 16 +
    shortContractScore * 30 * (profile?.bias.shortContractPreference ?? 5) / 10 +
    (roster.contractLength <= 1 && (strategy.avoidedHits >= strategy.preferredHits || underperformed || hardNoGoHit) ? 10 : 0) +
    (expiringStrategicPressure ? 8 : 0) +
    (expiringCoreDecisionPressure ? 10 : 0) +
    buyoutLikelihood * 12 +
    (cashPressureGate && !starProtection ? Math.round(sellRunway.cashPressureScore * 14) : 0) +
    // Frühwarnungs-Bonus mit demselben Hebel (×14) wie der Cash-Druck darüber: graduell (0,08–0,37
    // am gemessenen Spielstand → +1 bis +5), damit Mayhem Mavericks lauter gedrängt wird als ein
    // Team mit kleiner Rate — und 0 für die 24 Teams ohne Frühwarnfall.
    (schuldenlast.score > 0 && !starProtection ? Math.round(schuldenlast.score * 14) : 0) +
    (cashPressureGate && cashPressureProfitAttractive ? 10 : 0) +
    // Premium-graded proactive strong-offer bonus: bigger premiums over market value pull harder,
    // and weaker teams get a modest extra nudge on top — never enough to force a sale on its own.
    (proactiveOfferGate && proactiveProfitAttractive
      ? 8 +
        Math.round(clamp(vsMarketRatio ?? 0, 0, 0.6) * 14) +
        Math.round(teamWeakness.weaknessScore * 6)
      : 0) +
    demandPressureScore * 18 +
    strategy.avoidedHits * 6 +
    (hardNoGoHit ? 14 : 0) +
    (expectedSellValue != null && expectedSellValue <= 0 ? -40 : 0) +
    (() => {
      const isFreshPurchase =
        roster.joinedSeasonId != null && roster.joinedSeasonId === context.gameState.season.id;
      if (!isFreshPurchase || profitDelta == null || profitDelta >= 0 || purchasePrice == null || purchasePrice <= 0) {
        return 0;
      }
      const lossRatio = clamp(-profitDelta / purchasePrice, 0, 1);
      return -Math.round((12 + lossRatio * 36) * (1 + sellRunway.cashPressureScore * 0.15));
    })() +
    nonStarterBonus * 50 -
    keepPerformanceScore * 22 -
    strategy.preferredHits * 5 -
    (coversNeedAxis ? 12 : 0) -
    demandKeepScore * 14 -
    demandConcessionKeepBoost * 60 -
    (starProtection && !negativeCashPressure && !lowCashReservePressure && boardPressure < 0.65 ? 14 : 0) -
    loyaltyBias * (roster.contractLength >= 3 ? 8 : 2) -
    ((identity?.boardConfidence ?? 0) >= 7 ? Math.round(((identity?.boardConfidence ?? 7) - 6) * 4) : 0);

  if (negativeCashPressure) {
    unshiftSell("negative_cash", "negatives Teamcash zum Seasonstart");
  } else if (lowCashReservePressure) {
    unshiftSell("low_cash_reserve", "Cash-Reserve ist zu knapp für sichere Kaderplanung");
  } else if (budgetPressure === "healthy") {
    pushKeep("healthy_cash", "Teamcash ist entspannt");
  }
  if ((identity?.boardConfidence ?? 0) >= 7) {
    pushKeep(
      "high_board_confidence",
      `statische Board-Confidence ${identity?.boardConfidence ?? "?"} — Kaderzusammenhalt bevorzugen`,
    );
  }

  /**
   * APRON: „senkt die Abgabe der NAECHSTEN Saison".
   *
   * Der Zeitpunkt gehoert in den Text und nicht nur in den Code. Die Apron-Abrechnung ist zu diesem
   * Moment bereits gebucht (sie laeuft in `runSeasonCompletion`, das Verkaufsfenster oeffnet erst
   * danach) — ohne die Jahreszahl im Satz liest sich die eben gezahlte Abgabe wie ein Verkaufsgrund,
   * den die KI ignoriert hat. Und „Schaetzung", weil gegen die Linien der ABGELAUFENEN Saison
   * gerechnet wird: die der naechsten frieren erst nach dem Kaderbau ein.
   *
   * DER BENUTZTE SALARY FACTOR STEHT IM SATZ. Er entscheidet ueber die Groessenordnung (unter 0,95
   * ist die Abgabe null), und genau an dieser Stelle wurde vorher der Faktor der falschen Saison
   * gelesen — ein Wert, den man im Text nennt, laesst sich gegen die Sponsorkarte pruefen.
   */
  const apronZiel = buildApronAbbauZiel(context.gameState, team.teamId);
  const apronRelief = apronReliefFuerGehalt(apronZiel, economy.expectedSalary);
  if (apronRelief > 0) {
    const faktorSaison = apronZiel.salaryFactorHorizonIndex === 1 ? "naechste Saison" : "laufende Saison";
    pushSell(
      "apron_levy_relief",
      `senkt die Apron-Abgabe der naechsten Saison um rund ${roundValue(apronRelief, 1)} (Schaetzung auf den Linien dieser Saison, Wirtschaftsfaktor ${roundValue(apronZiel.salaryFactor, 2)} der ${faktorSaison})`,
    );
  }

  let adjustedScoreRaw = scoreRaw;
  if (gmPressure.chaseBoardObjectivesMultiplier > 1.15 && profitScore != null && profitScore > 0) {
    adjustedScoreRaw += 8 * (gmPressure.chaseBoardObjectivesMultiplier - 1);
  }
  if (gmPressure.isHotSeat && underperformed) {
    adjustedScoreRaw += 5;
  }

  const doctrine = resolveTransferDoctrine(context.gameState, team.teamId, teamWeakness.weaknessScore);
  const gmAdjustedScore = applyGmArchetypeSellScoreModifier({
    baseScore: adjustedScoreRaw,
    gmProfile,
    pressure: gmPressure,
    sellReasonCodes,
    keepReasonCodes,
    contractLength: roster.contractLength,
  });
  const sellPriority = Math.round(clamp(gmAdjustedScore, 0, 100));
  const sellDecision = evaluateAiSellDecision({
    sellPriority,
    reasonToSell,
    reasonToKeep,
    sellReasonCodes,
    keepReasonCodes,
    expectedSellValue,
    marketValue,
    contractLength: roster.contractLength,
    teamCash: team.cash ?? null,
    ovrRank: playerRating?.ovrRank ?? null,
    ppsSeasonRank: playerRating?.ppsSeasonRank ?? null,
    underperformed,
    doctrine,
  });

  return {
    activePlayerId: roster.id,
    playerId: player.id,
    playerName: player.name,
    className: player.className,
    race: player.race,
    raceName: player.race,
    ovr: playerRating?.ovrNormalized ?? null,
    mvs: playerRating?.mvs ?? null,
    salary,
    marketValue,
    purchasePrice,
    expectedSellValue,
    grossSalePrice,
    buyoutCost,
    contractLength: roster.contractLength,
    rosterAfter,
    salaryAfter: salary != null ? Math.max(salaryTotal - salary, 0) : salaryTotal,
    cashAfter: expectedSellValue != null && team.cash != null ? roundValue(team.cash + expectedSellValue, 1) : null,
    sportValueSummary: buildSportValueSummary(player, performance),
    performanceSummary: buildSportValueSummary(player, performance),
    strategyFitSummary: `${strategy.summary} ${profile?.sellStyleNote ?? profile?.sellStyle ?? ""}`.trim(),
    reasonToSell,
    reasonToKeep,
    sellReasonCodes: sellDecision.sellReasonCodes,
    keepReasonCodes: sellDecision.keepReasonCodes,
    reasonsToSell: reasonToSell,
    reasonsToKeep: reasonToKeep,
    warnings,
    boardTrustScore: boardTrust.trustScore,
    boardTrustSmiley: boardTrust.smiley,
    boardTrustPolicy: boardTrust.renewalPolicy,
    boardTrustReasons: boardTrust.reasons,
    boardTrustWarnings: boardTrust.warnings,
    salaryCapMultiplier: boardTrust.salaryCapMultiplier,
    sellPriority,
    sellPriorityScore: sellPriority,
    sellIntentScore: sellDecision.sellIntentScore,
    keepIntentScore: sellDecision.keepIntentScore,
    strategicSellScore: sellDecision.strategicSellScore,
    sellDecisionLabel: sellDecision.sellDecisionLabel,
    productiveElite: sellDecision.productiveElite,
  } satisfies AiSellPreviewCandidate;
}

async function resolvePreviewContext(params: AiSellPreviewParams): Promise<ResolvedPreviewContext> {
  const source = params.source === "prisma" ? "prisma" : "sqlite";

  if (source === "prisma") {
    const snapshot = await loadFoundationSnapshotFromPrisma(params.saveId ?? undefined);
    if (!snapshot) {
      throw new Error("Prisma foundation snapshot could not be loaded.");
    }

    const projected = projectFoundationStateFromPrisma(snapshot);
    return {
      source,
      saveId: projected.save.saveId,
      seasonId: projected.save.gameState.season.id,
      gameState: normalizeGameState(projected.save.gameState),
    };
  }

  const runContext = params.localRunContext ?? null;
  if (runContext?.save) {
    return {
      source,
      saveId: runContext.save.saveId,
      seasonId: runContext.save.gameState.season.id,
      gameState: normalizeGameState(runContext.save.gameState),
    };
  }

  const persistence = createPersistenceService();
  const requestedSave = params.saveId ? persistence.getSaveById(params.saveId) : null;
  if (params.saveId && !requestedSave) {
    throw new Error(`Requested save ${params.saveId} could not be resolved for AI sell preview.`);
  }
  // Den aktiven Stand nur laden, wenn keiner verlangt ist: sonst liegt ein zweiter ganzer Spielstand im Speicher.
  const save =
    requestedSave ??
    persistence.getActiveSave() ??
    persistence.bootstrapSingleplayerSave().save;

  if (!save) {
    throw new Error("SQLite save could not be loaded.");
  }

  return {
    source,
    saveId: save.saveId,
    seasonId: save.gameState.season.id,
    gameState: normalizeGameState(save.gameState),
  };
}

function getTeamStatus(entry: {
  controlMode: TeamControlMode;
  aiSellPreviewEnabled: boolean;
  sellCandidates: AiSellPreviewCandidate[];
  keepCore: AiSellPreviewCandidate[];
  warnings: string[];
  blockingReasons: string[];
  teamScope: AiSellPreviewTeamScope;
  rosterSize: number;
  playerMin: number | null;
  allowSellBelowRosterMin?: boolean;
}) {
  if (!entry.aiSellPreviewEnabled && entry.controlMode === "ai") {
    return "blocked" as const;
  }
  if (entry.blockingReasons.length > 0) {
    return "blocked" as const;
  }
  if (entry.teamScope === "all" && entry.controlMode !== "ai") {
    return "warning" as const;
  }
  if (entry.sellCandidates.length === 0) {
    return entry.keepCore.length > 0 ? ("no_sell_need" as const) : ("no_candidates" as const);
  }
  if (entry.sellCandidates.every((candidate) => candidate.warnings.length > 0)) {
    return "warning" as const;
  }
  return entry.warnings.length > 0 ? ("warning" as const) : ("ready" as const);
}

export async function buildAiTransfermarktSellPreview(params: AiSellPreviewParams = {}): Promise<AiSellPreviewResult> {
  const startedAt = Date.now();
  const context = await resolvePreviewContext(params);
  const playerRatingsById = getSeasonDerivations({ gameState: context.gameState, saveId: context.saveId }).ratingsById;
  const runCache = buildSellPreviewRunCache(context.gameState);
  // Computed across the WHOLE league (not just the requested scope) so a single-team lookup
  // still reflects true league standing.
  const teamWeaknessByTeamId = buildTeamWeaknessByTeamId(context.gameState);
  // Ebenfalls ligaweit und einmal je Lauf: die Kurve "was kostet diese Leistung ueblicherweise".
  // Nur den eigenen Kader zu befragen hiesse, sich am eigenen Gehaltsgefuege zu messen.
  const salaryBenchmarks = buildLeagueSalaryBenchmarks({
    gameState: context.gameState,
    ratingsById: playerRatingsById,
  });
  const teamScope = params.teamScope === "all" ? "all" : "ai";
  const fullRosterCandidates = params.fullRosterCandidates === true;
  const limit =
    fullRosterCandidates
      ? Number.MAX_SAFE_INTEGER
      : typeof params.limit === "number" && Number.isFinite(params.limit)
        ? Math.max(1, Math.round(params.limit))
        : 5;
  const allowSellBelowRosterMin =
    params.allowSellBelowRosterMin ??
    (params.teamScope === "ai" || params.fullRosterCandidates === true);
  let candidateCount = 0;

  const requestedTeam =
    params.teamId != null
      ? context.gameState.teams.find((team) => team.teamId === params.teamId) ?? null
      : null;

  if (params.teamId && !requestedTeam) {
    throw new Error(`Team ${params.teamId} could not be found.`);
  }

  const candidateTeams = (requestedTeam ? [requestedTeam] : context.gameState.teams).filter((team) => {
    if (requestedTeam) return true;
    if (teamScope === "all") return true;
    const control = getTeamControlSettings(context.gameState, team.teamId);
    return control?.controlMode === "ai";
  });

  const teams = candidateTeams.map((team) => {
    const control = getTeamControlSettings(context.gameState, team.teamId);
    const profile = getTeamStrategyProfile(context.gameState, team.teamId);
    const roster = getTeamRoster(context.gameState, team.teamId);
    const identity = context.gameState.teamIdentities.find((entry) => entry.teamId === team.teamId) ?? null;
    const rosterSize = roster.length;
    const salaryTotal = roster.reduce(
      (sum, item) => sum + (resolvePlayerEconomyContract({ player: item.player, rosterEntry: item.roster }).salary ?? 0),
      0,
    );
    const marketValueTotal = roster.reduce(
      (sum, item) => sum + (resolvePlayerEconomyContract({ player: item.player, rosterEntry: item.roster }).marketValue ?? 0),
      0,
    );
    const warnings: string[] = [];
    const blockingReasons: string[] = [];
    const playerMin = identity?.playerMin ?? profile?.rosterMinTarget ?? null;
    const playerOpt = identity?.playerOpt ?? profile?.rosterOptTarget ?? null;
    const teamWeakness = teamWeaknessByTeamId.get(team.teamId) ?? NEUTRAL_TEAM_WEAKNESS;

    if (teamScope === "all" && control?.controlMode === "manual") {
      warnings.push("manuell gesteuertes Team – Vorschlag nur informativ");
    }
    if (teamScope === "all" && control?.controlMode === "passive") {
      warnings.push("passives Team – Vorschlag nur informativ");
    }
    if (control?.controlMode === "ai" && !control.aiSellPreviewEnabled) {
      blockingReasons.push("AI-Sell-Preview ist für dieses Team deaktiviert");
    }
    if (roster.length === 0) {
      blockingReasons.push("kein aktiver Kader vorhanden");
    }

    const allCandidates = roster
      .filter((item) => !istUnverkaeuflich(context.gameState, item.player.id) && !istFrischVerlaengert(context.gameState, item.player.id) && !haltefristSperrt(context.gameState, team.teamId, item.player.id))
      .map((item) =>
        buildCandidate(
          context,
          playerRatingsById,
          team,
          item.roster,
          item.player,
          rosterSize,
          salaryTotal,
          playerMin,
          playerOpt,
          runCache,
          teamWeakness,
          allowSellBelowRosterMin,
          salaryBenchmarks,
        ),
      )
      .sort((left, right) => right.sellPriority - left.sellPriority || left.playerName.localeCompare(right.playerName, "de"));
    candidateCount += allCandidates.length;

    const keepCore = [...allCandidates]
      .sort((left, right) => {
        const leftKeepScore = (100 - left.sellPriority) + left.reasonToKeep.length * 12 - left.reasonToSell.length * 6 - left.warnings.length * 8;
        const rightKeepScore =
          (100 - right.sellPriority) + right.reasonToKeep.length * 12 - right.reasonToSell.length * 6 - right.warnings.length * 8;
        if (rightKeepScore !== leftKeepScore) {
          return rightKeepScore - leftKeepScore;
        }
        return left.playerName.localeCompare(right.playerName, "de");
      })
      .filter((entry) => entry.reasonToKeep.length > 0)
      .slice(0, Math.min(3, limit));

    const sellCandidates = fullRosterCandidates
      ? allCandidates
      : allCandidates
          .filter((entry) => entry.reasonToSell.length > 0 || entry.warnings.length > 0)
          .slice(0, limit);

    const explanation = [
      profile?.strategySummary ?? "Kein Teamprofil vorhanden.",
      sellCandidates[0]
        ? `Top-Kandidat: ${sellCandidates[0].playerName}. ${sellCandidates[0].reasonToSell[0] ?? "Verkauf wirkt aktuell vertretbar."}`
        : "Aktuell kein sauberer Verkaufsvorschlag.",
    ]
      .filter(Boolean)
      .join(" ");

    const status = getTeamStatus({
      controlMode: control?.controlMode ?? "manual",
      aiSellPreviewEnabled: control?.aiSellPreviewEnabled ?? false,
      sellCandidates,
      keepCore,
      warnings,
      blockingReasons,
      teamScope,
      rosterSize,
      playerMin,
      allowSellBelowRosterMin,
    });

    return {
      teamId: team.teamId,
      teamCode: team.shortCode,
      teamName: team.name,
      controlMode: control?.controlMode ?? "manual",
      aiSellPreviewEnabled: control?.aiSellPreviewEnabled ?? false,
      status,
      strategySummary: profile?.strategySummary ?? "Kein Teamprofil vorhanden.",
      cash: team.cash ?? null,
      rosterCount: rosterSize,
      salaryTotal,
      marketValueTotal: roundValue(marketValueTotal, 1),
      rosterSize,
      playerMin,
      playerOpt,
      targetRosterMin: playerMin,
      targetRosterOpt: playerOpt,
      budgetPressure: getBudgetPressure(team, salaryTotal, bewerteFatigueTiefenNot(context.gameState, team.teamId).inNot),
      sellCandidates,
      keepCore,
      warnings,
      blockingReasons,
      explanation,
    } satisfies AiSellPreviewTeamEntry;
  });

  const sortedTeams = [...teams].sort((left, right) => {
    const leftScore = left.sellCandidates[0]?.sellPriority ?? -1;
    const rightScore = right.sellCandidates[0]?.sellPriority ?? -1;
    if (rightScore !== leftScore) {
      return rightScore - leftScore;
    }
    return left.teamName.localeCompare(right.teamName, "de");
  });

  const result: AiSellPreviewResult = {
    readOnly: true,
    source: context.source,
    scope: {
      saveId: context.saveId,
      seasonId: context.seasonId,
      teamId: requestedTeam?.teamId ?? null,
      teamScope,
    },
    totalTeams: sortedTeams.length,
    aiTeams: sortedTeams.filter((team) => team.controlMode === "ai").length,
    skippedManual: sortedTeams.filter((team) => team.controlMode === "manual").length,
    skippedPassive: sortedTeams.filter((team) => team.controlMode === "passive").length,
    skippedDisabled: sortedTeams.filter((team) => team.controlMode === "ai" && !team.aiSellPreviewEnabled).length,
    readyTeams: sortedTeams.filter((team) => team.status === "ready").length,
    warningTeams: sortedTeams.filter((team) => team.status === "warning" || team.status === "no_sell_need" || team.status === "no_candidates").length,
    blockedTeams: sortedTeams.filter((team) => team.status === "blocked").length,
    teams: sortedTeams,
    debugPerformance: {
      durationMs: Date.now() - startedAt,
      candidateCount,
      sellValuePreviewCount: candidateCount,
      needsEvaluationCount: runCache.needsByTeamId.size,
      snapshotLookupCount: runCache.latestSnapshot ? 1 : 0,
    },
  };
  recordSellPreview(result.debugPerformance?.durationMs ?? Date.now() - startedAt);
  return result;
}

export function buildSellCoachingCandidateForActivePlayer(input: {
  gameState: GameState;
  teamId: string;
  activePlayerId: string;
}): AiSellPreviewCandidate | null {
  const gameState = normalizeGameState(input.gameState);
  const team = gameState.teams.find((entry) => entry.teamId === input.teamId) ?? null;
  if (!team) {
    return null;
  }

  const rosterItems = getTeamRoster(gameState, input.teamId);
  const rosterItem = rosterItems.find((entry) => entry.roster.id === input.activePlayerId) ?? null;
  if (!rosterItem) {
    return null;
  }

  const context: ResolvedPreviewContext = {
    source: "sqlite",
    saveId: "",
    seasonId: gameState.season.id,
    gameState,
  };
  const cache = buildSellPreviewRunCache(gameState);
  const playerRatingsById = buildPlayerRatingContractMap(gameState);
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === input.teamId) ?? null;
  const profile = getTeamStrategyProfile(gameState, input.teamId);
  const rosterSize = rosterItems.length;
  const salaryTotal = rosterItems.reduce(
    (sum, item) => sum + (resolvePlayerEconomyContract({ player: item.player, rosterEntry: item.roster }).salary ?? 0),
    0,
  );
  const playerMin = identity?.playerMin ?? profile?.rosterMinTarget ?? null;
  const playerOpt = identity?.playerOpt ?? profile?.rosterOptTarget ?? null;
  const teamWeakness = buildTeamWeaknessByTeamId(gameState).get(input.teamId) ?? NEUTRAL_TEAM_WEAKNESS;

  return buildCandidate(
    context,
    playerRatingsById,
    team,
    rosterItem.roster,
    rosterItem.player,
    rosterSize,
    salaryTotal,
    playerMin,
    playerOpt,
    cache,
    teamWeakness,
    false,
    buildLeagueSalaryBenchmarks({ gameState, ratingsById: playerRatingsById }),
  );
}
