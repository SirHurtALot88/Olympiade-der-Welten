import { describe, expect, it } from "vitest";

import { bauchbindeAbstandUnten } from "@/lib/foundation/bauchbinde-lage";

const meldung = { rechts: 20, unten: 20, w: 220, h: 64 };

describe("Meldung unten rechts", () => {
  it("bleibt unten, wenn nichts im Weg ist", () => {
    expect(bauchbindeAbstandUnten(meldung, [{ x: 10, y: 10, w: 100, h: 30 }], 1920, 1080)).toBe(20);
  });

  it("rückt über einen Knopf, den sie verdecken würde", () => {
    const knopf = { x: 1700, y: 1016, w: 150, h: 40 };
    expect(bauchbindeAbstandUnten(meldung, [knopf], 1920, 1080)).toBe(1080 - 1016 + 8);
  });

  it("wandert nicht den halben Bildschirm hinauf", () => {
    const spalte = Array.from({ length: 30 }, (_, i) => ({ x: 1700, y: 1040 - i * 40, w: 150, h: 40 }));
    expect(bauchbindeAbstandUnten(meldung, spalte, 1920, 1080)).toBe(20);
  });
});
