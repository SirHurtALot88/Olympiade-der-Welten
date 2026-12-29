import { describe, expect, it } from "vitest";
import { countGreater } from "./viewModel";

describe("Ränge per Binärsuche", () => {
  it("zählt echt größere Werte wie die einfache Schleife, auch bei Gleichstand", () => {
    const werte = [5, 1, 3, 3, 0, 7, 3, 9, 2.5];
    const sortiert = Float64Array.from(werte).sort();
    for (const v of [0, 1, 2.5, 3, 4, 7, 9, 10, -1]) expect(countGreater(sortiert, v)).toBe(werte.filter((w) => w > v).length);
    expect(countGreater(new Float64Array(0), 3)).toBe(0);
  });
});
