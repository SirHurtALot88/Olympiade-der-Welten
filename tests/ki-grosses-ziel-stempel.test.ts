import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiGrossesZielFuer, kiGrossesZielSchalter, stempleKiGrossesZiel } from "@/lib/resolve/ki-grosses-ziel";

const ENV = ["OLY_KI_GROSSES_ZIEL", "NEXT_PUBLIC_OLY_KI_GROSSES_ZIEL"] as const;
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

describe("ki-grosses-ziel: Stempel und Rueckweg", () => {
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
    expect(kiGrossesZielSchalter()).toBe("neu");
    process.env.OLY_KI_GROSSES_ZIEL = "alt";
    expect(kiGrossesZielSchalter()).toBe("alt");
    process.env.OLY_KI_GROSSES_ZIEL = "irgendwas";
    expect(kiGrossesZielSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiGrossesZiel(spielstand());
    expect(gs.seasonState.kiGrossesZiel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiGrossesZiel(gs)).toBe(gs);
  });

  it("laufender Spielstand: bis zum Saisonende alt, ab der naechsten Saison neu", () => {
    const gs = stempleKiGrossesZiel(spielstand(["md-1"]));
    expect(kiGrossesZielFuer(gs, "md-2")).toBe("alt");
    const naechste = stempleKiGrossesZiel({ ...gs, season: { ...gs.season, id: "season-2" }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(kiGrossesZielFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiGrossesZiel(spielstand());
    process.env.OLY_KI_GROSSES_ZIEL = "alt";
    const mitRueckweg = stempleKiGrossesZiel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiGrossesZielFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiGrossesZielFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
