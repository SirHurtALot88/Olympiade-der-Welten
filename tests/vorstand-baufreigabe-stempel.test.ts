import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vorstandBaufreigabeFuer, vorstandBaufreigabeSchalter, stempleVorstandBaufreigabe } from "@/lib/resolve/vorstand-baufreigabe";

const ENV = ["OLY_VORSTAND_BAUFREIGABE", "NEXT_PUBLIC_OLY_VORSTAND_BAUFREIGABE"] as const;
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

describe("vorstand-baufreigabe: Stempel und Rueckweg", () => {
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
    expect(vorstandBaufreigabeSchalter()).toBe("neu");
    process.env.OLY_VORSTAND_BAUFREIGABE = "alt";
    expect(vorstandBaufreigabeSchalter()).toBe("alt");
    process.env.OLY_VORSTAND_BAUFREIGABE = "irgendwas";
    expect(vorstandBaufreigabeSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVorstandBaufreigabe(spielstand());
    expect(gs.seasonState.vorstandBaufreigabe).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVorstandBaufreigabe(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleVorstandBaufreigabe(spielstand(["md-1"]));
    expect(vorstandBaufreigabeFuer(gs, "md-1")).toBe("alt");
    expect(vorstandBaufreigabeFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVorstandBaufreigabe(spielstand());
    process.env.OLY_VORSTAND_BAUFREIGABE = "alt";
    const mitRueckweg = stempleVorstandBaufreigabe({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vorstandBaufreigabeFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vorstandBaufreigabeFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Gebaeude gibt es in jedem Spielmodus: auch ein Manager-Spielstand bekommt den Stempel", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleVorstandBaufreigabe(gs).seasonState.vorstandBaufreigabe).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });
});
