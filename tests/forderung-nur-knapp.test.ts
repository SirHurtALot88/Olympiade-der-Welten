import { describe, expect, it } from "vitest";

import { istKnappeForderung } from "@/lib/morale/forderungs-anzeige";

describe("Forderungs-Marke erst, wenn es knapp wird", () => {
  it("offen drängt nicht, hinter dem Soll oder ignoriert schon", () => {
    expect(istKnappeForderung({ demand: { status: "open" } })).toBe(false);
    expect(istKnappeForderung({ demand: { status: "at_risk" } })).toBe(true);
    expect(istKnappeForderung({ demand: { status: "failed" } })).toBe(true);
  });
});
