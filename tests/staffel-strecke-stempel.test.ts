import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { staffelStreckeAktivFuer, staffelStreckeFuer, staffelStreckeSchalter, staffelStreckeUmschlag, stempleStaffelStrecke } from "@/lib/resolve/staffel-strecke";

const ENV = ["OLY_STAFFEL_STRECKE", "NEXT_PUBLIC_OLY_STAFFEL_STRECKE"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], modus = "battle") {
  return {
    scenarioMeta: { gameMode: modus },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("staffel-strecke: Stempel und Rueckweg (Standard im Code AUS)", () => {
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

  it("Schalter: leer = alt, gelaende = gelaende, alt/aus/alt-sofort = alt", () => {
    expect(staffelStreckeSchalter()).toBe("alt");
    process.env.OLY_STAFFEL_STRECKE = "gelaende";
    expect(staffelStreckeSchalter()).toBe("gelaende");
    for (const wort of ["alt", "aus", "0", "false", "alt-sofort", "aus-sofort"]) {
      process.env.OLY_STAFFEL_STRECKE = wort;
      expect(staffelStreckeSchalter()).toBe("alt");
    }
  });

  it("ohne Schalter bleibt alles alt: Stempel alt, Umschlag leer", () => {
    const gs = stempleStaffelStrecke(spielstand());
    expect(gs.seasonState.staffelStrecke).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(staffelStreckeAktivFuer(gs, "md-1")).toBe(false);
    expect(staffelStreckeUmschlag(gs, "md-1")).toEqual({});
  });

  it("neues Spiel mit Schalter gelaende: Stempel ab Saisonbeginn, Umschlag, idempotent", () => {
    process.env.OLY_STAFFEL_STRECKE = "gelaende";
    const gs = stempleStaffelStrecke(spielstand());
    expect(gs.seasonState.staffelStrecke).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "gelaende" }] });
    expect(stempleStaffelStrecke(gs)).toBe(gs);
    expect(staffelStreckeUmschlag(gs, "md-1")).toEqual({ staffelStrecke: "gelaende" });
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt, erst der Saisonwechsel schaltet um", () => {
    process.env.OLY_STAFFEL_STRECKE = "gelaende";
    const gs = stempleStaffelStrecke(spielstand(["md-1"]));
    for (const md of ["md-1", "md-2", "md-3"]) expect(staffelStreckeFuer(gs, md)).toBe("alt");
    const neueSaison = stempleStaffelStrecke({
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-2", matchdayIds: ["a-1", "a-2"] },
      seasonState: { seasonId: "season-2", matchdayResults: [], staffelStrecke: gs.seasonState.staffelStrecke },
    } as never);
    expect(staffelStreckeFuer(neueSaison, "a-1")).toBe("gelaende");
  });

  it("Rueckweg alt und alt-sofort: gebuchter Spieltag behaelt seine Regel, der naechste ist alt", () => {
    process.env.OLY_STAFFEL_STRECKE = "gelaende";
    const gs = stempleStaffelStrecke(spielstand());
    for (const wort of ["alt", "alt-sofort"]) {
      process.env.OLY_STAFFEL_STRECKE = wort;
      const mitRueckweg = stempleStaffelStrecke({
        ...gs,
        seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] },
      } as never);
      expect(staffelStreckeFuer(mitRueckweg, "md-1")).toBe("gelaende");
      expect(staffelStreckeFuer(mitRueckweg, "md-2")).toBe("alt");
    }
  });

  it("Nicht-Battle-Spielstaende werden gestempelt, ohne etwas zu aendern", () => {
    process.env.OLY_STAFFEL_STRECKE = "gelaende";
    const gs = stempleStaffelStrecke(spielstand([], "manager"));
    expect(gs.seasonState.staffelStrecke?.wechsel[0]?.format).toBe("gelaende");
  });
});
