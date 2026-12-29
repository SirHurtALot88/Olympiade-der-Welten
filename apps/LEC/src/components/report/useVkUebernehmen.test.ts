import { describe, expect, it } from "vitest";
import { nebeneinander } from "./useVkUebernehmen";

describe("Alle Vorschläge: mehrere Preise gleichzeitig", () => {
  it("höchstens n gleichzeitig, Ergebnis in Reihenfolge, alle erledigt", async () => {
    let laufend = 0;
    let spitze = 0;
    const r = await nebeneinander([5, 1, 4, 2, 3, 6, 0], 3, async (x) => {
      laufend++;
      spitze = Math.max(spitze, laufend);
      await new Promise((ok) => setTimeout(ok, x * 3));
      laufend--;
      return x * 10;
    });
    expect(r).toEqual([50, 10, 40, 20, 30, 60, 0]);
    expect(spitze).toBe(3);
    expect(await nebeneinander([], 3, async () => 1)).toEqual([]);
  });
});
