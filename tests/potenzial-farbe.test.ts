import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { potenzialFarbGrenzen, potenzialFarbKlasse, potenzialFarbSchwellen } from "@/lib/scouting/potenzial-farbe";

vi.mock("@/lib/foundation/potenzial-anzeige", () => ({
  potenzialAnzeigeFuer: (_: unknown, id: string) => ({ potenzial: Number(id) }),
}));

const welt = () => ({ players: Array.from({ length: 100 }, (_, i) => ({ id: String(i + 1) })), playerPotential: [] }) as unknown as GameState;

describe("Potenzial-Farbe (24.12.): Grenzen aus allen Spielern, 10/20/40/20/10", () => {
  it("Grün hat ein echtes Band", () => {
    expect(potenzialFarbGrenzen(welt())).toEqual([91, 81, 71, 31, 21, 11]);
    expect(potenzialFarbSchwellen(welt())).toEqual([11, 31, 71, 91]);
  });

  it("färbt die Mitte: Blau > Grün > Gelb > Orange > Rot", () => {
    const g = welt();
    expect([95, 80, 50, 20, 5].map((x) => potenzialFarbKlasse(g, x))).toEqual(["sf-blau", "sf-gruen", "sf-gelb", "sf-orange", "sf-rot"]);
    expect(potenzialFarbKlasse(null, 95)).toBe("");
    expect(potenzialFarbKlasse(g, null)).toBe("");
  });
});
