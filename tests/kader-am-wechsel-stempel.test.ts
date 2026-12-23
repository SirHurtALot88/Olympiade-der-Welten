import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaderAmWechselFuer, kaderAmWechselSchalter, stempleKaderAmWechsel } from "@/lib/resolve/kader-am-wechsel";

const ENV = ["OLY_KADER_AM_WECHSEL", "NEXT_PUBLIC_OLY_KADER_AM_WECHSEL"] as const;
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

describe("kader-am-wechsel: Stempel und Rueckweg", () => {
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
    expect(kaderAmWechselSchalter()).toBe("neu");
    process.env.OLY_KADER_AM_WECHSEL = "alt";
    expect(kaderAmWechselSchalter()).toBe("alt");
    process.env.OLY_KADER_AM_WECHSEL = "irgendwas";
    expect(kaderAmWechselSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKaderAmWechsel(spielstand());
    expect(gs.seasonState.kaderAmWechsel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKaderAmWechsel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKaderAmWechsel(spielstand(["md-1"]));
    expect(kaderAmWechselFuer(gs, "md-1")).toBe("alt");
    expect(kaderAmWechselFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKaderAmWechsel(spielstand());
    process.env.OLY_KADER_AM_WECHSEL = "alt";
    const mitRueckweg = stempleKaderAmWechsel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kaderAmWechselFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kaderAmWechselFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
