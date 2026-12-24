import { describe, expect, it } from "vitest";

import { absageSignal, verhandlungsSchritt } from "@/app/foundation/transfermarkt-modern/verhandlung-kern";

/** Ein Schritt für Tisch und Angebot rechts neben der Draftliste (24.12.): beide lesen dieselbe Regel. */
describe("Verhandlungsschritt", () => {
  it("Zusage, Gegenangebot und Absage folgen dem Urteil", () => {
    expect(verhandlungsSchritt("accept", false)).toBe("zusage");
    expect(verhandlungsSchritt("counter_money", false)).toBe("gegen_gehalt");
    expect(verhandlungsSchritt("counter_conditions", false)).toBe("gegen_vertrag");
    for (const v of ["reject_lowball", "reject_not_about_money", "reject_affront"] as const) {
      expect(verhandlungsSchritt(v, false)).toBe("absage");
    }
  });

  it("eine zu kurze Laufzeit schlägt jeden Betrag", () => {
    expect(verhandlungsSchritt("accept", true)).toBe("absage_laufzeit");
    expect(verhandlungsSchritt("reject_lowball", true)).toBe("absage_laufzeit");
  });

  it("jede Absage hat ihr eigenes Signal für das Gedächtnis", () => {
    expect(absageSignal("reject_affront")).toBe("negotiation_rejected_affront");
    expect(absageSignal("reject_not_about_money")).toBe("negotiation_rejected_not_about_money");
    expect(absageSignal("reject_lowball")).toBe("negotiation_rejected_bad_experience");
  });
});
