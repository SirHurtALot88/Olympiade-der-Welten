import { describe, expect, it } from "vitest";

import { baueLigaVergleich, sortiereLigaVergleich } from "@/lib/market/liga-vergleich";

const staerken = {
  a: { x: 60, y: 40 },
  b: { x: 70, y: 50 },
  c: { x: 50, y: 45 },
};

describe("Liga-Vergleich der Kaderstärke", () => {
  it("Rang 1 ist das stärkste Team, eigener Rang wie in der Kaderstärke-Kachel", () => {
    const z = baueLigaVergleich({ staerken, teamId: "a", disziplinIds: ["x", "y"] });
    expect(z[0]!.rang).toBe(2);
    expect(z[1]!.rang).toBe(3);
    expect(z[0]!.beste).toBe(70);
    expect(z[0]!.besteTeamId).toBe("b");
    expect(z[0]!.abstand).toBe(10);
    expect(z[0]!.teams.map((t) => t.teamId)).toEqual(["b", "a", "c"]);
    expect(z[0]!.teams.find((t) => t.ich)?.teamId).toBe("a");
    expect(z[0]!.schnitt).toBeCloseTo(60);
  });

  it("sortiert nach Rang (1 oben), Abstand und Name; Matrix behält die Reihenfolge", () => {
    const z = baueLigaVergleich({ staerken, teamId: "a", disziplinIds: ["y", "x"] });
    const namen = { x: "Alpha", y: "Beta" };
    expect(sortiereLigaVergleich(z, "matrix", namen).map((r) => r.disziplinId)).toEqual(["y", "x"]);
    expect(sortiereLigaVergleich(z, "rang", namen).map((r) => r.disziplinId)).toEqual(["x", "y"]);
    expect(sortiereLigaVergleich(z, "name", namen, true).map((r) => r.disziplinId)).toEqual(["y", "x"]);
    expect(sortiereLigaVergleich(z, "abstand", namen)[0]!.disziplinId).toBe("x");
  });
});
