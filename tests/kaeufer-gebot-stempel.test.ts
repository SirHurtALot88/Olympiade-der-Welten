import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaeuferGebotAktiv } from "@/lib/ai/kaeufer-gebot";
import { kaeuferGebotFuer, kaeuferGebotSchalter, stempleKaeuferGebot } from "@/lib/resolve/kaeufer-gebot";

const ENV = ["OLY_KAEUFER_GEBOT", "NEXT_PUBLIC_OLY_KAEUFER_GEBOT"] as const;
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

describe("kaeufer-gebot: Stempel und Rueckweg", () => {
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

  it("Schalter: Standard alt, neu/an = neu, alt/aus = alt", () => {
    expect(kaeuferGebotSchalter()).toBe("alt");
    process.env.OLY_KAEUFER_GEBOT = "neu";
    expect(kaeuferGebotSchalter()).toBe("neu");
    process.env.OLY_KAEUFER_GEBOT = "alt";
    expect(kaeuferGebotSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn (Standard alt), idempotent", () => {
    const gs = stempleKaeuferGebot(spielstand());
    expect(gs.seasonState.kaeuferGebot).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleKaeuferGebot(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt auf neu", () => {
    process.env.OLY_KAEUFER_GEBOT = "neu";
    const gs = stempleKaeuferGebot(spielstand(["md-1"]));
    expect(kaeuferGebotFuer(gs, "md-1")).toBe("alt");
    expect(kaeuferGebotFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_KAEUFER_GEBOT = "neu";
    const gs = stempleKaeuferGebot(spielstand());
    process.env.OLY_KAEUFER_GEBOT = "alt";
    const mitRueckweg = stempleKaeuferGebot({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kaeuferGebotFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kaeuferGebotFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("ohne Oberschalter OLY_VERHANDLUNG=neu bleibt die Regel aus, auch bei Stempel neu", () => {
    process.env.OLY_KAEUFER_GEBOT = "neu";
    const gs = stempleKaeuferGebot(spielstand());
    expect(kaeuferGebotFuer(gs, "md-1")).toBe("neu");
    expect(kaeuferGebotAktiv(gs as never, "md-1")).toBe(false);
  });
});
