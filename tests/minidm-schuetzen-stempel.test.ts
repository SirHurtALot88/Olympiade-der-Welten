import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { minidmSchuetzenUmschlag, stempleMinidmSchuetzen, stempleMinidmSchuetzenNeuesSpiel } from "@/lib/resolve/minidm-schuetzen";

const spielstand = () => ({ scenarioMeta: { gameMode: "battle" }, season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", matchdayResults: [] } }) as never;

describe("minidm-schuetzen: nur neue Spiele, mit Rueckweg", () => {
  let vorher: string | undefined;
  beforeEach(() => {
    vorher = process.env.OLY_MINIDM_SCHUETZEN;
    delete process.env.OLY_MINIDM_SCHUETZEN;
  });
  afterEach(() => {
    if (vorher === undefined) delete process.env.OLY_MINIDM_SCHUETZEN;
    else process.env.OLY_MINIDM_SCHUETZEN = vorher;
  });

  it("laesst einen alten Stand beim Laden ohne Regel", () => {
    expect(minidmSchuetzenUmschlag(stempleMinidmSchuetzen(spielstand()))).toEqual({});
  });

  it("stempelt neue Spiele und nimmt den Rueckweg", () => {
    const neu = stempleMinidmSchuetzenNeuesSpiel(spielstand());
    expect(minidmSchuetzenUmschlag(neu)).toEqual({ minidmSchuetzen: "an" });
    process.env.OLY_MINIDM_SCHUETZEN = "alt";
    expect(minidmSchuetzenUmschlag(stempleMinidmSchuetzenNeuesSpiel(spielstand()))).toEqual({});
  });
});
