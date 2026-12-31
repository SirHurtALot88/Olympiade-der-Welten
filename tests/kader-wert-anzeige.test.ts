import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { kaderwertAnzeigeFuer } from "@/lib/foundation/kader-wert-anzeige";

vi.mock("@/lib/resolve/marktwert-modell", () => ({ marktwertModellAktivFuer: () => true }));

const stand = (spannen: Array<[number, number]>) =>
  ({
    players: spannen.map(([von, bis], i) => ({ id: `p${i}`, marktwertAnzeige: { von, bis } })),
    rosters: spannen.map((_, i) => ({ teamId: "a", playerId: `p${i}` })),
  }) as unknown as GameState;

describe("Kaderwert für die Anzeige", () => {
  it("genau bekannter Kader: Summe der gezeigten Marktwerte", () => {
    expect(kaderwertAnzeigeFuer(stand([[10, 10], [2.5, 2.5]]), "a")).toBe(12.5);
  });

  it("Spannen (fremder Kader): kein Wert, nie die Summe der Untergrenzen", () => {
    expect(kaderwertAnzeigeFuer(stand([[10, 10], [2, 6]]), "a")).toBeNull();
  });
});
