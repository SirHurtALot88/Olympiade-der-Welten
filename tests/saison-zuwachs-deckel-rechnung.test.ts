import { describe, expect, it } from "vitest";
import { fuehreTagZusammen } from "@/lib/training/entwicklung-tag";
import { kappeZuwachsAufRest, saisonRestFuer, SAISON_ZUWACHS_MAX } from "@/lib/training/saison-zuwachs-deckel";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";

function spielstand(regel: "alt" | "neu") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      entwicklungsRegel: { seasonId: "season-1", regel: "neu3" },
      saisonZuwachsDeckel: { seasonId: "season-1", wechsel: [{ ab: null, format: regel }] },
    },
  } as never;
}

function spieler(stats: Record<string, number>, start?: Record<string, number>) {
  return {
    attributeSheetStats: stats,
    seasonTrainingAccumulator: start
      ? { seasonId: "season-1", matchdaysCounted: 1, modeByMatchday: {}, accumulatedTrainingFatigue: 0, updatedAt: "x", startAttribute: start }
      : null,
  } as never;
}

const FLACH = Object.fromEntries(PROGRESSION_ATTRIBUTE_ORDER.map((a) => [a, 40]));

describe("Saison-Deckel der Entwicklung (13.12.): kein Spieler legt in einer Saison mehr als 30 zu", () => {
  it("Rest = 30 minus bisheriges Netto, je Attribut und als Summe", () => {
    const jetzt = { ...FLACH, stamina: 51, will: 42 };
    const rest = saisonRestFuer({ gameState: spielstand("neu"), player: spieler(jetzt, FLACH) })!;
    expect(rest.summe).toBeCloseTo(SAISON_ZUWACHS_MAX - 13, 5);
    expect(rest.jeAttribut.stamina).toBeCloseTo(19, 5);
    expect(rest.jeAttribut.will).toBeCloseTo(28, 5);
    expect(rest.jeAttribut.power).toBeCloseTo(30, 5);
  });

  it("Rueckweg: Stempel alt = kein Deckel", () => {
    expect(saisonRestFuer({ gameState: spielstand("alt"), player: spieler(FLACH, FLACH) })).toBeNull();
  });

  it("Ein Attribut darf nicht ueber +30 laufen, auch wenn der Abbau der anderen die Summe unter 30 haelt", () => {
    const vorher = { ...FLACH, stamina: 69 };
    const rest = saisonRestFuer({ gameState: spielstand("neu"), player: spieler(vorher, FLACH) })!;
    const tag = fuehreTagZusammen({ vorher, deckel: { stamina: 99 }, t: { stamina: 4 }, a: { power: 1 }, l: {}, saisonRest: rest });
    expect(tag.t.stamina ?? 0).toBeCloseTo(1, 5);
  });

  it("Summen-Deckel: Zuwaechse werden gekuerzt, Abbau bleibt, Netto trifft genau den Rest", () => {
    const vorher = { ...FLACH };
    const rest = { summe: 2, jeAttribut: Object.fromEntries(PROGRESSION_ATTRIBUTE_ORDER.map((a) => [a, 30])) };
    const tag = fuehreTagZusammen({ vorher, deckel: { power: 99, will: 99 }, t: { power: 3, will: 3 }, a: { power: 1 }, l: {}, saisonRest: rest });
    const netto = (tag.t.power ?? 0) + (tag.t.will ?? 0) - (tag.a.power ?? 0);
    expect(netto).toBeCloseTo(2, 2);
    expect(tag.a.power).toBe(1);
  });

  it("Ohne Ueberschreitung bleibt alles bit-gleich (nur Ausreisser sind betroffen)", () => {
    const eingabe = { vorher: FLACH, deckel: { power: 99 }, t: { power: 0.4 }, a: { will: 0.1 }, l: { power: 0.2 } };
    const ohne = fuehreTagZusammen(eingabe);
    const mit = fuehreTagZusammen({ ...eingabe, saisonRest: { summe: 30, jeAttribut: { power: 30 } } });
    expect(mit).toEqual(ohne);
  });

  it("Trainingszuwachs wird auf den Rest gekappt; Rest 0 heisst kein Zuwachs", () => {
    const rest = { summe: 1, jeAttribut: { power: 0.7, will: 5 } };
    const k = kappeZuwachsAufRest({ power: 1, will: 1 }, rest);
    expect((k.power ?? 0) + (k.will ?? 0)).toBeCloseTo(1, 2);
    expect(kappeZuwachsAufRest({ power: 1 }, { summe: 0, jeAttribut: { power: 5 } })).toEqual({});
    const unberuehrt = { power: 0.1 };
    expect(kappeZuwachsAufRest(unberuehrt, { summe: 5, jeAttribut: { power: 5 } })).toBe(unberuehrt);
  });
});
