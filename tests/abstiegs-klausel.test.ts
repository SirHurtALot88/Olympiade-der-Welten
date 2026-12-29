import { describe, expect, it } from "vitest";

import { abstiegsKlauselSatz, neueUnterschrift, wendeAbstiegsKlauselAn } from "@/lib/contracts/abstiegs-klausel";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";

function vertrag(id: string, teamId: string, extra: Partial<RosterEntry> = {}): RosterEntry {
  return {
    id,
    teamId,
    playerId: id,
    contractLength: 2,
    salary: 12,
    upkeep: 12,
    negotiatedAnnualSalary: 12,
    yearlySalarySchedule: [{ yearIndex: 1, seasonOffset: 0, label: "S1", salary: 12 }],
    joinedSeasonId: "season-1",
    ...extra,
  };
}

function stand(rosters: RosterEntry[], format: "neu" | "alt" = "neu", gamePhase = "season_completed") {
  return {
    season: { id: "season-1", matchdayIds: [] },
    gamePhase,
    rosters,
    seasonState: {
      seasonId: "season-1",
      leagueByTeamId: { a: "liga2", b: "liga1" },
      abstiegsKlausel: { seasonId: "season-1", wechsel: [{ ab: null, format }] },
    },
  } as unknown as GameState;
}

const auf = (gs: GameState, absteiger: string[], aufsteiger: string[] = []) => wendeAbstiegsKlauselAn(gs, { seasonId: "season-1", absteiger, aufsteiger });

describe("abstiegsklausel", () => {
  it("kuerzt beim Abstieg um ein Viertel, nie doppelt, und stellt beim Wiederaufstieg wieder her", () => {
    const runter = auf(stand([vertrag("p1", "a"), vertrag("p2", "b")]), ["a"]);
    expect(runter.rosters[0]).toMatchObject({ salary: 9, upkeep: 9, negotiatedAnnualSalary: 9 });
    expect(runter.rosters[0]!.yearlySalarySchedule![0]!.salary).toBe(9);
    expect(runter.rosters[1]!.salary).toBe(12);
    expect(auf(runter, ["a"]).rosters[0]!.salary).toBe(9);
    const hoch = auf(runter, [], ["a"]);
    expect(hoch.rosters[0]).toMatchObject({ salary: 12, negotiatedAnnualSalary: 12 });
    expect(hoch.rosters[0]!.abstiegsKuerzung).toBeUndefined();
  });

  it("laesst alte Vertraege, nach dem letzten Spieltag unterschriebene und den Rueckweg in Ruhe", () => {
    const gs = stand([vertrag("alt", "a", { ohneAbstiegsKlausel: true }), vertrag("spaet", "a", neueUnterschrift(stand([])))]);
    expect(auf(gs, ["a"]).rosters.map((r) => r.salary)).toEqual([12, 12]);
    expect(auf(stand([vertrag("p1", "a")], "alt"), ["a"]).rosters[0]!.salary).toBe(12);
  });

  it("bei Leihen zaehlt die Liga des Verleihers", () => {
    const leihe = { verleiherTeamId: "a" } as RosterEntry["leihe"];
    expect(auf(stand([vertrag("p1", "b", { leihe })]), ["a"]).rosters[0]!.salary).toBe(9);
    expect(auf(stand([vertrag("p1", "a", { leihe: { verleiherTeamId: "b" } as RosterEntry["leihe"] })]), ["a"]).rosters[0]!.salary).toBe(12);
  });

  it("sagt am Tisch, was bei einem Abstieg gilt", () => {
    expect(abstiegsKlauselSatz(stand([]), { teamId: "b", eintrag: null, gehalt: 12.3 })).toBe("Abstiegsklausel: bei Abstieg 9,2 statt 12,3 C je Saison.");
    expect(abstiegsKlauselSatz(stand([], "alt"), { teamId: "b", eintrag: null, gehalt: 12.3 })).toBeNull();
  });
});
