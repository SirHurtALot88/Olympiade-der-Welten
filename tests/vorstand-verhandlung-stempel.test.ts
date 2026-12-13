import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vorstandVerhandlungFuer, vorstandVerhandlungSchalter, stempleVorstandVerhandlung } from "@/lib/resolve/vorstand-verhandlung";

const ENV = ["OLY_VORSTAND_VERHANDLUNG", "NEXT_PUBLIC_OLY_VORSTAND_VERHANDLUNG"] as const;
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

describe("vorstand-verhandlung: Stempel und Rueckweg", () => {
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
    expect(vorstandVerhandlungSchalter()).toBe("neu");
    process.env.OLY_VORSTAND_VERHANDLUNG = "alt";
    expect(vorstandVerhandlungSchalter()).toBe("alt");
    process.env.OLY_VORSTAND_VERHANDLUNG = "irgendwas";
    expect(vorstandVerhandlungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVorstandVerhandlung(spielstand());
    expect(gs.seasonState.vorstandVerhandlung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVorstandVerhandlung(gs)).toBe(gs);
  });

  it("laufender Spielstand: die laufende Saison bleibt alt, erst der Saisonwechsel bringt neu (neuErstAbSaisonwechsel)", () => {
    const gs = stempleVorstandVerhandlung(spielstand(["md-1"]));
    expect(vorstandVerhandlungFuer(gs, "md-1")).toBe("alt");
    expect(vorstandVerhandlungFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVorstandVerhandlung(spielstand());
    process.env.OLY_VORSTAND_VERHANDLUNG = "alt";
    const mitRueckweg = stempleVorstandVerhandlung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vorstandVerhandlungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vorstandVerhandlungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("jeder Spielmodus bekommt den Stempel (die Verhandlung gilt auch im Manager-Modus)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect((stempleVorstandVerhandlung(gs) as { seasonState: { vorstandVerhandlung?: unknown } }).seasonState.vorstandVerhandlung).toBeTruthy();
  });
});
