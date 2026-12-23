/**
 * VERLETZUNGS_FOLGEN V1: die Einsatzverletzung in der Buchung (`applyFatigueAndInjuryAfterMatchday`).
 * Ohne Stempel `neu` bleibt alles wie vorher (keine neuen Felder, Dauer 1); mit Stempel kommen Schwere, Dauer, Art und Moment ans Ereignis, und die Sperre folgt der Dauer.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState, LineupDraft, Player, RosterEntry, SeasonDisciplineScheduleEntry, Team } from "@/lib/data/olyDataTypes";
import { applyFatigueAndInjuryAfterMatchday, getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { SCHWERE } from "@/lib/verletzung/verletzungs-tabelle";

const TEAMS = 24;
const SPIELER_JE_TEAM = 12;
const SPIELTAGE = 10;
const ENV = ["OLY_VERLETZUNG_FOLGEN", "NEXT_PUBLIC_OLY_VERLETZUNG_FOLGEN"] as const;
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

function liga(stempel: "neu" | null, gesundheit = 50): GameState {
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
      ...(stempel ? { verletzungsFolgen: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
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

function spieleSaison(saveId: string, stempel: "neu" | null, gesundheit = 50) {
  let gameState = liga(stempel, gesundheit);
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

describe("Verletzungsfolgen V1: Buchung", () => {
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

  it("ohne Stempel: nur die Ausdauerverletzung, ein Spieltag Ausfall, keine neuen Felder", () => {
    const { ereignisse } = spieleSaison("alt-save", null);
    expect(ereignisse.length).toBeGreaterThan(0);
    for (const e of ereignisse) {
      expect(e.ursache).toBeUndefined();
      expect(e.schwere).toBeUndefined();
      expect(e.art).toBeUndefined();
      expect(e.moment).toBeUndefined();
      expect(e.unavailableForMatchdays ?? 1).toBe(1);
    }
  });

  it("mit Stempel: Einsatzverletzungen mit Schwere, Dauer, Art, Disziplin und Moment; die Sperre folgt der Dauer", () => {
    const { gameState, ereignisse } = spieleSaison("neu-save", "neu");
    const einsatz = ereignisse.filter((e) => e.ursache === "einsatz");
    expect(einsatz.length).toBeGreaterThan(10);
    const ids = gameState.season.matchdayIds;
    for (const e of einsatz) {
      expect(e.schwere).toBeDefined();
      expect(["football", "time-trial"]).toContain(e.disziplinId);
      expect(e.art).toBeTruthy();
      expect(e.moment).toBeGreaterThanOrEqual(0.1);
      expect(e.moment).toBeLessThanOrEqual(0.95);
      const zeile = SCHWERE[e.schwere as keyof typeof SCHWERE];
      expect(e.unavailableForMatchdays).toBeGreaterThanOrEqual(zeile.dauerMin);
      expect(e.unavailableForMatchdays).toBeLessThanOrEqual(zeile.dauerMax);
      // Das Ende der Sperre liegt Dauer Spieltage nach dem Spieltag der Verletzung, am Saisonende abgeschnitten.
      const index = ids.indexOf(e.matchdayId);
      const soll = index + (e.unavailableForMatchdays ?? 1);
      if (index === ids.length - 1) {
        expect(e.unavailableUntil ?? null).toBeNull();
      } else if (soll <= ids.length - 1) {
        expect(e.unavailableUntil).toBe(ids[soll]);
        expect(e.ueberhangSpieltage).toBeUndefined();
      } else {
        expect(e.unavailableUntil).toBe(ids[ids.length - 1]);
        expect(e.ueberhangSpieltage).toBe(soll - (ids.length - 1));
      }
    }
    // Es gibt auch laengere Ausfaelle als den einen Spieltag.
    expect(einsatz.some((e) => (e.unavailableForMatchdays ?? 1) > 1)).toBe(true);
    // Ausdauerverletzungen daneben tragen Moment und Ursache, bleiben aber bei einem Spieltag.
    for (const e of ereignisse.filter((x) => x.ursache === "ausdauer")) {
      expect(e.schwere).toBe("leicht");
      expect(e.unavailableForMatchdays).toBe(1);
      expect(e.moment).toBeGreaterThanOrEqual(0.2);
    }
  });

  it("der Verletzte ist genau die Dauer lang gesperrt, danach einsatzfaehig", () => {
    const { gameState, zustaende, ereignisse } = spieleSaison("sperre-save", "neu");
    const ids = gameState.season.matchdayIds;
    const lang = ereignisse.find((e) => e.ursache === "einsatz" && (e.unavailableForMatchdays ?? 1) >= 3 && ids.indexOf(e.matchdayId) + (e.unavailableForMatchdays ?? 1) + 1 < ids.length);
    expect(lang).toBeDefined();
    if (!lang) return;
    const index = ids.indexOf(lang.matchdayId);
    const dauer = lang.unavailableForMatchdays ?? 1;
    // Der Zustand direkt nach dem Spieltag der Verletzung: danach stellt die Buchung den Status Spieltag fuer Spieltag weiter.
    const mitSperre = (matchdayId: string) => getPlayerAvailabilityView(zustaende[lang.matchdayId], lang.playerId, lang.teamId, matchdayId);
    for (let schritt = 1; schritt <= dauer; schritt += 1) {
      expect(mitSperre(ids[index + schritt]).isUnavailable, `Spieltag +${schritt}`).toBe(true);
    }
    expect(mitSperre(ids[index + dauer + 1]).isUnavailable).toBe(false);
  });

  it("gleiche Saat, gleiche Saison (Wiederholung ergibt exakt dieselben Ereignisse)", () => {
    const a = spieleSaison("replay-save", "neu").ereignisse;
    const b = spieleSaison("replay-save", "neu").ereignisse;
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it("Replay desselben Spieltags (forceReplace) erzeugt dieselben Ereignisse", () => {
    let gameState = liga("neu");
    const saveId = "forcereplace-save";
    for (let i = 1; i <= 4; i += 1) {
      const matchdayId = `md-${i}`;
      gameState = { ...gameState, seasonState: { ...gameState.seasonState, lineupDrafts: aufstellung(gameState, matchdayId, saveId) } };
      const erst = applyFatigueAndInjuryAfterMatchday({ gameState, saveId, seasonId: "season-1", matchdayId, matchdayResultId: `r-${i}`, timestamp: "t" });
      const nochmal = applyFatigueAndInjuryAfterMatchday({ gameState: erst.gameState, saveId, seasonId: "season-1", matchdayId, matchdayResultId: `r-${i}`, timestamp: "t", isMatchdayReplay: true });
      expect(JSON.stringify(nochmal.injuryEvents)).toEqual(JSON.stringify(erst.injuryEvents));
      gameState = erst.gameState;
    }
  });

  it("Rueckweg OLY_VERLETZUNG_FOLGEN=alt-sofort: Notbremse wirkt sofort, auch bei gestempeltem neu", () => {
    process.env.OLY_VERLETZUNG_FOLGEN = "alt-sofort";
    const { ereignisse } = spieleSaison("notbremse-save", "neu");
    expect(ereignisse.some((e) => e.ursache === "einsatz")).toBe(false);
    expect(ereignisse.every((e) => (e.unavailableForMatchdays ?? 1) === 1)).toBe(true);
  });

  it("schwache Gesundheit verlaengert die Ausfaelle (mehr Spieltage Ausfall insgesamt als bei starker)", () => {
    const summe = (health: number) => spieleSaison("gesundheit-save", "neu", health).ereignisse.filter((e) => e.ursache === "einsatz").reduce((s, e) => s + (e.unavailableForMatchdays ?? 1), 0);
    expect(summe(15)).toBeGreaterThan(summe(85));
  });
});
