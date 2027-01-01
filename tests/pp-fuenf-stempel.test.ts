import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hebeTagesbesten, ppFuenfFuer, ppFuenfSchalter, stemplePpFuenf } from "@/lib/resolve/pp-fuenf";

const ENV = ["OLY_PP_FUENF", "NEXT_PUBLIC_OLY_PP_FUENF"] as const;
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

describe("pp-fuenf: Stempel und Rueckweg", () => {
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
    expect(ppFuenfSchalter()).toBe("neu");
    process.env.OLY_PP_FUENF = "alt";
    expect(ppFuenfSchalter()).toBe("alt");
    process.env.OLY_PP_FUENF = "irgendwas";
    expect(ppFuenfSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stemplePpFuenf(spielstand());
    expect(gs.seasonState.ppFuenf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stemplePpFuenf(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stemplePpFuenf(spielstand(["md-1"]));
    expect(ppFuenfFuer(gs, "md-1")).toBe("alt");
    expect(ppFuenfFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stemplePpFuenf(spielstand());
    process.env.OLY_PP_FUENF = "alt";
    const mitRueckweg = stemplePpFuenf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(ppFuenfFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(ppFuenfFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand rechnet immer alt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(ppFuenfFuer(stemplePpFuenf(gs), "md-1")).toBe("alt");
  });
});

describe("pp-fuenf: 5,0 erreichbar", () => {
  it("Tagesbester mit klarem Vorsprung in der Wertung bekommt 5,0, alle anderen bleiben", () => {
    const pp = new Map([["a", 4.5], ["b", 4.4], ["c", 2]]);
    expect([...hebeTagesbesten(pp, new Map([["a", 130], ["b", 100], ["c", 200]])).values()]).toEqual([5, 4.4, 2]);
    expect(hebeTagesbesten(pp, new Map([["a", 110], ["b", 100]]))).toBe(pp);
  });

  it("geteilter Bestwert: hoechstens einer, der mit der hoechsten Wertung", () => {
    const pp = new Map([["a", 4.5], ["b", 4.5], ["c", 4.5]]);
    expect([...hebeTagesbesten(pp, new Map([["a", 90], ["b", 130], ["c", 100]])).values()]).toEqual([4.5, 5, 4.5]);
  });
});
