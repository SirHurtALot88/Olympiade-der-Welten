import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { STADT_SPRITES } from "@/app/foundation/facilities-v2/gebaeude-stadt-sprites";

const GEBAEUDE = ["training_center", "recovery_center", "scouting_office", "analytics_room", "fan_shop", "academy", "specialist_wing", "marketing_center"];
const ORDNER = join(process.cwd(), "public", "sprites", "gebaeude-stadt");

describe("Gebäude-Stadt: Bilder (21.12.)", () => {
  it("jedes Gebäude hat Bilder für alle fünf Stufen, dazu Stadion und Boden", () => {
    for (const g of GEBAEUDE) {
      for (let s = 1; s <= 5; s++) {
        expect(existsSync(join(ORDNER, `${g}_${s}.png`)), `${g}_${s}.png`).toBe(true);
        expect(STADT_SPRITES[`${g}_${s}`], `${g}_${s} in der Größentabelle`).toBeDefined();
      }
    }
    expect(existsSync(join(ORDNER, "stadion.png"))).toBe(true);
    expect(existsSync(join(ORDNER, "boden.png"))).toBe(true);
    expect(STADT_SPRITES.stadion).toBeDefined();
  });

  it("die Gebäude werden mit der Stufe größer (Breite oder Höhe wächst von Stufe 1 zu Stufe 5)", () => {
    for (const g of GEBAEUDE) {
      const k = STADT_SPRITES[`${g}_1`];
      const e = STADT_SPRITES[`${g}_5`];
      expect(e.b * e.h, g).toBeGreaterThan(k.b * k.h);
    }
  });

  it("die Herkunft steht in quellen.json", () => {
    const q = JSON.parse(readFileSync(join(ORDNER, "quellen.json"), "utf8"));
    expect(String(q.quelle)).toContain("PixelLab");
  });
});
