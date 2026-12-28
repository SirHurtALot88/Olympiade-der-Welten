import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MENSCHEN_TEILE,
  menschenRegelFuer,
  menschenTeilAktiv,
  stempleMenschenRegel,
  stempleMenschenRegelNeuesSpiel,
} from "@/lib/resolve/menschen-regel";

const ENV = ["OLY_MENSCHEN", "NEXT_PUBLIC_OLY_MENSCHEN", "OLY_MENSCHEN_AUS", "NEXT_PUBLIC_OLY_MENSCHEN_AUS"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

function mitGewertet(gs: unknown, gewertet: string[]) {
  const stand = gs as { seasonState: object };
  return {
    ...stand,
    seasonState: { ...stand.seasonState, matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("menschen-regel: Stempel, Teile und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("ein neues Spiel bekommt genau die gebauten Teile", () => {
    expect([...MENSCHEN_TEILE].sort()).toEqual(["ansage", "beziehungen", "chronik", "derby", "form", "freundschaft-moral", "frust", "gespraech", "kabine", "kabine-paare", "karriere", "moral-verhalten", "sponsortermin", "staerke", "versprechen", "wechsel-am-tisch", "zwei-ja", "wechsel-pflege", "zwei-ja"]);
    const gs = stempleMenschenRegelNeuesSpiel(spielstand());
    expect(gs.seasonState.menschenRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: [...MENSCHEN_TEILE] });
    expect(menschenTeilAktiv(gs, "gibt-es-nicht")).toBe(false);
  });

  it("ein Spiel ohne Stempel bleibt unveraendert und hat keinen Teil", () => {
    const gs = spielstand(["md-1"]);
    expect(stempleMenschenRegel(gs)).toBe(gs);
    expect(menschenRegelFuer(gs, "md-2")).toBe("alt");
    expect(menschenTeilAktiv(gs, "derby")).toBe(false);
  });

  it("neues Spiel mit Schalter alt bekommt keinen Stempel", () => {
    process.env.OLY_MENSCHEN = "alt";
    const gs = spielstand();
    expect(stempleMenschenRegelNeuesSpiel(gs, ["derby"])).toBe(gs);
  });

  it("die Teile stehen beim Anlegen fest: ein spaeter gebauter Teil kommt nicht dazu", () => {
    const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]);
    const spaeter = stempleMenschenRegelNeuesSpiel(gs, ["derby", "kabine"]);
    expect(spaeter).toBe(gs);
    expect(menschenTeilAktiv(spaeter, "derby", "md-1")).toBe(true);
    expect(menschenTeilAktiv(spaeter, "kabine", "md-1")).toBe(false);
  });

  it("OLY_MENSCHEN_AUS schaltet einzelne Teile ab und wieder ein, im Stempel sichtbar", () => {
    const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby", "chronik"]);
    process.env.OLY_MENSCHEN_AUS = "Derby";
    const aus = stempleMenschenRegel(gs);
    delete process.env.OLY_MENSCHEN_AUS; // Browser: ohne Variable zaehlt der Stempel
    expect(menschenTeilAktiv(aus, "derby")).toBe(false);
    expect(menschenTeilAktiv(aus, "chronik")).toBe(true);
    expect(menschenTeilAktiv(stempleMenschenRegel(aus), "derby")).toBe(true);
  });

  it("Rueckweg alt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt, Teile bleiben erhalten", () => {
    const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]);
    process.env.OLY_MENSCHEN = "alt";
    const zurueck = stempleMenschenRegel(mitGewertet(gs, ["md-1"]));
    expect(menschenRegelFuer(zurueck, "md-1")).toBe("neu");
    expect(menschenRegelFuer(zurueck, "md-2")).toBe("alt");
    expect(menschenTeilAktiv(zurueck, "derby", "md-2")).toBe(false);
    delete process.env.OLY_MENSCHEN;
    const wieder = stempleMenschenRegel(zurueck);
    expect(menschenTeilAktiv(wieder, "derby", "md-2")).toBe(true);
  });

  it("Notbremse wirkt sofort", () => {
    const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]);
    process.env.OLY_MENSCHEN = "aus-sofort";
    expect(menschenTeilAktiv(gs, "derby", "md-1")).toBe(false);
  });

  it("Saisonwechsel: Stempel und Teile wandern mit", () => {
    const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]) as unknown as { seasonState: object };
    const naechste = {
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-2", matchdayIds: ["md-1"] },
      seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never;
    expect(menschenTeilAktiv(naechste, "derby", "md-1")).toBe(true);
    const gestempelt = stempleMenschenRegel(naechste) as unknown as { seasonState: { menschenRegel: unknown } };
    expect(gestempelt.seasonState.menschenRegel).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: ["derby"] });
  });
});
