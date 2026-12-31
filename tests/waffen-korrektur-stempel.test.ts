import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { waffenKorrekturFuer, waffenKorrekturSchalter, stempleWaffenKorrektur } from "@/lib/resolve/waffen-korrektur";
import { kampfartUmschlag } from "@/lib/resolve/kampfart-nachtrag";

const ENV = ["OLY_WAFFEN_KORREKTUR", "NEXT_PUBLIC_OLY_WAFFEN_KORREKTUR"] as const;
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

describe("waffen-korrektur: Stempel und Rueckweg", () => {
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
    expect(waffenKorrekturSchalter()).toBe("neu");
    process.env.OLY_WAFFEN_KORREKTUR = "alt";
    expect(waffenKorrekturSchalter()).toBe("alt");
    process.env.OLY_WAFFEN_KORREKTUR = "irgendwas";
    expect(waffenKorrekturSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleWaffenKorrektur(spielstand());
    expect(gs.seasonState.waffenKorrektur).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleWaffenKorrektur(gs)).toBe(gs);
  });

  it("laufender Spielstand: erst ab dem naechsten Saisonwechsel", () => {
    const gs = stempleWaffenKorrektur(spielstand(["md-1"]));
    expect(waffenKorrekturFuer(gs, "md-1")).toBe("alt");
    expect(waffenKorrekturFuer(gs, "md-2")).toBe("alt");
    const naechste = stempleWaffenKorrektur({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(waffenKorrekturFuer(naechste, "md-1")).toBe("neu");
  });

  it("Umschlag: unter alt leer, neu reist mit", () => {
    expect(kampfartUmschlag(stempleWaffenKorrektur(spielstand(["md-1"])), "tdm", "md-2")).toEqual({});
    expect(kampfartUmschlag(stempleWaffenKorrektur(spielstand()), "tdm", "md-1")).toEqual({ kampfartWaffen: "an" });
    expect(kampfartUmschlag(stempleWaffenKorrektur(spielstand()), "hockey", "md-1")).toEqual({});
  });
});
