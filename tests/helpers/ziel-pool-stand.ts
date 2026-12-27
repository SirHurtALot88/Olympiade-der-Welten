import type { GameState, TeamSeasonObjectiveRecord } from "@/lib/data/olyDataTypes";

/** Kleinstmoeglicher Spielstand fuer die Auswahl der Pool-Ziele. */
export function zielPoolSpielstand(input: { saison: number; saat: string; vorsaison?: Array<Partial<TeamSeasonObjectiveRecord>> }): GameState {
  const seasonId = `season-${input.saison}`;
  return {
    season: { id: seasonId, name: `Season ${input.saison}`, matchdayIds: [] },
    seasonState: {
      seasonId,
      spannenSaat: { seasonId, wechsel: [{ ab: null, format: "neu" }], saat: input.saat, ursprung: "neu" },
      teamSeasonObjectives: (input.vorsaison ?? []).map((o) => ({ seasonId: `season-${input.saison - 1}`, teamId: "A-A", ...o })),
    },
    teams: [{ teamId: "A-A", cash: 50 }],
    teamIdentities: [{ teamId: "A-A", harmony: 5, ambition: 5, finances: 5 }],
    rosters: [],
    players: [],
  } as unknown as GameState;
}
