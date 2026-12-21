// Altregel-Test: Notreserve ist hier bewusst aus (wie budget-hebel-wahl.test.ts); die dynamische Quote prueft diese Datei.
process.env.OLY_NOT_RESERVE = "alt";
/**
 * DYNAMISCHE GEHALTSQUOTE im Vorstands-Stand (21.12.): die Quote und der Boost wirken auf den Gehaltstopf, die Sperre folgt der Quote, ohne Marke bleibt es bei der Vertrauensstufe.
 * Feste Einnahmen 80 (Mock), Quote 100 -> Topf 80 (Basis), 130 -> 104, 150 -> 120 (Chris: Liga 1 80 -> 120).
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
const eintrag = (punkte: number, boostMax = 150) => ({ "H-1": { seasonId: "season-2", punkte, ziel: punkte, boostMax, grund: Math.min(punkte, 110), boost: Math.max(0, punkte - 110), zeilen: [{ schluessel: "polster", punkte: 10, text: "Kassenpolster" }], kasse: 100, festeEinnahmen: 80 } });
const topfGehalt = (gs: GameState) => berechneVorstandBudgetStand(gs, "H-1").gehalt;

describe("Dynamische Gehaltsquote im Vorstands-Stand", () => {
  it("Quote 100 gibt die festen Einnahmen frei, 130 gibt 104, 150 gibt 120 (80 -> 120)", () => {
    const g100 = topfGehalt(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(100) }));
    const g130 = topfGehalt(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(130) }));
    const g150 = topfGehalt(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) }));
    expect(g100.gesamt).toBeCloseTo(80, 1);
    expect(g130.gesamt).toBeCloseTo(104, 1);
    expect(g150.gesamt).toBeCloseTo(120, 1);
    expect(g150.grund).toContain("150 %");
  });
  it("die Quote kann nie ueber die Boost-Grenze steigen, auch nicht mit Hebel-Zusaetzen", () => {
    const g = topfGehalt(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(120, 120) }));
    expect(g.gesamt).toBeCloseTo(96, 1);
  });
  it("Quote unter 100 kuerzt (90 -> 72)", () => {
    expect(topfGehalt(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(90) })).gesamt).toBeCloseTo(72, 1);
  });
  it("ohne Marke (laufendes Spiel) bleibt es bei der Vertrauensstufe, auch wenn ein Eintrag existiert", () => {
    const ohne = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
    const g = topfGehalt(fixture({ saison: 2, stempel: ohne, quote: eintrag(150) }));
    expect(g.gesamt).toBeLessThan(90);
  });
  it("ohne eingefrorenen Eintrag der Saison (zum Beispiel Saison 1) gilt die Vertrauensstufe", () => {
    const g = topfGehalt(fixture({ saison: 2, stempel: stempelMit }));
    expect(g.gesamt).toBeLessThan(90);
  });

  it("EIN TOPF: die Gehaltsreserve (Bonus x feste Einnahmen) wird zuerst vom Polster abgezogen, der Transfertopf rechnet mit dem Rest", () => {
    const ohneBonus = berechneVorstandBudgetStand(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(100) }), "H-1");
    const mitBonus = berechneVorstandBudgetStand(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(130, 130) }), "H-1");
    expect(ohneBonus.gehalt.gehaltReserve).toBe(0);
    // Quote 130, Grund 110 aus dem Fixture-Helfer: der Bonus ist 20 Punkte der festen Einnahmen (80) = 16 C.
    expect(mitBonus.gehalt.gehaltReserve).toBeCloseTo(16, 1);
    // Basis des Transfertopfs vor der Kaderpflicht-Freigabe (leerer Kader im Fixture hebt `gesamt` sonst auf den Pflicht-Boden).
    const diff = ohneBonus.kaderpflicht.basisFreiAbloese - mitBonus.kaderpflicht.basisFreiAbloese;
    // Mindestens die Reserve mal Quote; ohne Notreserve waechst der Gehaltspuffer (0,35 x Gehaltsbudget) zusaetzlich mit dem hoeheren Rahmen.
    expect(diff).toBeGreaterThanOrEqual((mitBonus.gehalt.gehaltReserve ?? 0) * (mitBonus.wirksamerAnteil || 1) - 0.5);
    expect(diff).toBeGreaterThan(10);
  });
});

