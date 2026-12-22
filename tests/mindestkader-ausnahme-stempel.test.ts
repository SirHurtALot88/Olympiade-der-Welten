import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mindestkaderAusnahmeFuer, mindestkaderAusnahmeGilt, mindestkaderAusnahmeSchalter, mindestkaderZielFuer, stempleMindestkaderAusnahme, stempleMindestkaderAusnahmeNeuesSpiel } from "@/lib/resolve/mindestkader-ausnahme";

const ENV = ["OLY_MINDESTKADER_AUSNAHME", "NEXT_PUBLIC_OLY_MINDESTKADER_AUSNAHME"] as const;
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

describe("mindestkader-ausnahme: Stempel und Rueckweg", () => {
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
    expect(mindestkaderAusnahmeSchalter()).toBe("neu");
    process.env.OLY_MINDESTKADER_AUSNAHME = "alt";
    expect(mindestkaderAusnahmeSchalter()).toBe("alt");
    process.env.OLY_MINDESTKADER_AUSNAHME = "irgendwas";
    expect(mindestkaderAusnahmeSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleMindestkaderAusnahmeNeuesSpiel(spielstand());
    expect(gs.seasonState.mindestkaderAusnahme).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleMindestkaderAusnahmeNeuesSpiel(gs)).toBe(gs);
    expect(stempleMindestkaderAusnahme(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Herkunft neu bleibt alt", () => {
    const gs = stempleMindestkaderAusnahme(spielstand(["md-1"]));
    expect(mindestkaderAusnahmeFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleMindestkaderAusnahmeNeuesSpiel(spielstand());
    process.env.OLY_MINDESTKADER_AUSNAHME = "alt";
    const mitRueckweg = stempleMindestkaderAusnahme({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(mindestkaderAusnahmeFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(mindestkaderAusnahmeFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("laufender Spielstand traegt keine Herkunft neu", () => {
    expect((stempleMindestkaderAusnahme(spielstand()) as never as { seasonState: { mindestkaderAusnahme: { ursprung?: string } } }).seasonState.mindestkaderAusnahme.ursprung).toBeUndefined();
  });
});

describe("mindestkader-ausnahme: wann sie fuer einen Kauf gilt", () => {
  function mitKasse(cash: number, stempel = true) {
    const gs = {
      ...(spielstand() as object),
      teams: [{ teamId: "t1", cash }],
      teamIdentities: [{ teamId: "t1" }],
    } as never;
    return stempel ? stempleMindestkaderAusnahmeNeuesSpiel(gs) : gs;
  }

  it("Ziel = Spitzenbedarf + 2, hoechstens das Kadermaximum", () => {
    expect(mindestkaderZielFuer(mitKasse(50), "t1")).toBeGreaterThanOrEqual(11);
  });

  it("gilt: Vereinsloser bis MW 15, Kader unter Ziel, Kasse traegt Ablöse und Gehalt", () => {
    const gs = mitKasse(50);
    expect(mindestkaderAusnahmeGilt(gs, "t1", { fee: 5, salary: 3, rosterBefore: 11, vereinslosMarktwert: 10 })).toBe(true);
  });

  it("gilt nicht: ohne Stempel, bei MW ueber 15, kein Vereinsloser, Kader schon voll, Kasse zu klein", () => {
    expect(mindestkaderAusnahmeGilt(mitKasse(50, false), "t1", { fee: 5, salary: 3, rosterBefore: 11, vereinslosMarktwert: 10 })).toBe(false);
    expect(mindestkaderAusnahmeGilt(mitKasse(50), "t1", { fee: 5, salary: 3, rosterBefore: 11, vereinslosMarktwert: 16 })).toBe(false);
    expect(mindestkaderAusnahmeGilt(mitKasse(50), "t1", { fee: 5, salary: 3, rosterBefore: 11, vereinslosMarktwert: null })).toBe(false);
    expect(mindestkaderAusnahmeGilt(mitKasse(50), "t1", { fee: 5, salary: 3, rosterBefore: 40, vereinslosMarktwert: 10 })).toBe(false);
    expect(mindestkaderAusnahmeGilt(mitKasse(6), "t1", { fee: 5, salary: 3, rosterBefore: 11, vereinslosMarktwert: 10 })).toBe(false);
  });

  it("Rueckweg alt: gilt nicht, auch mit Stempel", () => {
    process.env.OLY_MINDESTKADER_AUSNAHME = "alt-sofort";
    expect(mindestkaderAusnahmeGilt(mitKasse(50), "t1", { fee: 5, salary: 3, rosterBefore: 11, vereinslosMarktwert: 10 })).toBe(false);
  });
});
