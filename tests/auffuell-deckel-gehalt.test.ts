/**
 * Auffuell-Deckel (21.12., Stempel `vorstandGehaltBasis`): die Plaetze zwischen Pflichtkader und Opt zogen das Gehalt zum Marktmedian (7,8 C je Platz) ueber den Topf hinaus,
 * unabhaengig von den Einnahmen (Liga 2: 43 Einnahmen, Gehalt 67). Jetzt endet der Zuschlag an der harten Sperre (110 % der Einnahmen minus Gehaltssumme).
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", async (orig) => {
  const mod = await orig<typeof import("@/lib/finance/sponsor-erwartung")>();
  return { ...mod, erwarteterSponsorFuerKaufplanung: () => 40, erwarteterSponsorFuerPlanung: () => 40 };
});

import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { kaufRahmen, pruefeKaufGegenRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team: Team = { teamId: "K-1", shortCode: "K-1", name: "Team K", budget: 200, cash: 200, identityId: "K-1", humanControlled: false, rosterLimit: 16, logoPath: null } as Team;
const identity = { teamId: "K-1", playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence: 7, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 14 } as TeamIdentity;
const spieler = (id: string, salaryDemand: number): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0 }) as unknown as Player;

function fixture(gehaltBasis: "neu" | "alt"): GameState {
  const frei = Array.from({ length: 30 }, (_, i) => spieler(`frei-${i}`, 8));
  const kader = Array.from({ length: 10 }, (_, i) => spieler(`k-${i}`, 3));
  const rosters = kader.map((p, i) => ({ id: `r-${i}`, teamId: "K-1", playerId: p.id, contractLength: 2, salary: 3 }) as unknown as RosterEntry);
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-1",
      startVertrauen: { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] },
      schedule: [], standings: {}, matchdayResults: [], disciplineResults: [], playerDisciplinePerformances: [], contractEvents: [], seasonSnapshots: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison("season-1"), toepfeS1: "neu" },
      kaderRegel: { seasonId: "season-1", version: "plus2", startkasseGebucht: true },
      vorstandGehaltBasis: { seasonId: "season-1", wechsel: [{ ab: null, format: gehaltBasis }], ...(gehaltBasis === "neu" ? { ursprung: "neu" } : {}) },
      teamControlSettings: { "K-1": { teamId: "K-1", controlMode: "ai", ownerId: "ai" } },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team], teamIdentities: [identity], players: [...kader, ...frei], disciplines: [], rosters, contracts: [], transferListings: [], transferHistory: [], playerMoraleState: [], logs: [], mappingReport: {},
  } as unknown as GameState;
}

describe("Auffuell-Deckel: Plaetze bis Opt ueber der Pflicht enden an der harten Sperre", () => {
  it("neu: Zuschlag hoechstens Sperre (44) minus Gehaltssumme (30) = 14, alt: Marktmedian x fehlende Plaetze", () => {
    const neu = kaufRahmen(fixture("neu"), "K-1");
    const alt = kaufRahmen(fixture("alt"), "K-1");
    expect(neu.stand.kaderpflicht.kaderIst).toBe(10);
    expect(neu.stand.kaderpflicht.auffuellDeckel).toBeCloseTo(14, 1);
    // Rahmen = Topf-frei oder Zuschlag, hoechstens die 14 bis zur harten Sperre
    expect(neu.grenzeFuer(10, 0, 0).salary).toBeLessThanOrEqual(14 + 1e-6);
    // Ein 20-C-Gehalt passt nicht mehr hinein, 8 schon; nach 8 ausgegebenen bleibt weniger Platz
    expect(pruefeKaufGegenRahmen(neu, "K-1", { fee: 5, salary: 20, rosterBefore: 10 }).ok).toBe(false);
    expect(pruefeKaufGegenRahmen(neu, "K-1", { fee: 5, salary: 8, rosterBefore: 10 }).ok).toBe(true);
    expect(neu.grenzeFuer(11, 0, 8).salary).toBeLessThanOrEqual(6 + 1e-6);
    // Rueckweg: ohne den Stempel gibt es keinen Deckel
    expect(alt.stand.kaderpflicht.auffuellDeckel).toBeUndefined();
    expect(alt.grenzeFuer(10, 0, 0).salary).toBeGreaterThan(14);
  });

  it("der Pflichtkader selbst bleibt quotenfrei", () => {
    const gs = fixture("neu");
    gs.rosters = gs.rosters.slice(0, 7);
    const r = kaufRahmen(gs, "K-1");
    expect(pruefeKaufGegenRahmen(r, "K-1", { fee: 5, salary: 20, rosterBefore: 7 }).ok).toBe(true);
  });
});
