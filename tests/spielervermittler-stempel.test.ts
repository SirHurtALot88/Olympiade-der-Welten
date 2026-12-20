import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { spielervermittlerFuer, spielervermittlerSchalter, stempleSpielervermittler } from "@/lib/resolve/spielervermittler";

const ENV = ["OLY_SPIELERVERMITTLER", "NEXT_PUBLIC_OLY_SPIELERVERMITTLER"] as const;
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

describe("spielervermittler: Stempel und Rueckweg", () => {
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
    expect(spielervermittlerSchalter()).toBe("neu");
    process.env.OLY_SPIELERVERMITTLER = "alt";
    expect(spielervermittlerSchalter()).toBe("alt");
    process.env.OLY_SPIELERVERMITTLER = "irgendwas";
    expect(spielervermittlerSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSpielervermittler(spielstand());
    expect(gs.seasonState.spielervermittler).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSpielervermittler(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleSpielervermittler(spielstand(["md-1"]));
    expect(spielervermittlerFuer(gs, "md-1")).toBe("alt");
    expect(spielervermittlerFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSpielervermittler(spielstand());
    process.env.OLY_SPIELERVERMITTLER = "alt";
    const mitRueckweg = stempleSpielervermittler({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(spielervermittlerFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(spielervermittlerFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Spielmodus, nicht nur im Battle-Modus", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleSpielervermittler(gs)).not.toBe(gs);
    expect(spielervermittlerFuer(stempleSpielervermittler(gs))).toBe("neu");
  });
});
