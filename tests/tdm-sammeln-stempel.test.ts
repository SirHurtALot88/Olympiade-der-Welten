import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tdmSammelnUmschlag, stempleTdmSammeln, stempleTdmSammelnNeuesSpiel } from "@/lib/resolve/tdm-sammeln";

const spielstand = () => ({ scenarioMeta: { gameMode: "battle" }, season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", matchdayResults: [] } }) as never;

describe("tdm-sammeln: nur neue Spiele, mit Rueckweg", () => {
  let vorher: string | undefined;
  beforeEach(() => {
    vorher = process.env.OLY_TDM_SAMMELN;
    delete process.env.OLY_TDM_SAMMELN;
  });
  afterEach(() => {
    if (vorher === undefined) delete process.env.OLY_TDM_SAMMELN;
    else process.env.OLY_TDM_SAMMELN = vorher;
  });

  it("laesst einen alten Stand beim Laden ohne Regel", () => {
    expect(tdmSammelnUmschlag(stempleTdmSammeln(spielstand()))).toEqual({});
  });

  it("stempelt neue Spiele und nimmt den Rueckweg", () => {
    const neu = stempleTdmSammelnNeuesSpiel(spielstand());
    expect(tdmSammelnUmschlag(neu)).toEqual({ tdmSammeln: "an" });
    process.env.OLY_TDM_SAMMELN = "alt";
    expect(tdmSammelnUmschlag(stempleTdmSammelnNeuesSpiel(spielstand()))).toEqual({});
  });
});
