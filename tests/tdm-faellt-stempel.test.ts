import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tdmFaelltUmschlag, stempleTdmFaellt, stempleTdmFaelltNeuesSpiel } from "@/lib/resolve/tdm-faellt";

const spielstand = () => ({ scenarioMeta: { gameMode: "battle" }, season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", matchdayResults: [] } }) as never;

describe("tdm-faellt: nur neue Spiele, mit Rueckweg", () => {
  let vorher: string | undefined;
  beforeEach(() => {
    vorher = process.env.OLY_TDM_FAELLT;
    delete process.env.OLY_TDM_FAELLT;
  });
  afterEach(() => {
    if (vorher === undefined) delete process.env.OLY_TDM_FAELLT;
    else process.env.OLY_TDM_FAELLT = vorher;
  });

  it("laesst einen alten Stand beim Laden ohne Regel", () => {
    expect(tdmFaelltUmschlag(stempleTdmFaellt(spielstand()))).toEqual({});
  });

  it("stempelt neue Spiele und nimmt den Rueckweg", () => {
    const neu = stempleTdmFaelltNeuesSpiel(spielstand());
    expect(tdmFaelltUmschlag(neu)).toEqual({ tdmFaellt: "an" });
    process.env.OLY_TDM_FAELLT = "alt";
    expect(tdmFaelltUmschlag(stempleTdmFaelltNeuesSpiel(spielstand()))).toEqual({});
  });
});
