import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { minidmFallenUmschlag, stempleMinidmFallen, stempleMinidmFallenNeuesSpiel } from "@/lib/resolve/minidm-fallen";

const spielstand = () => ({ scenarioMeta: { gameMode: "battle" }, season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", matchdayResults: [] } }) as never;

describe("minidm-fallen: nur neue Spiele, mit Rueckweg", () => {
  let vorher: string | undefined;
  beforeEach(() => {
    vorher = process.env.OLY_MINIDM_FALLEN;
    delete process.env.OLY_MINIDM_FALLEN;
  });
  afterEach(() => {
    if (vorher === undefined) delete process.env.OLY_MINIDM_FALLEN;
    else process.env.OLY_MINIDM_FALLEN = vorher;
  });

  it("laesst einen alten Stand beim Laden ohne Regel", () => {
    expect(minidmFallenUmschlag(stempleMinidmFallen(spielstand()))).toEqual({});
  });

  it("stempelt neue Spiele und nimmt den Rueckweg", () => {
    const neu = stempleMinidmFallenNeuesSpiel(spielstand());
    expect(minidmFallenUmschlag(neu)).toEqual({ minidmFallen: "an" });
    process.env.OLY_MINIDM_FALLEN = "alt";
    expect(minidmFallenUmschlag(stempleMinidmFallenNeuesSpiel(spielstand()))).toEqual({});
  });
});
