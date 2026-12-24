import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { berechneGebaeudeWirkung, type GebaeudeWirkungAntwort } from "@/lib/facilities/gebaeude-wirkung";

function berserker(id = "p-1"): Player {
  return {
    id,
    name: id,
    trainingsZiel: { disziplinId: "gewichtheben", weg: 0 },
    rating: 60,
    marketValue: 20,
    salaryDemand: 5,
    className: "Berserker",
    trainingClass: "Berserker",
    trainingMode: "mittel",
    race: "Human",
    alignment: "neutral",
    gender: "m",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 60, spe: 60, men: 60, soc: 60 },
    preferredDisciplineIds: [],
    disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    fatigue: 0,
    form: 50,
    potential: 90,
    attributeSheetStats: {
      power: 60,
      health: 60,
      stamina: 60,
      intelligence: 40,
      awareness: 40,
      determination: 45,
      speed: 50,
      dexterity: 45,
      charisma: 40,
      will: 40,
      spirit: 40,
      torment: 40,
    },
  } as unknown as Player;
}

function spielstand(bau: Record<string, number>, spieler = ["p-1", "p-2"]): GameState {
  const facilities = Object.fromEntries(Object.entries(bau).map(([id, level]) => [id, { level, enabled: true, conditionPct: 100 }]));
  return {
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-1",
      teamFacilities: { "T-1": { facilities } },
      gebaeudeWerte: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
    },
    matchdayState: { matchdayId: "md-1" },
    teams: [],
    teamIdentities: [],
    players: spieler.map((id) => berserker(id)),
    disciplines: [],
    rosters: spieler.map((id) => ({ id: `r-${id}`, teamId: "T-1", playerId: id })),
  } as unknown as GameState;
}

const gefuellt = (antwort: GebaeudeWirkungAntwort) => {
  if (antwort.kaderLeer) throw new Error("Kader leer");
  return antwort;
};

describe("Wirkung der Trainingsgebäude auf den Kader", () => {
  it("ohne Kader (vor dem Draft) sagt sie nur, dass noch nichts zu rechnen ist", () => {
    expect(berechneGebaeudeWirkung({ gameState: spielstand({}, []), teamId: "T-1", facilityId: "training_center" })).toEqual({ kaderLeer: true });
  });

  it("vergleicht die nächste Stufe mit der jetzigen und nennt die Spieler mit Punkten", () => {
    const w = gefuellt(berechneGebaeudeWirkung({ gameState: spielstand({ training_center: 2 }), teamId: "T-1", facilityId: "training_center" }));
    expect([w.von, w.bis]).toEqual([2, 3]);
    expect(w.kaderGroesse).toBe(2);
    expect(w.betroffene).toHaveLength(2);
    expect(w.kaderPunkte).toBeCloseTo(w.betroffene[0]!.punkte + w.betroffene[1]!.punkte, 1);
    expect(w.kaderPunkte).toBeGreaterThan(0);
    expect(w.vergleich).toBeNull();
  });

  it("auf der höchsten Stufe zeigt sie, was die jetzige gegenüber keinem Gebäude bringt", () => {
    const w = gefuellt(berechneGebaeudeWirkung({ gameState: spielstand({ training_center: 5 }), teamId: "T-1", facilityId: "training_center" }));
    expect([w.von, w.bis]).toEqual([0, 5]);
    expect(w.kaderPunkte).toBeGreaterThan(0);
  });

  it("Spezialtrakt: passende Spieler gegen Trainingszentrum gleicher Stufe, unpassende mit Grund", () => {
    const passend = gefuellt(berechneGebaeudeWirkung({ gameState: spielstand({}), teamId: "T-1", facilityId: "specialist_wing", variante: "power_gym" }));
    expect(passend.betroffene).toHaveLength(2);
    expect(passend.vergleich!.stufe).toBe(1);
    expect(passend.vergleich!.spezialJe).toBeGreaterThan(passend.vergleich!.zentrumJe);
    const fremd = gefuellt(berechneGebaeudeWirkung({ gameState: spielstand({}), teamId: "T-1", facilityId: "specialist_wing", variante: "mind_lab" }));
    expect(fremd.betroffene).toHaveLength(0);
    expect(fremd.ohne.map((o) => o.grund)).toEqual(["anderes Trainingsziel", "anderes Trainingsziel"]);
    expect(fremd.vergleich).toBeNull();
  });

  it("schreibt nichts in den Spielstand", () => {
    const gameState = spielstand({ academy: 1 });
    const vorher = JSON.stringify(gameState);
    berechneGebaeudeWirkung({ gameState, teamId: "T-1", facilityId: "academy" });
    expect(JSON.stringify(gameState)).toBe(vorher);
  });
});
