import { describe, expect, it } from "vitest";
import { stimmungNachSpieltag } from "@/lib/arena/arena-modell";
import type { GameState } from "@/lib/data/olyDataTypes";
import { derbyAm, derbyGegner, derbyGegnerAm, derbyMoralPunkte, derbyStimmungFaktor, DERBY_MORAL_DAUER } from "@/lib/rivalries/derby";
import { menschenDerby } from "@/lib/season/menschen/derby";

const MATCHDAYS = ["md-1", "md-2", "md-3", "md-4", "md-5", "md-6", "md-7"];
// B-B gegen T-G steht in der Matrix beidseitig auf -5 (Derby), A-A gegen B-P auf -1 (keines).
const TEAMS = ["B-B", "T-G", "A-A", "B-P"];
const kontext = { saveId: "s", matchdayId: "md-1", gewertet: 1, naechster: 2 };

function spielstand(punkte: Record<string, number>, teile: string[] | null = ["derby"]): GameState {
  return {
    season: { id: "season-1", matchdayIds: MATCHDAYS },
    matchdayState: { matchdayId: "md-2" },
    teams: TEAMS.map((teamId) => ({ teamId, name: teamId })),
    teamIdentities: [],
    rosters: TEAMS.map((teamId) => ({ teamId, playerId: `p-${teamId}` })),
    playerMoraleState: TEAMS.map((teamId) => ({ playerId: `p-${teamId}`, teamId, morale: 60 })),
    seasonState: {
      seasonId: "season-1",
      ...(teile ? { menschenRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile } } : {}),
      schedule: [
        { id: "f1", matchdayId: "md-1", homeTeamId: "B-B", awayTeamId: "T-G", status: "resolved" },
        { id: "f2", matchdayId: "md-1", homeTeamId: "A-A", awayTeamId: "B-P", status: "resolved" },
      ],
      matchdayResults: [{ id: "r1", seasonId: "season-1", matchdayId: "md-1", status: "preview_applied" }],
      disciplineResults: TEAMS.flatMap((teamId) => [{ matchdayResultId: "r1", teamId, teamPoints: punkte[teamId] ?? 0 }]),
    },
  } as unknown as GameState;
}

const moral = (gs: GameState, teamId: string) => gs.playerMoraleState!.find((m) => m.playerId === `p-${teamId}`)!.morale;

describe("Derby mit Wirkung (M4)", () => {
  it("Sieg und Niederlage: beide Kader, gegenlaeufig, mit Eintrag", () => {
    const gs = menschenDerby(spielstand({ "B-B": 4, "T-G": 0, "A-A": 4 }), kontext);
    expect(moral(gs, "B-B")).toBe(62);
    expect(moral(gs, "T-G")).toBe(58);
    expect(gs.seasonState.derbyBuch).toEqual([
      { seasonId: "season-1", matchdayId: "md-1", teamId: "B-B", rivaleTeamId: "T-G", ausgang: "sieg", moral: 2 },
      { seasonId: "season-1", matchdayId: "md-1", teamId: "T-G", rivaleTeamId: "B-B", ausgang: "niederlage", moral: -2 },
    ]);
  });

  it("Remis: Eintrag ohne Moral", () => {
    const start = spielstand({ "B-B": 2, "T-G": 2 });
    const gs = menschenDerby(start, kontext);
    expect(moral(gs, "B-B")).toBe(60);
    expect(gs.seasonState.derbyBuch?.map((e) => [e.ausgang, e.moral])).toEqual([["remis", 0], ["remis", 0]]);
    expect(derbyStimmungFaktor(start, "B-B", "md-1", 2)).toBe(1);
  });

  it("kein Rivale: nichts", () => {
    const gs = menschenDerby(spielstand({ "A-A": 4 }), kontext);
    expect(moral(gs, "A-A")).toBe(60);
    expect(derbyAm(gs, "A-A", "md-1")).toBeNull();
    expect(derbyStimmungFaktor(gs, "A-A", "md-1", 4)).toBe(1);
  });

  it("ohne Stempel oder ohne den Teil: dieselbe Referenz und kein Faktor", () => {
    for (const teile of [null, ["chronik"]]) {
      const gs = spielstand({ "B-B": 4 }, teile);
      expect(menschenDerby(gs, kontext)).toBe(gs);
      expect(derbyStimmungFaktor(gs, "B-B", "md-1", 4)).toBe(1);
    }
  });

  it("Fan-Stimmung: Ergebnis-Anteil x1,5, nie gegen die Richtung des Derbys", () => {
    const gs = spielstand({ "B-B": 4, "T-G": 0 });
    expect(derbyStimmungFaktor(gs, "B-B", "md-1", 4)).toBe(1.5);
    expect(derbyStimmungFaktor(gs, "T-G", "md-1", 0)).toBe(1.5);
    expect(derbyStimmungFaktor(gs, "T-G", "md-1", 3)).toBe(1); // Derby verloren, Tagespunkte ueber dem Schnitt
    expect(stimmungNachSpieltag(50, 4, false, 0, 1.5)).toBeCloseTo(55.52);
    expect(stimmungNachSpieltag(50, 0, false, 0, 1.5)).toBeCloseTo(44.48);
    expect(stimmungNachSpieltag(50, 4, false, 0)).toBeCloseTo(53.68);
  });

  it("Ankuendigung: Derby-Gegner und das naechste Derby aus dem Spielplan", () => {
    const gs = spielstand({});
    expect(derbyGegner(gs, "B-B")).toEqual(["T-G"]);
    expect(derbyGegner(gs, "A-A")).toEqual([]);
    expect(derbyGegnerAm(gs, "T-G", "md-1")).toBe("B-B");
    expect(derbyGegnerAm(gs, "A-A", "md-1")).toBeNull();
    expect(derbyGegnerAm(gs, "B-B", "md-2")).toBeNull();
  });

  it("der Nachhall verblasst und endet mit der Saison", () => {
    const gs = menschenDerby(spielstand({ "B-B": 4 }), kontext);
    const am = (matchdayId: string, seasonId = "season-1") =>
      derbyMoralPunkte({ ...gs, matchdayState: { matchdayId }, seasonState: { ...gs.seasonState, seasonId } } as GameState, "B-B");
    expect([am("md-2"), am("md-3"), am("md-4"), am("md-5")]).toEqual([2, 1.5, 1, 0.5]);
    expect(am(MATCHDAYS[1 + DERBY_MORAL_DAUER]!)).toBe(0);
    expect(am("md-2", "season-2")).toBe(0);
  });
});
