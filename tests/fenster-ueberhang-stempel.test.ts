import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fensterUeberhangFuer, fensterUeberhangSchalter, stempleFensterUeberhang } from "@/lib/resolve/fenster-ueberhang";

const ENV = ["OLY_FENSTER_UEBERHANG", "NEXT_PUBLIC_OLY_FENSTER_UEBERHANG"] as const;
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

describe("fenster-ueberhang: Stempel und Rueckweg", () => {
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
    expect(fensterUeberhangSchalter()).toBe("neu");
    process.env.OLY_FENSTER_UEBERHANG = "alt";
    expect(fensterUeberhangSchalter()).toBe("alt");
    process.env.OLY_FENSTER_UEBERHANG = "irgendwas";
    expect(fensterUeberhangSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleFensterUeberhang(spielstand());
    expect(gs.seasonState.fensterUeberhang).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleFensterUeberhang(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleFensterUeberhang(spielstand(["md-1"]));
    expect(fensterUeberhangFuer(gs, "md-1")).toBe("alt");
    expect(fensterUeberhangFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleFensterUeberhang(spielstand());
    process.env.OLY_FENSTER_UEBERHANG = "alt";
    const mitRueckweg = stempleFensterUeberhang({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(fensterUeberhangFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(fensterUeberhangFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});
