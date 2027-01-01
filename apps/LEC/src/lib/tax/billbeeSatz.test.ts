import { describe, expect, it } from "vitest";
import { satzBeiUmstellung, sollSatz } from "./billbeeSatz";

const l = (topf: string, rest: number, herkunft = "stichtag") => ({ topf, rest, herkunft });

describe("Satz je Artikel in Billbee", () => {
  it("Soll: 19 solange ein 19er Stück da ist, sonst 0, ohne Bestand nichts", () => {
    expect(sollSatz([l("19", 2), l("25a", 3)])).toBe(19);
    expect(sollSatz([l("19", 0), l("25a", 3)])).toBe(0);
    expect(sollSatz([l("25a", 0)])).toBeNull();
  });
  it("Stand bei der Umstellung: 19 nur mit 19er Stichtag-Los", () => {
    expect(satzBeiUmstellung([l("19", 0)])).toBe(19);
    expect(satzBeiUmstellung([l("25a", 5)])).toBe(0);
    expect(satzBeiUmstellung([l("25a", 5), l("19", 2, "nachkauf_19")])).toBe(0);
  });
});
