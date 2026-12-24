import { describe, expect, it } from "vitest";

import type { GameState, Player, TeamFacilityCollection } from "@/lib/data/olyDataTypes";
import {
  facilityBeschreibung,
  facilityEffectText,
  getAcademyDevelopmentBoostPct,
  getSpecialistWingFocusBonusPct,
  getTeamFacilityState,
  maxRoutenBonusPct,
} from "@/lib/facilities/facility-effects";
import { buildOrganicSeasonProgression } from "@/lib/training/organic-season-progression";

const NEU: TeamFacilityCollection["gebaeudeWerte"] = { akademieNachAlter: true, leidenPlaetze: false };

type Bau = Partial<Record<"training_center" | "academy" | "specialist_wing", number>>;

function sammlung(bau: Bau, gebaeudeWerte?: TeamFacilityCollection["gebaeudeWerte"]): TeamFacilityCollection {
  const facilities: TeamFacilityCollection["facilities"] = {};
  for (const [id, level] of Object.entries(bau)) {
    facilities[id] = { level, enabled: true, conditionPct: 100, ...(id === "specialist_wing" ? { activeVariant: "power_gym" } : {}) } as never;
  }
  return { facilities, ...(gebaeudeWerte ? { gebaeudeWerte } : {}) };
}

function berserker(): Player {
  return {
    id: "p-1",
    name: "p-1",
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

function spielstand(stempel: "alt" | "neu" | null, bau: Bau): GameState {
  return {
    season: { id: "season-1", matchdayIds: ["md-1"] },
    seasonState: {
      seasonId: "season-1",
      teamFacilities: { "T-1": sammlung(bau) },
      ...(stempel ? { gebaeudeWerte: { seasonId: "season-1", wechsel: [{ ab: null, format: stempel }] } } : {}),
    },
    matchdayState: { matchdayId: "md-1" },
    teams: [],
    teamIdentities: [],
    players: [berserker()],
    disciplines: [],
    rosters: [{ id: "r-1", teamId: "T-1", playerId: "p-1" }],
  } as unknown as GameState;
}

function budget(stempel: "alt" | "neu" | null, bau: Bau): number {
  const gameState = spielstand(stempel, bau);
  return buildOrganicSeasonProgression({ gameState, player: berserker(), facilities: getTeamFacilityState(gameState, "T-1") }).trainingSetpoints;
}

describe("gebaeude-werte: Akademie und Spezialtrakt", () => {
  it("ohne Stempel rechnet alles mit dem Katalog", () => {
    const state = getTeamFacilityState(spielstand(null, { specialist_wing: 5 }), "T-1");
    expect(state.gebaeudeWerte).toBeUndefined();
    expect(getSpecialistWingFocusBonusPct(state)).toBe(13);
    expect(maxRoutenBonusPct(state)).toBe(13);
    expect(getTeamFacilityState(spielstand("alt", {}), "T-1").gebaeudeWerte).toBeUndefined();
  });

  it("mit Stempel: Spezialtrakt-Leiter 45 bis 190 %, Zustand wirkt weiter", () => {
    expect(getSpecialistWingFocusBonusPct(sammlung({ specialist_wing: 1 }, NEU))).toBe(45);
    expect(getSpecialistWingFocusBonusPct(sammlung({ specialist_wing: 5 }, NEU))).toBe(190);
    const abgenutzt = sammlung({ specialist_wing: 5 }, NEU);
    abgenutzt.facilities.specialist_wing!.conditionPct = 50;
    expect(getSpecialistWingFocusBonusPct(abgenutzt)).toBeLessThan(190);
  });

  it("Akademie trifft nach Alter, ohne Alter wie bisher F-E-D", () => {
    const neu = sammlung({ academy: 5 }, NEU);
    expect(getAcademyDevelopmentBoostPct("C", neu, 20)).toBe(100);
    expect(getAcademyDevelopmentBoostPct("C", neu, 23)).toBe(100);
    expect(getAcademyDevelopmentBoostPct("D", neu, 24)).toBe(0);
    expect(getAcademyDevelopmentBoostPct("D", neu, null)).toBe(100);
    expect(getAcademyDevelopmentBoostPct("C", neu, null)).toBe(0);
    const alt = sammlung({ academy: 5 });
    expect(getAcademyDevelopmentBoostPct("C", alt, 20)).toBe(0);
    expect(getAcademyDevelopmentBoostPct("D", alt, 30)).toBe(30);
  });

  it("ein Gebaeude allein zaehlt ganz, mehrere stapeln sich nur zum Teil", () => {
    const ohne = budget("neu", {});
    expect(budget("neu", { specialist_wing: 5 }) / ohne).toBeCloseTo(2.9, 2);
    expect(budget("neu", { training_center: 5 }) / ohne).toBeCloseTo(1.7, 2);
    // 190 + 0,2 × 70 = 204 %, nicht 1,7 × 2,9.
    expect(budget("neu", { training_center: 5, specialist_wing: 5 }) / ohne).toBeCloseTo(3.04, 2);
    // Alter Stand unveraendert: Routenbonus mal Zentrum.
    expect(budget("alt", { training_center: 5, specialist_wing: 5 }) / budget("alt", {})).toBeCloseTo(1.13 * 1.7, 2);
  });

  it("Kartentexte: neue Werte nur mit Stempel, Leiden-Plaetze nur wo sie gelten", () => {
    expect(facilityEffectText(sammlung({}), "specialist_wing", 5)).toContain("+13%");
    expect(facilityEffectText(sammlung({}, NEU), "specialist_wing", 5)).toContain("+190 %");
    expect(facilityEffectText(sammlung({}, NEU), "academy", 3)).toBe("Spieler bis 23: +60 % Training");
    expect(facilityEffectText(sammlung({}, NEU), "academy", 3)).not.toMatch(/Prospect/);
    expect(facilityBeschreibung(sammlung({}), "specialist_wing")).toContain("Leiden");
    expect(facilityBeschreibung(sammlung({}, NEU), "specialist_wing")).not.toContain("Leiden");
    expect(facilityBeschreibung(sammlung({}, { akademieNachAlter: true, leidenPlaetze: true }), "specialist_wing")).toContain("Leiden");
    expect(facilityBeschreibung(sammlung({}, NEU), "academy")).toContain("bis 23");
  });
});
