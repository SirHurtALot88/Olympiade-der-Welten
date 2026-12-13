import { describe, expect, it } from "vitest";

import { figurEinpassen } from "@/app/foundation/spielerprofil/figur-huelle";

const RAND = { links: 0.06, rechts: 0.06, oben: 0.14, unten: 0.05 };

function innen(huelle: { x0: number; y0: number; x1: number; y1: number }, b: number, h: number) {
  const lage = figurEinpassen(huelle, b, h, RAND);
  return {
    links: lage.links + huelle.x0 * lage.size,
    rechts: lage.links + huelle.x1 * lage.size,
    oben: lage.oben + huelle.y0 * lage.size,
    unten: lage.oben + huelle.y1 * lage.size,
  };
}

describe("figurEinpassen (Spielerprofil-Kachel)", () => {
  it.each([
    ["hohe schmale Figur", { x0: 0.38, y0: 0.05, x1: 0.62, y1: 0.95 }],
    ["breite flache Figur", { x0: 0.0, y0: 0.5, x1: 1.0, y1: 0.9 }],
    ["Figur füllt das ganze Bild", { x0: 0, y0: 0, x1: 1, y1: 1 }],
    ["kleine Figur im Bild", { x0: 0.4, y0: 0.45, x1: 0.55, y1: 0.7 }],
  ])("%s liegt ganz im Fenster", (_name, huelle) => {
    for (const [b, h] of [[150, 118], [316, 253], [90, 200]] as const) {
      const r = innen(huelle, b, h);
      expect(r.links).toBeGreaterThanOrEqual(0);
      expect(r.oben).toBeGreaterThanOrEqual(0);
      expect(r.rechts).toBeLessThanOrEqual(b);
      expect(r.unten).toBeLessThanOrEqual(h);
    }
  });

  it("steht mittig und mit dem Fuß unten", () => {
    const huelle = { x0: 0.3, y0: 0.2, x1: 0.7, y1: 0.9 };
    const r = innen(huelle, 200, 160);
    expect((r.links + r.rechts) / 2).toBeCloseTo(100, -0.5);
    expect(r.unten).toBeCloseTo(160 * (1 - RAND.unten), -0.5);
  });
});
