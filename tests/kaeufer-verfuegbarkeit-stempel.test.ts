import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaeuferVerfuegbarkeitAktiv } from "@/lib/ai/kaeufer-gebot";
import { kaeuferVerfuegbarkeitFuer, kaeuferVerfuegbarkeitSchalter, stempleKaeuferVerfuegbarkeit } from "@/lib/resolve/kaeufer-verfuegbarkeit";

const ENV = ["OLY_KAEUFER_VERFUEGBARKEIT", "NEXT_PUBLIC_OLY_KAEUFER_VERFUEGBARKEIT"] as const;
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

describe("kaeufer-verfuegbarkeit: Stempel und Rueckweg", () => {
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
    expect(kaeuferVerfuegbarkeitSchalter()).toBe("alt");
    process.env.OLY_KAEUFER_VERFUEGBARKEIT = "neu";
    expect(kaeuferVerfuegbarkeitSchalter()).toBe("neu");
    process.env.OLY_KAEUFER_VERFUEGBARKEIT = "alt";
    expect(kaeuferVerfuegbarkeitSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn (Standard alt), idempotent", () => {
    const gs = stempleKaeuferVerfuegbarkeit(spielstand());
    expect(gs.seasonState.kaeuferVerfuegbarkeit).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleKaeuferVerfuegbarkeit(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt auf neu", () => {
    process.env.OLY_KAEUFER_VERFUEGBARKEIT = "neu";
    const gs = stempleKaeuferVerfuegbarkeit(spielstand(["md-1"]));
    expect(kaeuferVerfuegbarkeitFuer(gs, "md-1")).toBe("alt");
    expect(kaeuferVerfuegbarkeitFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_KAEUFER_VERFUEGBARKEIT = "neu";
    const gs = stempleKaeuferVerfuegbarkeit(spielstand());
    process.env.OLY_KAEUFER_VERFUEGBARKEIT = "alt";
    const mitRueckweg = stempleKaeuferVerfuegbarkeit({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kaeuferVerfuegbarkeitFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kaeuferVerfuegbarkeitFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("ohne Oberschalter OLY_VERHANDLUNG=neu und ohne Stempel kaeuferGebot bleibt KB1b aus, auch bei eigenem Stempel neu", () => {
    process.env.OLY_KAEUFER_VERFUEGBARKEIT = "neu";
    const gs = stempleKaeuferVerfuegbarkeit(spielstand());
    expect(kaeuferVerfuegbarkeitFuer(gs, "md-1")).toBe("neu");
    expect(kaeuferVerfuegbarkeitAktiv(gs as never, "md-1")).toBe(false);
  });
});
