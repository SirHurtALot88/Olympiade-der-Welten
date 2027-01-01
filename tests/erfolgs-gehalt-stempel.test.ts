import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { erfolgsGehaltFuer, erfolgsGehaltSchalter, stempleErfolgsGehalt } from "@/lib/resolve/erfolgs-gehalt";

const ENV = ["OLY_ERFOLGSGEHALT", "NEXT_PUBLIC_OLY_ERFOLGSGEHALT"] as const;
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

describe("erfolgs-gehalt: Stempel und Rueckweg", () => {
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
    expect(erfolgsGehaltSchalter()).toBe("neu");
    process.env.OLY_ERFOLGSGEHALT = "alt";
    expect(erfolgsGehaltSchalter()).toBe("alt");
    process.env.OLY_ERFOLGSGEHALT = "irgendwas";
    expect(erfolgsGehaltSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleErfolgsGehalt(spielstand());
    expect(gs.seasonState.erfolgsGehalt).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleErfolgsGehalt(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleErfolgsGehalt(spielstand(["md-1"]));
    expect(erfolgsGehaltFuer(gs, "md-1")).toBe("alt");
    expect(erfolgsGehaltFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleErfolgsGehalt(spielstand());
    process.env.OLY_ERFOLGSGEHALT = "alt";
    const mitRueckweg = stempleErfolgsGehalt({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(erfolgsGehaltFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(erfolgsGehaltFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
