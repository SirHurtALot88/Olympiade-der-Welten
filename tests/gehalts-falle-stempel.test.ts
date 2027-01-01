import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gehaltsFalleFuer, gehaltsFalleSchalter, stempleGehaltsFalle } from "@/lib/resolve/gehalts-falle";

const ENV = ["OLY_GEHALTSFALLE", "NEXT_PUBLIC_OLY_GEHALTSFALLE"] as const;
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

describe("gehalts-falle: Stempel und Rueckweg", () => {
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
    expect(gehaltsFalleSchalter()).toBe("neu");
    process.env.OLY_GEHALTSFALLE = "alt";
    expect(gehaltsFalleSchalter()).toBe("alt");
    process.env.OLY_GEHALTSFALLE = "irgendwas";
    expect(gehaltsFalleSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleGehaltsFalle(spielstand());
    expect(gs.seasonState.gehaltsFalle).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleGehaltsFalle(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleGehaltsFalle(spielstand(["md-1"]));
    expect(gehaltsFalleFuer(gs, "md-1")).toBe("alt");
    expect(gehaltsFalleFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleGehaltsFalle(spielstand());
    process.env.OLY_GEHALTSFALLE = "alt";
    const mitRueckweg = stempleGehaltsFalle({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(gehaltsFalleFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(gehaltsFalleFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
