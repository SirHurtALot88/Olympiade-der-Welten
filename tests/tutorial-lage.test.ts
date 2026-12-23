import { describe, expect, it } from "vitest";

import { berechneTourLage, ueberlappt } from "@/lib/tutorial/tutorial-lage";

const blase = { w: 432, h: 300 };
const knopf = { x: 1740, y: 1010, w: 160, h: 60 };

describe("Lage der Tour-Sprechblase", () => {
  it("steht ohne Sperrfläche rechts neben dem Ziel", () => {
    expect(berechneTourLage({ x: 200, y: 300, w: 300, h: 100 }, blase, 1920, 1080).seite).toBe("rechts");
  });

  it("legt sich bei bildschirmfüllendem Ziel nicht über den Hauptknopf", () => {
    const loch = { x: 10, y: 60, w: 1900, h: 940 };
    const ohne = berechneTourLage(loch, blase, 1920, 1080);
    expect(ueberlappt({ x: ohne.links, y: ohne.oben, ...blase }, knopf)).toBe(true);
    const lage = berechneTourLage(loch, blase, 1920, 1080, [knopf]);
    expect(ueberlappt({ x: lage.links, y: lage.oben, ...blase }, knopf)).toBe(false);
  });

  it("weicht aus, wenn die bevorzugte Seite auf dem Knopf läge", () => {
    const loch = { x: 900, y: 900, w: 300, h: 100 };
    const lage = berechneTourLage(loch, blase, 1920, 1080, [{ x: 1300, y: 800, w: 300, h: 200 }]);
    expect(lage.seite).not.toBe("rechts");
    expect(ueberlappt({ x: lage.links, y: lage.oben, ...blase }, { x: 1300, y: 800, w: 300, h: 200 })).toBe(false);
  });
});
