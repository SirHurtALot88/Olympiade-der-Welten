import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { trainingsWunschFuer, trainingsWunschSchalter, stempleTrainingsWunsch } from "@/lib/resolve/trainings-wunsch";

const ENV = ["OLY_TRAININGS_WUNSCH", "NEXT_PUBLIC_OLY_TRAININGS_WUNSCH"] as const;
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

describe("trainings-wunsch: Stempel und Rueckweg", () => {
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
    expect(trainingsWunschSchalter()).toBe("neu");
    process.env.OLY_TRAININGS_WUNSCH = "alt";
    expect(trainingsWunschSchalter()).toBe("alt");
    process.env.OLY_TRAININGS_WUNSCH = "irgendwas";
    expect(trainingsWunschSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleTrainingsWunsch(spielstand());
    expect(gs.seasonState.trainingsWunsch).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleTrainingsWunsch(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleTrainingsWunsch(spielstand(["md-1"]));
    expect(trainingsWunschFuer(gs, "md-1")).toBe("alt");
    expect(trainingsWunschFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleTrainingsWunsch(spielstand());
    process.env.OLY_TRAININGS_WUNSCH = "alt";
    const mitRueckweg = stempleTrainingsWunsch({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(trainingsWunschFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(trainingsWunschFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird auch gestempelt (O8: kein Spielstand ohne eindeutigen Stempel)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    const gestempelt = stempleTrainingsWunsch(gs) as unknown as { seasonState: Record<string, unknown> };
    expect(gestempelt.seasonState.trainingsWunsch).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(trainingsWunschFuer(gestempelt as never, "md-1")).toBe("neu");
  });
});
