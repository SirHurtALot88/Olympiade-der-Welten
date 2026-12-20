import { describe, expect, it } from "vitest";

import { kampfPusteStufe } from "@/lib/foundation/battle-arena/arena-hud-kampf";

describe("Puste-Balken im Kampf-HUD (T1a)", () => {
  it("Stufen: unter 30 leer, 30 bis 49 knapp, ab 50 voll, ohne Wert keine", () => {
    expect(kampfPusteStufe(100)).toBe("voll");
    expect(kampfPusteStufe(50)).toBe("voll");
    expect(kampfPusteStufe(49)).toBe("knapp");
    expect(kampfPusteStufe(30)).toBe("knapp");
    expect(kampfPusteStufe(29)).toBe("leer");
    expect(kampfPusteStufe(0)).toBe("leer");
    expect(kampfPusteStufe(null)).toBeNull();
    expect(kampfPusteStufe(undefined)).toBeNull();
    expect(kampfPusteStufe(Number.NaN)).toBeNull();
  });
});
