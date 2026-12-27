import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  managerKarussellFuer,
  managerKarussellSchalter,
  stempleManagerKarussell,
  stempleManagerKarussellNeuesSpiel,
} from "@/lib/resolve/manager-karussell";

const ENV = ["OLY_MANAGER_KARUSSELL", "NEXT_PUBLIC_OLY_MANAGER_KARUSSELL"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as unknown as GameState;
}

describe("manager-karussell: Stempel und Rueckweg", () => {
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
    expect(managerKarussellSchalter()).toBe("neu");
    process.env.OLY_MANAGER_KARUSSELL = "alt";
    expect(managerKarussellSchalter()).toBe("alt");
    process.env.OLY_MANAGER_KARUSSELL = "aus-sofort";
    expect(managerKarussellSchalter()).toBe("alt");
  });

  it("alter Spielstand: Laden und Saisonwechsel legen nie einen Stempel an", () => {
    const gs = spielstand(["md-1"]);
    expect(stempleManagerKarussell(gs)).toBe(gs);
    expect(managerKarussellFuer(gs, "md-2")).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleManagerKarussellNeuesSpiel(spielstand());
    expect(gs.seasonState.managerKarussell).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleManagerKarussellNeuesSpiel(gs)).toBe(gs);
    expect(stempleManagerKarussell(gs)).toBe(gs);
    expect(managerKarussellFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; aus-sofort sofort", () => {
    const gs = stempleManagerKarussellNeuesSpiel(spielstand());
    process.env.OLY_MANAGER_KARUSSELL = "alt";
    const mitRueckweg = stempleManagerKarussell({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as unknown as GameState);
    expect(managerKarussellFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(managerKarussellFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_MANAGER_KARUSSELL = "aus-sofort";
    expect(managerKarussellFuer(gs, "md-1")).toBe("alt");
  });

  it("Saisonwechsel: der Stempel wandert mit", () => {
    const gs = stempleManagerKarussellNeuesSpiel(spielstand());
    const naechste = { ...gs, season: { id: "season-2", matchdayIds: ["x-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2" } } as unknown as GameState;
    expect(managerKarussellFuer(naechste)).toBe("neu");
    expect(stempleManagerKarussell(naechste).seasonState.managerKarussell?.seasonId).toBe("season-2");
  });
});
