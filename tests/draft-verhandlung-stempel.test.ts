import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftVerhandlungAktivFuer, draftVerhandlungSchalter, stempleDraftVerhandlung } from "@/lib/resolve/draft-verhandlung";

const ENV = ["OLY_DRAFT_VERHANDLUNG", "NEXT_PUBLIC_OLY_DRAFT_VERHANDLUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(laufzeit: boolean) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      ...(laufzeit ? { draftLaufzeit: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
    },
  } as never;
}

describe("draft-verhandlung: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus/-sofort = alt", () => {
    expect(draftVerhandlungSchalter()).toBe("neu");
    for (const wert of ["alt", "aus", "alt-sofort", "aus-sofort"]) {
      process.env.OLY_DRAFT_VERHANDLUNG = wert;
      expect(draftVerhandlungSchalter()).toBe("alt");
    }
  });

  it("laufender Draft eines Spiels mit Vertragslaenge bekommt die Verhandlung beim Laden", () => {
    const gs = stempleDraftVerhandlung(spielstand(true));
    expect(gs.seasonState.draftVerhandlung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(draftVerhandlungAktivFuer(gs)).toBe(true);
    expect(stempleDraftVerhandlung(gs)).toBe(gs);
  });

  it("Spiele ohne Vertragslaenge im Draft bleiben bei Festkonditionen", () => {
    expect(draftVerhandlungAktivFuer(stempleDraftVerhandlung(spielstand(false)))).toBe(false);
  });

  it("Rueckweg wirkt beim naechsten Laden", () => {
    const gs = stempleDraftVerhandlung(spielstand(true));
    process.env.OLY_DRAFT_VERHANDLUNG = "alt";
    expect(draftVerhandlungAktivFuer(stempleDraftVerhandlung(gs))).toBe(false);
  });
});
