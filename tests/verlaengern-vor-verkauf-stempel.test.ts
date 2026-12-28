import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verlaengernVorVerkaufFuer, verlaengernVorVerkaufSchalter, stempleVerlaengernVorVerkauf, stempleVerlaengernVorVerkaufNeuesSpiel } from "@/lib/resolve/verlaengern-vor-verkauf";

const ENV = ["OLY_VERLAENGERN_VOR_VERKAUF", "NEXT_PUBLIC_OLY_VERLAENGERN_VOR_VERKAUF"] as const;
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

describe("verlaengern-vor-verkauf: Stempel und Rueckweg", () => {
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
    expect(verlaengernVorVerkaufSchalter()).toBe("neu");
    process.env.OLY_VERLAENGERN_VOR_VERKAUF = "alt";
    expect(verlaengernVorVerkaufSchalter()).toBe("alt");
    process.env.OLY_VERLAENGERN_VOR_VERKAUF = "irgendwas";
    expect(verlaengernVorVerkaufSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVerlaengernVorVerkaufNeuesSpiel(spielstand());
    expect(gs.seasonState.verlaengernVorVerkauf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVerlaengernVorVerkaufNeuesSpiel(gs)).toBe(gs);
    expect(stempleVerlaengernVorVerkauf(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Marke bleibt alt", () => {
    expect(verlaengernVorVerkaufFuer(stempleVerlaengernVorVerkauf(spielstand(["md-1"])), "md-2")).toBe("alt");
    expect(verlaengernVorVerkaufFuer(spielstand(), "md-1")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVerlaengernVorVerkaufNeuesSpiel(spielstand());
    process.env.OLY_VERLAENGERN_VOR_VERKAUF = "alt";
    const mitRueckweg = stempleVerlaengernVorVerkauf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(verlaengernVorVerkaufFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(verlaengernVorVerkaufFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(verlaengernVorVerkaufFuer(stempleVerlaengernVorVerkauf(gs))).toBe("alt");
  });
});
