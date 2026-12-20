import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vertragsloseAngebotAktivFuer, vertragsloseAngebotFuer, vertragsloseAngebotSchalter, stempleVertragsloseAngebot } from "@/lib/resolve/vertragslose-angebot";
import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleGehaltsMarkt } from "@/lib/resolve/gehalts-markt";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_VERTRAGSLOSE_ANGEBOT", "NEXT_PUBLIC_OLY_VERTRAGSLOSE_ANGEBOT", "OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG", "OLY_GEHALTS_MARKT", "NEXT_PUBLIC_OLY_GEHALTS_MARKT"] as const;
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

describe("vertragslose-angebot: Stempel und Rueckweg", () => {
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

  it("Schalter: Standard alt, neu/an = neu, alt/aus = alt", () => {
    expect(vertragsloseAngebotSchalter()).toBe("alt");
    process.env.OLY_VERTRAGSLOSE_ANGEBOT = "neu";
    expect(vertragsloseAngebotSchalter()).toBe("neu");
    process.env.OLY_VERTRAGSLOSE_ANGEBOT = "alt";
    expect(vertragsloseAngebotSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn (Standard alt), idempotent", () => {
    const gs = stempleVertragsloseAngebot(spielstand());
    expect(gs.seasonState.vertragsloseAngebot).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleVertragsloseAngebot(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt auf neu", () => {
    process.env.OLY_VERTRAGSLOSE_ANGEBOT = "neu";
    const gs = stempleVertragsloseAngebot(spielstand(["md-1"]));
    expect(vertragsloseAngebotFuer(gs, "md-1")).toBe("alt");
    expect(vertragsloseAngebotFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_VERTRAGSLOSE_ANGEBOT = "neu";
    const gs = stempleVertragsloseAngebot(spielstand());
    process.env.OLY_VERTRAGSLOSE_ANGEBOT = "alt";
    const mitRueckweg = stempleVertragsloseAngebot({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vertragsloseAngebotFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vertragsloseAngebotFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("aktiv nur mit Stempel neu UND Oberschalter OLY_VERHANDLUNG=neu UND Gehaltsmarkt neu; Notbremse alt-sofort", () => {
    process.env.OLY_VERTRAGSLOSE_ANGEBOT = "neu";
    process.env.OLY_GEHALTS_MARKT = "neu";
    process.env.OLY_VERHANDLUNG = "alt";
    const gs = stempleVertragsloseAngebot(stempleGehaltsMarkt(stempleVerhandlungRegel(spielstand())));
    expect(vertragsloseAngebotAktivFuer(gs)).toBe(false);
    process.env.OLY_VERHANDLUNG = "neu";
    const gs2 = stempleVertragsloseAngebot(stempleGehaltsMarkt(stempleVerhandlungRegel(spielstand())));
    expect(vertragsloseAngebotAktivFuer(gs2)).toBe(true);
    expect(vertragsloseAngebotAktivFuer(null)).toBe(false);
    process.env.OLY_VERTRAGSLOSE_ANGEBOT = "alt-sofort";
    expect(vertragsloseAngebotAktivFuer(gs2)).toBe(false);
  });

  it("gilt in jedem Modus (Vertraege und Gehaelter gibt es auch im Manager-Modus)", () => {
    const gs = stempleVertragsloseAngebot({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never) as never as { seasonState: { vertragsloseAngebot?: unknown } };
    expect(gs.seasonState.vertragsloseAngebot).toBeTruthy();
  });
});
