import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleTrainingsHaerte, stempleTrainingsHaerteNeuesSpiel, trainingsHaerteFuer, trainingsHaerteSchalter } from "@/lib/resolve/trainings-haerte";

const ENV = ["OLY_TRAINING_HAERTE", "NEXT_PUBLIC_OLY_TRAINING_HAERTE"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand() {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
  } as never;
}

describe("trainings-haerte: nur neue Spiele, mit Rueckweg", () => {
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
    expect(trainingsHaerteSchalter()).toBe("neu");
    process.env.OLY_TRAINING_HAERTE = "alt";
    expect(trainingsHaerteSchalter()).toBe("alt");
  });

  it("laufender Spielstand bleibt alt", () => {
    const gs = stempleTrainingsHaerte(spielstand());
    expect(trainingsHaerteFuer(gs, "md-1")).toBe("alt");
    expect(trainingsHaerteFuer(spielstand(), "md-1")).toBe("alt");
  });

  it("neues Spiel: neu ab Saisonbeginn, idempotent, Laden fuehrt fort", () => {
    const gs = stempleTrainingsHaerteNeuesSpiel(spielstand());
    expect(trainingsHaerteFuer(gs, "md-1")).toBe("neu");
    expect(stempleTrainingsHaerteNeuesSpiel(gs)).toBe(gs);
    expect(stempleTrainingsHaerte(gs)).toBe(gs);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleTrainingsHaerteNeuesSpiel(spielstand());
    process.env.OLY_TRAINING_HAERTE = "alt";
    const mitRueckweg = stempleTrainingsHaerte({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(trainingsHaerteFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(trainingsHaerteFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
