import { describe, expect, it } from "vitest";

import type { GamePhase, GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { evaluateGamePhaseAction, isTrainingIntensityLockedForSeason } from "@/lib/foundation/game-phase-action-policy";
import { GAME_LANGUAGE } from "@/lib/ui/game-language";

// GEMEINSAMES TRANSFERFENSTER (Chris 18.11.): diese Datei prueft die Phasen-Gates mit getrennten Fenstern,
// also den ALTEN Ablauf. Er bleibt ueber `OLY_TRANSFERFENSTER_GEMEINSAM=0` erreichbar; der neue Standard (Kaufen
// und Verkaufen gemeinsam vor Spieltag 1) steht in `tests/transferfenster-gemeinsam.test.ts`.
process.env.OLY_TRANSFERFENSTER_GEMEINSAM = "0";

function team(): Team {
  return {
    teamId: "M-M",
    shortCode: "M-M",
    name: "Mayhem Mavericks",
    budget: 500,
    cash: 300,
    identityId: "M-M",
    humanControlled: true,
    rosterLimit: 12,
  };
}

function player(): Player {
  return {
    id: "p-1",
    name: "Player 1",
    rating: 50,
    marketValue: 10,
    salaryDemand: 2,
    pps: null,
    ovr: null,
    className: "Runner",
    race: "Human",
    alignment: "neutral",
    gender: "n/a",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 40, spe: 40, men: 40, soc: 40 },
    preferredDisciplineIds: [],
    disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    fatigue: 0,
    form: 0,
    potential: 0,
    trainingMode: "mittel",
  };
}

function gameState(phase: GamePhase, options?: { newGameFlowOpen?: boolean; completedSeason?: boolean }): GameState {
  const matchdayIds = ["season-1-md-1", "season-1-md-10"];
  return {
    gamePhase: phase,
    season: { id: "season-1", name: "Season 1", year: 2026, currentMatchday: 1, matchdayIds },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      standings: {},
      newGameFlow: options?.newGameFlowOpen
        ? { active: true, selectedTeamId: "M-M", dismissed: false, steps: [{ stepId: "season_intro", status: "open" }] }
        : undefined,
      matchdayResults: options?.completedSeason
        ? [{ id: "r-1", saveId: "save-1", seasonId: "season-1", matchdayId: "season-1-md-10", status: "preview_applied", sourceVersion: "test", teamsTotal: 1, teamsReady: 1, teamsUnderfilled: 0, teamsMissingLineup: 0, teamsInvalidLineup: 0, teamsMissingScoreCoverage: 0, warningsCount: 0, createdAt: "2026-06-21T00:00:00.000Z", updatedAt: "2026-06-21T00:00:00.000Z" }]
        : [],
    },
    matchdayState: {
      matchdayId: "season-1-md-1",
      status: "planning",
      pendingTeamIds: [],
      resolvedFixtureIds: [],
    },
    teams: [team()],
    teamIdentities: [],
    players: [player()],
    disciplines: [],
    rosters: [{ id: "roster-1", teamId: "M-M", playerId: "p-1", contractLength: 1, salary: 2, upkeep: 2, purchasePrice: 10, currentValue: 10, joinedSeasonId: "season-1" }],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    mappingReport: {
      mappingSource: "",
      teamSource: "",
      generatedAt: "",
      processedMappingRows: 0,
      importedPlayerCount: 0,
      matchedRosterCount: 0,
      teamCount: 1,
      unmappedPlayers: [],
      teamsWithoutPlayers: [],
      mappingRowsWithoutPlayerMatch: [],
      duplicateMappedPlayers: [],
      unknownTeamCodes: [],
      duplicateTeamCodes: [],
      warnings: [],
    },
  };
}

describe("game phase action policy", () => {
  it("Kredite: aufnehmen und vorzeitig zurueckzahlen gehen zwischen den Spieltagen, das Fenster (credit_borrow) bleibt zu", () => {
    const mitten = gameState("season_active");
    mitten.season = { ...mitten.season, currentMatchday: 8 };
    expect(evaluateGamePhaseAction(mitten, "credit_take").allowed).toBe(true);
    expect(evaluateGamePhaseAction(mitten, "credit_early_payoff").allowed).toBe(true);
    // Vorstandsgespraech und Ziel-Tausch fragen `credit_borrow` und bleiben im Fenster.
    expect(evaluateGamePhaseAction(mitten, "credit_borrow").allowed).toBe(false);
    // Nicht in der Saisonabrechnung.
    const abrechnung = gameState("season_completed");
    expect(evaluateGamePhaseAction(abrechnung, "credit_take").allowed).toBe(false);
    expect(evaluateGamePhaseAction(abrechnung, "credit_take").reason).toBe("phase_blocked:credit_borrow:season_completed");
    expect(evaluateGamePhaseAction(abrechnung, "credit_early_payoff").allowed).toBe(false);
  });

  it("allows early new-game transfer setup before the first matchday result", () => {
    const gate = evaluateGamePhaseAction(gameState("season_active", { newGameFlowOpen: true }), "buy_players");
    expect(gate.allowed).toBe(true);
    expect(gate.warnings).toContain("early_season_setup_allowed_before_first_result");
  });

  it("allows preseason management before the first result even when the intro flow is already dismissed", () => {
    const gate = evaluateGamePhaseAction(gameState("season_active"), "buy_players");
    expect(gate.allowed).toBe(true);
    expect(gate.warnings).toContain("early_season_setup_allowed_before_first_result");
  });

  it("blocks transfer writes once the season is completed", () => {
    const gate = evaluateGamePhaseAction(gameState("season_completed"), "buy_players");
    expect(gate.allowed).toBe(false);
    expect(gate.reason).toBe("phase_blocked:buy_players:season_completed");
  });

  it("keeps sell and buy timing separate after the preseason hub", () => {
    const sellPhaseBuyGate = evaluateGamePhaseAction(gameState("transfer_sell_phase"), "buy_players");
    const sellPhaseSellGate = evaluateGamePhaseAction(gameState("transfer_sell_phase"), "sell_players");
    const buyPhaseBuyGate = evaluateGamePhaseAction(gameState("transfer_buy_phase"), "buy_players");
    const buyPhaseSellGate = evaluateGamePhaseAction(gameState("transfer_buy_phase"), "sell_players");

    expect(sellPhaseBuyGate.allowed).toBe(false);
    expect(sellPhaseBuyGate.reason).toBe("phase_blocked:buy_players:transfer_sell_phase");
    expect(sellPhaseSellGate.allowed).toBe(true);

    // `transfer_buy_phase` ist die Station der KI, nicht die des Spielers: sie liegt in der
    // Saisonende-Kette, also VOR „Neue Saison starten" und damit noch in der alten Saison.
    // Menschliche Kaeufe gehoeren in die neue Saison vor ihrem ersten Spieltag; KI- und
    // System-Kaeufe tragen eine eigene `transferSource` und laufen an diesem Gate vorbei.
    expect(buyPhaseBuyGate.allowed).toBe(false);
    expect(buyPhaseBuyGate.reason).toBe("phase_blocked:buy_players:transfer_buy_phase");
    expect(buyPhaseSellGate.allowed).toBe(false);
    expect(buyPhaseSellGate.reason).toBe("phase_blocked:sell_players:transfer_buy_phase");
  });

  it("closes transfer writes once lineup setup starts", () => {
    const buyGate = evaluateGamePhaseAction(gameState("lineup_setup"), "buy_players");
    const sellGate = evaluateGamePhaseAction(gameState("lineup_setup"), "sell_players");

    expect(buyGate.allowed).toBe(false);
    expect(sellGate.allowed).toBe(false);
    expect(buyGate.warnings).toContain("phase_blocked:lineup_setup");
  });

  it("treats facility writes like preseason management actions", () => {
    expect(evaluateGamePhaseAction(gameState("season_end_management"), "facility_apply").allowed).toBe(true);

    const gate = evaluateGamePhaseAction(gameState("season_completed"), "facility_apply");
    expect(gate.allowed).toBe(false);
    expect(gate.reason).toBe("phase_blocked:facility_apply:season_completed");
  });

  it("allows season completion from a completed season result", () => {
    const gate = evaluateGamePhaseAction(gameState("season_active", { completedSeason: true }), "complete_season");
    expect(gate.allowed).toBe(true);
  });

  it("keeps sponsor choice open at season end so the completion gate can never soft-lock (P1-5)", () => {
    // Sponsor ist Pflicht vor der Abrechnung; der Season-Completion-Gate blockt vertragslose Teams.
    // Damit das kein Soft-Lock wird, MUSS die Sponsor-Wahl in den Abschlussphasen erreichbar bleiben.
    expect(evaluateGamePhaseAction(gameState("season_end_management"), "sponsor_choice").allowed).toBe(true);
    expect(evaluateGamePhaseAction(gameState("season_completed"), "sponsor_choice").allowed).toBe(true);
    expect(evaluateGamePhaseAction(gameState("season_review"), "sponsor_choice").allowed).toBe(true);
  });

  it("keeps training intensity open during preseason and before the first matchday result", () => {
    expect(evaluateGamePhaseAction(gameState("season_end_management"), "set_training").allowed).toBe(true);
    expect(evaluateGamePhaseAction(gameState("season_active"), "set_training").allowed).toBe(true);
    expect(isTrainingIntensityLockedForSeason(gameState("season_end_management"))).toBe(false);
    expect(isTrainingIntensityLockedForSeason(gameState("season_active"))).toBe(false);
  });

  it("no longer locks training intensity mid-season (anti-cheese Teil B: per-matchday accumulation)", () => {
    const state: GameState = {
      ...gameState("season_active"),
      matchdayState: {
        matchdayId: "season-1-md-1",
        status: "resolved",
        pendingTeamIds: [],
        resolvedFixtureIds: [],
      },
      seasonState: {
        ...gameState("season_active").seasonState,
        matchdayResults: [
          {
            id: "r-1",
            saveId: "save-1",
            seasonId: "season-1",
            matchdayId: "season-1-md-1",
            status: "preview_applied",
            sourceVersion: "test",
            teamsTotal: 1,
            teamsReady: 1,
            teamsUnderfilled: 0,
            teamsMissingLineup: 0,
            teamsInvalidLineup: 0,
            teamsMissingScoreCoverage: 0,
            warningsCount: 0,
            createdAt: "2026-06-21T00:00:00.000Z",
            updatedAt: "2026-06-21T00:00:00.000Z",
          },
        ],
      },
    };

    // The underlying preseason-management "set_training" phase gate still closes mid-season...
    const gate = evaluateGamePhaseAction(state, "set_training");
    expect(gate.allowed).toBe(false);
    expect(gate.reason).toBe("phase_blocked:set_training:season_active");
    // ...but the training-intensity LOCK derived from it is now permanently open (never locked).
    expect(isTrainingIntensityLockedForSeason(state)).toBe(false);
  });

  it("keeps the core UI language centralized", () => {
    expect(GAME_LANGUAGE.screens.lineup).toBe("Taktik");
    expect(GAME_LANGUAGE.actions.ready).toBe("Bereit");
    expect(GAME_LANGUAGE.actions.submit).toBe(GAME_LANGUAGE.actions.confirm);
  });
});
