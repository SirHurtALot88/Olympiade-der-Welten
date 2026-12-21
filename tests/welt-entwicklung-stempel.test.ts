import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { weltEntwicklungFuer, weltEntwicklungSchalter, stempleWeltEntwicklung } from "@/lib/resolve/welt-entwicklung";

const ENV = ["OLY_WELT_ENTWICKLUNG", "NEXT_PUBLIC_OLY_WELT_ENTWICKLUNG"] as const;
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

describe("welt-entwicklung: Stempel und Rueckweg", () => {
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
    expect(weltEntwicklungSchalter()).toBe("neu");
    process.env.OLY_WELT_ENTWICKLUNG = "alt";
    expect(weltEntwicklungSchalter()).toBe("alt");
    process.env.OLY_WELT_ENTWICKLUNG = "irgendwas";
    expect(weltEntwicklungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleWeltEntwicklung(spielstand());
    expect(gs.seasonState.weltEntwicklung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleWeltEntwicklung(gs)).toBe(gs);
  });

  it("laufender Spielstand: bleibt bis zum Saisonwechsel alt (neuErstAbSaisonwechsel)", () => {
    const gs = stempleWeltEntwicklung(spielstand(["md-1"]));
    expect(weltEntwicklungFuer(gs, "md-1")).toBe("alt");
    expect(weltEntwicklungFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleWeltEntwicklung(spielstand());
    process.env.OLY_WELT_ENTWICKLUNG = "alt";
    const mitRueckweg = stempleWeltEntwicklung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(weltEntwicklungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(weltEntwicklungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Stempel \"gilt nicht\", nie die Welt-Entwicklung", () => {
    const gs = stempleWeltEntwicklung({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(gs.seasonState.weltEntwicklung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(weltEntwicklungFuer(gs, "md-1")).toBe("alt");
  });
});
