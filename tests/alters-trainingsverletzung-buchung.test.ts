/**
 * Trainingsverletzung im Alter in der Buchung: trifft auch die Bank, nur mit Stempel `altersRisiko`, und eine wiederholte Buchung ergibt dasselbe.
 */
import { describe, expect, it } from "vitest";
import type { GameState, LineupDraft, Player, RosterEntry, SeasonDisciplineScheduleEntry, Team } from "@/lib/data/olyDataTypes";
import { applyFatigueAndInjuryAfterMatchday, getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";

const TEAMS = 24;
const SPIELER_JE_TEAM = 12;
const SPIELTAGE = 10;

function spieler(id: string, health: number): Player {
  return {
    id,
    name: id,
    rating: 60,
    marketValue: 20,
    className: "Hero",
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 60, spe: 60, men: 60, soc: 60 },
    fatigue: 0,
    form: 50,
    potential: 50,
    attributeSheetStats: { health },
  } as unknown as Player;
}

function plan(): SeasonDisciplineScheduleEntry[] {
  // Jeder Spieltag: D1 Football (hohe Gefahr), D2 Zeitfahren (mittlere Gefahr).
  return Array.from({ length: SPIELTAGE }, (_, i) => ({
    seasonId: "season-1",
    matchdayId: `md-${i + 1}`,
    matchdayIndex: i + 1,
    matchdayLabel: `Spieltag ${i + 1}`,
    discipline1: { disciplineId: "football", displayName: "Football", order: 1, playerCount: 6, category: "team", legacyScorePlayerCount: 6 },
    discipline2: { disciplineId: "time-trial", displayName: "Zeitfahren", order: 2, playerCount: 6, category: "bahn", legacyScorePlayerCount: 6 },
    sourceStatus: "discipline_schedule_rule",
    sourceNote: null,
  })) as unknown as SeasonDisciplineScheduleEntry[];
}

type Aufbau = { folgen: boolean; reha: boolean; rehaStufe: number };

function liga(aufbau: Aufbau, gesundheit = 50): GameState {
  const teams: Team[] = [];
  const players: Player[] = [];
  const rosters: RosterEntry[] = [];
  for (let t = 0; t < TEAMS; t += 1) {
    const teamId = `T-${t}`;
    teams.push({ teamId, shortCode: teamId, name: teamId, budget: 50, cash: 50, identityId: `I-${t}`, humanControlled: false, rosterLimit: 20, rosterMinTarget: 4, rosterOptTarget: 10 } as unknown as Team);
    for (let p = 0; p < SPIELER_JE_TEAM; p += 1) {
      const playerId = `p-${t}-${p}`;
      players.push(spieler(playerId, gesundheit));
      rosters.push({ id: `r-${t}-${p}`, teamId, playerId, contractLength: 2, salary: 5, upkeep: 5, joinedSeasonId: "season-1" } as unknown as RosterEntry);
    }
  }
  return {
    gamePhase: "matchday",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", year: 1, currentMatchday: 1, matchdayIds: Array.from({ length: SPIELTAGE }, (_, i) => `md-${i + 1}`) },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      disciplineSchedule: plan(),
      lineupDrafts: [],
      injuryEvents: [],
      playerAvailabilityState: [],
      ...(aufbau.folgen ? { verletzungsFolgen: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
      ...(aufbau.reha ? { rehaVerletzung: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
      // Jedes Team hat dasselbe Reha-Zentrum (Stufe 0 = nicht gebaut).
      teamFacilities: Object.fromEntries(teams.map((t) => [t.teamId, { facilities: aufbau.rehaStufe > 0 ? { recovery_center: { level: aufbau.rehaStufe, enabled: true, conditionPct: 100 } } : {} }])),
    },
    matchdayState: { matchdayId: "md-1", status: "resolved", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams,
    teamIdentities: [],
    players,
    disciplines: [],
    rosters,
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerMoraleState: [],
    logs: [],
  } as unknown as GameState;
}

/** Alle verfuegbaren Spieler jedes Teams laufen, die ersten sechs in D1, die uebrigen in D2 (Hoechstzahl 6 je Seite). */
function aufstellung(gameState: GameState, matchdayId: string, saveId: string): LineupDraft[] {
  return gameState.teams.map((team) => {
    const frei = gameState.rosters
      .filter((r) => r.teamId === team.teamId)
      .map((r) => r.playerId)
      .filter((playerId) => !getPlayerAvailabilityView(gameState, playerId, team.teamId, matchdayId).isUnavailable);
    const d1 = frei.slice(0, 6);
    const d2 = frei.slice(6, 12);
    return {
      lineupId: `lineup-${team.teamId}-${matchdayId}`,
      saveId,
      seasonId: "season-1",
      matchdayId,
      teamId: team.teamId,
      status: "submitted",
      entries: [
        ...d1.map((playerId, slotIndex) => ({ disciplineId: "football", disciplineSide: "d1" as const, slotIndex, playerId, activePlayerId: playerId })),
        ...d2.map((playerId, slotIndex) => ({ disciplineId: "time-trial", disciplineSide: "d2" as const, slotIndex, playerId, activePlayerId: playerId })),
      ],
      modifiers: { d1: { intensity: "normal" }, d2: { intensity: "normal" } },
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    } as LineupDraft;
  });
}

function alte(risiko: boolean): GameState {
  const basis = liga({ folgen: true, reha: false, rehaStufe: 0 });
  const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  return {
    ...basis,
    players: basis.players.map((p) => ({ ...p, trainingMode: "hart" })),
    playerLifecycle: basis.players.map((p) => ({ playerId: p.id, alterBasis: 38, basisSaison: 1, abbauStart: 33, abbauTempo: 1, karriereEnde: 45, verlauf: "regel" })),
    seasonState: { ...basis.seasonState, alterRegel: stempel, altersRisiko: risiko ? stempel : { ...stempel, wechsel: [{ ab: null, format: "alt" }] } },
  } as unknown as GameState;
}

function buche(gameState: GameState, matchdayId: string, replay = false) {
  return applyFatigueAndInjuryAfterMatchday({ gameState, saveId: "s", seasonId: "season-1", matchdayId, matchdayResultId: `r-${matchdayId}`, timestamp: "2026-01-01T00:00:00.000Z", isMatchdayReplay: replay });
}

describe("Trainingsverletzung in der Buchung", () => {
  it("trifft die Bank und bleibt bei Wiederholung gleich", () => {
    const erste = buche(alte(true), "md-1");
    const faelle = erste.injuryEvents.filter((e) => e.ursache === "training");
    // 288 Spieler, 2,2 % je Spieltag
    expect(faelle.length).toBeGreaterThan(0);
    expect(faelle.length).toBeLessThan(20);
    expect(faelle.every((e) => e.result === "injured" && e.schwere !== "schwer" && e.ohneAbzug)).toBe(true);
    const zweite = buche(erste.gameState, "md-1", true);
    expect(zweite.injuryEvents).toEqual(erste.injuryEvents);
  });

  it("mit Rueckweg nichts", () => {
    expect(buche(alte(false), "md-1").injuryEvents.filter((e) => e.ursache === "training")).toEqual([]);
  });
});
