import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { praegungAktivFuer, praegungFuer, praegungSchalter, stemplePraegung, stemplePraegungNeuesSpiel } from "@/lib/resolve/praegung";

const ENV = ["OLY_PRAEGUNG", "NEXT_PUBLIC_OLY_PRAEGUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as unknown as GameState;
}

describe("praegung: Stempel und Rueckweg", () => {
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
    expect(praegungSchalter()).toBe("neu");
    process.env.OLY_PRAEGUNG = "alt";
    expect(praegungSchalter()).toBe("alt");
    process.env.OLY_PRAEGUNG = "irgendwas";
    expect(praegungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stemplePraegungNeuesSpiel(spielstand());
    expect(gs.seasonState.praegung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(praegungAktivFuer(gs)).toBe(true);
    expect(stemplePraegungNeuesSpiel(gs)).toBe(gs);
  });

  it("nur neue Spiele: ein laufender Spielstand bleibt alt", () => {
    const gs = stemplePraegung(spielstand(["md-1"]));
    expect(praegungFuer(gs, "md-2")).toBe("alt");
    expect(praegungAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg und Notbremse", () => {
    const gs = stemplePraegungNeuesSpiel(spielstand());
    process.env.OLY_PRAEGUNG = "alt";
    const mitRueckweg = stemplePraegung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(praegungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(praegungFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_PRAEGUNG = "aus-sofort";
    expect(praegungAktivFuer(gs)).toBe(false);
  });
});
