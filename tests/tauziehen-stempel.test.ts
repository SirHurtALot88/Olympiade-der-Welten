import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleTauziehen, stempleTauziehenNeuesSpiel, tauziehenAktivFuer, tauziehenInDerZiehung, tauziehenSchalter } from "@/lib/resolve/tauziehen";

const ENV = ["OLY_TAUZIEHEN", "NEXT_PUBLIC_OLY_TAUZIEHEN"] as const;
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

describe("tauziehen: Stempel und Rueckweg", () => {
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
    expect(tauziehenSchalter()).toBe("neu");
    process.env.OLY_TAUZIEHEN = "alt";
    expect(tauziehenSchalter()).toBe("alt");
    process.env.OLY_TAUZIEHEN = "irgendwas";
    expect(tauziehenSchalter()).toBe("neu");
  });

  it("alter Spielstand bleibt unveraendert", () => {
    const gs = spielstand();
    expect(stempleTauziehen(gs)).toBe(gs);
    expect(tauziehenInDerZiehung(gs)).toBe(false);
  });

  it("neues Spiel: Stempel mit Ursprung, idempotent, in der Ziehung", () => {
    const gs = stempleTauziehenNeuesSpiel(spielstand());
    expect(gs.seasonState.tauziehen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleTauziehen(gs)).toBe(gs);
    expect(tauziehenInDerZiehung(gs)).toBe(true);
  });

  it("Rueckweg: wirkt ab dem naechsten Spieltag, Gebuchtes bleibt; Notbremse sofort", () => {
    const gs = stempleTauziehenNeuesSpiel(spielstand());
    process.env.OLY_TAUZIEHEN = "alt";
    const weg = stempleTauziehen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(tauziehenAktivFuer(weg, "md-1")).toBe(true);
    expect(tauziehenAktivFuer(weg, "md-2")).toBe(false);
    expect(tauziehenInDerZiehung(weg)).toBe(false);
    process.env.OLY_TAUZIEHEN = "aus-sofort";
    expect(tauziehenAktivFuer(weg, "md-1")).toBe(false);
  });
});
