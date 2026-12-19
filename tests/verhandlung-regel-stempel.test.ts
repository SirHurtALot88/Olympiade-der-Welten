import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verhandlungNeuFuer, verhandlungNotbremse, verhandlungRegelFuer, verhandlungRegelSchalter, stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG"] as const;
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

describe("verhandlung-regel: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu (Standard seit 19.12.), neu/an = neu, alt/aus = alt", () => {
    expect(verhandlungRegelSchalter()).toBe("neu");
    process.env.OLY_VERHANDLUNG = "neu";
    expect(verhandlungRegelSchalter()).toBe("neu");
    process.env.OLY_VERHANDLUNG = "alt";
    expect(verhandlungRegelSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNG = "alt-sofort";
    expect(verhandlungRegelSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn auf neu (Standard), idempotent", () => {
    const gs = stempleVerhandlungRegel(spielstand());
    expect(gs.seasonState.verhandlungRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVerhandlungRegel(gs)).toBe(gs);
    expect(verhandlungRegelFuer(gs, "md-1")).toBe("neu");
    expect(verhandlungNeuFuer(gs, "md-1")).toBe(true);
  });

  it("neues Spiel mit Rueckweg alt: Stempel alt, nichts aktiv", () => {
    process.env.OLY_VERHANDLUNG = "alt";
    const gs = stempleVerhandlungRegel(spielstand());
    expect(gs.seasonState.verhandlungRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(verhandlungNeuFuer(gs, "md-1")).toBe(false);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt auf neu (Standard)", () => {
    const gs = stempleVerhandlungRegel(spielstand(["md-1"]));
    expect(verhandlungRegelFuer(gs, "md-1")).toBe("alt");
    expect(verhandlungRegelFuer(gs, "md-2")).toBe("neu");
    expect(verhandlungNeuFuer(gs, "md-2")).toBe(true);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    const gs = stempleVerhandlungRegel(spielstand());
    process.env.OLY_VERHANDLUNG = "alt";
    const mitRueckweg = stempleVerhandlungRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(verhandlungRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(verhandlungRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse alt-sofort: auch ein gebuchter neu-Spieltag gilt sofort nicht mehr als neu", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    const gs = stempleVerhandlungRegel(spielstand());
    expect(verhandlungNeuFuer(gs, "md-1")).toBe(true);
    process.env.OLY_VERHANDLUNG = "alt-sofort";
    expect(verhandlungNotbremse()).toBe(true);
    expect(verhandlungNeuFuer(gs, "md-1")).toBe(false);
  });

  it("Manager-Spielstand wird wie jeder andere gestempelt (Regel nicht nur Battle)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect((stempleVerhandlungRegel(gs) as { seasonState: { verhandlungRegel?: unknown } }).seasonState.verhandlungRegel).toBeTruthy();
  });
});
