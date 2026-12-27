import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  wettessenGerichteAktivFuer,
  wettessenGerichteFuer,
  wettessenGerichteSchalter,
  wettessenGerichteUmschlag,
  stempleWettessenGerichte,
  stempleWettessenGerichteNeuesSpiel,
} from "@/lib/resolve/wettessen-gerichte";

const ENV = ["OLY_WETTESSEN_GERICHTE", "NEXT_PUBLIC_OLY_WETTESSEN_GERICHTE"] as const;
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

describe("wettessen-gerichte: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt = Rueckweg", () => {
    expect(wettessenGerichteSchalter()).toBe("neu");
    process.env.OLY_WETTESSEN_GERICHTE = "neu";
    expect(wettessenGerichteSchalter()).toBe("neu");
    process.env.OLY_WETTESSEN_GERICHTE = "alt";
    expect(wettessenGerichteSchalter()).toBe("alt");
  });

  it("Rueckweg alt: auch ein neues Spiel bleibt unveraendert", () => {
    process.env.OLY_WETTESSEN_GERICHTE = "alt";
    const gs = spielstand();
    expect(stempleWettessenGerichteNeuesSpiel(gs)).toBe(gs);
    expect(stempleWettessenGerichte(gs)).toBe(gs);
  });

  it("alter Spielstand bleibt unveraendert, auch mit Schalter neu", () => {
    process.env.OLY_WETTESSEN_GERICHTE = "neu";
    const gs = spielstand(["md-1"]);
    expect(stempleWettessenGerichte(gs)).toBe(gs);
    expect(wettessenGerichteFuer(gs, "md-2")).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    process.env.OLY_WETTESSEN_GERICHTE = "neu";
    const gs = stempleWettessenGerichteNeuesSpiel(spielstand());
    expect(gs.seasonState.wettessenGerichte).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleWettessenGerichte(gs)).toBe(gs);
    expect(wettessenGerichteAktivFuer(gs, "md-1")).toBe(true);
  });

  it("Rueckweg wirkt ab dem naechsten Spieltag, Notbremse sofort", () => {
    process.env.OLY_WETTESSEN_GERICHTE = "neu";
    const gs = stempleWettessenGerichteNeuesSpiel(spielstand());
    process.env.OLY_WETTESSEN_GERICHTE = "alt";
    const zurueck = stempleWettessenGerichte({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(wettessenGerichteFuer(zurueck, "md-1")).toBe("neu");
    expect(wettessenGerichteFuer(zurueck, "md-2")).toBe("alt");
    process.env.OLY_WETTESSEN_GERICHTE = "alt-sofort";
    expect(wettessenGerichteAktivFuer(gs, "md-1")).toBe(false);
  });

  it("Umschlag nur fürs Wettessen", () => {
    const gs = stempleWettessenGerichteNeuesSpiel(spielstand());
    expect(wettessenGerichteUmschlag(gs, "wettessen", "md-1")).toEqual({ wettessenGerichte: "an" });
    expect(wettessenGerichteUmschlag(gs, "alle", "md-1")).toEqual({ wettessenGerichte: "an" });
    expect(wettessenGerichteUmschlag(gs, "hockey", "md-1")).toEqual({});
    expect(wettessenGerichteUmschlag(spielstand(), "wettessen", "md-1")).toEqual({});
  });
});
