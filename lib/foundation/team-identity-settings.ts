import teamIdentitiesSource from "@/data/source/team-identities.json";
import type { GameState, Team, TeamIdentity, TeamIdentityOverride } from "@/lib/data/olyDataTypes";
import { kaderMinExtraFuer, kaderPlusFuer, verschiebeIdentitaetsOpt } from "@/lib/resolve/kader-regel";

export type TeamIdentityAxisBias = {
  axisSum: number;
  pow: number | null;
  spe: number | null;
  men: number | null;
  soc: number | null;
  warning: "identity_axis_sum_zero" | null;
};

function loadDefaultIdentityMap(kaderPlus = 0, kaderMinExtra = 0) {
  // KADER-REGEL (29.11., lib/resolve/kader-regel.ts): Team-Opt und Team-Minimum um die Verschiebung der Saison angehoben; ohne Regel unveraendert.
  const rows = verschiebeIdentitaetsOpt(structuredClone(teamIdentitiesSource as TeamIdentity[]), kaderPlus, kaderMinExtra);
  return new Map(rows.map((row) => [row.teamId, row] as const));
}

function buildFallbackIdentity(team: Team): TeamIdentity {
  return {
    teamId: team.teamId,
    playerType: null,
    pow: 0,
    spe: 0,
    men: 0,
    soc: 0,
    ambition: 0,
    finances: 0,
    boardConfidence: 5,
    harmony: 0,
    manners: 0,
    popularity: 0,
    cooperation: 0,
    playerMin: 0,
    playerOpt: 0,
    sourceNote: "missing_team_identity_default",
  };
}

function mergeIdentity(base: TeamIdentity, override?: TeamIdentityOverride | null): TeamIdentity {
  if (!override) {
    return base;
  }

  const { playerMin: _ignoredPlayerMin, playerOpt: _ignoredPlayerOpt, ...nonRosterOverride } = override;

  return {
    ...base,
    ...nonRosterOverride,
    teamId: base.teamId,
    sourceNote: base.sourceNote,
  };
}

export function loadDefaultTeamIdentities(kaderPlus = 0, kaderMinExtra = 0): TeamIdentity[] {
  return verschiebeIdentitaetsOpt(structuredClone(teamIdentitiesSource as TeamIdentity[]), kaderPlus, kaderMinExtra);
}

export function deriveTeamIdentityAxisBias(
  identity: Pick<TeamIdentity, "pow" | "spe" | "men" | "soc"> | null | undefined,
): TeamIdentityAxisBias | null {
  if (!identity) {
    return null;
  }

  const axisSum = identity.pow + identity.spe + identity.men + identity.soc;
  if (!Number.isFinite(axisSum) || axisSum <= 0) {
    return {
      axisSum: 0,
      pow: null,
      spe: null,
      men: null,
      soc: null,
      warning: "identity_axis_sum_zero",
    };
  }

  return {
    axisSum,
    pow: Math.round((identity.pow / axisSum) * 100),
    spe: Math.round((identity.spe / axisSum) * 100),
    men: Math.round((identity.men / axisSum) * 100),
    soc: Math.round((identity.soc / axisSum) * 100),
    warning: null,
  };
}

export function deriveTeamIdentityAxisWeightMap(
  identity: Pick<TeamIdentity, "pow" | "spe" | "men" | "soc"> | null | undefined,
) {
  const derived = deriveTeamIdentityAxisBias(identity);
  if (!derived || derived.warning) {
    return {
      pow: 0,
      spe: 0,
      men: 0,
      soc: 0,
    };
  }

  return {
    pow: (derived.pow ?? 0) / 100,
    spe: (derived.spe ?? 0) / 100,
    men: (derived.men ?? 0) / 100,
    soc: (derived.soc ?? 0) / 100,
  };
}

export function buildResolvedTeamIdentities(
  teams: Team[],
  existingTeamIdentities?: TeamIdentity[] | null,
  overrides?: Record<string, TeamIdentityOverride> | null,
  kaderPlus = 0,
  kaderMinExtra = 0,
): TeamIdentity[] {
  const defaultsByTeamId = loadDefaultIdentityMap(kaderPlus, kaderMinExtra);
  const existingByTeamId = new Map((existingTeamIdentities ?? []).map((row) => [row.teamId, row] as const));

  return teams.map((team) => {
    const base = defaultsByTeamId.get(team.teamId) ?? existingByTeamId.get(team.teamId) ?? buildFallbackIdentity(team);
    const merged = mergeIdentity(base, overrides?.[team.teamId] ?? null);
    // Die abgeleitete Kopie der Kader-Regel gehoert nie zu einer gespeicherten Zeile: sie folgt dem Stempel der Saison.
    if (kaderPlus > 0) {
      const { kaderMinExtra: _alt, ...rest } = merged;
      void _alt;
      return { ...rest, kaderPlus, ...(kaderMinExtra > 0 ? { kaderMinExtra } : {}) };
    }
    if (merged.kaderPlus === undefined && merged.kaderMinExtra === undefined) return merged;
    const { kaderPlus: _weg, kaderMinExtra: _weg2, ...ohne } = merged;
    void _weg;
    void _weg2;
    return ohne;
  });
}

export function buildTeamIdentityOverrideMap(
  teams: Team[],
  draftMap: Record<string, TeamIdentity>,
  kaderPlus = 0,
  kaderMinExtra = 0,
): Record<string, TeamIdentityOverride> {
  const defaultsByTeamId = loadDefaultIdentityMap(kaderPlus, kaderMinExtra);

  return Object.fromEntries(
    teams.flatMap((team) => {
      const draft = draftMap[team.teamId];
      const defaults = defaultsByTeamId.get(team.teamId);
      if (!draft || !defaults) {
        return [];
      }

      const diff: TeamIdentityOverride = {};
      const fields: Array<keyof TeamIdentityOverride> = [
        "playerType",
        "pow",
        "spe",
        "men",
        "soc",
        "ambition",
        "finances",
        "boardConfidence",
        "harmony",
        "manners",
        "popularity",
        "cooperation",
        "playerMin",
        "playerOpt",
      ];

      for (const field of fields) {
        if ((draft[field] ?? null) !== (defaults[field] ?? null)) {
          const nextValue = draft[field] ?? null;
          (diff as Record<string, string | number | null>)[field] = nextValue;
        }
      }

      return Object.keys(diff).length > 0 ? [[team.teamId, diff] as const] : [];
    }),
  );
}

export function withNormalizedTeamIdentityOverrides(gameState: GameState): GameState {
  // KADER-REGEL (29.11.): die Verschiebung der Saison kommt aus dem Stempel, nie aus einer Variable.
  const kaderPlus = kaderPlusFuer(gameState);
  const kaderMinExtra = kaderMinExtraFuer(gameState);
  const teamsAbweichend = gameState.teams.some((team) => (team.kaderPlus ?? 0) !== kaderPlus || (team.kaderMinExtra ?? 0) !== kaderMinExtra);
  return {
    ...gameState,
    ...(teamsAbweichend
      ? {
          teams: gameState.teams.map((team) => {
            if ((team.kaderPlus ?? 0) === kaderPlus && (team.kaderMinExtra ?? 0) === kaderMinExtra) return team;
            const { kaderPlus: _weg, kaderMinExtra: _weg2, ...ohne } = team;
            void _weg;
            void _weg2;
            if (kaderPlus > 0) return { ...ohne, kaderPlus, ...(kaderMinExtra > 0 ? { kaderMinExtra } : {}) };
            return ohne;
          }),
        }
      : {}),
    teamIdentities: buildResolvedTeamIdentities(
      gameState.teams,
      gameState.teamIdentities,
      gameState.seasonState.teamIdentityOverrides,
      kaderPlus,
      kaderMinExtra,
    ),
  };
}
