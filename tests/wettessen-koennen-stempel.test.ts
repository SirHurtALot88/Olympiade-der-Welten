import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { wettessenKoennenAktivFuer, wettessenKoennenFuer, wettessenKoennenSchalter, wettessenKoennenUmschlag, stempleWettessenKoennen, stempleWettessenKoennenNeuesSpiel } from "@/lib/resolve/wettessen-koennen";

const ENV = ["OLY_WETTESSEN_KOENNEN", "NEXT_PUBLIC_OLY_WETTESSEN_KOENNEN"] as const;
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

describe("wettessen-koennen: Stempel und Rueckweg", () => {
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
    expect(wettessenKoennenSchalter()).toBe("neu");
    process.env.OLY_WETTESSEN_KOENNEN = "alt";
    expect(wettessenKoennenSchalter()).toBe("alt");
    process.env.OLY_WETTESSEN_KOENNEN = "irgendwas";
    expect(wettessenKoennenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, Umschlag nur für betroffene Disziplinen", () => {
    const gs = stempleWettessenKoennenNeuesSpiel(spielstand());
    expect(gs.seasonState.wettessenKoennen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(wettessenKoennenUmschlag(gs, "wettessen", "md-1")).toEqual({ wettessenKoennen: "neu" });
    expect(wettessenKoennenUmschlag(gs, "hockey", "md-1")).toEqual({});
  });

  it("alter Spielstand bleibt unverändert", () => {
    const gs = spielstand(["md-1"]);
    expect(stempleWettessenKoennen(gs)).toBe(gs);
    expect(wettessenKoennenFuer(gs, "md-2")).toBe("alt");
  });

  it("Rückweg und Notbremse", () => {
    const gs = stempleWettessenKoennenNeuesSpiel(spielstand());
    process.env.OLY_WETTESSEN_KOENNEN = "alt-sofort";
    expect(wettessenKoennenAktivFuer(gs, "md-1")).toBe(false);
    process.env.OLY_WETTESSEN_KOENNEN = "alt";
    const alt = spielstand();
    expect(stempleWettessenKoennenNeuesSpiel(alt)).toBe(alt);
  });

  it("laufendes Spiel: nur mit „laufend“, und erst ab der nächsten Saison", () => {
    process.env.OLY_WETTESSEN_KOENNEN = "laufend";
    const mitten = stempleWettessenKoennen(spielstand(["md-1"]));
    expect(wettessenKoennenFuer(mitten, "md-2")).toBe("alt");
    const naechste = stempleWettessenKoennen({
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-2", matchdayIds: ["md-1", "md-2"] },
      seasonState: { ...(mitten as { seasonState: object }).seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(wettessenKoennenFuer(naechste, "md-1")).toBe("neu");
  });
});
