import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleVerhandlungstisch, stempleVerhandlungstischNeuesSpiel, verhandlungstischAktivFuer, verhandlungstischFuer, verhandlungstischSchalter } from "@/lib/resolve/verhandlungstisch";

const ENV = ["OLY_VERHANDLUNGSTISCH", "NEXT_PUBLIC_OLY_VERHANDLUNGSTISCH"] as const;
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

describe("verhandlungstisch: Stempel und Rueckweg", () => {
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
    expect(verhandlungstischSchalter()).toBe("neu");
    process.env.OLY_VERHANDLUNGSTISCH = "alt";
    expect(verhandlungstischSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNGSTISCH = "irgendwas";
    expect(verhandlungstischSchalter()).toBe("neu");
  });

  const neu = (gewertet: string[] = []) => stempleVerhandlungstischNeuesSpiel(spielstand(gewertet));

  it("neues Spiel: Stempel ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = neu();
    expect(gs.seasonState.verhandlungstisch).toEqual({ seasonId: "season-1", alle: true, wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVerhandlungstischNeuesSpiel(gs)).toBe(gs);
    expect(verhandlungstischFuer(gs, "md-1")).toBe("neu");
    expect(verhandlungstischAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand: der Tisch gilt sofort, auch mitten in der Saison und ueber den Saisonwechsel", () => {
    const gs = stempleVerhandlungstisch(spielstand(["md-1"]));
    expect(verhandlungstischFuer(gs, "md-1")).toBe("neu");
    expect(verhandlungstischFuer(gs, "md-2")).toBe("neu");
    const naechste = stempleVerhandlungstisch({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(verhandlungstischFuer(naechste, "md-1")).toBe("neu");
  });

  it("alter Stempel aus der Fassung \"nur neue Spiele\" (ohne Marke) zaehlt nicht mehr", () => {
    const gs = spielstand(["md-1"]) as { seasonState: Record<string, unknown> };
    gs.seasonState.verhandlungstisch = { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] };
    expect(verhandlungstischFuer(gs as never, "md-2")).toBe("neu");
    expect(stempleVerhandlungstisch(gs as never).seasonState.verhandlungstisch).toEqual({ seasonId: "season-1", alle: true, wechsel: [{ ab: null, format: "neu" }] });
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; Notbremse sofort", () => {
    const gs = neu();
    process.env.OLY_VERHANDLUNGSTISCH = "alt";
    const mitRueckweg = stempleVerhandlungstisch({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(verhandlungstischFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(verhandlungstischFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_VERHANDLUNGSTISCH = "alt-sofort";
    expect(verhandlungstischAktivFuer(gs)).toBe(false);
  });
});
