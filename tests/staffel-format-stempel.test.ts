import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  staffelFormatFuer,
  staffelFormatSchalter,
  staffelGrossAktivFuer,
  staffelGrossFuerPool,
  stempleStaffelFormat,
} from "@/lib/resolve/staffel-format";

const ENV = ["OLY_STAFFEL_FORMAT", "NEXT_PUBLIC_OLY_STAFFEL_FORMAT"] as const;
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

describe("staffel-format: Stempel und Rueckweg (Standard AUS)", () => {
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

  it("Schalter: leer = alt (AUS), gross = gross, alt/aus/alt-sofort = alt", () => {
    expect(staffelFormatSchalter()).toBe("alt");
    process.env.OLY_STAFFEL_FORMAT = "gross";
    expect(staffelFormatSchalter()).toBe("gross");
    for (const wort of ["alt", "aus", "0", "false", "alt-sofort", "aus-sofort"]) {
      process.env.OLY_STAFFEL_FORMAT = wort;
      expect(staffelFormatSchalter()).toBe("alt");
    }
  });

  it("ohne Schalter bleibt alles alt: Stempel alt, kein Gross-Pod", () => {
    const gs = stempleStaffelFormat(spielstand());
    expect(gs.seasonState.staffelFormat).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(staffelGrossAktivFuer(gs, "md-1")).toBe(false);
    expect(staffelGrossFuerPool(gs, "md-1", 16)).toBe(false);
  });

  it("neues Spiel mit Schalter gross: Stempel ab Saisonbeginn, idempotent", () => {
    process.env.OLY_STAFFEL_FORMAT = "gross";
    const gs = stempleStaffelFormat(spielstand());
    expect(gs.seasonState.staffelFormat).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "gross" }] });
    expect(stempleStaffelFormat(gs)).toBe(gs);
    expect(staffelGrossAktivFuer(gs, "md-1")).toBe(true);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt, auch der naechste Spieltag (erst der Saisonwechsel schaltet um)", () => {
    process.env.OLY_STAFFEL_FORMAT = "gross";
    const gs = stempleStaffelFormat(spielstand(["md-1"]));
    expect(staffelFormatFuer(gs, "md-1")).toBe("alt");
    expect(staffelFormatFuer(gs, "md-2")).toBe("alt");
    expect(staffelFormatFuer(gs, "md-3")).toBe("alt");
    // Saisonwechsel: neue Saison, nichts gewertet -> der Schalter gilt ab Saisonbeginn.
    const neueSaison = stempleStaffelFormat({
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-2", matchdayIds: ["a-1", "a-2"] },
      seasonState: { seasonId: "season-2", matchdayResults: [], staffelFormat: gs.seasonState.staffelFormat },
    } as never);
    expect(staffelFormatFuer(neueSaison, "a-1")).toBe("gross");
  });

  it("gebuchter Spieltag behaelt seine Regel, wenn der Schalter spaeter auf alt geht (Rueckweg alt und alt-sofort)", () => {
    process.env.OLY_STAFFEL_FORMAT = "gross";
    const gs = stempleStaffelFormat(spielstand());
    for (const wort of ["alt", "alt-sofort"]) {
      process.env.OLY_STAFFEL_FORMAT = wort;
      const mitRueckweg = stempleStaffelFormat({
        ...gs,
        seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] },
      } as never);
      expect(staffelFormatFuer(mitRueckweg, "md-1")).toBe("gross");
      expect(staffelFormatFuer(mitRueckweg, "md-2")).toBe("alt");
    }
  });

  it("nur Ligen mit 16 oder 20 Teams laufen als ein Rennen: jede andere Teamzahl faellt sauber auf Vierergruppen zurueck", () => {
    process.env.OLY_STAFFEL_FORMAT = "gross";
    const gs = stempleStaffelFormat(spielstand());
    expect(staffelGrossFuerPool(gs, "md-1", 16)).toBe(true);
    expect(staffelGrossFuerPool(gs, "md-1", 20)).toBe(true);
    for (const n of [4, 8, 12, 15, 17, 18, 32]) expect(staffelGrossFuerPool(gs, "md-1", n)).toBe(false);
  });

  it("Nicht-Battle-Spielstaende werden gestempelt (O8), ohne etwas zu aendern: gross gilt nur im Pod-Pfad", () => {
    process.env.OLY_STAFFEL_FORMAT = "gross";
    const gs = stempleStaffelFormat(spielstand([], "manager"));
    expect(gs.seasonState.staffelFormat?.wechsel[0]?.format).toBe("gross");
  });
});
