import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandsAngeboteFuer, auslandsAngeboteSchalter, stempleAuslandsAngebote } from "@/lib/resolve/auslands-angebote";

const ENV = ["OLY_AUSLANDS_ANGEBOTE", "NEXT_PUBLIC_OLY_AUSLANDS_ANGEBOTE"] as const;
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

describe("auslands-angebote: Stempel und Rueckweg", () => {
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
    expect(auslandsAngeboteSchalter()).toBe("neu");
    process.env.OLY_AUSLANDS_ANGEBOTE = "alt";
    expect(auslandsAngeboteSchalter()).toBe("alt");
    process.env.OLY_AUSLANDS_ANGEBOTE = "irgendwas";
    expect(auslandsAngeboteSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAuslandsAngebote(spielstand());
    expect(gs.seasonState.auslandsAngebote).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAuslandsAngebote(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleAuslandsAngebote(spielstand(["md-1"]));
    expect(auslandsAngeboteFuer(gs, "md-1")).toBe("alt");
    expect(auslandsAngeboteFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleAuslandsAngebote({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(auslandsAngeboteFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAuslandsAngebote(spielstand());
    process.env.OLY_AUSLANDS_ANGEBOTE = "alt";
    const mitRueckweg = stempleAuslandsAngebote({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(auslandsAngeboteFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(auslandsAngeboteFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(auslandsAngeboteFuer(stempleAuslandsAngebote(gs), "md-1")).toBe("alt");
  });
});
