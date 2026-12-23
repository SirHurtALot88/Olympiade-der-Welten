import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { battlefieldBundFuer, battlefieldBundSchalter, stempleBattlefieldBund, stempleBattlefieldBundNeuesSpiel } from "@/lib/resolve/battlefield-bund";

const ENV = ["OLY_BATTLEFIELD_BUND", "NEXT_PUBLIC_OLY_BATTLEFIELD_BUND"] as const;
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

describe("battlefield-bund: Stempel und Rueckweg", () => {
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
    expect(battlefieldBundSchalter()).toBe("neu");
    process.env.OLY_BATTLEFIELD_BUND = "alt";
    expect(battlefieldBundSchalter()).toBe("alt");
    process.env.OLY_BATTLEFIELD_BUND = "irgendwas";
    expect(battlefieldBundSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent, Laden laesst ihn stehen", () => {
    const gs = stempleBattlefieldBundNeuesSpiel(spielstand());
    expect(gs.seasonState.battlefieldBund).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleBattlefieldBundNeuesSpiel(gs)).toBe(gs);
    expect(stempleBattlefieldBund(gs)).toBe(gs);
    expect(battlefieldBundFuer(gs, "md-1")).toBe("neu");
  });

  it("laufender Spielstand bleibt alt, auch ueber den Saisonwechsel", () => {
    expect(battlefieldBundFuer(spielstand(), "md-1")).toBe("alt");
    const gs = stempleBattlefieldBund(spielstand(["md-1"]));
    expect(battlefieldBundFuer(gs, "md-2")).toBe("alt");
    const naechste = stempleBattlefieldBund({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(battlefieldBundFuer(naechste, "md-1")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleBattlefieldBundNeuesSpiel(spielstand());
    process.env.OLY_BATTLEFIELD_BUND = "alt";
    const mitRueckweg = stempleBattlefieldBund({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(battlefieldBundFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(battlefieldBundFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleBattlefieldBund(gs)).toBe(gs);
  });
});
