/** Paket 12: Wer selbst ueber sein Geld entscheidet, bekommt keinen Pflichtkredit; die Finanztexte duerfen ihn dann nicht versprechen. */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { bekommtPflichtkredit, entscheidetUeberGeldSelbst } from "@/lib/finance/geld-selbst";

function stand(einstellung: Record<string, unknown>, abgangsRegeln: boolean): GameState {
  return {
    teams: [{ teamId: "V-W" }],
    seasonState: { teamControlSettings: { "V-W": { teamId: "V-W", ...einstellung } }, ...(abgangsRegeln ? { abgangsRegeln: { ursprung: "neu" } } : {}) },
  } as unknown as GameState;
}

describe("Pflichtkredit nur fuer Teams, die ihr Geld nicht selbst fuehren", () => {
  it("KI-Team: Pflichtkredit kommt", () => {
    const state = stand({ controlMode: "ai" }, true);
    expect(entscheidetUeberGeldSelbst(state, "V-W")).toBe(false);
    expect(bekommtPflichtkredit(state, "V-W")).toBe(true);
  });

  it("menschliches Team mit Stempel: kein Pflichtkredit", () => {
    const state = stand({ controlMode: "manual" }, true);
    expect(entscheidetUeberGeldSelbst(state, "V-W")).toBe(true);
    expect(bekommtPflichtkredit(state, "V-W")).toBe(false);
  });

  it("menschliches Team ohne Stempel (alte Spiele): Pflichtkredit wie bisher", () => {
    expect(bekommtPflichtkredit(stand({ controlMode: "manual" }, false), "V-W")).toBe(true);
  });
});
