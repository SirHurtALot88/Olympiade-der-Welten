import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { auslandsMarktpreisFuer, stempleAuslandsMarktpreis, stempleAuslandsMarktpreisNeuesSpiel } from "@/lib/resolve/auslands-marktpreis";
import { auslandsHoechstgebot } from "@/lib/schatten/auslands-preis";

/** REGEL AUSLANDS_MARKTPREIS (24.12.): das Ausland zahlt hoechstens den Marktwert, mit echter Kaderluecke bis 20 % mehr. */
describe("Auslands-Hoechstgebot", () => {
  it("normal hoechstens der Marktwert, mehr nur bei echter Luecke, nie ueber +20 %", () => {
    expect(auslandsHoechstgebot(41, 0)).toBe(41);
    expect(auslandsHoechstgebot(41, 0.8)).toBe(41);
    expect(auslandsHoechstgebot(41, 0.9)).toBeGreaterThan(41);
    expect(auslandsHoechstgebot(41, 1)).toBeCloseTo(49.2);
    expect(auslandsHoechstgebot(41, 5)).toBeCloseTo(49.2);
  });

  it("der Abschlag des auslaufenden Vertrags bleibt", () => {
    expect(auslandsHoechstgebot(40, 0, 0.68)).toBeCloseTo(27.2);
  });

  it("nur neue Spiele stempeln, Laden schaltet nicht um", () => {
    const alt = { season: { id: "season-1" }, seasonState: { seasonId: "season-1", matchdayResults: [] } } as unknown as GameState;
    expect(auslandsMarktpreisFuer(stempleAuslandsMarktpreis(alt))).toBe("alt");
    expect(auslandsMarktpreisFuer(stempleAuslandsMarktpreisNeuesSpiel(alt))).toBe("neu");
  });
});
