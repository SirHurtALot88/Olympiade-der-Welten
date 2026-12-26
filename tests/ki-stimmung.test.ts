/**
 * KI STELLT NACH FORM UND MORAL AUF (Teil "staerke", `lib/ai/ki-stimmung.ts`): ohne den Teil wählt sie wie bisher; mit ihm
 * zählt genau die gebuchte Zahl, anteilig nach Sportchef; Zusagen bleiben.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const zug = vi.hoisted(() => ({ werte: {} as Record<string, number> }));
vi.mock("@/lib/morale/versprechen-kern", async (original) => ({
  ...(await original<typeof import("@/lib/morale/versprechen-kern")>()),
  versprechenAufstellungsZug: (_gs: unknown, _team: string, playerId: string, disziplinId: string) =>
    zug.werte[`${playerId}|${disziplinId}`] ?? 0,
}));

// Der Trainingslast-Plan braucht einen vollen Spielstand; hier geht es nur um Form und Moral.
vi.mock("@/lib/ai/ai-player-training-load-service", async (original) => ({
  ...(await original<typeof import("@/lib/ai/ai-player-training-load-service")>()),
  playerNeedsLineupRestFromTrainingLoad: () => false,
}));

import { buildAiLegacyLineupSuggestion } from "@/lib/ai/ai-legacy-lineup-engine";
import { KI_STIMMUNG, kiStimmungsKonsequenz, kiStimmungsWert } from "@/lib/ai/ki-stimmung";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { buildFormMoralMultipliers } from "@/lib/morale/form-moral-modifikator";

function createContext(): LegacyLineupLoadedContext {
  return {
    saveId: "save-1",
    seasonId: "season-1",
    matchdayId: "matchday-1",
    teamId: "A-A",
    entries: [],
    disciplinePlayerCounts: {
      tdm: 2,
      "mini-dm": 2,
    },
    disciplineSidePlayerCounts: {
      "tdm::d1": 2,
      "mini-dm::d2": 2,
    },
    activePlayers: [
      { id: "a1", saveId: "save-1", seasonId: "season-1", teamId: "A-A", playerId: "p1", upkeep: 10 },
      { id: "a2", saveId: "save-1", seasonId: "season-1", teamId: "A-A", playerId: "p2", upkeep: 10 },
      { id: "a3", saveId: "save-1", seasonId: "season-1", teamId: "A-A", playerId: "p3", upkeep: 10 },
      { id: "a4", saveId: "save-1", seasonId: "season-1", teamId: "A-A", playerId: "p4", upkeep: 10 },
      { id: "a5", saveId: "save-1", seasonId: "season-1", teamId: "A-A", playerId: "p5", upkeep: 10 },
    ],
    disciplineScores: [
      { playerId: "p1", disciplineId: "tdm", score: 90 },
      { playerId: "p2", disciplineId: "tdm", score: 88 },
      { playerId: "p3", disciplineId: "tdm", score: 40 },
      { playerId: "p4", disciplineId: "tdm", score: 30 },
      { playerId: "p5", disciplineId: "tdm", score: 20 },
      { playerId: "p1", disciplineId: "mini-dm", score: 60 },
      { playerId: "p2", disciplineId: "mini-dm", score: 65 },
      { playerId: "p3", disciplineId: "mini-dm", score: 89 },
      { playerId: "p4", disciplineId: "mini-dm", score: 87 },
      { playerId: "p5", disciplineId: "mini-dm", score: 10 },
    ],
    save: {
      id: "save-1",
      name: "Save 1",
      status: "active",
    },
    season: {
      id: "season-1",
      saveId: "save-1",
      name: "Season 1",
      year: 1,
      currentMatchday: 1,
      status: "active",
    },
    matchday: {
      id: "matchday-1",
      seasonId: "season-1",
      index: 1,
      label: "Spieltag 1",
      status: "planning",
    },
    team: {
      id: "A-A",
      shortCode: "A-A",
      name: "Armageddon Aftermath",
    },
    teamSeasonState: {
      id: "tss-1",
      saveId: "save-1",
      seasonId: "season-1",
      teamId: "A-A",
      cash: 500,
      budget: 1000,
      rosterLimit: 6,
      playerOpt: 5,
    },
    teamIdentity: {
      pow: 80,
      spe: 60,
      men: 50,
      soc: 40,
    },
    teamStrategyProfile: {
      teamId: "A-A",
      strategySummary: "Fallout-/Endzeit-Kader. Isoliert, skeptisch und ablehnend gegen fremde Vibes.",
      buyStyle: "Kauft nur harte Ueberlebensprofile mit Endzeit-Fit und mentaler Zaehigkeit.",
      sellStyle: "Verkauft offene Fehlfits ohne Shelter-Mentalitaet schnell.",
      contractStyle: "Kurze Probephasen, lange Deals nur fuer echte Survivors.",
      rosterStyle: "Zaeher Kern mit Misstrauen gegen Fremdkoerper.",
      preferredArchetypes: ["survivor"],
      avoidedArchetypes: ["soft celebrity"],
      preferredRaces: [],
      avoidedRaces: [],
      preferredClasses: [],
      avoidedClasses: [],
      hardNoGos: ["fragile diva"],
      notes: null,
      bias: {
        cashPriority: 6,
        valuePriority: 6,
        starPriority: 4,
        riskTolerance: 6,
        wageSensitivity: 7,
        sellForProfitAggression: 5,
        shortContractPreference: 7,
        longContractPreference: 3,
        loyaltyBias: 4,
        harmonyStrictness: 6,
        rosterDepthPreference: 7,
        eliteSmallRosterPreference: 4,
      },
    },
    rosterPlayers: [
      { id: "p1", name: "Player 1", coreStats: { pow: 80, spe: 20, men: 20, soc: 20 } },
      { id: "p2", name: "Player 2", coreStats: { pow: 75, spe: 30, men: 25, soc: 25 } },
      { id: "p3", name: "Player 3", coreStats: { pow: 20, spe: 70, men: 80, soc: 30 } },
      { id: "p4", name: "Player 4", coreStats: { pow: 15, spe: 75, men: 75, soc: 25 } },
      { id: "p5", name: "Player 5", coreStats: { pow: 10, spe: 10, men: 10, soc: 10 } },
    ],
    disciplines: [
      { id: "tdm", name: "TDM", category: "power" },
      { id: "mini-dm", name: "Mini DM", category: "power" },
    ],
    disciplineWeights: [
      { disciplineId: "tdm", attributeKey: "power", weightPct: 28 },
      { disciplineId: "tdm", attributeKey: "health", weightPct: 20 },
      { disciplineId: "tdm", attributeKey: "determination", weightPct: 6 },
      { disciplineId: "tdm", attributeKey: "spirit", weightPct: 12 },
      { disciplineId: "mini-dm", attributeKey: "torment", weightPct: 24 },
      { disciplineId: "mini-dm", attributeKey: "health", weightPct: 20 },
      { disciplineId: "mini-dm", attributeKey: "power", weightPct: 16 },
      { disciplineId: "mini-dm", attributeKey: "stamina", weightPct: 16 },
    ],
    seasonDisciplineConfigs: [
      { disciplineId: "tdm", originalOrder: 1, displayOrder: 1, playerCount: 2, mutator1: null, mutator2: null },
      { disciplineId: "mini-dm", originalOrder: 2, displayOrder: 2, playerCount: 2, mutator1: null, mutator2: null },
    ],
    teamStatus: {
      lineupFilledCount: 0,
      totalLineupSides: 20,
      captainUsedCount: 0,
      captainSlots: 3,
      displayLabel: "A-A · Lineup 0/20 · Captain 0/3",
    },
    captainRule: {
      seasonCaptainSlots: 3,
      perDisciplineSideMaxCaptains: 1,
      sourceStatus: "mapped_with_transform",
    },
    existingDraft: null,
    contextMeta: {
      saveId: "save-1",
      seasonId: "season-1",
      matchdayId: "matchday-1",
      teamId: "A-A",
      d1DisciplineId: "tdm",
      d2DisciplineId: "mini-dm",
    },
  };
}

function stand(teile: string[] | null, laune: Record<string, [number, number]>): GameState {
  const ids = ["p1", "p2", "p3", "p4", "p5"];
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["matchday-1"] },
    matchdayState: { matchdayId: "matchday-1" },
    teams: [{ id: "A-A", shortCode: "A-A", name: "A-A" }],
    disciplines: [],
    rosters: ids.map((id) => ({ id: `r-${id}`, teamId: "A-A", playerId: id, fatigue: 0 })),
    players: ids.map((id) => ({ id, name: id, fatigue: 0 })),
    playerFormState: ids.map((id) => ({ playerId: id, form: laune[id]?.[0] ?? 50, lastSeasonId: "season-1", verlauf: [] })),
    playerMoraleState: ids.map((id) => ({ playerId: id, teamId: "A-A", morale: laune[id]?.[1] ?? 60 })),
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      menschenRegel: teile ? { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile } : null,
    },
  } as unknown as GameState;
}

/** p1 (tdm 90) und p2 (88) sind die Stammkräfte; p5 ist mit 82 erster Ersatz. */
function kontext(gameState: GameState | undefined): LegacyLineupLoadedContext {
  const context = createContext();
  context.disciplineScores = context.disciplineScores.map((score) =>
    score.playerId === "p5" && score.disciplineId === "tdm" ? { ...score, score: 82 } : score,
  );
  return { ...context, gameState };
}

const tdm = (context: LegacyLineupLoadedContext) =>
  buildAiLegacyLineupSuggestion(context)
    .entries.filter((entry) => entry.disciplineSide === "d1")
    .map((entry) => entry.playerId)
    .sort();

const SCHLECHT: Record<string, [number, number]> = { p2: [10, 10], p5: [90, 100] };

afterEach(() => {
  zug.werte = {};
});

describe("KI und Form/Moral", () => {
  it("ohne den Teil wählt die KI wie bisher", () => {
    expect(kiStimmungsWert(stand(null, SCHLECHT), "A-A")).toBeNull();
    expect(tdm(kontext(stand(null, SCHLECHT)))).toEqual(tdm(kontext(undefined)));
    expect(tdm(kontext(stand(["form"], SCHLECHT)))).toEqual(tdm(kontext(undefined)));
  });

  it("mit dem Teil sitzt der schlecht gelaunte Stammspieler hinter dem gut aufgelegten", () => {
    const ohne = buildAiLegacyLineupSuggestion(kontext(stand(null, SCHLECHT)));
    const mit = buildAiLegacyLineupSuggestion(kontext(stand(["staerke"], SCHLECHT)));
    expect(ohne.entries.filter((e) => e.disciplineSide === "d1").map((e) => e.playerId)).toContain("p2");
    expect(mit.entries.filter((e) => e.disciplineSide === "d1").map((e) => e.playerId)).not.toContain("p2");
    expect(mit.debugReasoning.join("\n")).toContain("formMoral=");
  });

  it("nimmt die gebuchte Zahl, anteilig nach Sportchef", () => {
    const gs = stand(["staerke"], SCHLECHT);
    const faktor = buildFormMoralMultipliers(gs, "A-A").get("p5")!.multiplier;
    const konsequenz = kiStimmungsKonsequenz(gs, "A-A");
    expect(konsequenz).toBeGreaterThanOrEqual(KI_STIMMUNG.min);
    expect(konsequenz).toBeLessThanOrEqual(KI_STIMMUNG.max);
    expect(kiStimmungsWert(gs, "A-A")!("p5", 80)).toBeCloseTo(80 + konsequenz * (Math.round(80 * faktor * 100) / 100 - 80), 6);
  });

  it("ein Versprechen wird durch Form und Moral nicht schwerer zu halten", () => {
    zug.werte = { "p2|tdm": 10 };
    expect(tdm(kontext(stand(null, SCHLECHT)))).toContain("p2");
    expect(tdm(kontext(stand(["staerke"], SCHLECHT)))).toContain("p2");
  });

  it("eine versprochene Pause bleibt eine Pause, auch bei bester Laune", () => {
    zug.werte = { "p1|tdm": -40, "p1|mini-dm": -40 };
    const gs = stand(["staerke"], { p1: [100, 100] });
    expect(tdm(kontext(gs))).not.toContain("p1");
  });
});
