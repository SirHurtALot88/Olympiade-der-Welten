import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tdmAnteileUmschlag, stempleTdmAnteile, stempleTdmAnteileNeuesSpiel } from "@/lib/resolve/tdm-anteile";

const spielstand = () => ({ scenarioMeta: { gameMode: "battle" }, season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", matchdayResults: [] } }) as never;

describe("tdm-anteile: nur neue Spiele, mit Rueckweg", () => {
  let vorher: string | undefined;
  beforeEach(() => {
    vorher = process.env.OLY_TDM_ANTEILE;
    delete process.env.OLY_TDM_ANTEILE;
  });
  afterEach(() => {
    if (vorher === undefined) delete process.env.OLY_TDM_ANTEILE;
    else process.env.OLY_TDM_ANTEILE = vorher;
  });

  it("laesst einen alten Stand beim Laden ohne Regel", () => {
    expect(tdmAnteileUmschlag(stempleTdmAnteile(spielstand()))).toEqual({});
  });

  it("stempelt neue Spiele und nimmt den Rueckweg", () => {
    const neu = stempleTdmAnteileNeuesSpiel(spielstand());
    expect(tdmAnteileUmschlag(neu)).toEqual({ tdmAnteile: "an" });
    process.env.OLY_TDM_ANTEILE = "alt";
    expect(tdmAnteileUmschlag(stempleTdmAnteileNeuesSpiel(spielstand()))).toEqual({});
  });
});
