import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { climbingWertungFuer, climbingWertungSchalter, stempleClimbingWertung } from "@/lib/resolve/climbing-wertung";

const ENV = ["OLY_CLIMBING_WERTUNG", "NEXT_PUBLIC_OLY_CLIMBING_WERTUNG"] as const;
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

describe("climbing-wertung: Stempel und Rueckweg", () => {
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
    expect(climbingWertungSchalter()).toBe("neu");
    process.env.OLY_CLIMBING_WERTUNG = "alt";
    expect(climbingWertungSchalter()).toBe("alt");
    process.env.OLY_CLIMBING_WERTUNG = "irgendwas";
    expect(climbingWertungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleClimbingWertung(spielstand());
    expect(gs.seasonState.climbingWertung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleClimbingWertung(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleClimbingWertung(spielstand(["md-1"]));
    expect(climbingWertungFuer(gs, "md-1")).toBe("alt");
    expect(climbingWertungFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleClimbingWertung(spielstand());
    process.env.OLY_CLIMBING_WERTUNG = "alt";
    const mitRueckweg = stempleClimbingWertung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(climbingWertungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(climbingWertungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: die Regel gilt dort nie (nur Battle)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(climbingWertungFuer(stempleClimbingWertung(gs), "md1")).toBe("alt");
  });
});
