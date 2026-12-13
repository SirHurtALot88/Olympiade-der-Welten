import { describe, expect, it } from "vitest";

import { forderungsAnzeige, istOffeneForderung, offeneForderungenVon, type ForderungsQuelle } from "@/lib/morale/forderungs-anzeige";

const basis = { demandId: "d", label: "L", detail: "D", moraleReward: 5, moralePenalty: -8 } as const;
const q = (teil: Partial<ForderungsQuelle>): ForderungsQuelle => ({ ...basis, type: "training_mode", status: "open", ...teil });

describe("Forderungen sichtbar (O21)", () => {
  it("offen sind open und at_risk; ein ignorierter Trainingswunsch bleibt offen, andere failed nicht", () => {
    expect(istOffeneForderung(q({ status: "open" }))).toBe(true);
    expect(istOffeneForderung(q({ status: "at_risk", type: "appearances" }))).toBe(true);
    expect(istOffeneForderung(q({ status: "failed", type: "training_mode" }))).toBe(true);
    expect(istOffeneForderung(q({ status: "failed", type: "appearances" }))).toBe(false);
    expect(istOffeneForderung(q({ status: "fulfilled" }))).toBe(false);
  });

  it("Trainingswunsch: Annehmen und Ablehnen; Kapitaen: nur Annehmen; Rest: nur Hinweis", () => {
    const wunsch = forderungsAnzeige(q({ targetValue: "leicht" }));
    expect(wunsch.annehmbar).toBe(true);
    expect(wunsch.ablehnbar).toBe(true);
    expect(wunsch.annehmenLabel).toBe("Auf leicht stellen");
    const kapitaen = forderungsAnzeige(q({ type: "captaincy", targetValue: "Captain" }));
    expect(kapitaen.annehmbar).toBe(true);
    expect(kapitaen.ablehnbar).toBe(false);
    for (const type of ["appearances", "discipline_start", "facility"]) {
      const a = forderungsAnzeige(q({ type }));
      expect(a.annehmbar).toBe(false);
      expect(a.ablehnbar).toBe(false);
      expect(a.wegHinweis).toBeTruthy();
    }
  });

  it("offeneForderungenVon filtert leer und undefined", () => {
    expect(offeneForderungenVon(undefined)).toEqual([]);
    expect(offeneForderungenVon([q({ status: "fulfilled" }), q({ status: "open", demandId: "x" })])).toHaveLength(1);
  });
});
