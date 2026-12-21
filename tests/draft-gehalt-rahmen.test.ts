/**
 * Draft-Gehaltsrahmen (21.12., Stempel `draftGehaltRahmen`): im laufenden Startdraft gilt der Auffuell-Deckel (harte Sperre 110 % der festen Einnahmen minus Gehaltssumme)
 * auch UNTER dem Pflichtkader. Vorher rechnete der quotenfreie Zuschlag die fehlenden Plaetze zum Marktmedian (8 C je Platz), im Draft Pflichtkader x 8 C, auch fuer 40 Einnahmen.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", async (orig) => {
  const mod = await orig<typeof import("@/lib/finance/sponsor-erwartung")>();
  return { ...mod, erwarteterSponsorFuerKaufplanung: () => 40, erwarteterSponsorFuerPlanung: () => 40 };
});

import type { GameState, Player, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team: Team = { teamId: "K-1", shortCode: "K-1", name: "Team K", budget: 200, cash: 200, identityId: "K-1", humanControlled: false, rosterLimit: 16, logoPath: null } as Team;
const identity = { teamId: "K-1", playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence: 7, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 14 } as TeamIdentity;
const spieler = (id: string, salaryDemand: number): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0 }) as unknown as Player;

function fixture(opts: { rahmen: "neu" | "alt"; draft: "laeuft" | "fertig" | null }): GameState {
  const frei = Array.from({ length: 30 }, (_, i) => spieler(`frei-${i}`, 8));
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-1",
      startVertrauen: { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] },
      schedule: [], standings: {}, matchdayResults: [], disciplineResults: [], playerDisciplinePerformances: [], contractEvents: [], seasonSnapshots: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison("season-1"), toepfeS1: "neu" },
      kaderRegel: { seasonId: "season-1", version: "plus2", startkasseGebucht: true },
      vorstandGehaltBasis: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      draftGehaltRahmen: { seasonId: "season-1", wechsel: [{ ab: null, format: opts.rahmen }], ...(opts.rahmen === "neu" ? { ursprung: "neu" } : {}) },
      ...(opts.draft ? { ligaDraft: { status: opts.draft } } : {}),
      teamControlSettings: { "K-1": { teamId: "K-1", controlMode: "ai", ownerId: "ai" } },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team], teamIdentities: [identity], players: frei, disciplines: [], rosters: [], contracts: [], transferListings: [], transferHistory: [], playerMoraleState: [], logs: [], mappingReport: {},
  } as unknown as GameState;
}

describe("Draft-Gehaltsrahmen: Deckel auch unter dem Pflichtkader, nur im Startdraft", () => {
  it("im Startdraft endet der Freibetrag an der harten Sperre (44), nicht beim Marktmedian x Pflichtplaetze", () => {
    const neu = kaufRahmen(fixture({ rahmen: "neu", draft: "laeuft" }), "K-1");
    const alt = kaufRahmen(fixture({ rahmen: "alt", draft: "laeuft" }), "K-1");
    expect(neu.stand.kaderpflicht.draftRahmen).toBe(true);
    expect(neu.grenzeFuer(0, 0, 0).salary).toBeLessThanOrEqual(44 + 1e-6);
    // schon ausgegeben: der Rest schrumpft mit
    expect(neu.grenzeFuer(3, 0, 30).salary).toBeLessThanOrEqual(14 + 1e-6);
    // Rueckweg: wie bisher quotenfrei zum Marktmedian (Pflichtkader x 8)
    expect(alt.stand.kaderpflicht.draftRahmen).toBeUndefined();
    expect(alt.grenzeFuer(0, 0, 0).salary).toBeGreaterThanOrEqual(80);
  });

  it("nach dem Draft (fertig) und ohne Draft gilt die alte Pflichtkader-Freigabe unveraendert", () => {
    for (const draft of ["fertig", null] as const) {
      const r = kaufRahmen(fixture({ rahmen: "neu", draft }), "K-1");
      expect(r.stand.kaderpflicht.draftRahmen).toBeUndefined();
      expect(r.grenzeFuer(0, 0, 0).salary).toBeGreaterThanOrEqual(80);
    }
  });
});
