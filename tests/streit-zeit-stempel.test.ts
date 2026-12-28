import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { streitZeitAktivFuer, streitZeitFuer, streitZeitSchalter, streitZeitUmschlag, stempleStreitZeit, stempleStreitZeitNeuesSpiel } from "@/lib/resolve/streit-zeit";

const ENV = ["OLY_STREIT_ZEIT", "NEXT_PUBLIC_OLY_STREIT_ZEIT"] as const;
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

describe("streit-zeit: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(streitZeitSchalter()).toBe("neu");
    process.env.OLY_STREIT_ZEIT = "alt";
    expect(streitZeitSchalter()).toBe("alt");
    process.env.OLY_STREIT_ZEIT = "irgendwas";
    expect(streitZeitSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, Umschlag nur für betroffene Disziplinen", () => {
    const gs = stempleStreitZeitNeuesSpiel(spielstand());
    expect(gs.seasonState.streitZeit).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(streitZeitUmschlag(gs, "wettessen", "md-1")).toEqual({ streitZeit: "neu" });
    expect(streitZeitUmschlag(gs, "hockey", "md-1")).toEqual({});
  });

  it("laufendes Spiel: angefangene Saison alt, ab der nächsten Saison von selbst neu", () => {
    const mitten = stempleStreitZeit(spielstand(["md-1"]));
    expect(streitZeitFuer(mitten, "md-2")).toBe("alt");
    const naechste = stempleStreitZeit({
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-2", matchdayIds: ["md-1", "md-2"] },
      seasonState: { ...(mitten as { seasonState: object }).seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(streitZeitFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rückweg und Notbremse", () => {
    const gs = stempleStreitZeitNeuesSpiel(spielstand());
    process.env.OLY_STREIT_ZEIT = "alt-sofort";
    expect(streitZeitAktivFuer(gs, "md-1")).toBe(false);
    process.env.OLY_STREIT_ZEIT = "alt";
    const alt = spielstand();
    expect(stempleStreitZeitNeuesSpiel(alt)).toBe(alt);
  });
});
