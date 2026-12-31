import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { kiStufeFuer, kiStufenNachSaisonwechsel, merkeKiStufeVor, stempleKiStufenNeuesSpiel } from "@/lib/resolve/ki-stufen";

function stand(): GameState {
  return {
    teams: [
      { teamId: "ki", humanControlled: false },
      { teamId: "a", humanControlled: true },
      { teamId: "b", humanControlled: true },
    ],
    seasonState: {
      teamControlSettings: {
        ki: { teamId: "ki", controlMode: "ai" },
        a: { teamId: "a", controlMode: "manual", ownerId: "eins" },
        b: { teamId: "b", controlMode: "manual", ownerId: "zwei" },
      },
    },
  } as unknown as GameState;
}

describe("KI-Stufen", () => {
  it("ohne Feld und bei Blutzoll rechnet jeder wie heute, ohne etwas zu schreiben", () => {
    const s = stand();
    expect(stempleKiStufenNeuesSpiel(s, "blutzoll")).toBe(s);
    expect(stempleKiStufenNeuesSpiel(s, undefined)).toBe(s);
    expect(kiStufeFuer(s, "ki")).toBe("blutzoll");
  });

  it("Menschen-Teams bekommen nie weniger als Blutzoll, Auslandsklubs bleiben", () => {
    const leicht = stempleKiStufenNeuesSpiel(stand(), "leichenschmaus");
    expect(kiStufeFuer(leicht, "ki")).toBe("leichenschmaus");
    expect(kiStufeFuer(leicht, "a")).toBe("blutzoll");
    expect(kiStufeFuer(leicht, "ausland-1")).toBe("blutzoll");
    expect(kiStufeFuer(stempleKiStufenNeuesSpiel(stand(), "fegefeuer"), "a")).toBe("fegefeuer");
  });

  it("der Wechsel gilt sofort, aber erst mit allen Stimmen", () => {
    const eine = merkeKiStufeVor(stand(), "eins", "fegefeuer");
    expect(kiStufeFuer(eine, "ki")).toBe("blutzoll");
    expect(kiStufenNachSaisonwechsel(eine)).toEqual({});
    expect(merkeKiStufeVor(eine, "eins", "blutzoll").seasonState.kiStufen?.naechste).toBeNull();
    const beide = merkeKiStufeVor(eine, "zwei", "fegefeuer");
    expect(kiStufeFuer(beide, "ki")).toBe("fegefeuer");
    expect(kiStufeFuer(merkeKiStufeVor(merkeKiStufeVor(beide, "eins", "blutzoll"), "zwei", "blutzoll"), "ki")).toBe("blutzoll");
  });

  it("Rückweg OLY_KI_STUFEN=aus", () => {
    const s = stempleKiStufenNeuesSpiel(stand(), "fegefeuer");
    process.env.OLY_KI_STUFEN = "aus";
    try {
      expect(kiStufeFuer(s, "ki")).toBe("blutzoll");
    } finally {
      delete process.env.OLY_KI_STUFEN;
    }
  });
});
