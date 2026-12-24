import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vorstandZielZusageFuer, vorstandZielZusageSchalter, stempleVorstandZielZusage } from "@/lib/resolve/vorstand-ziel-zusage";

const ENV = ["OLY_VORSTAND_ZIEL_ZUSAGE", "NEXT_PUBLIC_OLY_VORSTAND_ZIEL_ZUSAGE"] as const;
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

describe("vorstand-ziel-zusage: Stempel und Rueckweg", () => {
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
    expect(vorstandZielZusageSchalter()).toBe("neu");
    process.env.OLY_VORSTAND_ZIEL_ZUSAGE = "alt";
    expect(vorstandZielZusageSchalter()).toBe("alt");
    process.env.OLY_VORSTAND_ZIEL_ZUSAGE = "irgendwas";
    expect(vorstandZielZusageSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVorstandZielZusage(spielstand());
    expect(gs.seasonState.vorstandZielZusage).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVorstandZielZusage(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleVorstandZielZusage(spielstand(["md-1"]));
    expect(vorstandZielZusageFuer(gs, "md-1")).toBe("alt");
    expect(vorstandZielZusageFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVorstandZielZusage(spielstand());
    process.env.OLY_VORSTAND_ZIEL_ZUSAGE = "alt";
    const mitRueckweg = stempleVorstandZielZusage({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vorstandZielZusageFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vorstandZielZusageFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
