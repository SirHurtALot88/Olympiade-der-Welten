import { kiGeldKaderZiel } from "@/lib/ai/ki-geld-ziel";
import type { GameState, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { getTeamRosterStressRecord } from "@/lib/ai/season-roster-stress-service";
import { KADER_BASIS, kaderMinExtraVon, kaderPlusVon } from "@/lib/resolve/kader-regel";

/**
 * 14 ohne Kader-Regel. KADER-REGEL (29.11., lib/resolve/kader-regel.ts): in einer Saison mit Regel "plus2" gilt 16; die Funktionen unten
 * lesen die Verschiebung aus `team.kaderPlus` / `identity.kaderPlus` (abgeleitete Kopie des Stempels, `withNormalizedTeamIdentityOverrides`).
 */
export const DEFAULT_ROSTER_MAX = KADER_BASIS.max;
/** Fixes Kader-Minimum für jedes Team (unabhängig von Sheet-/Identity-Daten); 8 ohne Kader-Regel, 10 mit "plus2". */
export const FIXED_ROSTER_MIN = KADER_BASIS.min;
/** Hartes Gameplay-Minimum — offiziell 8 für alle Teams, mit der Kader-Regel 10 (`gameplayHardRosterMin`). */
export const GAMEPLAY_HARD_ROSTER_MIN = FIXED_ROSTER_MIN;
export const DEFAULT_ROSTER_MIN_FLOOR = FIXED_ROSTER_MIN;

export type TeamRosterLimitInput = (Pick<Team, "rosterLimit"> & { kaderPlus?: number; kaderMinExtra?: number }) | null | undefined;
export type TeamRosterIdentityInput = (Pick<TeamIdentity, "playerMin" | "playerOpt"> & { kaderPlus?: number; kaderMinExtra?: number }) | null | undefined;

/** Verschiebung der Kader-Regel aus Team/Identität (0 ohne Regel). */
export function rosterPlusVon(team?: TeamRosterLimitInput, identity?: TeamRosterIdentityInput): number {
  return kaderPlusVon(identity, team);
}

/** Maximum der Kadergröße der Saison: 14, mit Kader-Regel 16. */
export function rosterMaxFuer(plus: number): number {
  return DEFAULT_ROSTER_MAX + plus;
}

/** Hartes Minimum der Saison: 8, mit Kader-Regel 10. */
export function gameplayHardRosterMin(plus: number): number {
  return GAMEPLAY_HARD_ROSTER_MIN + plus;
}

function finiteRounded(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : null;
}

export function getTeamPlayerMax(team?: TeamRosterLimitInput, identity?: TeamRosterIdentityInput) {
  const teamLimit = finiteRounded(team?.rosterLimit);
  const playerMin = finiteRounded(identity?.playerMin);
  const playerOpt = finiteRounded(identity?.playerOpt);
  const plus = rosterPlusVon(team, identity);
  const requestedLimit = Math.max(teamLimit ?? 0, playerOpt ?? 0, playerMin ?? 0, DEFAULT_ROSTER_MAX + plus);
  return Math.min(Math.max(requestedLimit, DEFAULT_ROSTER_MIN_FLOOR + plus), DEFAULT_ROSTER_MAX + plus);
}

export function clampRosterTargetToPlayerMax(target: number, team?: TeamRosterLimitInput, identity?: TeamRosterIdentityInput) {
  return Math.min(Math.max(0, Math.round(target)), getTeamPlayerMax(team, identity));
}

export function deriveRosterTargets(
  team?: TeamRosterLimitInput,
  identity?: TeamRosterIdentityInput,
  _fallbackMin = FIXED_ROSTER_MIN,
  fallbackOpt = 10,
) {
  const playerMax = getTeamPlayerMax(team, identity);
  // Kader-Minimum ist fix 8 (mit Kader-Regel 10) für alle Teams (Sheet-/Identity-playerMin wird ignoriert).
  // MINDESTKADER +1 (21.12.): `kaderMinExtra` hebt nur das Minimum, nie das Maximum.
  const playerMin = Math.min(FIXED_ROSTER_MIN + rosterPlusVon(team, identity) + kaderMinExtraVon(identity, team), playerMax);
  const rawOpt = finiteRounded(identity?.playerOpt) ?? Math.max(fallbackOpt, playerMin);
  const playerOpt = Math.min(Math.max(rawOpt, playerMin), playerMax);
  return { playerMin, playerOpt, playerMax };
}

export type PlannerRosterTargets = {
  playerMin: number;
  playerOpt: number;
  playerMax: number;
  basePlayerOpt: number;
  optBump: number;
  depthRepairMandate: boolean;
  depthStressScore: number;
};

export function resolvePlannerRosterTargets(
  gameState: GameState,
  teamId: string,
  team?: TeamRosterLimitInput,
  identity?: TeamRosterIdentityInput,
): PlannerRosterTargets {
  const teamRow = team ?? gameState.teams.find((entry) => entry.teamId === teamId);
  const identityRow = identity ?? gameState.teamIdentities.find((entry) => entry.teamId === teamId);
  const base = deriveRosterTargets(teamRow, identityRow);
  const stress = getTeamRosterStressRecord(gameState, teamId);
  const optBump = stress?.optBump ?? 0;
  // Kaderziel = Team-OPT aus der Identitaet (Chris 22.11.), nur nach oben verschoben durch den Stress-Aufschlag. Die R5-Anhebung auf
  // Spitzenbedarf + 1 Ersatz (#1689) ist entfallen: sie hob bei 12 Spieltagsplaetzen alle Teams auf mindestens 13 und hebelte das OPT aus.
  // KI_GELD_NUTZEN (Stempel `kiGeldNutzen`): KI-Klubs planen mit 16 Plaetzen. `deriveRosterTargets` (Kredite, Verkaeufe) bleibt beim Identitaets-Opt.
  const effectiveOpt = kiGeldKaderZiel(gameState, teamId, Math.min(base.playerMax, base.playerOpt + optBump), base.playerMax);
  return {
    playerMin: base.playerMin,
    playerOpt: effectiveOpt,
    playerMax: base.playerMax,
    basePlayerOpt: base.playerOpt,
    optBump,
    depthRepairMandate: optBump > 0,
    depthStressScore: stress?.depthStressScore ?? 0,
  };
}

/**
 * Season-1 draft only: `playerOpt` alone leaves squads without depth for in-season fatigue
 * rotation and injury replacements, causing the draft to stop too early relative to available
 * cash. Scales a small additive buffer with squad size (bigger target squads run more fixtures'
 * worth of rotation risk) and clamps it to a modest 1-3 range so it never balloons the draft.
 */
export function resolveSeason1FatigueInjuryRosterBuffer(playerOpt: number) {
  return Math.max(1, Math.min(3, Math.round(playerOpt * 0.18)));
}

/** `playerOpt` + Season-1 fatigue/injury buffer, capped at `playerMax`. */
export function deriveSeason1TargetRosterSize(playerOpt: number, playerMax: number) {
  return Math.min(playerOpt + resolveSeason1FatigueInjuryRosterBuffer(playerOpt), playerMax);
}
