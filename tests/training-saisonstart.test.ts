/** Training im Saisonstart (Chris, 01.01.): wann die Leiste auf der Trainingsseite steht. */
import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { applyChrisFrankyOwnershipToTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { trainingSaisonstartLeiste } from "@/lib/foundation/saisonstart-wahlen";

const TEAMS = ["T-A", "T-KI"].map((teamId) => ({ teamId, name: teamId, humanControlled: teamId === "T-A" }));

function zustand(bestaetigt: boolean, spieltag = 1): GameState {
  const teams = TEAMS as unknown as GameState["teams"];
  return {
    season: { id: "season-2", matchdayIds: ["md-1", "md-2"], currentMatchday: spieltag },
    teams,
    players: [{ id: "p1", name: "Eins" }],
    rosters: [{ teamId: "T-A", playerId: "p1" }],
    seasonState: {
      seasonId: "season-2",
      matchdayResults: [],
      teamControlSettings: applyChrisFrankyOwnershipToTeamControlSettings(teams, ["T-A"], [], null, []),
      trainingIntensityConfirmations: bestaetigt ? { "T-A": { teamId: "T-A", seasonId: "season-2", confirmedAt: "x", sourcePlanId: "t" } } : {},
    },
  } as unknown as GameState;
}

describe("Leiste auf der Trainingsseite", () => {
  it("in Preseason-Woche 3 offen, und nach der ersten Änderung bleibt sie als Weg zurück", () => {
    expect(trainingSaisonstartLeiste(zustand(false), "T-A", true)).toEqual({ offen: true });
    expect(trainingSaisonstartLeiste(zustand(true), "T-A", true)).toEqual({ offen: false });
  });

  it("außerhalb der Woche keine Leiste nach der Bestätigung, ebenso nach Spieltag 1 und für KI-Teams", () => {
    expect(trainingSaisonstartLeiste(zustand(true), "T-A", false)).toBeNull();
    expect(trainingSaisonstartLeiste(zustand(false, 2), "T-A", true)).toBeNull();
    expect(trainingSaisonstartLeiste(zustand(false), "T-KI", true)).toBeNull();
  });
});
