import { describe, expect, it } from "vitest";
import { stufeFuer } from "./farben";

describe("Farbstufen", () => {
  const ref = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  it("höher ist besser: oberstes Fünftel hellblau, unterstes rot", () => {
    expect(stufeFuer(10, ref, false)).toBe(0);
    expect(stufeFuer(1, ref, false)).toBe(4);
    expect(stufeFuer(5.5, ref, false)).toBe(2);
  });
  it("niedriger ist besser bei Kosten und Quoten", () => {
    expect(stufeFuer(1, ref, true)).toBe(0);
    expect(stufeFuer(10, ref, true)).toBe(4);
  });
  it("ohne genug Vergleichswerte keine Farbe", () => {
    expect(stufeFuer(3, [1, 2, 3], false)).toBeNull();
    expect(stufeFuer(null, ref, false)).toBeNull();
  });
});
