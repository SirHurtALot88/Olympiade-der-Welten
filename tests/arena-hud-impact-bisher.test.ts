import { describe, expect, it } from "vitest";

import { HUD_IMPACT_ANLAUF, HUD_SCHILD_AB, impactBisher, zustandsSchildSichtbar } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";

describe("Live-Impact ohne Erwartung (31.12.)", () => {
  it("steht beim Anpfiff für alle auf 0, egal was die Umrechnung liefert", () => {
    expect(impactBisher({ pp: 3.1, fortschritt: 0 })).toBe(0);
    expect(impactBisher({ pp: 0.5, fortschritt: 0 })).toBe(0);
  });
  it("wächst hinein und trifft ab dem Anlauf genau die Umrechnung des Gesehenen", () => {
    expect(impactBisher({ pp: 4, fortschritt: HUD_IMPACT_ANLAUF / 2 })).toBeCloseTo(2);
    expect(impactBisher({ pp: 4, fortschritt: HUD_IMPACT_ANLAUF })).toBe(4);
    expect(impactBisher({ pp: 4, fortschritt: 1 })).toBe(4);
  });
});

describe("Zustandsschild (31.12.)", () => {
  it("steht beim Anpfiff nicht", () => {
    expect(zustandsSchildSichtbar({ zustand: "norm", fortschritt: 0, hatGetan: false })).toBe(false);
  });
  it("erscheint mit eigener Aktion oder nach einem Zehntel; Tatsachen immer", () => {
    expect(zustandsSchildSichtbar({ zustand: "norm", fortschritt: 0.02, hatGetan: true })).toBe(true);
    expect(zustandsSchildSichtbar({ zustand: "norm", fortschritt: HUD_SCHILD_AB, hatGetan: false })).toBe(true);
    expect(zustandsSchildSichtbar({ zustand: "angeschlagen", fortschritt: 0, hatGetan: false })).toBe(true);
  });
});
