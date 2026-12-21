/**
 * REHA_VERLETZUNG in der Buchung (`applyFatigueAndInjuryAfterMatchday`): Reha-Stufe 5 senkt Zahl und Dauer der Einsatzverletzungen eines Teams relativ.
 * Ohne Stempel `rehaVerletzung` (oder ohne `verletzungsFolgen`) bleibt ein gebautes Reha-Zentrum ohne Wirkung auf Verletzungen (alte Spielstaende, Rueckweg, Notbremse).
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState, LineupDraft, Player, RosterEntry, SeasonDisciplineScheduleEntry, Team } from "@/lib/data/olyDataTypes";
import { applyFatigueAndInjuryAfterMatchday, getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { SCHWERE } from "@/lib/verletzung/verletzungs-tabelle";

const TEAMS = 24;
const SPIELER_JE_TEAM = 12;
const SPIELTAGE = 10;
const ENV = ["OLY_VERLETZUNG_FOLGEN", "NEXT_PUBLIC_OLY_VERLETZUNG_FOLGEN", "OLY_REHA_VERLETZUNG", "NEXT_PUBLIC_OLY_REHA_VERLETZUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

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

function spieleSaison(saveId: string, aufbau: Aufbau, gesundheit = 50) {
  let gameState = liga(aufbau, gesundheit);
  const ereignisse = [] as ReturnType<typeof applyFatigueAndInjuryAfterMatchday>["injuryEvents"];
  const zustaende: Record<string, GameState> = {};
  for (let i = 1; i <= SPIELTAGE; i += 1) {
    const matchdayId = `md-${i}`;
    gameState = { ...gameState, seasonState: { ...gameState.seasonState, lineupDrafts: aufstellung(gameState, matchdayId, saveId) } };
    const ergebnis = applyFatigueAndInjuryAfterMatchday({ gameState, saveId, seasonId: "season-1", matchdayId, matchdayResultId: `result-${matchdayId}`, timestamp: "2026-01-01T00:00:00.000Z" });
    gameState = ergebnis.gameState;
    ereignisse.push(...ergebnis.injuryEvents);
    zustaende[matchdayId] = gameState;
  }
  return { gameState, zustaende, ereignisse: ereignisse.filter((e) => e.result === "injured") };
}


const AUSFALLTAGE = (ereignisse: ReturnType<typeof spieleSaison>["ereignisse"]) =>
  ereignisse.filter((e) => e.ursache === "einsatz").reduce((s, e) => s + (e.unavailableForMatchdays ?? 1), 0);
const ANZAHL = (ereignisse: ReturnType<typeof spieleSaison>["ereignisse"]) => ereignisse.filter((e) => e.ursache === "einsatz").length;

describe("Reha-Verletzung: Buchung", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  const ohneReha = () => spieleSaison("reha-save", { folgen: true, reha: true, rehaStufe: 0 }).ereignisse;
  const stufe5 = () => spieleSaison("reha-save", { folgen: true, reha: true, rehaStufe: 5 }).ereignisse;

  it("Stufe 5 mit Stempel: weniger Einsatzverletzungen und deutlich weniger Ausfalltage als ohne Reha-Zentrum", () => {
    const a = ohneReha();
    const b = stufe5();
    expect(ANZAHL(a)).toBeGreaterThan(30);
    expect(ANZAHL(b)).toBeLessThan(ANZAHL(a));
    expect(ANZAHL(b) / ANZAHL(a)).toBeGreaterThan(0.55);
    expect(ANZAHL(b) / ANZAHL(a)).toBeLessThan(0.85);
    expect(AUSFALLTAGE(b)).toBeLessThan(AUSFALLTAGE(a) * 0.8);
  });

  it("Stufe 1 wirkt schon, aber schwaecher als Stufe 5", () => {
    const eins = spieleSaison("reha-save", { folgen: true, reha: true, rehaStufe: 1 }).ereignisse;
    expect(AUSFALLTAGE(eins)).toBeLessThanOrEqual(AUSFALLTAGE(ohneReha()));
    expect(AUSFALLTAGE(eins)).toBeGreaterThan(AUSFALLTAGE(stufe5()));
  });

  it("Stempel rehaVerletzung = alt (nur Folgen): dasselbe Reha-Zentrum mindert Chance und Dauer nicht; die alte Erholung wirkt weiter", () => {
    const alt = spieleSaison("reha-save", { folgen: true, reha: false, rehaStufe: 5 }).ereignisse;
    const neu = stufe5();
    // Gleiches Gebaeude, gleiche Erholung: nur die Minderung fehlt, also mehr Einsatzverletzungen und mehr Ausfalltage.
    expect(ANZAHL(alt)).toBeGreaterThan(ANZAHL(neu));
    expect(AUSFALLTAGE(alt)).toBeGreaterThan(AUSFALLTAGE(neu));
    // Die alte Erholung bleibt: das Gebaeude gibt weiter +24 (Basis 28 auf 52).
    expect(alt.every((e) => e.normalRecovery === 52)).toBe(true);
    // Jede Dauer liegt voll in der Spanne ihrer Schwere (keine Kuerzung).
    for (const e of alt.filter((x) => x.ursache === "einsatz")) {
      const zeile = SCHWERE[e.schwere as keyof typeof SCHWERE];
      expect(e.unavailableForMatchdays).toBeGreaterThanOrEqual(zeile.dauerMin);
    }
  });

  it("Notbremse OLY_REHA_VERLETZUNG=alt-sofort: bit-gleich zum Stempel alt, Reha mindert nichts mehr", () => {
    const alt = spieleSaison("reha-save", { folgen: true, reha: false, rehaStufe: 5 }).ereignisse;
    process.env.OLY_REHA_VERLETZUNG = "alt-sofort";
    const notbremse = spieleSaison("reha-save", { folgen: true, reha: true, rehaStufe: 5 }).ereignisse;
    expect(JSON.stringify(notbremse)).toBe(JSON.stringify(alt));
  });

  it("ohne verletzungsFolgen gibt es keine Einsatzverletzung, die Reha mindern koennte (keine neuen Felder)", () => {
    const mit = spieleSaison("reha-save", { folgen: false, reha: true, rehaStufe: 5 }).ereignisse;
    expect(mit.some((e) => e.ursache === "einsatz" || e.schwere !== undefined)).toBe(false);
    expect(mit.every((e) => (e.unavailableForMatchdays ?? 1) === 1)).toBe(true);
  });

  it("Wiederholung mit derselben Saat ergibt dieselben Ereignisse (Replay-sicher)", () => {
    expect(JSON.stringify(stufe5())).toBe(JSON.stringify(stufe5()));
  });

  it("der Gebaeude-Zustand skaliert: ein verfallenes Reha-Zentrum mindert weniger als ein frisches", () => {
    const verfallen = (() => {
      let gs = liga({ folgen: true, reha: true, rehaStufe: 5 });
      gs = { ...gs, seasonState: { ...gs.seasonState, teamFacilities: Object.fromEntries(gs.teams.map((t) => [t.teamId, { facilities: { recovery_center: { level: 5, enabled: true, conditionPct: 30 } } }])) } } as GameState;
      return gs;
    })();
    // Zustand 30 % gibt eine kleinere Minderung als 100 %: dieselbe Rechnung wie beim Wurf, ohne die ganze Saison.
    return import("@/lib/facilities/facility-effects").then(({ getRecoveryInjuryReductionPct, getTeamFacilityState }) => {
      const frisch = getRecoveryInjuryReductionPct(getTeamFacilityState(liga({ folgen: true, reha: true, rehaStufe: 5 }), "T-0"));
      const alt = getRecoveryInjuryReductionPct(getTeamFacilityState(verfallen, "T-0"));
      expect(frisch).toBe(30);
      expect(alt).toBeLessThan(frisch);
      expect(alt).toBeGreaterThan(0);
    });
  });
});
