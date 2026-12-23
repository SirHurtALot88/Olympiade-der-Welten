import { describe, expect, it } from "vitest";

import type { GameState, Player, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";
import { baueAttributStaende, baueTeamDisziplinBilanz, mitTeamDisziplinenBeiLigawechsel } from "@/lib/season/statistik-nachlass";

const zwoelf = (wert: number) => Object.fromEntries(playerGeneratorAttributeKeys.map((key) => [key, wert]));

function spieler(id: string, wert: number): Player {
  return {
    id,
    attributeSheetStats: zwoelf(wert),
    seasonTrainingAccumulator: { seasonId: "season-2", startAttribute: zwoelf(wert - 2) },
  } as unknown as Player;
}

function stand(players: Player[], vorher: Partial<SeasonSnapshotRecord>[] = [], wiedergeboren: string[] = []): GameState {
  return {
    season: { id: "season-2", matchdayIds: [] },
    seasonState: { seasonSnapshots: vorher },
    rosters: players.map((p) => ({ playerId: p.id, teamId: "t1" })),
    players,
    playerLifecycle: wiedergeboren.map((playerId) => ({ playerId, leben: 2, fruehere: [{ leben: 1, saison: 1 }] })),
  } as unknown as GameState;
}

const leererSchnappschuss = { seasonId: "season-2", playerPerformances: [] } as unknown as SeasonSnapshotRecord;

describe("baueAttributStaende", () => {
  it("speichert das Ende für alle und den Start nur ohne Stand der Vorsaison", () => {
    const vorher = [{ seasonId: "season-1", attributStaende: { version: 1 as const, ende: { alt: [], neu2: [] } } }];
    const gameState = stand([spieler("alt", 60), spieler("neuzugang", 50), spieler("neu2", 40)], vorher, ["neu2"]);
    const ergebnis = baueAttributStaende(gameState, leererSchnappschuss)!;

    expect(ergebnis.ende.alt).toEqual(new Array(12).fill(60));
    expect(Object.keys(ergebnis.ende).sort()).toEqual(["alt", "neu2", "neuzugang"]);
    expect(Object.keys(ergebnis.start ?? {}).sort()).toEqual(["neu2", "neuzugang"]);
    expect(ergebnis.start?.neuzugang).toEqual(new Array(12).fill(48));
  });

  it("schreibt nichts, wenn die Saison schon weitergezogen ist", () => {
    const gameState = stand([spieler("alt", 60)]);
    expect(baueAttributStaende({ ...gameState, season: { ...gameState.season, id: "season-3" } }, leererSchnappschuss)).toBeUndefined();
  });
});

describe("baueTeamDisziplinBilanz", () => {
  it("zählt je Team und Disziplin wie die Tabelle", () => {
    const zeile = (teamId: string, disciplineId: string, teamPoints: number, resolutionSource = "arena") =>
      ({ matchdayResultId: "m1", teamId, disciplineId, teamPoints, resolutionSource }) as never;
    const gameState = {
      season: { id: "season-2", matchdayIds: [] },
      seasonState: {},
      disciplines: [],
      teams: [],
      rosters: [],
      players: [],
    } as unknown as GameState;
    const bilanz = baueTeamDisziplinBilanz(gameState, [
      zeile("t1", "d1", 3),
      zeile("t1", "d1", 2),
      zeile("t1", "d1", 0),
      zeile("t2", "d1", 1),
      zeile("t2", "d2", 2, "nicht_gewertet"),
    ]);
    expect(bilanz?.t1?.d1?.slice(0, 5)).toEqual([1, 1, 0, 1, 5]);
    expect(bilanz?.t2?.d1?.slice(0, 5)).toEqual([0, 0, 1, 0, 1]);
    expect(bilanz?.t2?.d2).toBeUndefined();
  });
});

describe("mitTeamDisziplinenBeiLigawechsel", () => {
  const leistung = (playerId: string, teamId: string, rankInDiscipline: number) =>
    ({ playerId, teamId, disciplineId: "d1", rankInDiscipline, finalPlayerScore: 10, isMvpCandidate: false }) as never;
  const zeile = (playerId: string, ...teams: string[]) =>
    ({ playerId, teamBreakdown: teams.map((teamId) => ({ teamId, appearances: 1, totalPoints: 2 })) }) as never;
  const ligen = new Map([
    ["a", "liga1"],
    ["b", "liga2"],
    ["c", "liga1"],
  ]);

  it("trennt nur, wenn die Teams in verschiedenen Ligen spielen", () => {
    const [wechsel, gleicheLiga] = mitTeamDisziplinenBeiLigawechsel(
      [zeile("p1", "a", "b"), zeile("p2", "a", "c")],
      [leistung("p1", "a", 1), leistung("p1", "b", 2), leistung("p2", "a", 1), leistung("p2", "c", 1)],
      ligen,
      () => 2,
    );
    expect(wechsel!.teamBreakdown![0]!.disciplineBreakdown).toMatchObject([{ disciplineId: "d1", appearances: 1, totalContribution: 2, laufbahn: { siege: 1 } }]);
    expect(wechsel!.teamBreakdown![1]!.disciplineBreakdown).toMatchObject([{ laufbahn: { siege: 0, silber: 1 } }]);
    expect(gleicheLiga!.teamBreakdown![0]!.disciplineBreakdown).toBeUndefined();
  });
});
