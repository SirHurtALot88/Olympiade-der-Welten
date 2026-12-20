import { scoutWissenAktivFuer, scoutWissenSicherheit } from "@/lib/scouting/scout-wissen";
import type { GameState, Player, PlayerScoutIntelRecord, ScoutIntelSource } from "@/lib/data/olyDataTypes";
import { getFacilityLevel, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import {
  getFullRevealCertaintyThreshold,
  getPlayerScoutCertainty,
  getTeamScoutIntelRecords,
} from "@/lib/scouting/scouting-reveal-state";
import {
  getActiveScoutingWishlistEntries,
  getScoutingPipelineSlotLimit,
  getScoutingWishlistQueue,
} from "@/lib/scouting/scouting-wishlist-slots";
import { getScoutingWatchlistForTeam } from "@/lib/scouting/scouting-watchlist-service";
import { scoutAuftraegeAktivFuer } from "@/lib/scouting/scout-auftraege";

// Lesende Zustandsfragen liegen seit 11.11. im Blatt-Modul `scouting-reveal-state.ts` (siehe dort,
// Importkreis Wunschliste ↔ Pipeline); hier unverändert weiter exportiert.
export {
  getEffectiveRevealConfidence,
  getEffectiveScoutingLevel,
  getFullRevealCertaintyThreshold,
  getPlayerRevealConfidence,
  getPlayerScoutCertainty,
  getScoutingProgressPercent,
  getTeamScoutIntelRecords,
  isPlayerFullyScouted,
} from "@/lib/scouting/scouting-reveal-state";

/**
 * Flat certainty gain per matchday for the team's #1 scouting-focus-queue
 * player (the top-ranked wishlist entry). Chosen so that, combined with the
 * existing `facilityLevel + floor(certainty/25)` reveal formula, a fully
 * upgraded focus target takes 5/4/3/2/instant matchdays at Scouting Office
 * level 1/2/3/4/5 — "not a thousand years" while still rewarding facility
 * investment. See docs/foundation-monolith-split-plan.md (Scouting Tab Rework).
 */
export const SCOUT_FOCUS_TICK_GAIN = 20;

export type ScoutPipelineConfig = {
  maxSlots: number;
  tickGain: number;
  passiveSlots: number;
};

const SCOUTING_LEVEL_CONFIG: Record<number, ScoutPipelineConfig> = {
  0: { maxSlots: 4, tickGain: 0, passiveSlots: 0 },
  1: { maxSlots: 7, tickGain: 8, passiveSlots: 0 },
  2: { maxSlots: 10, tickGain: 10, passiveSlots: 1 },
  3: { maxSlots: 13, tickGain: 12, passiveSlots: 2 },
  4: { maxSlots: 16, tickGain: 15, passiveSlots: 3 },
  5: { maxSlots: 19, tickGain: 18, passiveSlots: 4 },
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getStableUnitHash(seed: string) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

export function getScoutPipelineConfig(gameState: GameState, teamId: string): ScoutPipelineConfig {
  const teamFacilities = getTeamFacilityState(gameState, teamId);
  const level = getFacilityLevel(teamFacilities, "scouting_office");
  const base = SCOUTING_LEVEL_CONFIG[level] ?? SCOUTING_LEVEL_CONFIG[0]!;
  return {
    ...base,
    maxSlots: getScoutingPipelineSlotLimit(gameState, teamId),
    // SCOUTING-AUFTRÄGE (13.12.): mit dem Stempel „neu“ ersetzen die Aufträge die passiven Scouts (lib/scouting/scout-auftraege.ts).
    passiveSlots: scoutAuftraegeAktivFuer(gameState) ? 0 : base.passiveSlots,
  };
}

/**
 * The team's current scouting-focus-queue target: the highest-priority
 * (rank 0) wishlist entry that isn't fully scouted yet. Once it crosses the
 * full-reveal threshold, the next entry in priority order automatically
 * becomes the new focus target on the following tick.
 */
export function getFocusScoutTarget(gameState: GameState, teamId: string): { playerId: string } | null {
  const facilityLevel = getFacilityLevel(getTeamFacilityState(gameState, teamId), "scouting_office");
  if (facilityLevel <= 0) {
    // No Scouting Office yet — intel never ticks, so there is no active focus target.
    return null;
  }
  const threshold = getFullRevealCertaintyThreshold(facilityLevel);
  for (const entry of getActiveScoutingWishlistEntries(gameState, teamId)) {
    const certainty = getPlayerScoutCertainty(gameState, teamId, entry.playerId);
    if (certainty < threshold) {
      return { playerId: entry.playerId };
    }
  }
  return null;
}

export type ScoutFocusSummary = {
  playerId: string;
  certainty: number;
  neededCertainty: number;
  etaMatchdays: number;
};

/** UI-facing summary of the current focus target's progress and ETA. */
export function getScoutFocusSummary(gameState: GameState, teamId: string): ScoutFocusSummary | null {
  const focus = getFocusScoutTarget(gameState, teamId);
  if (!focus) {
    return null;
  }
  const facilityLevel = getFacilityLevel(getTeamFacilityState(gameState, teamId), "scouting_office");
  const neededCertainty = getFullRevealCertaintyThreshold(facilityLevel);
  const certainty = getPlayerScoutCertainty(gameState, teamId, focus.playerId);
  const remaining = Math.max(0, neededCertainty - certainty);
  const etaMatchdays = facilityLevel <= 0 ? Infinity : Math.ceil(remaining / SCOUT_FOCUS_TICK_GAIN);
  return { playerId: focus.playerId, certainty, neededCertainty, etaMatchdays };
}

export function tickGainForSource(config: ScoutPipelineConfig, source: ScoutIntelSource, facilityLevel: number) {
  if (facilityLevel <= 0) {
    return 0;
  }
  if (source === "wishlist_mirror") {
    return Math.max(1, config.tickGain + 3);
  }
  if (source === "passive_need") {
    return Math.max(1, config.tickGain - 2);
  }
  return config.tickGain;
}

function buildPassiveCandidates(gameState: GameState, teamId: string, count: number) {
  if (count <= 0) {
    return [];
  }
  const rosterPlayerIds = new Set(
    gameState.rosters.filter((entry) => entry.teamId === teamId).map((entry) => entry.playerId),
  );
  const occupied = new Set(getTeamScoutIntelRecords(gameState, teamId).map((entry) => entry.playerId));
  const candidates = gameState.players
    .filter((player) => !rosterPlayerIds.has(player.id) && !occupied.has(player.id))
    .map((player) => ({
      player,
      score:
        (player.marketValue ?? 0) +
        Object.values(player.coreStats ?? {}).reduce((sum, value) => sum + (value ?? 0), 0) / 4,
    }))
    .sort((left, right) => {
      const seedLeft = getStableUnitHash(`${gameState.season.id}:${teamId}:${left.player.id}:passive-scout`);
      const seedRight = getStableUnitHash(`${gameState.season.id}:${teamId}:${right.player.id}:passive-scout`);
      if (right.score !== left.score) return right.score - left.score;
      return seedRight - seedLeft;
    })
    .slice(0, count)
    .map((entry) => entry.player.id);
  return candidates;
}

export function refreshScoutPipeline(gameState: GameState, teamId: string): GameState {
  const config = getScoutPipelineConfig(gameState, teamId);
  const seasonId = gameState.season.id;
  const existingByPlayerId = new Map(
    getTeamScoutIntelRecords(gameState, teamId).map((entry) => [entry.playerId, entry] as const),
  );

  type SlotAssignment = { playerId: string; source: ScoutIntelSource };
  const assignments: SlotAssignment[] = [];
  const assigned = new Set<string>();

  const addAssignment = (playerId: string, source: ScoutIntelSource) => {
    if (config.maxSlots <= 0 || assignments.length >= config.maxSlots || assigned.has(playerId)) {
      return;
    }
    assignments.push({ playerId, source });
    assigned.add(playerId);
  };

  for (const entry of getActiveScoutingWishlistEntries(gameState, teamId)) {
    addAssignment(entry.playerId, "wishlist_mirror");
  }

  for (const entry of getScoutingWatchlistForTeam(gameState, teamId)) {
    if (entry.source === "transfer_wishlist_mirror") {
      continue;
    }
    addAssignment(entry.playerId, "watchlist");
  }

  for (const playerId of buildPassiveCandidates(gameState, teamId, config.passiveSlots)) {
    addAssignment(playerId, "passive_need");
  }

  const records: PlayerScoutIntelRecord[] = assignments.map(({ playerId, source }) => {
    const existing = existingByPlayerId.get(playerId);
    if (existing) {
      // Wieder aktiv: das Park-Flag fällt weg, der Fortschritt bleibt.
      const reactivated: PlayerScoutIntelRecord = { ...existing, source };
      if (existing.source === "auftrag" && source !== "auftrag" && scoutWissenAktivFuer(gameState)) reactivated.certainty = scoutWissenSicherheit(gameState, existing);
      delete reactivated.parked;
      return reactivated;
    }
    return {
      playerId,
      teamId,
      seasonId,
      source,
      certainty: 0,
      startedAt: new Date().toISOString(),
      lastTickAt: null,
      ticksCompleted: 0,
    };
  });

  // GEPARKT (seit 11.11.): Wunschlisten-Einträge, die gerade NICHT aktiv gescoutet werden — weil
  // sie fertig sind oder unter die aktiven Plätze sortiert wurden —, behalten ihren bisherigen
  // Fortschritt. Ohne das fiele ein voll gescouteter Spieler beim nächsten Refresh auf 0 % und
  // rutschte sofort zurück in die aktive Queue (Pendeln). Geparkte Records ticken nicht und
  // belegen keinen Slot (siehe advanceScoutIntelTick / buildScoutPipelineSummary).
  const queue = getScoutingWishlistQueue(gameState, teamId);
  for (const entry of [...queue.completed, ...queue.waiting]) {
    if (assigned.has(entry.playerId)) {
      continue;
    }
    const existing = existingByPlayerId.get(entry.playerId);
    if (!existing) {
      continue;
    }
    records.push({ ...existing, source: "wishlist_mirror", parked: true });
    assigned.add(entry.playerId);
  }

  // SCOUTING-AUFTRÄGE (13.12.): Funde der Aufträge (Quelle `auftrag`) gehören nicht zu Wunschliste, Beobachtung oder passiven Scouts,
  // laufen über `fuehreScoutAuftraegeAus` und überstehen deshalb jeden Refresh. Steht der Spieler inzwischen auf der Wunschliste,
  // gilt dort sein Wissen (der Eintrag ist oben schon übernommen).
  for (const existing of existingByPlayerId.values()) {
    if (existing.source === "auftrag" && !assigned.has(existing.playerId)) {
      records.push(existing);
      assigned.add(existing.playerId);
    }
  }
  // WISSEN FÜR ALLE GESICHTETEN (14.12.): Wissen aus früheren Saisons bleibt erhalten und verblasst nur langsam (`scout-wissen.ts`), es fällt
  // hier nicht mit dem Saisonwechsel weg. Gilt nur mit Stempel „neu“.
  if (scoutWissenAktivFuer(gameState)) {
    for (const alt of gameState.seasonState.scoutIntelByTeamId?.[teamId] ?? []) {
      if (alt.source === "auftrag" && alt.seasonId !== seasonId && alt.sichtJahr != null && !assigned.has(alt.playerId)) {
        records.push(alt);
        assigned.add(alt.playerId);
      }
    }
  }

  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      scoutIntelByTeamId: {
        ...(gameState.seasonState.scoutIntelByTeamId ?? {}),
        [teamId]: records,
      },
    },
  };
}

export function refreshScoutPipelineForAllTeams(gameState: GameState): GameState {
  let next = gameState;
  for (const team of gameState.teams) {
    next = refreshScoutPipeline(next, team.teamId);
  }
  return next;
}

export function advanceScoutIntelTick(input: {
  gameState: GameState;
  teamId?: string;
  phase?: "matchday" | "preseason";
  /** Der gerade abgeschlossene Spieltag (für die Scouting-Aufträge: Stempel und Idempotenz je Spieltag). */
  matchdayId?: string | null;
}): GameState {
  const teamIds = input.teamId ? [input.teamId] : input.gameState.teams.map((team) => team.teamId);
  let next = refreshScoutPipelineForAllTeams(input.gameState);
  const now = new Date().toISOString();

  for (const teamId of teamIds) {
    const config = getScoutPipelineConfig(next, teamId);
    const facilityLevel = getFacilityLevel(getTeamFacilityState(next, teamId), "scouting_office");
    if (config.maxSlots === 0 || facilityLevel <= 0) {
      continue;
    }
    const focusPlayerId = getFocusScoutTarget(next, teamId)?.playerId ?? null;
    const records = getTeamScoutIntelRecords(next, teamId).map((record) => {
      if (record.parked || record.source === "auftrag") {
        // Funde der Scouting-Aufträge reifen im Auftrag selbst (fuehreScoutAuftraegeAus), nicht mit dem Wunschlisten-Tick.
        return record;
      }
      const isFocusTarget = focusPlayerId != null && record.playerId === focusPlayerId && record.source === "wishlist_mirror";
      const gain = isFocusTarget ? SCOUT_FOCUS_TICK_GAIN : tickGainForSource(config, record.source, facilityLevel);
      const certainty = clamp(record.certainty + gain, 0, 100);
      return {
        ...record,
        certainty,
        lastTickAt: now,
        ticksCompleted: record.ticksCompleted + 1,
      };
    });
    next = {
      ...next,
      seasonState: {
        ...next.seasonState,
        scoutIntelByTeamId: {
          ...(next.seasonState.scoutIntelByTeamId ?? {}),
          [teamId]: records,
        },
      },
    };
  }

  // SCOUTING-AUFTRÄGE (13.12.): laufen NICHT hier. Der Spieltagsabschluss ruft `fuehreScoutAuftraegeMitChefscout` (lib/scouting/scout-chefscout.ts)
  // selbst, denn der Chefscout hängt an der KI-Bedarfsrechnung (Server, SQLite), und dieser Dienst wird auch vom Browser-Bundle geladen.

  return next;
}

export function buildScoutPipelineSummary(gameState: GameState, teamId: string) {
  const config = getScoutPipelineConfig(gameState, teamId);
  const facilityLevel = getFacilityLevel(getTeamFacilityState(gameState, teamId), "scouting_office");
  // `records` enthält auch geparkte (Fortschritt gemerkt, kein Slot); belegt sind nur die aktiven.
  const records = getTeamScoutIntelRecords(gameState, teamId);
  const activeRecords = records.filter((entry) => !entry.parked);
  return {
    config,
    facilityLevel,
    records,
    activeRecords,
    // Funde der Scouting-Aufträge (Quelle `auftrag`) belegen keinen Wunschlisten-Slot (Befund Sichtung 19.12.: „19 von 10 Slots“).
    occupiedSlots: activeRecords.filter((entry) => entry.source !== "auftrag").length,
    passiveActive: activeRecords.filter((entry) => entry.source === "passive_need").length,
    wishlistActive: activeRecords.filter((entry) => entry.source === "wishlist_mirror").length,
    focusTickGain: SCOUT_FOCUS_TICK_GAIN,
    wishlistTickGain: tickGainForSource(config, "wishlist_mirror", facilityLevel),
    passiveTickGain: tickGainForSource(config, "passive_need", facilityLevel),
  };
}

export function findPlayerById(gameState: GameState, playerId: string): Player | null {
  return gameState.players.find((player) => player.id === playerId) ?? null;
}
