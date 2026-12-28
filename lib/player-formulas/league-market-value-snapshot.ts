import type { GameState, Player } from "@/lib/data/olyDataTypes";
import type { PersistedSeasonDerivationsRecord } from "@/lib/foundation/materialize-season-derivations";
import { withPersistedSeasonDerivations } from "@/lib/foundation/materialize-season-derivations";

import { spielstandSchlankAktiv } from "@/lib/persistence/spielstand-schlank-schalter";
import { loadPlayerFormulaSources } from "@/lib/player-formulas/formula-source-loader";
import { calculateMarketValueFromRankTable, calculateMarketValuesForPlayers } from "@/lib/player-formulas/market-value-engine";
import type { MarketValueDisciplineInput } from "@/lib/player-formulas/player-formula-types";

function getPlayerMwChangeFix(player: Player) {
  const value = (player as Player & { mwChangeFix?: number | null }).mwChangeFix;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** Zwei 32-Bit-Streuwerte über den Text (cyrb53-Verfahren); läuft auch im Browser. */
function streuwert(text: string) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const zeichen = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ zeichen, 2654435761);
    h2 = Math.imul(h2 ^ zeichen, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16)}${(h1 >>> 0).toString(16)}`;
}

function langeSignatur(players: Player[]): string {
  const parts = players
    .map((player) => {
      const ratings = Object.entries(player.disciplineRatings ?? {})
        .filter(([, value]) => isFiniteNumber(value))
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([disciplineId, value]) => `${disciplineId}:${value.toFixed(2)}`)
        .join(",");
      const fix = getPlayerMwChangeFix(player);
      return `${player.id}|${ratings}|fix:${fix ?? "none"}`;
    })
    .sort((left, right) => left.localeCompare(right));
  return `${players.length}:${parts.join(";")}`;
}

/** Was im Spielstand steht: der Streuwert statt der rund 1 MB langen Liste aller Disziplinwerte. */
export function buildLeagueMarketValuePlayerSignature(players: Player[]): string {
  const lang = langeSignatur(players);
  return spielstandSchlankAktiv() ? `${players.length}:h:${streuwert(lang)}` : lang;
}

/** Passt die gespeicherte Signatur noch? Versteht auch die lange Form älterer Stände. */
export function istGleicheMarktwertSignatur(gespeichert: string | null | undefined, players: Player[]): boolean {
  if (!gespeichert) return false;
  const lang = langeSignatur(players);
  return gespeichert === lang || gespeichert === `${players.length}:h:${streuwert(lang)}`;
}

/** MW league ranks use stored discipline display stats (pick / economy path). */
export function buildMarketValueDisciplineInputsFromPlayers(players: Player[]): MarketValueDisciplineInput[] {
  return players
    .filter((player) =>
      Object.values(player.disciplineRatings ?? {}).some((value) => isFiniteNumber(value) && value > 0),
    )
    .map((player) => ({
      playerId: player.id,
      scores: player.disciplineRatings ?? {},
      mwChangeFix: getPlayerMwChangeFix(player) ?? undefined,
    }));
}

export function computeLeagueMarketValueMapFromPlayers(players: Player[]): Map<string, number> {
  const formulaSources = loadPlayerFormulaSources();
  const inputs = buildMarketValueDisciplineInputsFromPlayers(players);
  const result = calculateMarketValueFromRankTable({
    players: inputs,
    rankToDisciplineMarketValue: formulaSources.rankToDisciplineMarketValue,
  });
  if (result.status !== "ready") {
    return new Map();
  }
  return new Map(result.players.map((entry) => [entry.playerId, entry.marketValueNew] as const));
}

/** Dieselben Werte wie `resolveLeagueMarketValueMap`, ohne gespeicherten Stand aber nur fuer die genannten Spieler gerechnet. */
export function resolveLeagueMarketValuesFor(gameState: GameState, playerIds: ReadonlySet<string>): Map<string, number> {
  const cached = readCachedLeagueMarketValueMap(gameState);
  if (cached) {
    return new Map([...cached].filter(([playerId]) => playerIds.has(playerId)));
  }
  const results = calculateMarketValuesForPlayers({
    players: buildMarketValueDisciplineInputsFromPlayers(gameState.players),
    playerIds,
    rankToDisciplineMarketValue: loadPlayerFormulaSources().rankToDisciplineMarketValue,
  });
  return new Map(results.map((entry) => [entry.playerId, entry.marketValueNew] as const));
}

export function serializeLeagueMarketValueMap(marketValueByPlayerId: Map<string, number>): Record<string, number> {
  return Object.fromEntries(marketValueByPlayerId);
}

export function readCachedLeagueMarketValueMap(gameState: GameState): Map<string, number> | null {
  const persisted = gameState.seasonState.persistedSeasonDerivations as PersistedSeasonDerivationsRecord | null | undefined;
  if (!persisted?.marketValueByPlayerId) {
    return null;
  }
  if (persisted.seasonId !== gameState.season.id) {
    return null;
  }
  if (!istGleicheMarktwertSignatur(persisted.marketValuePlayerSignature, gameState.players)) {
    return null;
  }
  return new Map(Object.entries(persisted.marketValueByPlayerId));
}

export function resolveLeagueMarketValueMap(gameState: GameState): Map<string, number> {
  return readCachedLeagueMarketValueMap(gameState) ?? computeLeagueMarketValueMapFromPlayers(gameState.players);
}

/** In-memory MW snapshot for pick/planner hot paths — persists only when caller saves. */
export function ensureLeagueMarketValueSnapshot(gameState: GameState): GameState {
  if (readCachedLeagueMarketValueMap(gameState)) {
    return gameState;
  }

  const existing = gameState.seasonState.persistedSeasonDerivations as PersistedSeasonDerivationsRecord | null | undefined;
  if (!existing?.ratingsByPlayerId || existing.seasonId !== gameState.season.id) {
    return withPersistedSeasonDerivations(gameState);
  }

  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      persistedSeasonDerivations: {
        ...existing,
        marketValueByPlayerId: serializeLeagueMarketValueMap(
          computeLeagueMarketValueMapFromPlayers(gameState.players),
        ),
        marketValuePlayerSignature: buildLeagueMarketValuePlayerSignature(gameState.players),
      },
    },
  };
}
