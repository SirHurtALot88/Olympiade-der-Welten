/**
 * AUF-/ABSTIEGS-PLAYOFF (AUF1, 19.12.): Zonen, Auslosung, Duelle, Auf-/Abstieg mit Regel "neu" gegen "alt", Inbox-Meldung.
 */
import { describe, expect, it } from "vitest";

import type { GameState, StandingRecord, Team } from "@/lib/data/olyDataTypes";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { buildAufstiegPlayoffMeldung } from "@/lib/foundation/inbox-aufstieg-playoff";
import { applyLeagueMovementOnce, computeLeagueMovement } from "@/lib/season/league-movement-service";
import {
  berechnePlayoffDuelle,
  losePlayoffDisziplinen,
  playoffPlaetze,
  playoffSiegChance,
  playoffZone,
} from "@/lib/season/aufstieg-playoff";
import { bestimmeZone } from "@/lib/season/saisonstand-modern-logik";
import type { LeagueTier } from "@/lib/season/league-split";

const N = 20;

function bauSpielstand(opts: { regel: "alt" | "neu"; staerke?: (teamId: string) => number }): GameState {
  const teams: Team[] = [];
  const leagueByTeamId: Record<string, LeagueTier> = {};
  const standings: Record<string, StandingRecord> = {};
  const players: unknown[] = [];
  const rosters: unknown[] = [];
  for (const [tier, praefix] of [["liga1", "A"], ["liga2", "B"]] as const) {
    for (let i = 1; i <= N; i++) {
      const teamId = `${praefix}${i}`;
      teams.push({ teamId, shortCode: teamId, name: `Team ${teamId}`, budget: 100, cash: 100 } as Team);
      leagueByTeamId[teamId] = tier;
      standings[teamId] = { points: N - i + 1, rank: i } as StandingRecord;
      const wert = opts.staerke?.(teamId) ?? 60;
      const ratings = Object.fromEntries(DISZIPLINEN_GEORDNET.map((d) => [d, wert]));
      for (let k = 0; k < 6; k++) {
        players.push({ id: `${teamId}-p${k}`, name: `P ${teamId} ${k}`, disciplineRatings: ratings });
        rosters.push({ teamId, playerId: `${teamId}-p${k}` });
      }
    }
  }
  return {
    season: { id: "season-3", name: "Season 3", year: 3, matchdayIds: ["md-1"], currentMatchday: 1 },
    gamePhase: "season_review",
    matchdayState: { matchdayId: "md-1", status: "resolved", pendingTeamIds: [], resolvedFixtureIds: [] },
    scenarioMeta: { gameMode: "battle" },
    teams,
    players,
    rosters,
    disciplines: DISZIPLINEN_GEORDNET.map((id) => ({ id, name: `Disz ${id}` })),
    transferHistory: [],
    seasonState: {
      seasonId: "season-3",
      schedule: [],
      standings,
      leagueByTeamId,
      matchdayResults: [{ seasonId: "season-3", matchdayId: "md-1" }],
      aufstiegPlayoff: { seasonId: "season-3", wechsel: [{ ab: null, format: opts.regel }] },
    },
  } as unknown as GameState;
}

describe("Playoff-Zonen", () => {
  it("20er-Liga: Liga 2 Plaetze 1-2 fest, 3-4 Playoff; Liga 1 Plaetze 17-18 Playoff, 19-20 fest ab", () => {
    expect(playoffPlaetze(20)).toEqual({
      liga1PlayoffVon: 17,
      liga1PlayoffBis: 18,
      liga1AbstiegVon: 19,
      liga2AufstiegBis: 2,
      liga2PlayoffVon: 3,
      liga2PlayoffBis: 4,
    });
    expect(playoffZone("liga2", 2, 20)).toBe("aufstieg");
    expect(playoffZone("liga2", 3, 20)).toBe("playoff");
    expect(playoffZone("liga2", 4, 20)).toBe("playoff");
    expect(playoffZone("liga2", 5, 20)).toBeNull();
    expect(playoffZone("liga1", 16, 20)).toBeNull();
    expect(playoffZone("liga1", 17, 20)).toBe("playoff");
    expect(playoffZone("liga1", 18, 20)).toBe("playoff");
    expect(playoffZone("liga1", 19, 20)).toBe("abstieg");
  });

  it("bestimmeZone: ohne Regel unveraendert, mit Regel die Playoff-Plaetze (Titel bleibt)", () => {
    expect(bestimmeZone("liga2", 3, 20)).toBe("aufstieg");
    expect(bestimmeZone("liga2", 3, 20, true)).toBe("playoff");
    expect(bestimmeZone("liga1", 1, 20, true)).toBe("titel");
    expect(bestimmeZone("liga1", 18, 20, true)).toBe("playoff");
    expect(bestimmeZone("liga1", 18, 20)).toBe("abstieg");
  });
});

describe("Auslosung und Siegchance", () => {
  it("die Auslosung ist je Saison fest, hat keine Doppelten und nimmt echte Disziplinen", () => {
    const a = losePlayoffDisziplinen("season-3", 6);
    expect(losePlayoffDisziplinen("season-3", 6)).toEqual(a);
    expect(new Set(a).size).toBe(6);
    for (const id of a) expect(DISZIPLINEN_GEORDNET as readonly string[]).toContain(id);
    expect(losePlayoffDisziplinen("season-4", 6)).not.toEqual(a);
  });

  it("Siegchance: gleich stark 50 %, staerker mehr, immer zwischen 0 und 1", () => {
    expect(playoffSiegChance(60, 60)).toBeCloseTo(0.5, 5);
    expect(playoffSiegChance(70, 60)).toBeGreaterThan(0.75);
    expect(playoffSiegChance(40, 60)).toBeLessThan(0.1);
  });
});

describe("Duelle", () => {
  it("zwei Duelle mit den richtigen Paarungen, Best of 3, Sieger hat zwei Siege, wiederholbar", () => {
    const gs = bauSpielstand({ regel: "neu" });
    const tabelle = (praefix: string) => Array.from({ length: N }, (_, i) => ({ teamId: `${praefix}${i + 1}`, teamName: `Team ${praefix}${i + 1}`, rank: i + 1 }));
    const duelle = berechnePlayoffDuelle(gs, tabelle("A"), tabelle("B"));
    expect(duelle).toHaveLength(2);
    expect(duelle[0].liga1.rank).toBe(17);
    expect(duelle[0].liga2.rank).toBe(4);
    expect(duelle[1].liga1.rank).toBe(18);
    expect(duelle[1].liga2.rank).toBe(3);
    for (const d of duelle) {
      expect(Math.max(d.siegeLiga1, d.siegeLiga2)).toBe(2);
      expect(d.spiele.length).toBeGreaterThanOrEqual(2);
      expect(d.spiele.length).toBeLessThanOrEqual(3);
      expect(d.siegerTeamId === d.liga1.teamId || d.siegerTeamId === d.liga2.teamId).toBe(true);
    }
    const alleDisziplinen = duelle.flatMap((d) => d.spiele.map((s) => s.disziplinId));
    expect(new Set(alleDisziplinen).size).toBe(alleDisziplinen.length);
    expect(berechnePlayoffDuelle(gs, tabelle("A"), tabelle("B")).map((d) => d.siegerTeamId)).toEqual(duelle.map((d) => d.siegerTeamId));
  });

  it("klar staerkeres Liga-2-Team gewinnt, klar staerkeres Liga-1-Team gewinnt", () => {
    const tabelle = (praefix: string) => Array.from({ length: N }, (_, i) => ({ teamId: `${praefix}${i + 1}`, teamName: `Team ${praefix}${i + 1}`, rank: i + 1 }));
    const b = bauSpielstand({ regel: "neu", staerke: (id) => (id === "B3" || id === "B4" ? 95 : 40) });
    for (const d of berechnePlayoffDuelle(b, tabelle("A"), tabelle("B"))) expect(d.siegerTeamId).toBe(d.liga2.teamId);
    const a = bauSpielstand({ regel: "neu", staerke: (id) => (id === "A17" || id === "A18" ? 95 : 40) });
    for (const d of berechnePlayoffDuelle(a, tabelle("A"), tabelle("B"))) expect(d.siegerTeamId).toBe(d.liga1.teamId);
  });
});

describe("Auf-/Abstieg mit Regel neu", () => {
  it("alt: wie bisher 3 Auf- und 3 Absteiger, kein Playoff", () => {
    const r = computeLeagueMovement(bauSpielstand({ regel: "alt" }));
    expect(r.promoted.map((t) => t.teamId)).toEqual(["B1", "B2", "B3"]);
    expect(r.relegated.map((t) => t.teamId)).toEqual(["A18", "A19", "A20"]);
    expect(r.playoff ?? []).toEqual([]);
  });

  it("neu, Liga-2-Teams klar staerker: 2 fest + beide Sieger steigen auf, 2 fest + beide Verlierer ab", () => {
    const gs = bauSpielstand({ regel: "neu", staerke: (id) => (id === "B3" || id === "B4" ? 95 : 40) });
    const r = computeLeagueMovement(gs);
    expect(r.promoted.map((t) => t.teamId).sort()).toEqual(["B1", "B2", "B3", "B4"]);
    expect(r.relegated.map((t) => t.teamId).sort()).toEqual(["A17", "A18", "A19", "A20"]);
    expect(r.playoff).toHaveLength(2);
    expect(r.leagueByTeamId?.B4).toBe("liga1");
    expect(r.leagueByTeamId?.A17).toBe("liga2");
    expect(Object.values(r.leagueByTeamId ?? {}).filter((t) => t === "liga1")).toHaveLength(N);
  });

  it("neu, Liga-1-Teams klar staerker: nur die 2 festen Teams wechseln, Ligen bleiben je 20", () => {
    const gs = bauSpielstand({ regel: "neu", staerke: (id) => (id === "A17" || id === "A18" ? 95 : 40) });
    const r = computeLeagueMovement(gs);
    expect(r.promoted.map((t) => t.teamId)).toEqual(["B1", "B2"]);
    expect(r.relegated.map((t) => t.teamId)).toEqual(["A19", "A20"]);
    expect(Object.values(r.leagueByTeamId ?? {}).filter((t) => t === "liga1")).toHaveLength(N);
  });

  it("Protokoll im Log, einmal je Saison, und die Inbox-Meldung nennt das Ergebnis fuer die beteiligten Teams", () => {
    const gs = bauSpielstand({ regel: "neu", staerke: (id) => (id === "B3" || id === "B4" ? 95 : 40) });
    const einmal = applyLeagueMovementOnce(gs, { saveId: "save-1", seasonId: "season-3", createdAt: "2026-12-19T00:00:00Z" });
    expect(einmal.applied).toBe(true);
    expect(einmal.logRecord?.playoff).toHaveLength(2);
    const zweimal = applyLeagueMovementOnce(einmal.gameState, { saveId: "save-1", seasonId: "season-3" });
    expect(zweimal.applied).toBe(false);

    const meldung = (teamId: string) =>
      buildAufstiegPlayoffMeldung({ saveId: "save-1", gameState: einmal.gameState, team: einmal.gameState.teams.find((t) => t.teamId === teamId)!, createdAt: "2026-12-19T00:00:00Z" });
    const aufsteiger = meldung("B4");
    expect(aufsteiger).toHaveLength(1);
    expect(aufsteiger[0].title).toContain("Playoff gewonnen");
    expect(aufsteiger[0].description).toContain("Aufstieg");
    expect(meldung("A17")[0].title).toContain("Playoff verloren");
    expect(meldung("B1")[0].title).toBe("Aufstieg in Liga 1");
    expect(meldung("A20")[0].title).toBe("Abstieg in Liga 2");
    expect(meldung("A5")).toEqual([]);
  });

  it("alte Regel: keine Playoff-Meldung", () => {
    const einmal = applyLeagueMovementOnce(bauSpielstand({ regel: "alt" }), { saveId: "save-1", seasonId: "season-3" });
    expect(einmal.logRecord?.playoff).toBeUndefined();
    expect(buildAufstiegPlayoffMeldung({ saveId: "s", gameState: einmal.gameState, team: einmal.gameState.teams[0], createdAt: "x" })).toEqual([]);
  });
});
