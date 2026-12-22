import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandLohnFuer, auslandLohnSchalter, stempleAuslandLohn, stempleAuslandLohnNeuesSpiel } from "@/lib/resolve/ausland-lohn";

const ENV = ["OLY_AUSLAND_LOHN", "NEXT_PUBLIC_OLY_AUSLAND_LOHN"] as const;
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

describe("ausland-lohn: Stempel und Rueckweg", () => {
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
    expect(auslandLohnSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_LOHN = "alt";
    expect(auslandLohnSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_LOHN = "irgendwas";
    expect(auslandLohnSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandLohnNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandLohn).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandLohn(gs)).toBe(gs);
  });

  it("laufender Spielstand bleibt alt, egal was der Server sagt", () => {
    const gs = stempleAuslandLohn(spielstand(["md-1"]));
    expect(auslandLohnFuer(gs, "md-1")).toBe("alt");
    expect(auslandLohnFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAuslandLohnNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_LOHN = "alt";
    const mitRueckweg = stempleAuslandLohn({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(auslandLohnFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(auslandLohnFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand bleibt bei der alten Regel", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(auslandLohnFuer(stempleAuslandLohn(gs), "md-1")).toBe("alt");
  });
});
