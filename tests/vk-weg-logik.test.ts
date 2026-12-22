import { describe, expect, it } from "vitest";

import type { GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import {
  buildTransfermarktSaleFactorBreakdown,
  hasCurrentSeasonSaleFactorRanking,
} from "@/lib/market/transfermarkt-sale-factor";

function createTeam(partial?: Partial<Team>): Team {
  return {
    teamId: partial?.teamId ?? "A-A",
    shortCode: partial?.shortCode ?? "A-A",
    name: partial?.name ?? "Armageddon Aftermath",
    budget: partial?.budget ?? 175,
    cash: partial?.cash ?? 175,
    identityId: partial?.identityId ?? "A-A",
    humanControlled: partial?.humanControlled ?? true,
    rosterLimit: partial?.rosterLimit ?? 12,
    logoPath: partial?.logoPath ?? null,
  };
}

function createPlayer(id: string, partial?: Partial<Player>): Player {
  return {
    id,
    name: partial?.name ?? id,
    rating: partial?.rating ?? 70,
    marketValue: partial?.marketValue ?? 60,
    salaryDemand: partial?.salaryDemand ?? 10,
    displayMarketValue: partial?.displayMarketValue ?? partial?.marketValue ?? 60,
    displaySalary: partial?.displaySalary ?? partial?.salaryDemand ?? 10,
    className: partial?.className ?? "Hero",
    race: partial?.race ?? "Human",
    alignment: partial?.alignment ?? "N",
    gender: partial?.gender ?? "f",
    referenceClass: partial?.referenceClass ?? null,
    imageSource: partial?.imageSource ?? null,
    bracketLabel: partial?.bracketLabel ?? null,
    subclasses: partial?.subclasses ?? [],
    traitsPositive: partial?.traitsPositive ?? [],
    traitsNegative: partial?.traitsNegative ?? [],
    coreStats: partial?.coreStats ?? { pow: 40, spe: 40, men: 40, soc: 40 },
    preferredDisciplineIds: partial?.preferredDisciplineIds ?? [],
    disciplineRatings: partial?.disciplineRatings ?? { d1: 70, d2: 65 },
    disciplineTierCounts:
      partial?.disciplineTierCounts ?? {
        above20: 2,
        above40: 2,
        above60: 2,
        above80: 0,
      },
    flavorEn: partial?.flavorEn ?? "",
    flavorDe: partial?.flavorDe ?? "",
    fatigue: partial?.fatigue ?? 0,
    form: partial?.form ?? 0,
    potential: partial?.potential ?? 0,
    portraitPath: partial?.portraitPath ?? null,
    portraitUrl: partial?.portraitUrl ?? null,
  };
}

function createRosterEntry(id: string, playerId: string, partial?: Partial<RosterEntry>): RosterEntry {
  return {
    id,
    teamId: partial?.teamId ?? "A-A",
    playerId,
    contractLength: partial?.contractLength ?? 3,
    salary: partial?.salary ?? 10,
    upkeep: partial?.upkeep ?? partial?.salary ?? 10,
    purchasePrice: partial?.purchasePrice ?? 60,
    currentValue: partial?.currentValue ?? 60,
    joinedSeasonId: partial?.joinedSeasonId ?? "season-1",
  };
}

function createSeasonStartGameState(input?: {
  players?: Player[];
  rosters?: RosterEntry[];
  playerDisciplinePerformances?: GameState["seasonState"]["playerDisciplinePerformances"];
  seasonSnapshots?: GameState["seasonState"]["seasonSnapshots"];
  seasonId?: string;
}): GameState {
  const teams = [createTeam()];
  const players = input?.players ?? [createPlayer("p1")];
  const rosters = input?.rosters ?? [createRosterEntry("r1", "p1", { currentValue: 60, purchasePrice: 60 })];
  return {
    gamePhase: "season_end_management",
    season: {
      id: input?.seasonId ?? "season-1",
      name: "Season 1",
      year: 2026,
      currentMatchday: 1,
      matchdayIds: ["matchday-1"],
    },
    seasonState: {
      seasonId: input?.seasonId ?? "season-1",
      schedule: [],
      standings: { "A-A": { points: 0 } },
      playerDisciplinePerformances: input?.playerDisciplinePerformances ?? [],
      seasonSnapshots: input?.seasonSnapshots ?? [],
    },
    teams,
    players,
    rosters,
    disciplines: [],
    contracts: [],
    transferHistory: [],
    logs: [],
    teamIdentities: [],
    facilities: [],
    facilityUpgrades: [],
    facilityStaff: [],
    scoutingAssignments: [],
    scoutingReports: [],
    watchlistEntries: [],
    sponsorOffers: [],
    sponsorContracts: [],
    boardObjectives: [],
    seasonObjectives: [],
    playerSeasonPerformances: [],
    matchdayResults: [],
    lineups: [],
    aiTransferIntents: [],
    marketListings: [],
    freeAgents: [],
    draftState: null,
    allianceState: null,
    progressionState: null,
    inboxMessages: [],
    newsItems: [],
    managerPlannerState: null,
    localTeamSettings: {},
  };
}

import { applySellPricingPolicyToBreakdown } from "@/lib/market/transfermarkt-sell-pricing-policy";
import { stempleVkWegNeuesSpiel } from "@/lib/resolve/vk-weg";

/** Zehn Spieler im selben Preis-Bracket mit unterschiedlicher Saisonleistung: der Bracket-Rang greift (Stempel alt). */
function rangFeld(): GameState {
  const players = Array.from({ length: 10 }, (_, i) => createPlayer(`p${i + 1}`, { marketValue: 60, rating: 70 }));
  const rosters = players.map((p, i) => createRosterEntry(`r${i + 1}`, p.id, { currentValue: 60, purchasePrice: 60 }));
  const gs = createSeasonStartGameState({ players, rosters });
  return {
    ...gs,
    gamePhase: "season_active",
    matchdayState: { matchdayId: "matchday-1", status: "resolved" },
    seasonState: {
      ...gs.seasonState,
      matchdayResults: [{ id: "md-res-1", seasonId: "season-1", status: "preview_applied" }],
      playerDisciplinePerformances: players.map((p, i) => ({ matchdayResultId: "md-res-1", playerId: p.id, scoreContribution: 100 - i * 5 })),
    },
  } as unknown as GameState;
}

describe("VK_WEG: Verkaufsfaktor und Preis", () => {
  it("ohne Stempel (altes Spiel) gilt der Bracket-Rang wie bisher: der Beste liegt ueber, der Letzte unter dem Marktwert", () => {
    const gs = rangFeld();
    const beste = buildTransfermarktSaleFactorBreakdown(gs, gs.players[0]!, gs.rosters[0]!);
    const letzter = buildTransfermarktSaleFactorBreakdown(gs, gs.players[9]!, gs.rosters[9]!);
    expect(beste.saleFactor).toBeGreaterThan(1);
    expect(letzter.saleFactor).toBeLessThan(1);
  });

  it("mit Stempel (neues Spiel) ist der Faktor fuer jeden 1: Preis = Marktwert, kein Bracket, nie darueber", () => {
    const gs = stempleVkWegNeuesSpiel(rangFeld());
    for (let i = 0; i < 10; i += 1) {
      const b = buildTransfermarktSaleFactorBreakdown(gs, gs.players[i]!, gs.rosters[i]!);
      expect(b.saleFactor).toBe(1);
      expect(b.salePrice).toBe(b.baseMarketValue);
      expect(b.bracket).toBeNull();
      expect(b.rankInBracket).toBeNull();
      expect(b.factorSource).toBe("vk_weg");
    }
  });

  it("die Preisstufe hebt den Preis nie ueber den Marktwert (auch ein starker Team-Fit nicht)", () => {
    const gs = stempleVkWegNeuesSpiel(rangFeld());
    for (let i = 0; i < 10; i += 1) {
      const basis = buildTransfermarktSaleFactorBreakdown(gs, gs.players[i]!, gs.rosters[i]!);
      const { breakdown } = applySellPricingPolicyToBreakdown({ gameState: gs, teamId: "A-A", player: gs.players[i]!, rosterEntry: gs.rosters[i]!, baseBreakdown: basis, rosterAfter: 9 });
      expect(breakdown.salePrice).not.toBeNull();
      expect(breakdown.salePrice!).toBeLessThanOrEqual(basis.baseMarketValue! + 1e-9);
    }
  });

  it("Notbremse OLY_VK_WEG=alt-sofort schaltet auch ein gestempeltes Spiel zurueck", () => {
    const gs = stempleVkWegNeuesSpiel(rangFeld());
    process.env.OLY_VK_WEG = "alt-sofort";
    try {
      const b = buildTransfermarktSaleFactorBreakdown(gs, gs.players[0]!, gs.rosters[0]!);
      expect(b.saleFactor).toBeGreaterThan(1);
    } finally {
      delete process.env.OLY_VK_WEG;
    }
  });
});
