import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { kiVorstandVerhandlungFuer, kiVorstandVerhandlungSchalter, stempleKiVorstandVerhandlung } from "@/lib/resolve/ki-vorstand-verhandlung";

const ENV = ["OLY_KI_VORSTAND_VERHANDLUNG", "NEXT_PUBLIC_OLY_KI_VORSTAND_VERHANDLUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as unknown as GameState;
}

describe("ki-vorstand-verhandlung: Stempel und Rueckweg", () => {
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
    expect(kiVorstandVerhandlungSchalter()).toBe("neu");
    process.env.OLY_KI_VORSTAND_VERHANDLUNG = "alt";
    expect(kiVorstandVerhandlungSchalter()).toBe("alt");
    process.env.OLY_KI_VORSTAND_VERHANDLUNG = "irgendwas";
    expect(kiVorstandVerhandlungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiVorstandVerhandlung(spielstand());
    expect(gs.seasonState.kiVorstandVerhandlung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiVorstandVerhandlung(gs)).toBe(gs);
  });

  it("laufender Spielstand: die laufende Saison bleibt alt, erst der Saisonwechsel bringt neu (neuErstAbSaisonwechsel)", () => {
    const gs = stempleKiVorstandVerhandlung(spielstand(["md-1"]));
    expect(kiVorstandVerhandlungFuer(gs, "md-1")).toBe("alt");
    expect(kiVorstandVerhandlungFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiVorstandVerhandlung(spielstand());
    process.env.OLY_KI_VORSTAND_VERHANDLUNG = "alt";
    const mitRueckweg = stempleKiVorstandVerhandlung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as unknown as GameState);
    expect(kiVorstandVerhandlungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiVorstandVerhandlungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("jeder Spielmodus bekommt den Stempel (die Verhandlung gilt auch im Manager-Modus)", () => {
    const gs = { ...spielstand(), scenarioMeta: { gameMode: "manager" } } as unknown as GameState;
    expect((stempleKiVorstandVerhandlung(gs) as { seasonState: { kiVorstandVerhandlung?: unknown } }).seasonState.kiVorstandVerhandlung).toBeTruthy();
  });
});
