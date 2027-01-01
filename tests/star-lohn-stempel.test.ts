import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { starLohnAktivFuer, starLohnFuer, starLohnSchalter, stempleStarLohn } from "@/lib/resolve/star-lohn";

const ENV = ["OLY_STAR_LOHN", "NEXT_PUBLIC_OLY_STAR_LOHN"] as const;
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

describe("star-lohn: Stempel und Rueckweg", () => {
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
    expect(starLohnSchalter()).toBe("neu");
    process.env.OLY_STAR_LOHN = "alt";
    expect(starLohnSchalter()).toBe("alt");
    process.env.OLY_STAR_LOHN = "irgendwas";
    expect(starLohnSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleStarLohn(spielstand());
    expect(gs.seasonState.starLohn).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleStarLohn(gs)).toBe(gs);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt", () => {
    const gs = stempleStarLohn(spielstand(["md-1"]));
    expect(starLohnFuer(gs, "md-1")).toBe("alt");
    expect(starLohnFuer(gs, "md-2")).toBe("alt");
    expect(starLohnAktivFuer(gs)).toBe(false);
  });

  it("ohne Stempel ist die Regel aus", () => {
    expect(starLohnAktivFuer(spielstand())).toBe(false);
    expect(starLohnAktivFuer(stempleStarLohn(spielstand()))).toBe(true);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleStarLohn(spielstand());
    process.env.OLY_STAR_LOHN = "alt";
    const mitRueckweg = stempleStarLohn({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(starLohnFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(starLohnFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
