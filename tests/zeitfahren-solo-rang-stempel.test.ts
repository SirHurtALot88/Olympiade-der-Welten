import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  stempleZeitfahrenSoloRang,
  stempleZeitfahrenSoloRangNeuesSpiel,
  zeitfahrenSoloRangFuer,
  zeitfahrenSoloRangSchalter,
  zeitfahrenSoloRangUmschlag,
} from "@/lib/resolve/zeitfahren-solo-rang";

const ENV = ["OLY_ZEITFAHREN_SOLO_RANG", "NEXT_PUBLIC_OLY_ZEITFAHREN_SOLO_RANG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("zeitfahren-solo-rang: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt = alt", () => {
    expect(zeitfahrenSoloRangSchalter()).toBe("neu");
    process.env.OLY_ZEITFAHREN_SOLO_RANG = "alt";
    expect(zeitfahrenSoloRangSchalter()).toBe("alt");
  });

  it("neues Spiel: ab Saisonbeginn neu, idempotent, Umschlag traegt das Feld", () => {
    const gs = stempleZeitfahrenSoloRangNeuesSpiel(spielstand());
    expect(zeitfahrenSoloRangFuer(gs, "md-1", false)).toBe("neu");
    expect(stempleZeitfahrenSoloRangNeuesSpiel(gs)).toBe(gs);
    expect(zeitfahrenSoloRangUmschlag(gs, "md-1")).toEqual({ zeitfahrenSoloRang: "neu" });
  });

  it("laufendes Spiel, auch laufende: gewertete Spieltage bleiben alt, der naechste ist neu", () => {
    const gs = stempleZeitfahrenSoloRang(spielstand(["md-1"]), true);
    expect(zeitfahrenSoloRangFuer(gs, "md-1", true)).toBe("alt");
    expect(zeitfahrenSoloRangFuer(gs, "md-2", true)).toBe("neu");
  });

  it("laufendes Spiel, nur neue Spiele: bleibt alt, Umschlag ohne Feld", () => {
    const gs = stempleZeitfahrenSoloRang(spielstand(["md-1"]), false);
    expect(zeitfahrenSoloRangFuer(gs, "md-2", false)).toBe("alt");
    expect(zeitfahrenSoloRangFuer(spielstand(), "md-1", false)).toBe("alt");
  });

  it("Vorgabe (Chris 02.01.): nur neue Spiele", () => {
    expect(zeitfahrenSoloRangFuer(stempleZeitfahrenSoloRang(spielstand(["md-1"])), "md-2")).toBe("alt");
  });

  it("Rueckweg und Notbremse", () => {
    const gs = stempleZeitfahrenSoloRangNeuesSpiel(spielstand());
    process.env.OLY_ZEITFAHREN_SOLO_RANG = "alt";
    const zurueck = stempleZeitfahrenSoloRang({ ...(gs as object), seasonState: { ...(gs as { seasonState: object }).seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(zeitfahrenSoloRangFuer(zurueck, "md-1")).toBe("neu");
    expect(zeitfahrenSoloRangFuer(zurueck, "md-2")).toBe("alt");
    process.env.OLY_ZEITFAHREN_SOLO_RANG = "alt-sofort";
    expect(zeitfahrenSoloRangFuer(gs, "md-1")).toBe("alt");
    expect(zeitfahrenSoloRangUmschlag(gs, "md-1")).toEqual({});
  });
});
