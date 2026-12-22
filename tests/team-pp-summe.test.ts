import { describe, expect, it } from "vitest";

import { teamPpAusSaison } from "@/lib/foundation/team-pp-summe";

const zeile = (teamId: string, totalPoints: number | null) => ({ teamId, totalPoints }) as never;

describe("Team-PP = Summe der Spieler-PP (Fund M10)", () => {
  it("zählt alle Spielerzeilen des Teams, also nie weniger als der beste Spieler allein", () => {
    const saison = { players: [zeile("W-D", 13.3), zeile("W-D", 4.25), zeile("B-P", 9)] };
    expect(teamPpAusSaison(saison, "W-D")).toBe(17.6);
  });

  it("ohne Spielerzeilen gibt es null, dann gilt der alte Wert des Schnappschusses", () => {
    expect(teamPpAusSaison({ players: [] }, "W-D")).toBeNull();
    expect(teamPpAusSaison({ players: [zeile("B-P", 3)] }, "W-D")).toBeNull();
    expect(teamPpAusSaison({ players: [zeile("W-D", null)] }, "W-D")).toBeNull();
  });
});
