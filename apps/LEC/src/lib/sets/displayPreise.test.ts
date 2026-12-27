import { describe, expect, it } from "vitest";
import { wahleDisplayPreise } from "./displayPreise";

describe("wahleDisplayPreise", () => {
  it("nimmt nur Displays mit passendem Namen und Preis", () => {
    const r = wahleDisplayPreise(
      [
        { idProduct: 1, name: "Chaos Origins Booster Box", categoryName: "Yugioh Display" },
        { idProduct: 2, name: "Chaos Origins Booster", categoryName: "Yugioh Booster" },
        { idProduct: 3, name: "Maze of Muertos Booster Box", categoryName: "Yugioh Display" },
      ],
      [{ idProduct: 1, trend: 81.88 }, { idProduct: 2, trend: 3 }, { idProduct: 3, trend: null }],
    );
    expect(r).toEqual({ CORI: 81.88 });
  });
});
