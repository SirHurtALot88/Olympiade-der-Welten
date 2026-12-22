import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aufstiegPlayoffFuer, aufstiegPlayoffSchalter, stempleAufstiegPlayoff } from "@/lib/resolve/aufstieg-playoff";

const ENV = ["OLY_AUFSTIEG_PLAYOFF", "NEXT_PUBLIC_OLY_AUFSTIEG_PLAYOFF"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], modus = "battle") {
  return {
    scenarioMeta: { gameMode: modus },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("aufstieg-playoff: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu (Standard seit 22.12.), alt/aus = alt", () => {
    expect(aufstiegPlayoffSchalter()).toBe("neu");
    process.env.OLY_AUFSTIEG_PLAYOFF = "neu";
    expect(aufstiegPlayoffSchalter()).toBe("neu");
    process.env.OLY_AUFSTIEG_PLAYOFF = "aus";
    expect(aufstiegPlayoffSchalter()).toBe("alt");
  });

  it("neues Spiel mit Schalter neu: Stempel ab Saisonbeginn, idempotent", () => {
    process.env.OLY_AUFSTIEG_PLAYOFF = "neu";
    const gs = stempleAufstiegPlayoff(spielstand());
    expect(gs.seasonState.aufstiegPlayoff).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAufstiegPlayoff(gs)).toBe(gs);
  });

  it("ohne Schalter: neu im neuen Spiel; ein laufender Spielstand ohne Stempel bleibt alt", () => {
    expect(aufstiegPlayoffFuer(spielstand(["md-1"]))).toBe("alt");
    const gs = stempleAufstiegPlayoff(spielstand());
    expect(aufstiegPlayoffFuer(gs)).toBe("neu");
  });

  it("laufender Spielstand: die Regel greift erst ab dem naechsten Saisonwechsel, nie mitten in der Saison", () => {
    process.env.OLY_AUFSTIEG_PLAYOFF = "neu";
    const gs = stempleAufstiegPlayoff(spielstand(["md-1"]));
    expect(aufstiegPlayoffFuer(gs, "md-1")).toBe("alt");
    expect(aufstiegPlayoffFuer(gs, "md-2")).toBe("alt");
    expect(aufstiegPlayoffFuer(gs)).toBe("alt");
  });

  it("Rueckweg: ein Stempel neu bleibt fuer gebuchte Spieltage, alt wirkt ab dem naechsten", () => {
    process.env.OLY_AUFSTIEG_PLAYOFF = "neu";
    const gs = stempleAufstiegPlayoff(spielstand());
    process.env.OLY_AUFSTIEG_PLAYOFF = "alt";
    const mitRueckweg = stempleAufstiegPlayoff({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(aufstiegPlayoffFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(aufstiegPlayoffFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt nicht (immer alt), auch mit Schalter neu", () => {
    process.env.OLY_AUFSTIEG_PLAYOFF = "neu";
    const gs = stempleAufstiegPlayoff(spielstand([], "manager"));
    expect(aufstiegPlayoffFuer(gs)).toBe("alt");
  });
});
