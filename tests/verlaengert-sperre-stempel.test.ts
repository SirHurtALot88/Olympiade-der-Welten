import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verlaengertSperreFuer, verlaengertSperreSchalter, stempleVerlaengertSperre } from "@/lib/resolve/verlaengert-sperre";

const ENV = ["OLY_VERLAENGERT_SPERRE", "NEXT_PUBLIC_OLY_VERLAENGERT_SPERRE"] as const;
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

describe("verlaengert-sperre: Stempel und Rueckweg", () => {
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
    expect(verlaengertSperreSchalter()).toBe("neu");
    process.env.OLY_VERLAENGERT_SPERRE = "alt";
    expect(verlaengertSperreSchalter()).toBe("alt");
    process.env.OLY_VERLAENGERT_SPERRE = "irgendwas";
    expect(verlaengertSperreSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVerlaengertSperre(spielstand());
    expect(gs.seasonState.verlaengertSperre).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVerlaengertSperre(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleVerlaengertSperre(spielstand(["md-1"]));
    expect(verlaengertSperreFuer(gs, "md-1")).toBe("alt");
    expect(verlaengertSperreFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVerlaengertSperre(spielstand());
    process.env.OLY_VERLAENGERT_SPERRE = "alt";
    const mitRueckweg = stempleVerlaengertSperre({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(verlaengertSperreFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(verlaengertSperreFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
