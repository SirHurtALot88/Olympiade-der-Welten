import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vorstandFensterTopfFuer, vorstandFensterTopfSchalter, stempleVorstandFensterTopf } from "@/lib/resolve/vorstand-fenster-topf";

const ENV = ["OLY_VORSTAND_FENSTER_TOPF", "NEXT_PUBLIC_OLY_VORSTAND_FENSTER_TOPF"] as const;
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

describe("vorstand-fenster-topf: Stempel und Rueckweg", () => {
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
    expect(vorstandFensterTopfSchalter()).toBe("neu");
    process.env.OLY_VORSTAND_FENSTER_TOPF = "alt";
    expect(vorstandFensterTopfSchalter()).toBe("alt");
    process.env.OLY_VORSTAND_FENSTER_TOPF = "irgendwas";
    expect(vorstandFensterTopfSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVorstandFensterTopf(spielstand());
    expect(gs.seasonState.vorstandFensterTopf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVorstandFensterTopf(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleVorstandFensterTopf(spielstand(["md-1"]));
    expect(vorstandFensterTopfFuer(gs, "md-1")).toBe("alt");
    expect(vorstandFensterTopfFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVorstandFensterTopf(spielstand());
    process.env.OLY_VORSTAND_FENSTER_TOPF = "alt";
    const mitRueckweg = stempleVorstandFensterTopf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vorstandFensterTopfFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vorstandFensterTopfFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Auch ein Manager-Spielstand bekommt den Stempel (die Regel gilt in jedem Spielmodus)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(vorstandFensterTopfFuer(stempleVorstandFensterTopf(gs), "md-1")).toBe("neu");
  });
});
