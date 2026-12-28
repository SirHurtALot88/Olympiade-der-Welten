import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  ispyGemeinsamFuer,
  ispyGemeinsamSchalter,
  ispyGemeinsamUmschlag,
  stempleIspyGemeinsam,
  stempleIspyGemeinsamNeuesSpiel,
} from "@/lib/resolve/ispy-gemeinsam";

const ENV = ["OLY_ISPY_GEMEINSAM", "NEXT_PUBLIC_OLY_ISPY_GEMEINSAM"] as const;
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

describe("ispy-gemeinsam: Stempel und Rueckweg", () => {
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

  it("scharf: ohne Schalter bekommt ein neues Spiel die Regel", () => {
    expect(ispyGemeinsamSchalter()).toBe("neu");
    expect(ispyGemeinsamUmschlag(stempleIspyGemeinsamNeuesSpiel(spielstand()), "md-1")).toEqual({ ispyGemeinsam: "an" });
  });

  it("Rueckweg alt: auch ein neues Spiel bekommt kein Feld", () => {
    process.env.OLY_ISPY_GEMEINSAM = "alt";
    const gs = spielstand();
    expect(stempleIspyGemeinsamNeuesSpiel(gs)).toBe(gs);
    expect(stempleIspyGemeinsam(gs)).toBe(gs);
    expect(ispyGemeinsamUmschlag(gs, "md-1")).toEqual({});
  });

  it("Schalter neu: neues Spiel stempelt und reist im Umschlag, idempotent", () => {
    process.env.OLY_ISPY_GEMEINSAM = "neu";
    const gs = stempleIspyGemeinsamNeuesSpiel(spielstand());
    expect(gs.seasonState.ispyGemeinsam).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleIspyGemeinsamNeuesSpiel(gs)).toBe(gs);
    expect(stempleIspyGemeinsam(gs)).toBe(gs);
    expect(ispyGemeinsamUmschlag(gs, "md-1")).toEqual({ ispyGemeinsam: "an" });
  });

  it("laufender Spielstand bleibt alt, auch mit Schalter neu und im naechsten Jahr", () => {
    process.env.OLY_ISPY_GEMEINSAM = "neu";
    const gs = stempleIspyGemeinsam(spielstand(["md-1"]));
    expect(ispyGemeinsamFuer(gs, "md-2")).toBe("alt");
    expect(ispyGemeinsamUmschlag(gs, "md-2")).toEqual({});
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_ISPY_GEMEINSAM = "neu";
    const gs = stempleIspyGemeinsamNeuesSpiel(spielstand());
    process.env.OLY_ISPY_GEMEINSAM = "alt";
    const mitRueckweg = stempleIspyGemeinsam({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as unknown as GameState);
    expect(ispyGemeinsamFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(ispyGemeinsamFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse: aus-sofort schaltet jeden Rechenweg sofort alt", () => {
    process.env.OLY_ISPY_GEMEINSAM = "neu";
    const gs = stempleIspyGemeinsamNeuesSpiel(spielstand());
    process.env.OLY_ISPY_GEMEINSAM = "aus-sofort";
    expect(ispyGemeinsamUmschlag(gs, "md-1")).toEqual({});
  });
});
