import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiVertragsMassFuer, kiVertragsMassSchalter, stempleKiVertragsMass, stempleKiVertragsMassNeuesSpiel } from "@/lib/resolve/ki-vertrags-mass";

const ENV = ["OLY_KI_VERTRAGS_MASS", "NEXT_PUBLIC_OLY_KI_VERTRAGS_MASS"] as const;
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

describe("ki-vertrags-mass: Stempel und Rueckweg", () => {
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
    expect(kiVertragsMassSchalter()).toBe("neu");
    process.env.OLY_KI_VERTRAGS_MASS = "alt";
    expect(kiVertragsMassSchalter()).toBe("alt");
    process.env.OLY_KI_VERTRAGS_MASS = "irgendwas";
    expect(kiVertragsMassSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKiVertragsMassNeuesSpiel(spielstand());
    expect(gs.seasonState.kiVertragsMass).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiVertragsMassNeuesSpiel(gs)).toBe(gs);
    expect(stempleKiVertragsMass(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Marke bleibt alt", () => {
    expect(kiVertragsMassFuer(stempleKiVertragsMass(spielstand(["md-1"])), "md-2")).toBe("alt");
    expect(kiVertragsMassFuer(spielstand(), "md-1")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiVertragsMassNeuesSpiel(spielstand());
    process.env.OLY_KI_VERTRAGS_MASS = "alt";
    const mitRueckweg = stempleKiVertragsMass({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiVertragsMassFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiVertragsMassFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(kiVertragsMassFuer(stempleKiVertragsMass(gs))).toBe("alt");
  });
});
