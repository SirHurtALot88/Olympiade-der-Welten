import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startVertrauenFuer, startVertrauenSchalter, stempleStartVertrauen } from "@/lib/resolve/start-vertrauen";

const ENV = ["OLY_START_VERTRAUEN", "NEXT_PUBLIC_OLY_START_VERTRAUEN"] as const;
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

describe("start-vertrauen: Stempel und Rueckweg", () => {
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
    expect(startVertrauenSchalter()).toBe("neu");
    process.env.OLY_START_VERTRAUEN = "alt";
    expect(startVertrauenSchalter()).toBe("alt");
    process.env.OLY_START_VERTRAUEN = "irgendwas";
    expect(startVertrauenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleStartVertrauen(spielstand());
    expect(gs.seasonState.startVertrauen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleStartVertrauen(gs)).toBe(gs);
  });

  it("laufender Spielstand: behaelt sein Startvertrauen, die Regel gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleStartVertrauen(spielstand(["md-1"]));
    expect(startVertrauenFuer(gs, "md-1")).toBe("alt");
    expect(startVertrauenFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleStartVertrauen(spielstand());
    process.env.OLY_START_VERTRAUEN = "alt";
    const mitRueckweg = stempleStartVertrauen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(startVertrauenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(startVertrauenFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt auch im Manager-Spielstand", () => {
    const gs = stempleStartVertrauen({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(startVertrauenFuer(gs, "md-1")).toBe("neu");
  });
});
