import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vermittlerAngebotRegelFuer, vermittlerAngebotSchalter, stempleVermittlerAngebot } from "@/lib/resolve/vermittler-angebot";

const ENV = ["OLY_VERMITTLER_ANGEBOT", "NEXT_PUBLIC_OLY_VERMITTLER_ANGEBOT"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("vermittler-angebot: Stempel und Rueckweg", () => {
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
    expect(vermittlerAngebotSchalter()).toBe("neu");
    process.env.OLY_VERMITTLER_ANGEBOT = "alt";
    expect(vermittlerAngebotSchalter()).toBe("alt");
    process.env.OLY_VERMITTLER_ANGEBOT = "irgendwas";
    expect(vermittlerAngebotSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVermittlerAngebot(spielstand());
    expect(gs.seasonState.vermittlerAngebot).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVermittlerAngebot(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleVermittlerAngebot(spielstand(["md-1"]));
    expect(vermittlerAngebotRegelFuer(gs, "md-1")).toBe("alt");
    expect(vermittlerAngebotRegelFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVermittlerAngebot(spielstand());
    process.env.OLY_VERMITTLER_ANGEBOT = "alt";
    const mitRueckweg = stempleVermittlerAngebot({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vermittlerAngebotRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vermittlerAngebotRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});
