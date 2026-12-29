import { describe, expect, it } from "vitest";

import {
  abstiegsKlauselSatz,
  beginneVorgemerkt,
  gehaltNaechsteSaison,
  gehaltOhneKuerzung,
  unterschreibeMitKlausel,
  verhandlungsBasis,
  wendeAbstiegsKlauselAn,
} from "@/lib/contracts/abstiegs-klausel";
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
      abstiegsKlausel: { seasonId: "season-1", wechsel: [{ ab: null, format }], ursprung: "neu" },
    },
  } as unknown as GameState;
}

const auf = (gs: GameState, absteiger: string[], aufsteiger: string[] = []) => wendeAbstiegsKlauselAn(gs, { seasonId: "season-1", absteiger, aufsteiger });

/** Stand nach der Buchung: die Liga-Zuordnung ist schon die neue. */
function nach(gs: GameState, teamId: string, liga: "liga1" | "liga2"): GameState {
  return { ...gs, seasonState: { ...gs.seasonState, leagueByTeamId: { ...gs.seasonState.leagueByTeamId, [teamId]: liga } } } as GameState;
}

function mitAlt(gs: GameState, ids: string[]): GameState {
  return { ...gs, seasonState: { ...gs.seasonState, abstiegsKlauselAltvertraege: ids } } as GameState;
}

describe("liga-klausel", () => {
  it("Liga-1-Vertrag: beim Abstieg -25 %, beim Wiederaufstieg wieder voll, nicht noch einmal +33 %", () => {
    const runter = auf(stand([vertrag("p1", "b"), vertrag("p2", "a")]), ["b"]);
    expect(runter.rosters[0]).toMatchObject({ salary: 9, upkeep: 9, negotiatedAnnualSalary: 9, ligaGehalt: { heim: "liga1", liga1: 12, liga2: 9, aktiv: "liga2" } });
    expect(runter.rosters[0]!.yearlySalarySchedule![0]!.salary).toBe(9);
    expect(runter.rosters[1]!.salary).toBe(12);
    const unten = nach(runter, "b", "liga2");
    expect(auf(unten, []).rosters[0]!.salary).toBe(9);
    expect(auf(unten, [], ["b"]).rosters[0]).toMatchObject({ salary: 12, negotiatedAnnualSalary: 12 });
  });

  it("Liga-2-Vertrag: beim Aufstieg +33 %, beim Abstieg zurueck auf den alten Wert, nicht -25 %", () => {
    const hoch = auf(stand([vertrag("p1", "a")]), [], ["a"]);
    expect(hoch.rosters[0]).toMatchObject({ salary: 16, ligaGehalt: { heim: "liga2", liga1: 16, liga2: 12, aktiv: "liga1" } });
    expect(auf(nach(hoch, "a", "liga1"), ["a"]).rosters[0]!.salary).toBe(12);
  });

  it("ein Altvertrag bekommt die Klausel mit der naechsten Unterschrift", () => {
    const gs = mitAlt(stand([vertrag("alt", "b")]), ["alt"]);
    const neu = unterschreibeMitKlausel(gs, gs.rosters[0]!);
    expect(auf(mitAlt(stand([neu]), ["alt"]), ["b"]).rosters[0]!.salary).toBe(9);
  });

  it("sammelt beim Hin und Her keine Rundungsfehler", () => {
    let gs = stand([vertrag("p1", "b", { salary: 12.35, negotiatedAnnualSalary: 12.35 })]);
    for (let i = 0; i < 10; i++) {
      gs = nach(auf(gs, ["b"]), "b", "liga2");
      gs = nach(auf(gs, [], ["b"]), "b", "liga1");
    }
    expect(gs.rosters[0]!.salary).toBe(12.35);
  });

  it("laesst alte Vertraege und den Rueckweg in Ruhe", () => {
    expect(auf(mitAlt(stand([vertrag("alt", "b")]), ["alt"]), ["b"]).rosters[0]!.salary).toBe(12);
    expect(auf(stand([vertrag("p1", "b")], "alt"), ["b"]).rosters[0]!.salary).toBe(12);
  });

  it("Unterschrift nach dem letzten Spieltag: steht der Abstieg fest, gilt gleich das gekuerzte Gehalt", () => {
    const gebucht = stand([]);
    gebucht.seasonState.leagueByTeamId = { a: "liga2", b: "liga2" };
    gebucht.seasonState.leagueMovementLogs = [{ seasonId: "season-1", relegatedTeamIds: ["b"], promotedTeamIds: [] }] as never;
    gebucht.seasonState.ligaAmSaisonende = undefined;
    const neu = unterschreibeMitKlausel(gebucht, vertrag("p1", "b"));
    expect(neu.ligaGehalt).toMatchObject({ aktiv: "liga2", liga2: expect.any(Number) });
    expect(neu.salary).toBeLessThanOrEqual(12);
  });

  it("verhandelt wird nach der Umstellung wieder ueber das unterschriebene Gehalt", () => {
    const runter = auf(stand([vertrag("p1", "b")]), ["b"]);
    expect(verhandlungsBasis(runter, runter.rosters[0]!).salary).toBe(12);
  });

  it("Abwerben misst beim Absteiger gegen das volle Gehalt", () => {
    const runter = auf(stand([vertrag("p1", "b")]), ["b"]).rosters[0]!;
    expect(gehaltOhneKuerzung(runter)).toBe(12);
  });

  it("nennt das Gehalt der naechsten Saison je Liga und bei Vormerkungen die Liga der Zusage", () => {
    const gs = stand([vertrag("p1", "b", { contractLength: 3 })], "neu", "season_active");
    expect(gehaltNaechsteSaison(gs, gs.rosters[0]!, "liga2")).toBe(9);
    expect(gehaltNaechsteSaison(gs, gs.rosters[0]!, "liga1")).toBe(12);
    expect(beginneVorgemerkt(gs, vertrag("p2", "a"), "liga1").salary).toBe(9);
    expect(beginneVorgemerkt(gs, vertrag("p3", "b"), "liga2").salary).toBe(16);
  });

  it("bei Leihen zaehlt die Liga des Verleihers", () => {
    const leihe = { verleiherTeamId: "b" } as RosterEntry["leihe"];
    expect(auf(stand([vertrag("p1", "a", { leihe })]), ["b"]).rosters[0]!.salary).toBe(9);
    expect(auf(stand([vertrag("p1", "b", { leihe: { verleiherTeamId: "a" } as RosterEntry["leihe"] })]), ["b"]).rosters[0]!.salary).toBe(12);
  });

  it("zeigt beide Gehaelter", () => {
    expect(abstiegsKlauselSatz(stand([]), { teamId: "b", eintrag: null, gehalt: 12 })).toBe("Liga-Klausel: in Liga 1 12,0 C, in Liga 2 9,0 C je Saison.");
    expect(abstiegsKlauselSatz(stand([]), { teamId: "a", eintrag: null, gehalt: 12 })).toBe("Liga-Klausel: in Liga 1 16,0 C, in Liga 2 12,0 C je Saison.");
    expect(abstiegsKlauselSatz(stand([], "alt"), { teamId: "b", eintrag: null, gehalt: 12 })).toBeNull();
  });
});
