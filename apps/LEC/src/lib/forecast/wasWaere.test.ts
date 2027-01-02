import { describe, expect, it } from "vitest";
import { hochrechnung, monatPlus } from "./wasWaere";

const monate = Array.from({ length: 12 }, (_, i) => ({ monat: `2026-${String(i + 1).padStart(2, "0")}`, u: 1000 }));

describe("rollierender Plan", () => {
  it("nimmt die Monatsende-Schätzung als Ist und plant sechs Monate", () => {
    const r = hochrechnung({ heuteMonat: "2027-01", tag: 31, tageImMonat: 31, istBisHeute: 2000, monate });
    expect(r.ende.mitte).toBe(2000);
    expect(r.rest).toBe(0);
    expect(r.folge.map((f) => f.monat)).toEqual(["2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07"]);
    // Februar: die letzten 3, 6 und 12 Monate enthalten einmal 2000.
    expect(r.folge[0].plan).toBeCloseTo(1000 + 1000 * (0.5 / 3 + 0.3 / 6 + 0.2 / 12), 6);
    expect(r.folge[0].tief).toBeCloseTo(r.folge[0].plan * 0.7, 6);
    expect(r.folge[5].hoch).toBeCloseTo(r.folge[5].plan * 1.7, 6);
  });
});

describe("monatPlus", () => {
  it("rechnet über den Jahreswechsel", () => {
    expect(monatPlus("2027-11", 3)).toBe("2028-02");
  });
});
