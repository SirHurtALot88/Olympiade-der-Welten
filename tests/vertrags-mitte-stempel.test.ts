import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleVertragsMitte, stempleVertragsMitteNeuesSpiel, vertragsMitteAktivFuer, vertragsMitteFuer, vertragsMitteSchalter } from "@/lib/resolve/vertrags-mitte";

const ENV = ["OLY_VERTRAGS_MITTE", "NEXT_PUBLIC_OLY_VERTRAGS_MITTE"] as const;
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

describe("vertrags-mitte: Stempel und Rueckweg", () => {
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
    expect(vertragsMitteSchalter()).toBe("neu");
    process.env.OLY_VERTRAGS_MITTE = "alt";
    expect(vertragsMitteSchalter()).toBe("alt");
    process.env.OLY_VERTRAGS_MITTE = "irgendwas";
    expect(vertragsMitteSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVertragsMitteNeuesSpiel(spielstand());
    expect(gs.seasonState.vertragsMitte).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVertragsMitte(gs)).toBe(gs);
    expect(vertragsMitteAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand bleibt alt, auch bei leerem Schalter", () => {
    const gs = stempleVertragsMitte(spielstand(["md-1"]));
    expect(vertragsMitteAktivFuer(gs)).toBe(false);
  });

  it("laufender Spielstand mit `laufend`: ab dem naechsten Spieltag neu, Gebuchtes bleibt alt", () => {
    const alt = stempleVertragsMitte(spielstand(["md-1"]));
    process.env.OLY_VERTRAGS_MITTE = "laufend";
    const gs = stempleVertragsMitte(alt);
    expect(vertragsMitteFuer(gs, "md-1")).toBe("alt");
    expect(vertragsMitteFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg und Notbremse", () => {
    const gs = stempleVertragsMitteNeuesSpiel(spielstand());
    process.env.OLY_VERTRAGS_MITTE = "alt";
    const mitRueckweg = stempleVertragsMitte({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vertragsMitteFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vertragsMitteFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_VERTRAGS_MITTE = "alt-sofort";
    expect(vertragsMitteAktivFuer(gs)).toBe(false);
  });
});
