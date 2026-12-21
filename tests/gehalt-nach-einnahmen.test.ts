import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", () => ({ erwarteterSponsorFuerKaufplanung: () => 80 }));

import { GEHALT_HARTE_SPERRE, GEHALT_ZIELGEHALT_TOLERANZ, GEHALT_ZIELQUOTE, gehaltBasisNeuFuer } from "@/lib/finance/gehalt-nach-einnahmen";

function spielstand(regel: "alt" | "neu" | null) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      vorstandGehaltBasis: regel ? { seasonId: "season-1", wechsel: [{ ab: null, format: regel }], ...(regel === "neu" ? { ursprung: "neu" } : {}) } : null,
    },
  } as never;
}

describe("Vorstand: Gehalt nach Einnahmen", () => {
  it("Basis ist die Zielquote der Einnahmen, das Zielgehalt hebt sie nur um die Toleranz", () => {
    const gs = spielstand("neu");
    const klein = gehaltBasisNeuFuer(gs, "t1", 10)!;
    expect(klein.einnahmen).toBe(80);
    expect(klein.basis).toBeCloseTo(80 * GEHALT_ZIELQUOTE, 6);
    const hoch = gehaltBasisNeuFuer(gs, "t1", 500)!;
    expect(hoch.basis).toBeCloseTo(80 * GEHALT_ZIELQUOTE * (1 + GEHALT_ZIELGEHALT_TOLERANZ), 6);
    const mittel = gehaltBasisNeuFuer(gs, "t1", 64)!;
    expect(mittel.basis).toBeCloseTo(64, 6);
  });

  it("harte Sperre: 80 Einnahmen erlauben hoechstens 88", () => {
    const r = gehaltBasisNeuFuer(spielstand("neu"), "t1", 0)!;
    expect(r.sperre).toBeCloseTo(88, 6);
    expect(GEHALT_HARTE_SPERRE).toBe(1.1);
  });

  it("ohne Stempel oder mit Rueckweg gilt die alte Rechnung", () => {
    expect(gehaltBasisNeuFuer(spielstand("alt"), "t1", 10)).toBeNull();
    expect(gehaltBasisNeuFuer(spielstand(null), "t1", 10)).toBeNull();
  });
});
