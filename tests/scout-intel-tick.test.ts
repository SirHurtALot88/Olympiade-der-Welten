/**
 * Befund 19.12. („nach Spieltag 1 hat sich beim Scouting nichts geändert“): der Intel-Tick läuft mit Office Stufe 1 (+20 je Fokus-Spieler und
 * Spieltagsabschluss), auch mit den Stempeln der Scouting-Aufträge; ohne Office tickt er nie (gewollt). Der Screenshot stand vor dem Abschluss.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { advanceScoutIntelTick } from "@/lib/scouting/facility-scout-pipeline-service";
import { getPlayerScoutCertainty } from "@/lib/scouting/scouting-reveal-state";

const stempel = { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }] };

function spielstand(level: number, mitStempel: boolean): GameState {
  return {
    gamePhase: "season_active",
    season: { id: "s1", name: "S1", currentMatchday: 1, totalMatchdays: 10, isCompleted: false },
    seasonState: {
      seasonId: "s1", schedule: [], standings: {}, matchdayResults: [], playerDisciplinePerformances: [], disciplineHighlights: [],
      transferWishlist: [{ id: "w1", saveId: "save", seasonId: "s1", teamId: "T-T", playerId: "p1", playerName: "P1", className: "Hero", race: "Human", marketValue: 10, salary: 2, createdAt: "2026-12-19T00:00:00.000Z" }],
      teamFacilities: { "T-T": { teamId: "T-T", seasonId: "s1", facilities: { scouting_office: { level, condition: 100, disabledReason: null } } } },
      ...(mitStempel ? { scoutAuftragRegel: stempel, scoutTempo: { seasonId: "s1", wechsel: [{ ab: null, format: "schnell" }] } } : {}),
    },
    teams: [{ teamId: "T-T", shortCode: "T-T", name: "Teachers", budget: 100, cash: 100, identityId: "i", humanControlled: true, rosterLimit: 20 }],
    players: [{ id: "p1", name: "P1", rating: 60, marketValue: 10, salaryDemand: 2, className: "Hero", race: "Human", coreStats: { pow: 50, spe: 50, men: 50, soc: 50 }, disciplineRatings: {} }],
    rosters: [], disciplines: [], teamIdentities: [],
  } as unknown as GameState;
}

describe("Scouting: Intel-Tick beim Spieltagsabschluss", () => {
  for (const mitStempel of [false, true]) {
    it(`Office Stufe 1 gibt dem Fokus-Spieler +20 (Stempel ${mitStempel ? "an" : "aus"}), nach drei Abschlüssen 60`, () => {
      let gs = spielstand(1, mitStempel);
      expect(getPlayerScoutCertainty(gs, "T-T", "p1")).toBe(0);
      gs = advanceScoutIntelTick({ gameState: gs, phase: "matchday", matchdayId: "md-1" });
      expect(getPlayerScoutCertainty(gs, "T-T", "p1")).toBe(20);
      gs = advanceScoutIntelTick({ gameState: advanceScoutIntelTick({ gameState: gs, phase: "matchday", matchdayId: "md-2" }), phase: "matchday", matchdayId: "md-3" });
      expect(getPlayerScoutCertainty(gs, "T-T", "p1")).toBe(60);
    });
  }

  it("ohne Scouting Office tickt der Intel nie", () => {
    const gs = advanceScoutIntelTick({ gameState: spielstand(0, true), phase: "matchday", matchdayId: "md-1" });
    expect(getPlayerScoutCertainty(gs, "T-T", "p1")).toBe(0);
  });
});
