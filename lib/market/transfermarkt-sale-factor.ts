import type {
  FrozenValuationPlayerRow,
  GameState,
  Player,
  RosterEntry,
  SeasonSnapshotRecord,
} from "@/lib/data/olyDataTypes";
import { preisVertragFuer } from "@/lib/marktwert/marktwert-spielstand";
import { getFrozenValuationRow, isValuationFrozen } from "@/lib/season/frozen-valuation-snapshot";
import type { PlayerRatingContractRow } from "@/lib/foundation/player-rating-contract";
import { getSeasonDerivations } from "@/lib/foundation/get-season-derivations";
import { buildPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { getTransfermarktBracket } from "@/lib/market/transfermarkt-fit";
import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import {
  getBracketRange,
  getRankBonus,
  isBracketRankPoolEligible,
  MIN_SALE_FACTOR_FLOOR,
  SALE_FACTOR_MIN_RANK_POOL,
  verkaufsfaktorFuerRang,
} from "@/lib/market/verkaufsfaktor-kern";

// Die Rechenstelle liegt in verkaufsfaktor-kern.ts; diese Namen bleiben hier erreichbar.
export { getRankBonus, isBracketRankPoolEligible, MIN_SALE_FACTOR_FLOOR, SALE_FACTOR_MIN_RANK_POOL };

function roundValue(value: number, digits = 2) {
  return Number(value.toFixed(digits));
}

/**
 * Erklaerung fuer JEDE Oberflaeche, die den Verkaufspreis gegen einen „Marktwert" stellt.
 *
 * GEMELDET VON CHRIS: „IN der Erklärung steht auch Gekauft für 18,8 jetzt MW 19,1 denke dann ist
 * oben bei den auslaufenden veträgen die zahl falsch." Beide Zahlen waren richtig — sie meinten
 * nur Verschiedenes und hiessen beide „Marktwert". Deshalb steht der Satz jetzt an EINER Stelle
 * und wird von allen drei Anzeigen (Verkaufs-Modal, Kader-Peek, Spielertabelle) geteilt: traegt
 * jede ihre eigene Formulierung, driften sie beim naechsten Umbau wieder auseinander.
 *
 * NICHT VERWECHSELN mit dem Kaufpreis — das ist eine dritte Groesse (was tatsaechlich gezahlt
 * wurde) und steht im Modal in der eigenen Kachel „Kaufpreis · letzter Einstieg".
 */
export const SAISON_MW_ERKLAERUNG =
  "Saison-MW: der zum Saisonende eingefrorene Marktwert. Er ist die Basis für Verkaufsfaktor und " +
  "Verkaufspreis und ändert sich bis zum Saisonwechsel nicht mehr — auch dann nicht, wenn " +
  "Bracket-Nachbarn verkauft werden. Der laufende Marktwert im Spielerprofil kann durch Training " +
  "davon abweichen; verkauft wird trotzdem zum Saison-MW.";

export type TransfermarktSaleFactorBreakdown = {
  bracket: number | null;
  bracketGroupSize: number;
  baseMarketValue: number | null;
  mvs: number | null;
  ppsSeason: number | null;
  rankInBracket: number | null;
  baseFactor: number | null;
  rankBonus: number | null;
  saleFactor: number | null;
  salePrice: number | null;
  factorSource: "bracket_mvs_live" | "bracket_snapshot_pps" | "fallback_no_ranked_group" | "missing_market_value" | "vk_weg";
};

/**
 * VK_WEG (Stempel `vkWeg`, Chris 21.12.): kein Verkaufsfaktor, kein Bracket-Rang. Der Preis ist der Marktwert (Faktor 1), nie darueber.
 * Ohne Marktwert bleibt es bei `missing_market_value`. Der Bracket wird nicht mehr gerechnet (kein Preis haengt daran).
 */
function vkWegBreakdown(baseMarketValue: number | null): TransfermarktSaleFactorBreakdown {
  if (baseMarketValue == null || baseMarketValue <= 0) {
    return {
      bracket: null, bracketGroupSize: 0, baseMarketValue: null, mvs: null, ppsSeason: null, rankInBracket: null,
      baseFactor: null, rankBonus: null, saleFactor: null, salePrice: null, factorSource: "missing_market_value",
    };
  }
  return {
    bracket: null, bracketGroupSize: 0, baseMarketValue, mvs: null, ppsSeason: null, rankInBracket: null,
    baseFactor: 1, rankBonus: 0, saleFactor: 1, salePrice: baseMarketValue, factorSource: "vk_weg",
  };
}

type RankedCandidate = {
  playerId: string;
  bracket: number;
  baseMarketValue: number;
  mvs: number;
  ppsSeason: number;
  source: "live" | "snapshot";
};

type SaleFactorRankContext = {
  playerRatingsById: ReturnType<typeof buildPlayerRatingContractMap>;
  groupedCandidates: Map<number, RankedCandidate[]>;
  latestSnapshot: SeasonSnapshotRecord | null;
  hasLivePerformance: boolean;
};

const saleFactorRankContextCache = new WeakMap<GameState, SaleFactorRankContext>();

function hasRatingsMapEntries(
  map: Map<string, PlayerRatingContractRow> | null | undefined,
): map is Map<string, PlayerRatingContractRow> {
  return map != null && map.size > 0;
}

/**
 * Memo für `hasCurrentSeasonSaleFactorRanking` pro GameState-Identität: Die Spielerliste
 * ("Verkaufswert"-Spalte) ruft den Sale-Factor-Breakdown für JEDEN Kaderspieler auf (bis zu
 * ~330 Zeilen), und dieser Check iteriert jedes Mal über sämtliche Matchday-Results und
 * Performance-Zeilen (bzw. baut ohne Applied-Results sogar den kompletten Season-Points-Ledger).
 * Das ist eine reine Ableitung aus dem GameState — dieselbe Identitäts-Annahme, auf der auch
 * `saleFactorRankContextCache` (s. u.) schon beruht. Innere Map, weil das Ergebnis über den
 * Ledger-Pfad von der `saveId` abhängen kann.
 */
const saleFactorRankingFlagCache = new WeakMap<GameState, Map<string, boolean>>();

export function hasCurrentSeasonSaleFactorRanking(gameState: GameState, saveId?: string | null): boolean {
  const cacheKey = saveId ?? "";
  const cachedBySaveId = saleFactorRankingFlagCache.get(gameState);
  const cached = cachedBySaveId?.get(cacheKey);
  if (cached != null) {
    return cached;
  }
  const result = computeHasCurrentSeasonSaleFactorRanking(gameState, saveId);
  const bucket = cachedBySaveId ?? new Map<string, boolean>();
  bucket.set(cacheKey, result);
  saleFactorRankingFlagCache.set(gameState, bucket);
  return result;
}

function computeHasCurrentSeasonSaleFactorRanking(gameState: GameState, saveId?: string | null): boolean {
  const appliedResultIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((result) => result.seasonId === gameState.season.id && result.status === "preview_applied")
      .map((result) => result.id),
  );

  if (appliedResultIds.size > 0) {
    for (const performance of gameState.seasonState.playerDisciplinePerformances ?? []) {
      if (appliedResultIds.has(performance.matchdayResultId) && (performance.scoreContribution ?? 0) > 0) {
        return true;
      }
    }
    return false;
  }

  if ((gameState.disciplines?.length ?? 0) === 0) {
    return false;
  }

  const ledger = saveId
    ? getSeasonDerivations({ gameState, saveId }).ledger
    : buildSeasonPointsLedger(gameState);
  for (const summary of ledger.playerSummariesByPlayerId.values()) {
    if ((summary.totalPoints ?? 0) > 0) {
      return true;
    }
  }
  return false;
}

function getSnapshotPlayerPerformances(snapshot: SeasonSnapshotRecord) {
  const byPlayerId = new Map<string, SeasonSnapshotRecord["playerPerformances"][number]>();
  for (const row of snapshot.playerPerformances ?? []) {
    byPlayerId.set(row.playerId, row);
  }
  for (const row of snapshot.playerPerformanceSnapshots ?? []) {
    if (!byPlayerId.has(row.playerId)) {
      byPlayerId.set(row.playerId, row);
    }
  }
  return [...byPlayerId.values()];
}

function getLatestCompletedSeasonSnapshot(gameState: GameState): SeasonSnapshotRecord | null {
  return [...(gameState.seasonState.seasonSnapshots ?? [])]
    .filter((snapshot) => {
      if (snapshot.status === "dry_run") {
        return false;
      }
      return getSnapshotPlayerPerformances(snapshot).length > 0;
    })
    .sort((left, right) => {
      const leftTime = Date.parse(left.archivedAt ?? left.createdAt ?? "");
      const rightTime = Date.parse(right.archivedAt ?? right.createdAt ?? "");
      if (Number.isFinite(rightTime) && Number.isFinite(leftTime) && rightTime !== leftTime) {
        return rightTime - leftTime;
      }
      return right.seasonId.localeCompare(left.seasonId, "de", { numeric: true });
    })[0] ?? null;
}

export function normalizeVisibleRosterMoney(
  rosterValue: number | null | undefined,
  importedDisplayValue: number | null | undefined,
) {
  if (typeof rosterValue !== "number" || !Number.isFinite(rosterValue)) {
    return importedDisplayValue ?? null;
  }

  if (
    rosterValue > 1000 &&
    typeof importedDisplayValue === "number" &&
    Number.isFinite(importedDisplayValue) &&
    importedDisplayValue > 0
  ) {
    return importedDisplayValue;
  }

  if (rosterValue > 1000) {
    return roundValue(rosterValue / 100, 2);
  }

  return roundValue(rosterValue, 2);
}

function buildRankedCandidates(
  gameState: GameState,
  playerRatingsById: ReturnType<typeof buildPlayerRatingContractMap>,
  hasLivePerformance: boolean,
  latestSnapshot: SeasonSnapshotRecord | null,
) {
  const playersById = new Map(gameState.players.map((player) => [player.id, player]));
  const groupedCandidates = new Map<number, RankedCandidate[]>();
  const livePerformancePointsByPlayerId = new Map<string, number>();
  if (hasLivePerformance) {
    for (const performance of gameState.seasonState.playerDisciplinePerformances ?? []) {
      if (!performance.playerId || !Number.isFinite(performance.scoreContribution)) {
        continue;
      }
      livePerformancePointsByPlayerId.set(
        performance.playerId,
        roundValue((livePerformancePointsByPlayerId.get(performance.playerId) ?? 0) + performance.scoreContribution, 4),
      );
    }
  }
  const snapshotPerformanceByPlayerId = new Map(
    (latestSnapshot ? getSnapshotPlayerPerformances(latestSnapshot) : []).map((performance) => [performance.playerId, performance] as const),
  );

  for (const rosterEntry of gameState.rosters) {
    const player = playersById.get(rosterEntry.playerId);
    if (!player) {
      continue;
    }

    // MARKTWERT-MODELL (21.12.): der Verkaufspreis rechnet vom neuen Marktwert (nur Stempel `neu`).
    const economy = preisVertragFuer(gameState, player, rosterEntry);
    const baseMarketValue = economy.marketValue;
    if (baseMarketValue == null || baseMarketValue <= 0) {
      continue;
    }

    const bracket = getTransfermarktBracket(baseMarketValue);
    const rating = playerRatingsById.get(player.id);
    const snapshotPerformance = snapshotPerformanceByPlayerId.get(player.id) ?? null;
    const snapshotPoints = snapshotPerformance?.totalPoints ?? snapshotPerformance?.totalContribution ?? null;
    const livePerformancePoints = livePerformancePointsByPlayerId.get(player.id) ?? 0;
    const liveMvs = rating?.mvs != null && rating.mvs > 0 ? rating.mvs : livePerformancePoints;
    const rankingValue = hasLivePerformance ? liveMvs : snapshotPoints ?? 0;
    const candidate: RankedCandidate = {
      playerId: player.id,
      bracket,
      baseMarketValue,
      mvs: rankingValue,
      ppsSeason: hasLivePerformance ? rating?.ppsSeason ?? livePerformancePoints : snapshotPoints ?? 0,
      source: hasLivePerformance ? "live" : "snapshot",
    };

    const bucket = groupedCandidates.get(bracket) ?? [];
    bucket.push(candidate);
    groupedCandidates.set(bracket, bucket);
  }

  return groupedCandidates;
}

export function getSaleFactorRankContext(
  gameState: GameState,
  saveId?: string | null,
  playerRatingsByIdOverride?: Map<string, PlayerRatingContractRow> | null,
): SaleFactorRankContext {
  const hasRatingsOverride = hasRatingsMapEntries(playerRatingsByIdOverride);
  if (!hasRatingsOverride) {
    const cached = saleFactorRankContextCache.get(gameState);
    if (cached) {
      return cached;
    }
  }

  const playerRatingsById =
    hasRatingsOverride
      ? playerRatingsByIdOverride
      : saveId
        ? getSeasonDerivations({ gameState, saveId }).ratingsById
        : buildPlayerRatingContractMap(gameState);
  const hasLivePerformance = hasCurrentSeasonSaleFactorRanking(gameState, saveId);
  const latestSnapshot = hasLivePerformance ? null : getLatestCompletedSeasonSnapshot(gameState);
  const groupedCandidates = buildRankedCandidates(gameState, playerRatingsById, hasLivePerformance, latestSnapshot);
  const context = {
    playerRatingsById,
    groupedCandidates,
    latestSnapshot,
    hasLivePerformance,
  };
  if (!hasRatingsOverride) {
    saleFactorRankContextCache.set(gameState, context);
  }
  return context;
}

/**
 * Rekonstruiert den Sale-Factor-Breakdown ausschließlich aus dem MD10-Freeze-Row: eingefrorener MW,
 * Bracket, Rang und Bracket-Größe. Damit bleibt der Verkaufspreis eines Spielers im Freeze-Fenster
 * stabil — egal welche Bracket-Nachbarn verkauft werden — und identisch zum MD10-Live-Wert.
 */
function buildFrozenSaleFactorBreakdown(frozen: FrozenValuationPlayerRow): TransfermarktSaleFactorBreakdown {
  const baseMarketValue = frozen.frozenMw;
  if (baseMarketValue == null || baseMarketValue <= 0) {
    return {
      bracket: frozen.frozenSaleBracket,
      bracketGroupSize: frozen.frozenSaleBracketSize ?? 0,
      baseMarketValue: null,
      mvs: frozen.frozenMvs,
      ppsSeason: frozen.frozenPps,
      rankInBracket: null,
      baseFactor: null,
      rankBonus: null,
      saleFactor: null,
      salePrice: null,
      factorSource: "missing_market_value",
    };
  }

  const bracket = frozen.frozenSaleBracket;
  const rankInBracket = frozen.frozenSaleRankInBracket;
  const bracketGroupSize = frozen.frozenSaleBracketSize ?? 0;

  if (bracket == null || rankInBracket == null || !isBracketRankPoolEligible(bracketGroupSize)) {
    return {
      bracket,
      bracketGroupSize,
      baseMarketValue,
      mvs: frozen.frozenMvs,
      ppsSeason: frozen.frozenPps,
      rankInBracket,
      baseFactor: 1,
      rankBonus: 0,
      saleFactor: 1,
      salePrice: baseMarketValue,
      factorSource: "fallback_no_ranked_group",
    };
  }

  const bracketRange = getBracketRange(bracket);
  const step = (bracketRange.maxFactor - bracketRange.minFactor) / Math.max(1, bracketGroupSize - 1);
  const baseFactor = bracketRange.maxFactor - (rankInBracket - 1) * step;
  const rankBonus = getRankBonus(rankInBracket, bracketGroupSize);
  const saleFactor = Math.max(baseFactor + rankBonus, MIN_SALE_FACTOR_FLOOR);

  return {
    bracket,
    bracketGroupSize,
    baseMarketValue,
    mvs: frozen.frozenMvs,
    ppsSeason: frozen.frozenPps,
    rankInBracket,
    baseFactor: roundValue(baseFactor, 3),
    rankBonus: roundValue(rankBonus, 2),
    saleFactor: roundValue(saleFactor, 3),
    salePrice: roundValue(baseMarketValue * saleFactor, 2),
    factorSource: "bracket_mvs_live",
  };
}

export function buildTransfermarktSaleFactorBreakdown(
  gameState: GameState,
  player: Player | null | undefined,
  rosterEntry?: RosterEntry | null,
  options?: { saveId?: string | null; playerRatingsById?: Map<string, PlayerRatingContractRow> | null },
): TransfermarktSaleFactorBreakdown {
  const saveId = options?.saveId ?? null;

  // VK_WEG (Stempel `vkWeg`): Faktor 1, Preis = Marktwert. Im Freeze-Fenster gilt der eingefrorene Saison-MW, sonst der laufende.
  if (vkWegAktivFuer(gameState)) {
    const frozen = player && isValuationFrozen(gameState) ? getFrozenValuationRow(gameState, player.id) : null;
    if (frozen) return vkWegBreakdown(frozen.frozenMw ?? null);
    return vkWegBreakdown(preisVertragFuer(gameState, player, rosterEntry).marketValue ?? null);
  }

  // Read-Gate: im Freeze-Fenster (nach MD10) den eingefrorenen MW + Bracket-Rang nutzen, damit
  // Verkäufe im Fenster den Preis der übrigen Spieler nicht mehr über das Live-Pool-Ranking bewegen.
  if (player && isValuationFrozen(gameState)) {
    const frozen = getFrozenValuationRow(gameState, player.id);
    if (frozen) {
      return buildFrozenSaleFactorBreakdown(frozen);
    }
    // Kein Freeze-Row (z. B. im Freeze-Fenster neu gekaufter Spieler) → Live-Pfad als Fallback.
  }

  const economy = preisVertragFuer(gameState, player, rosterEntry);
  const baseMarketValue = economy.marketValue ?? null;

  if (baseMarketValue == null || baseMarketValue <= 0) {
    return {
      bracket: null,
      bracketGroupSize: 0,
      baseMarketValue: null,
      mvs: null,
      ppsSeason: null,
      rankInBracket: null,
      baseFactor: null,
      rankBonus: null,
      saleFactor: null,
      salePrice: null,
      factorSource: "missing_market_value",
    };
  }

  const bracket = getTransfermarktBracket(baseMarketValue);
  if (!hasCurrentSeasonSaleFactorRanking(gameState, saveId)) {
    return {
      bracket,
      bracketGroupSize: 0,
      baseMarketValue,
      mvs: null,
      ppsSeason: null,
      rankInBracket: null,
      baseFactor: 1,
      rankBonus: 0,
      saleFactor: 1,
      salePrice: baseMarketValue,
      factorSource: "fallback_no_ranked_group",
    };
  }

  const rankContext = getSaleFactorRankContext(gameState, saveId, options?.playerRatingsById ?? null);
  const playerRating = player ? rankContext.playerRatingsById.get(player.id) ?? null : null;
  const latestSnapshot = rankContext.latestSnapshot;
  const snapshotPerformance = player
    ? latestSnapshot?.playerPerformances.find((performance) => performance.playerId === player.id) ?? null
    : null;
  const snapshotPoints = snapshotPerformance?.totalPoints ?? snapshotPerformance?.totalContribution ?? null;
  const rankedGroup = (rankContext.groupedCandidates.get(bracket) ?? [])
    .filter((candidate) => candidate.mvs > 0)
    .sort((left, right) => {
      if (right.mvs !== left.mvs) {
        return right.mvs - left.mvs;
      }
      if (right.ppsSeason !== left.ppsSeason) {
        return right.ppsSeason - left.ppsSeason;
      }
      return left.playerId.localeCompare(right.playerId, "de");
    });

  const rankedIndex = player ? rankedGroup.findIndex((candidate) => candidate.playerId === player.id) : -1;
  if (rankedIndex < 0) {
    return {
      bracket,
      bracketGroupSize: rankedGroup.length,
      baseMarketValue,
      mvs: playerRating?.mvs ?? snapshotPoints ?? null,
      ppsSeason: playerRating?.ppsSeason ?? snapshotPoints ?? null,
      rankInBracket: null,
      baseFactor: 1,
      rankBonus: 0,
      saleFactor: 1,
      salePrice: baseMarketValue,
      factorSource: "fallback_no_ranked_group",
    };
  }

  const rankInBracket = rankedIndex + 1;
  if (!isBracketRankPoolEligible(rankedGroup.length)) {
    return {
      bracket,
      bracketGroupSize: rankedGroup.length,
      baseMarketValue,
      mvs: playerRating?.mvs ?? snapshotPoints ?? null,
      ppsSeason: playerRating?.ppsSeason ?? snapshotPoints ?? null,
      rankInBracket,
      baseFactor: 1,
      rankBonus: 0,
      saleFactor: 1,
      salePrice: baseMarketValue,
      factorSource: "fallback_no_ranked_group",
    };
  }
  // Abschlag deckeln, damit (teure) Spieler nicht deutlich unter MW verkauft werden (Rechenstelle: verkaufsfaktor-kern.ts).
  const { baseFactor, rankBonus, saleFactor } = verkaufsfaktorFuerRang(bracket, rankedIndex, rankedGroup.length);
  const factorSource = rankedGroup[rankedIndex]?.source === "snapshot" ? "bracket_snapshot_pps" : "bracket_mvs_live";

  return {
    bracket,
    bracketGroupSize: rankedGroup.length,
    baseMarketValue,
    mvs: playerRating?.mvs ?? snapshotPoints ?? null,
    ppsSeason: playerRating?.ppsSeason ?? snapshotPoints ?? null,
    rankInBracket,
    baseFactor: roundValue(baseFactor, 3),
    rankBonus: roundValue(rankBonus, 2),
    saleFactor: roundValue(saleFactor, 3),
    salePrice: roundValue(baseMarketValue * saleFactor, 2),
    factorSource,
  };
}
