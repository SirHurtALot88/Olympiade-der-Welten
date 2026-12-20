import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandTopfFuer, auslandTopfSchalter, stempleAuslandTopf } from "@/lib/resolve/ausland-topf";

const ENV = ["OLY_AUSLAND_TOPF", "NEXT_PUBLIC_OLY_AUSLAND_TOPF"] as const;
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

describe("ausland-topf: Stempel und Rueckweg", () => {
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
    expect(auslandTopfSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_TOPF = "alt";
    expect(auslandTopfSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_TOPF = "irgendwas";
    expect(auslandTopfSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAuslandTopf(spielstand());
    expect(gs.seasonState.auslandTopf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAuslandTopf(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleAuslandTopf(spielstand(["md-1"]));
    expect(auslandTopfFuer(gs, "md-1")).toBe("alt");
    expect(auslandTopfFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleAuslandTopf({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(auslandTopfFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAuslandTopf(spielstand());
    process.env.OLY_AUSLAND_TOPF = "alt";
    const mitRueckweg = stempleAuslandTopf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(auslandTopfFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(auslandTopfFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(auslandTopfFuer(stempleAuslandTopf(gs), "md-1")).toBe("alt");
  });
});
