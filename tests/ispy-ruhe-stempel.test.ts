import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ispyRuheFuer, ispyRuheSchalter, ispyRuheUmschlag, stempleIspyRuhe, stempleIspyRuheNeuesSpiel } from "@/lib/resolve/ispy-ruhe";

const ENV = ["OLY_ISPY_RUHE", "NEXT_PUBLIC_OLY_ISPY_RUHE"] as const;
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

describe("ispy-ruhe: Stempel und Rueckweg", () => {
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
    expect(ispyRuheSchalter()).toBe("neu");
    process.env.OLY_ISPY_RUHE = "alt";
    expect(ispyRuheSchalter()).toBe("alt");
    process.env.OLY_ISPY_RUHE = "irgendwas";
    expect(ispyRuheSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent, reist im Umschlag", () => {
    const gs = stempleIspyRuheNeuesSpiel(spielstand());
    expect(gs.seasonState.ispyRuhe).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleIspyRuheNeuesSpiel(gs)).toBe(gs);
    expect(stempleIspyRuhe(gs)).toBe(gs);
    expect(ispyRuheUmschlag(gs, "md-1")).toEqual({ ispyRuhe: "ruhig" });
  });

  it("laufender Spielstand bleibt alt, auch im naechsten Jahr", () => {
    const gs = stempleIspyRuhe(spielstand(["md-1"]));
    expect(ispyRuheFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleIspyRuhe({ ...gs, season: { id: "season-2", matchdayIds: ["md-4"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(ispyRuheFuer(naechsteSaison, "md-4")).toBe("alt");
    expect(ispyRuheUmschlag(naechsteSaison, "md-4")).toEqual({});
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleIspyRuheNeuesSpiel(spielstand());
    process.env.OLY_ISPY_RUHE = "alt";
    const mitRueckweg = stempleIspyRuhe({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(ispyRuheFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(ispyRuheFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse: aus-sofort schaltet jeden Rechenweg sofort alt", () => {
    const gs = stempleIspyRuheNeuesSpiel(spielstand());
    process.env.OLY_ISPY_RUHE = "aus-sofort";
    expect(ispyRuheUmschlag(gs, "md-1")).toEqual({});
  });
});
