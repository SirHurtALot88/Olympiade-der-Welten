import { mitSaisonstartWahlen } from "./helpers-saisonstart-erledigt";
import { describe, expect, it } from "vitest";

import type { GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { buildGameFlowState, ersterSchrittNachTransfers, type GameFlowStep } from "@/lib/foundation/game-flow-controller";
import {
  canAcknowledgeFlowStep,
  resolveGameFlowActionStep,
} from "@/lib/foundation/resolve-game-flow-action-step";

/**
 * CHRIS, 07.12.: „im flow nach den transfers wenn sie finalisiert sind fehlt der step zu den
 * gebaeuden zu gehen, und training". Soll-Folge nach „Transfers finalisiert":
 *
 *   Gebaeude pruefen -> Training planen -> Taktik setzen
 *
 * Beide neuen Schritte sind EMPFOHLEN (optional): ein „Weiter" quittiert sie, delegierte Bereiche
 * entfallen, ohne Transferphase bleibt der Spieltag-Ablauf wie vorher.
 */

function team(partial?: Partial<Team>): Team {
  return {
    teamId: partial?.teamId ?? "M-M",
    shortCode: partial?.shortCode ?? "M-M",
    name: partial?.name ?? "Mayhem Mavericks",
    budget: partial?.budget ?? 500,
    cash: partial?.cash ?? 300,
    identityId: partial?.identityId ?? "M-M",
    humanControlled: partial?.humanControlled ?? true,
    rosterLimit: partial?.rosterLimit ?? 12,
    logoPath: partial?.logoPath ?? null,
  };
}

function player(id: string): Player {
  return {
    id,
    name: id,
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

function gameState(partial?: Partial<GameState>): GameState {
  return mitSaisonstartWahlen(gameStateRoh(partial));
}

function gameStateRoh(partial?: Partial<GameState>): GameState {
  const teams = partial?.teams ?? [team()];
  const players = partial?.players ?? [player("p-1")];
  return {
    gamePhase: "season_active",
    season: { id: "season-2", name: "Season 2", year: 2027, currentMatchday: 1, matchdayIds: ["season-2-md-1"] },
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: {},
      ...(partial?.seasonState ?? {}),
    },
    matchdayState: {
      matchdayId: "season-2-md-1",
      status: "planning",
      pendingTeamIds: [],
      resolvedFixtureIds: [],
      ...(partial?.matchdayState ?? {}),
    },
    teams,
    teamIdentities: [],
    players,
    disciplines: [],
    rosters: partial?.rosters ?? [
      {
        id: "r-1",
        teamId: "M-M",
        playerId: "p-1",
        contractLength: 1,
        salary: 2,
        upkeep: 2,
        purchasePrice: 10,
        currentValue: 10,
        joinedSeasonId: "season-2",
      },
    ],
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
      teamCount: teams.length,
      unmappedPlayers: [],
      teamsWithoutPlayers: [],
      mappingRowsWithoutPlayerMatch: [],
      duplicateMappedPlayers: [],
      unknownTeamCodes: [],
      duplicateTeamCodes: [],
      warnings: [],
    },
    ...partial,
  };
}


type Variante = {
  currentMatchday?: number;
  finalized?: boolean;
  lineup?: boolean;
  delegation?: { gebaeude?: "ki" | "selbst"; training?: "ki" | "selbst" };
  humanControlled?: boolean;
};

function zustand(variante: Variante = {}): GameState {
  const { currentMatchday = 1, finalized = true, lineup = false, delegation, humanControlled = true } = variante;
  const matchdayId = `season-2-md-${currentMatchday}`;
  return gameState({
    teams: [team({ humanControlled })],
    season: {
      id: "season-2",
      name: "Season 2",
      year: 2027,
      currentMatchday,
      matchdayIds: ["season-2-md-1", "season-2-md-2", "season-2-md-3"],
    } as GameState["season"],
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: {},
      formCards: finalized ? [{ cardId: "fc-1", seasonId: "season-2", teamId: "M-M", modifierId: "mod-1", used: false }] : [],
      lineupDrafts: lineup
        ? [
            {
              seasonId: "season-2",
              matchdayId,
              teamId: "M-M",
              status: "draft",
              entries: [{ playerId: "p-1", disciplineSide: "d1", slotIndex: 0 }],
            },
          ]
        : [],
      teamControlSettings: delegation
        ? {
            "M-M": {
              teamId: "M-M",
              controlMode: "manual",
              ownerId: "user_local",
              aiLineupPreviewEnabled: false,
              aiLineupAutoApplyEnabled: false,
              aiTransferPreviewEnabled: false,
              aiTransferAutoApplyEnabled: false,
              aiSellPreviewEnabled: false,
              aiSellAutoApplyEnabled: false,
              delegation: { stufe: "voll_selbst", bereiche: delegation },
            },
          }
        : undefined,
    } as unknown as GameState["seasonState"],
    matchdayState: { matchdayId, status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
  });
}

/** Ein „Weiter": Aktionsschritt bestimmen und quittieren (Spiegel von `gameFlowActionStep` + `triggerGlobalNext`). */
function pressWeiter(state: GameState, acknowledged: Set<string>): GameFlowStep {
  const flow = buildGameFlowState({ gameState: state, activeTeamId: "M-M" });
  const actionable = flow.steps.filter(
    (entry) => entry.status !== "completed" && !(entry.status !== "blocked" && acknowledged.has(entry.stepId)),
  );
  const fallback = flow.currentStep.status === "completed" ? (flow.nextStep ?? flow.currentStep) : flow.currentStep;
  const action = resolveGameFlowActionStep(actionable, fallback, acknowledged);
  if (canAcknowledgeFlowStep(action)) acknowledged.add(action.stepId);
  return action;
}

function folge(state: GameState, presses: number) {
  const acknowledged = new Set<string>();
  return Array.from({ length: presses }, () => pressWeiter(state, acknowledged).stepId);
}

describe("Gebaeude und Training nach den Transfers", () => {
  it("fuehrt nach dem Finalisieren ueber Gebaeude und Training zur Taktik", () => {
    expect(folge(zustand(), 4)).toEqual([
      "facilities_after_transfers",
      "training_after_transfers",
      "set_lineup",
      "set_lineup",
    ]);
  });

  it("zeigt die Beschriftungen fuer den Weiter-Knopf", () => {
    const flow = buildGameFlowState({ gameState: zustand(), activeTeamId: "M-M" });
    const gebaeude = flow.steps.find((entry) => entry.stepId === "facilities_after_transfers")!;
    const training = flow.steps.find((entry) => entry.stepId === "training_after_transfers")!;
    expect([gebaeude.label, gebaeude.status, gebaeude.targetView]).toEqual(["Gebäude prüfen", "optional", "trainingV2"]);
    expect([training.label, training.status, training.targetView]).toEqual(["Training planen", "optional", "trainingCompact"]);
    // Nie blockierend: weder Blocker noch Warnung.
    expect([...gebaeude.blockers, ...gebaeude.warnings, ...training.blockers, ...training.warnings]).toEqual([]);
  });

  it("ueberspringt einen delegierten Bereich", () => {
    expect(folge(zustand({ delegation: { gebaeude: "ki" } }), 2)).toEqual(["training_after_transfers", "set_lineup"]);
    expect(folge(zustand({ delegation: { training: "ki" } }), 2)).toEqual(["facilities_after_transfers", "set_lineup"]);
    expect(folge(zustand({ delegation: { gebaeude: "ki", training: "ki" } }), 1)).toEqual(["set_lineup"]);
  });

  it("laesst den Spieltag ohne Transferphase unveraendert", () => {
    expect(folge(zustand({ currentMatchday: 3 }), 2)).toEqual(["set_lineup", "set_lineup"]);
    const ids = buildGameFlowState({ gameState: zustand({ currentMatchday: 3 }), activeTeamId: "M-M" }).steps.map((s) => s.stepId);
    // Die Schritte stehen im Ablauf, sind aber erledigt.
    expect(buildGameFlowState({ gameState: zustand({ currentMatchday: 3 }), activeTeamId: "M-M" }).completedSteps).toEqual(
      expect.arrayContaining(["facilities_after_transfers", "training_after_transfers"]),
    );
    expect(ids).toContain("set_lineup");
  });

  it("erscheint nicht vor dem Finalisieren und nicht mehr, wenn die Taktik steht", () => {
    expect(folge(zustand({ finalized: false }), 1)[0]).toBe("finalize_transfers");
    const mitTaktik = buildGameFlowState({ gameState: zustand({ lineup: true }), activeTeamId: "M-M" });
    expect(mitTaktik.completedSteps).toEqual(expect.arrayContaining(["facilities_after_transfers", "training_after_transfers"]));
  });

  it("gilt nur fuer ein menschlich gefuehrtes aktives Team", () => {
    expect(folge(zustand({ humanControlled: false }), 1)[0]).toBe("set_lineup");
  });

  it("ein frueherer Pflichtschritt (Training fehlt) bleibt vorn", () => {
    const state = zustand();
    state.players = state.players.map((p) => ({ ...p, trainingMode: undefined })) as GameState["players"];
    expect(folge(state, 1)[0]).toBe("check_training");
  });

  it("ersterSchrittNachTransfers nennt den Sprung direkt nach dem Finalisieren", () => {
    // Zustand VOR dem Finalisieren (so sieht ihn die Oberflaeche im Klick).
    const vorher = zustand({ finalized: false });
    expect(ersterSchrittNachTransfers(vorher, "M-M")?.stepId).toBe("facilities_after_transfers");
    expect(ersterSchrittNachTransfers(zustand({ finalized: false, delegation: { gebaeude: "ki" } }), "M-M")?.stepId).toBe(
      "training_after_transfers",
    );
    expect(ersterSchrittNachTransfers(zustand({ finalized: false, currentMatchday: 3 }), "M-M")).toBeNull();
  });

  it("jede Quittierung gilt nur fuer ihr Team (anderer Schluessel, anderer Satz)", () => {
    const a = new Set<string>();
    pressWeiter(zustand(), a);
    // Ein zweiter Manager startet mit leerer Menge und sieht wieder Gebaeude.
    expect(pressWeiter(zustand(), new Set<string>()).stepId).toBe("facilities_after_transfers");
    expect(a.has("facilities_after_transfers")).toBe(true);
  });
});
