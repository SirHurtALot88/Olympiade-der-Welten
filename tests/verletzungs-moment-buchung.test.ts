/**
 * VERLETZUNG ALS MOMENT: Vorschau/Arena und Buchung sehen denselben Wurf (`ermittleArenaVerletzungsstand` und `applyFatigueAndInjuryAfterMatchday`), und was die Arena
 * erlebt hat (Verursacher, Art) steht am Ereignis und in der Spielerakte. Ohne Stempel bleibt der Stand ohne Momente.
 */
import { describe, expect, it } from "vitest";
import type { GameState, LineupDraft, Player, RosterEntry, SeasonDisciplineScheduleEntry, Team } from "@/lib/data/olyDataTypes";
import { applyFatigueAndInjuryAfterMatchday, ermittleArenaVerletzungsstand, getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { arenaVorfaelleAusProtokoll, planFuerSpieler, planeVerletzungsMoment } from "@/lib/verletzung/verletzungs-moment";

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
      ...(stempel
        ? {
            verletzungsFolgen: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
            verletzungsMoment: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
          }
        : {}),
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

function mitAufstellung(gameState: GameState, matchdayId: string): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, lineupDrafts: aufstellung(gameState, matchdayId, "save-moment") } };
}

const apply = (gameState: GameState, matchdayId: string, arenaVorfaelle?: Parameters<typeof applyFatigueAndInjuryAfterMatchday>[0]["arenaVorfaelle"]) =>
  applyFatigueAndInjuryAfterMatchday({ gameState, saveId: "save-moment", seasonId: "season-1", matchdayId, matchdayResultId: `result-${matchdayId}`, timestamp: "2026-01-01T00:00:00.000Z", arenaVorfaelle });

const stand = (gameState: GameState, matchdayId: string) => ermittleArenaVerletzungsstand({ gameState, saveId: "save-moment", seasonId: "season-1", matchdayId });

describe("Verletzung als Moment: Plan und Buchung", () => {
  it("jeder Zeitfahr-Moment der Vorschau wird genau so gebucht (Name, Schwere, Zeitpunkt)", () => {
    let gameState = liga("neu");
    let geprueft = 0;
    for (let i = 1; i <= SPIELTAGE; i += 1) {
      const matchdayId = `md-${i}`;
      gameState = mitAufstellung(gameState, matchdayId);
      const vorher = stand(gameState, matchdayId);
      const ergebnis = apply(gameState, matchdayId);
      const gebucht = new Map(
        ergebnis.injuryEvents.filter((e) => e.result === "injured" && e.disziplinId === "time-trial" && e.moment != null).map((e) => [`${e.teamId}::${e.playerId}`, e] as const),
      );
      const geplant = [...(vorher.momente ?? [])].filter(([, plan]) => plan["time-trial"]);
      expect(geplant.map(([key]) => key).sort()).toEqual([...gebucht.keys()].sort());
      for (const [key, plan] of geplant) {
        const e = gebucht.get(key)!;
        expect({ name: plan["time-trial"]!.name, schwere: plan["time-trial"]!.schwere, ab: plan["time-trial"]!.ab }).toEqual({ name: e.diagnose, schwere: e.schwere, ab: e.moment });
        geprueft += 1;
      }
      gameState = ergebnis.gameState;
      // Nach der Buchung nennt der Stand dieselben Momente (gebuchte Wahrheit)
      const nachher = stand(gameState, matchdayId).momente ?? new Map();
      for (const [key, plan] of geplant) expect(nachher.get(key)?.["time-trial"]).toMatchObject({ name: plan["time-trial"]!.name, ab: plan["time-trial"]!.ab });
    }
    expect(geprueft).toBeGreaterThan(5);
  });

  it("Verursacher und Art aus der Arena stehen am Ereignis und in der Spielerakte", () => {
    let gameState = liga("neu");
    for (let i = 1; i <= SPIELTAGE; i += 1) {
      const matchdayId = `md-${i}`;
      gameState = mitAufstellung(gameState, matchdayId);
      const treffer = [...(stand(gameState, matchdayId).momente ?? [])].find(([, plan]) => plan["time-trial"]);
      if (!treffer) {
        gameState = apply(gameState, matchdayId).gameState;
        continue;
      }
      const playerId = treffer[0].split("::")[1]!;
      const verursacher = gameState.players.find((p) => p.id !== playerId)!;
      const ergebnis = apply(gameState, matchdayId, [{ disciplineId: "time-trial", verletzungen: [{ playerId, verursacherId: verursacher.id, art: "rausschub" }] }]);
      const ereignis = ergebnis.injuryEvents.find((e) => e.playerId === playerId && e.result === "injured")!;
      expect(ereignis).toMatchObject({ disziplinId: "time-trial", vorfallArt: "rausschub", verursacherId: verursacher.id, verursacherName: verursacher.name });
      expect(ergebnis.gameState.players.find((p) => p.id === playerId)!.injuryHistory!.at(-1)).toMatchObject({ disziplinId: "time-trial", verursacherName: verursacher.name });
      return;
    }
    throw new Error("Kein Zeitfahr-Moment in zehn Spieltagen.");
  });

  it("ohne Stempel keine Momente", () => {
    const gameState = mitAufstellung(liga(null), "md-1");
    expect(stand(gameState, "md-1").momente?.size ?? 0).toBe(0);
  });
});

describe("Verletzung als Moment: Plan", () => {
  const einsatz = { schwere: "schwer" as const, diagnose: "Kreuzbandriss", moment: 0.4, disziplinId: "tdm" };

  it("nur angeschlossene Disziplinen; schwer heisst raus, die zweite Disziplin startet angeschlagen", () => {
    expect(planeVerletzungsMoment({ einsatz: { ...einsatz, disziplinId: "basketball" }, ausdauer: null })).toBeNull();
    const wurf = planeVerletzungsMoment({ einsatz, ausdauer: null })!;
    expect(wurf).toMatchObject({ disziplinId: "tdm", ab: 0.4, faktor: 0, name: "Kreuzbandriss" });
    const plan = planFuerSpieler(wurf, ["d1", "d2"], (s) => (s === "d1" ? "tdm" : "time-trial"));
    expect(plan.tdm!.ab).toBe(0.4);
    expect(plan["time-trial"]).toMatchObject({ ab: 0, faktor: 0 });
  });

  it("Protokoll mit Namen wird zu IDs; ohne eindeutigen Namen faellt die Zeile weg", () => {
    const ids: Record<string, string> = { Anna: "a", Ben: "b" };
    expect(arenaVorfaelleAusProtokoll([{ n: "Anna", von: "Ben", art: "treffer" }, { n: "Niemand", von: null, art: "sturz" }], (n) => ids[n] ?? null)).toEqual([
      { playerId: "a", verursacherId: "b", art: "treffer" },
    ]);
  });
});

describe("weiterspielbare Diagnose", () => {
  it("wer weitermacht, hat keinen Kollaps; wer ausscheidet, behält den Namen", () => {
    const ausdauer = { disziplinId: "time-trial", diagnose: "Kreislaufkollaps", moment: 0.7 };
    expect(planeVerletzungsMoment({ einsatz: null, ausdauer })?.name).toBe("Dehydrierung");
    const einsatz = { schwere: "schwer" as const, diagnose: "Gehirnerschütterung", moment: 0.4, disziplinId: "tdm" };
    expect(planeVerletzungsMoment({ einsatz, ausdauer: null })?.name).toBe("Gehirnerschütterung");
    expect(planeVerletzungsMoment({ einsatz: { ...einsatz, schwere: "mittel" }, ausdauer: null })?.name).toBe("Prellung am Schläfenbein");
  });
});
