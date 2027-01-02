import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { rennRollenFuer, rennRollenSchalter, rennRollenUmschlag, stempleRennRollen, stempleRennRollenNeuesSpiel } from "@/lib/resolve/renn-rollen";

const ENV = ["OLY_RENN_ROLLEN", "NEXT_PUBLIC_OLY_RENN_ROLLEN"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as unknown as GameState;
}
const nachSpieltag = (gs: GameState) =>
  ({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } }) as unknown as GameState;

describe("renn-rollen: Stempel und Rueckweg", () => {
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

  it("bis zur Messung aus: ohne Schalter bekommt auch ein neues Spiel die alte Regel", () => {
    expect(rennRollenSchalter()).toBe("alt");
    const gs = stempleRennRollenNeuesSpiel(spielstand());
    expect(rennRollenFuer(gs, "md-1")).toBe("alt");
    expect(rennRollenUmschlag(gs, "time-trial", "md-1")).toEqual({});
  });

  it("neues Spiel mit Schalter neu: Stempel ab Saisonbeginn mit Ursprung, idempotent, Umschlag nur Zeitfahren", () => {
    process.env.OLY_RENN_ROLLEN = "neu";
    const gs = stempleRennRollenNeuesSpiel(spielstand());
    expect(gs.seasonState.rennRollen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleRennRollenNeuesSpiel(gs)).toBe(gs);
    expect(stempleRennRollen(gs)).toBe(gs);
    expect(rennRollenUmschlag(gs, "time-trial", "md-1")).toEqual({ rennRollen: "neu" });
    expect(rennRollenUmschlag(gs, "hockey", "md-1")).toEqual({});
  });

  it("laufender Spielstand bekommt die Regel nicht", () => {
    process.env.OLY_RENN_ROLLEN = "neu";
    for (const gewertet of [[], ["md-1"]]) expect(rennRollenFuer(stempleRennRollen(spielstand(gewertet)), "md-2")).toBe("alt");
    const alt = stempleRennRollen(spielstand());
    expect(rennRollenFuer(stempleRennRollenNeuesSpiel(alt), "md-1")).toBe("alt");
  });

  it("Rueckweg wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; Notbremse sofort", () => {
    process.env.OLY_RENN_ROLLEN = "neu";
    const gs = stempleRennRollenNeuesSpiel(spielstand());
    process.env.OLY_RENN_ROLLEN = "alt";
    const zurueck = stempleRennRollen(nachSpieltag(gs));
    expect(rennRollenFuer(zurueck, "md-1")).toBe("neu");
    expect(rennRollenFuer(zurueck, "md-2")).toBe("alt");
    process.env.OLY_RENN_ROLLEN = "alt-sofort";
    expect(rennRollenFuer(gs, "md-1")).toBe("alt");
  });
});
