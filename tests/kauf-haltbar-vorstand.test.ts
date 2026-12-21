// Altregel-Test: Notreserve ist hier bewusst aus (wie budget-hebel-wahl.test.ts); die dynamische Quote prueft diese Datei.
process.env.OLY_NOT_RESERVE = "alt";
/**
 * KAUF HALTBAR im Vorstands-Stand (Stempel `kaufHaltbar`, 21.12.): das Polster traegt nur Abloese und Handgeld, nie Gehalt. Feste Einnahmen 80 (Mock): mit Stempel nie mehr Gehalt als 88 (110 %), die Gehaltsreserve
 * aus dem Polster entfaellt und der Transfertopf wird groesser; ohne Stempel (laufendes Spiel, Rueckweg) bleibt der Boost bis 120.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", () => ({ erwarteterSponsorFuerPlanung: () => 80, erwarteterSponsorFuerKaufplanung: () => 100 }));

import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team = (teamId: string, human: boolean, cash = 200): Team =>
  ({ teamId, shortCode: teamId, name: `Team ${teamId}`, budget: cash, cash, identityId: teamId, humanControlled: human, rosterLimit: 14, logoPath: null }) as Team;
const identity = (teamId: string, boardConfidence: number, extra: Partial<TeamIdentity> = {}): TeamIdentity =>
  ({ teamId, playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 11, ...extra }) as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 5, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0, potential: 0 }) as unknown as Player;

function fixture(opts: { hebel?: "neu" | "alt" | null; saison?: number; cash?: number; vertrauenH1?: number; extraH1?: Partial<TeamIdentity>; stempel?: Record<string, unknown>; quote?: unknown } = {}): GameState {
  const saison = opts.saison ?? 1;
  const seasonId = `season-${saison}`;
  const cash = opts.cash ?? 200;
  const teams = [team("H-1", true, cash), team("H-2", true, cash), team("K-1", false, cash)];
  const hebel = opts.hebel === null ? undefined : { seasonId, wechsel: [{ ab: null, format: opts.hebel ?? "neu" }] };
  return {
    season: { id: seasonId, name: `Season ${saison}`, year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId,
      schedule: [],
      standings: {},
      matchdayResults: [],
      disciplineResults: [],
      playerDisciplinePerformances: [],
      contractEvents: [],
      seasonSnapshots: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison(seasonId), toepfeS1: "neu" },
      budgetHebel: hebel,
      ...(opts.stempel ? { vorstandGehaltBasis: opts.stempel } : {}),
      ...(opts.quote ? { vorstandQuote: opts.quote } : {}),
      // Dieses Gespraech wird mit den Zahlen von vor #2202 geprueft (Vertrauen x2, feste Preise); die neue Verhandlung hat ihren eigenen Test.
      vorstandVerhandlung: { seasonId, wechsel: [{ ab: null, format: "alt" }] },
      boardConfidence: { "H-1": { value: opts.vertrauenH1 ?? 7.4 }, "H-2": { value: 2.4 }, "K-1": { value: 9 } },
      teamControlSettings: {
        "H-1": { teamId: "H-1", controlMode: "manual", ownerId: "user_local", displayLabel: "Chris" },
        "H-2": { teamId: "H-2", controlMode: "manual", ownerId: "ramona_local", displayLabel: "Ramona", delegation: { stufe: "halbautomatik" } },
        "K-1": { teamId: "K-1", controlMode: "ai", ownerId: "ai" },
      },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams,
    teamIdentities: [identity("H-1", opts.vertrauenH1 ?? 7.4, opts.extraH1), identity("H-2", 2.4), identity("K-1", 9)],
    players: Array.from({ length: 30 }, (_, i) => spieler(`frei-${i}`)),
    disciplines: [],
    rosters: [] as RosterEntry[],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerMoraleState: [],
    logs: [],
    mappingReport: {},
  } as unknown as GameState;
}


const stempelMit = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", quote: "dynamisch" };
const haltbar = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const eintrag = (punkte: number, boostMax = 150) => ({ "H-1": { seasonId: "season-2", punkte, ziel: punkte, boostMax, grund: Math.min(punkte, 110), boost: Math.max(0, punkte - 110), zeilen: [{ schluessel: "polster", punkte: 10, text: "Kassenpolster" }], kasse: 100, festeEinnahmen: 80 } });
const mitHaltbar = (gs: GameState, wert: unknown = haltbar): GameState => ({ ...gs, seasonState: { ...gs.seasonState, kaufHaltbar: wert } }) as unknown as GameState;
const stand = (gs: GameState) => berechneVorstandBudgetStand(gs, "H-1");

describe("Kauf haltbar: das Polster traegt nur Abloese und Handgeld", () => {
  it("ohne Stempel traegt der Boost Gehalt bis 120 (alte Regel, laufende Spiele)", () => {
    expect(stand(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) })).gehalt.gesamt).toBeCloseTo(120, 1);
  });
  it("mit Stempel steigt das Gehalt nie ueber die harte Sperre (110 % von 80 = 88)", () => {
    const s = stand(mitHaltbar(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) })));
    expect(s.gehalt.gesamt).toBeCloseTo(88, 1);
    expect(s.gehalt.grund).not.toContain("Polster-Bonus");
  });
  it("mit Stempel entfaellt die Gehaltsreserve, der Transfertopf rechnet mit dem ganzen Polster", () => {
    const alt = stand(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) }));
    const neu = stand(mitHaltbar(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) })));
    expect(alt.gehalt.gehaltReserve).toBeGreaterThan(0);
    expect(neu.gehalt.gehaltReserve).toBe(0);
    expect(neu.herleitung.verfuegbar).toBeGreaterThan(alt.herleitung.verfuegbar);
  });
  it("eine Quote unter der Sperre bleibt unberuehrt (100 -> 80)", () => {
    expect(stand(mitHaltbar(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(100) }))).gehalt.gesamt).toBeCloseTo(80, 1);
  });
  it("Rueckweg: Stempel `alt` rechnet wie ohne Stempel", () => {
    const alt = { seasonId: "season-2", wechsel: [{ ab: null, format: "alt" }], ursprung: "neu" };
    expect(stand(mitHaltbar(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) }), alt)).gehalt.gesamt).toBeCloseTo(120, 1);
  });
});
