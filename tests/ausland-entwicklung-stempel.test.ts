import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandEntwicklungFuer, auslandEntwicklungSchalter, stempleAuslandEntwicklung } from "@/lib/resolve/ausland-entwicklung";

const ENV = ["OLY_AUSLAND_ENTWICKLUNG", "NEXT_PUBLIC_OLY_AUSLAND_ENTWICKLUNG"] as const;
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

describe("ausland-entwicklung: Stempel und Rueckweg", () => {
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
    expect(auslandEntwicklungSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_ENTWICKLUNG = "alt";
    expect(auslandEntwicklungSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_ENTWICKLUNG = "irgendwas";
    expect(auslandEntwicklungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAuslandEntwicklung(spielstand());
    expect(gs.seasonState.auslandEntwicklung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAuslandEntwicklung(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleAuslandEntwicklung(spielstand(["md-1"]));
    expect(auslandEntwicklungFuer(gs, "md-1")).toBe("alt");
    expect(auslandEntwicklungFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAuslandEntwicklung(spielstand());
    process.env.OLY_AUSLAND_ENTWICKLUNG = "alt";
    const mitRueckweg = stempleAuslandEntwicklung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(auslandEntwicklungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(auslandEntwicklungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt nicht", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(auslandEntwicklungFuer(stempleAuslandEntwicklung(gs), "md-1")).toBe("alt");
  });
});
