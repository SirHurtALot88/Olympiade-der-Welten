import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gehaltskurveAktivFuer, gehaltskurveNotbremse, gehaltskurveFuer, gehaltskurveSchalter, stempleGehaltskurve } from "@/lib/resolve/gehaltskurve";

const ENV = ["OLY_GEHALTSKURVE", "NEXT_PUBLIC_OLY_GEHALTSKURVE"] as const;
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

describe("gehaltskurve: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu (Standard seit 19.12.), neu/an = neu, alt/aus = alt", () => {
    expect(gehaltskurveSchalter()).toBe("neu");
    process.env.OLY_GEHALTSKURVE = "neu";
    expect(gehaltskurveSchalter()).toBe("neu");
    process.env.OLY_GEHALTSKURVE = "alt";
    expect(gehaltskurveSchalter()).toBe("alt");
    process.env.OLY_GEHALTSKURVE = "alt-sofort";
    expect(gehaltskurveSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn auf neu (Standard), idempotent", () => {
    const gs = stempleGehaltskurve(spielstand());
    expect(gs.seasonState.gehaltskurve).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleGehaltskurve(gs)).toBe(gs);
    expect(gehaltskurveFuer(gs, "md-1")).toBe("neu");
    expect(gehaltskurveAktivFuer(gs, "md-1")).toBe(true);
  });

  it("neues Spiel mit Rueckweg alt: Stempel alt, nichts aktiv", () => {
    process.env.OLY_GEHALTSKURVE = "alt";
    const gs = stempleGehaltskurve(spielstand());
    expect(gs.seasonState.gehaltskurve).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(gehaltskurveAktivFuer(gs, "md-1")).toBe(false);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt auf neu (Standard)", () => {
    const gs = stempleGehaltskurve(spielstand(["md-1"]));
    expect(gehaltskurveFuer(gs, "md-1")).toBe("alt");
    expect(gehaltskurveFuer(gs, "md-2")).toBe("neu");
    expect(gehaltskurveAktivFuer(gs, "md-2")).toBe(true);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_GEHALTSKURVE = "neu";
    const gs = stempleGehaltskurve(spielstand());
    process.env.OLY_GEHALTSKURVE = "alt";
    const mitRueckweg = stempleGehaltskurve({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(gehaltskurveFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(gehaltskurveFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse alt-sofort: auch ein gebuchter neu-Spieltag gilt sofort nicht mehr als neu", () => {
    process.env.OLY_GEHALTSKURVE = "neu";
    const gs = stempleGehaltskurve(spielstand());
    expect(gehaltskurveAktivFuer(gs, "md-1")).toBe(true);
    process.env.OLY_GEHALTSKURVE = "alt-sofort";
    expect(gehaltskurveNotbremse()).toBe(true);
    expect(gehaltskurveAktivFuer(gs, "md-1")).toBe(false);
  });

  it("Manager-Spielstand wird wie jeder andere gestempelt (Regel nicht nur Battle)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect((stempleGehaltskurve(gs) as { seasonState: { gehaltskurve?: unknown } }).seasonState.gehaltskurve).toBeTruthy();
  });
});
