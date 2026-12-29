import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sponsorTypenFuer, sponsorTypenSchalter, stempleSponsorTypen } from "@/lib/resolve/sponsor-typen";

const ENV = ["OLY_SPONSOR_TYPEN", "NEXT_PUBLIC_OLY_SPONSOR_TYPEN"] as const;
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

describe("sponsor-typen: Stempel und Rueckweg", () => {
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
    expect(sponsorTypenSchalter()).toBe("neu");
    process.env.OLY_SPONSOR_TYPEN = "alt";
    expect(sponsorTypenSchalter()).toBe("alt");
    process.env.OLY_SPONSOR_TYPEN = "irgendwas";
    expect(sponsorTypenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSponsorTypen(spielstand());
    expect(gs.seasonState.sponsorTypen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSponsorTypen(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleSponsorTypen(spielstand(["md-1"]));
    expect(sponsorTypenFuer(gs, "md-1")).toBe("alt");
    expect(sponsorTypenFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSponsorTypen(spielstand());
    process.env.OLY_SPONSOR_TYPEN = "alt";
    const mitRueckweg = stempleSponsorTypen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(sponsorTypenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(sponsorTypenFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleSponsorTypen(gs)).toBe(gs);
  });
});
