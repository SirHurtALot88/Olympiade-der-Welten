import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaufZusageFuer, kaufZusageSchalter, stempleKaufZusage } from "@/lib/resolve/kauf-zusage";

const ENV = ["OLY_KAUF_ZUSAGE", "NEXT_PUBLIC_OLY_KAUF_ZUSAGE"] as const;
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

describe("kauf-zusage: Stempel und Rueckweg", () => {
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
    expect(kaufZusageSchalter()).toBe("neu");
    process.env.OLY_KAUF_ZUSAGE = "alt";
    expect(kaufZusageSchalter()).toBe("alt");
    process.env.OLY_KAUF_ZUSAGE = "irgendwas";
    expect(kaufZusageSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKaufZusage(spielstand());
    expect(gs.seasonState.kaufZusage).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKaufZusage(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKaufZusage(spielstand(["md-1"]));
    expect(kaufZusageFuer(gs, "md-1")).toBe("alt");
    expect(kaufZusageFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKaufZusage(spielstand());
    process.env.OLY_KAUF_ZUSAGE = "alt";
    const mitRueckweg = stempleKaufZusage({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kaufZusageFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kaufZusageFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Spielmodus, nicht nur im Battle-Modus", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(kaufZusageFuer(stempleKaufZusage(gs))).toBe("neu");
  });
});
