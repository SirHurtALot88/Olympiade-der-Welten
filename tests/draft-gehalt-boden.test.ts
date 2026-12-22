/**
 * DRAFT_GEHALT_BODEN (22.12., Stempel `draftGehaltBoden`): in Saison 1 ist das Gehaltsbudget nach dem Startdraft mindestens so hoch wie die Gehaelter direkt nach dem Draft.
 * Befund davor: das Draft-Geld gilt nur im Draft, danach lagen die Kader ueber dem Budget („keine neuen Vertraege“ bis Saisonende).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", async (orig) => {
  const mod = await orig<typeof import("@/lib/finance/sponsor-erwartung")>();
  return { ...mod, erwarteterSponsorFuerKaufplanung: () => 40, erwarteterSponsorFuerPlanung: () => 40 };
});

import type { GameState, Player, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
// Zuerst laden: sonst zieht der Sponsor-Mock das Original in einen Ringimport und der Vorstand sieht den echten Sponsor.
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { gehaltsbudgetNachDraft } from "@/lib/finance/draft-gehalt-boden-ansicht";
import { friereDraftGehaltBodenEin } from "@/lib/finance/draft-gehalt-boden-einfrieren";
import { gehaltsgeldFuer } from "@/lib/finance/gehaltsgeld";
import { draftGehaltBodenFuer, draftGehaltBodenSchalter, stempleDraftGehaltBoden, stempleDraftGehaltBodenNeuesSpiel } from "@/lib/resolve/draft-gehalt-boden";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team: Team = { teamId: "K-1", shortCode: "K-1", name: "Team K", budget: 200, cash: 200, identityId: "K-1", humanControlled: false, rosterLimit: 16, logoPath: null } as Team;
const identity = { teamId: "K-1", playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence: 7, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 14 } as TeamIdentity;
const spieler = (id: string, salaryDemand: number): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0 }) as unknown as Player;

/** 13 Spieler zu je 5 C (65 C) bei 40 C festen Einnahmen: der Draft lag ueber dem Budget. */
function fixture(opts: { boden?: "neu" | "alt"; draft?: "laeuft" | "fertig"; saison?: number; kader?: number; stand?: { gehalt: number; spielraum: number; umschichtung: number }; umschichtung?: number } = {}): GameState {
  const saison = `season-${opts.saison ?? 1}`;
  const kader = opts.kader ?? 13;
  const players = Array.from({ length: 30 }, (_, i) => spieler(`p-${i}`, 5));
  const boden = opts.boden ?? "neu";
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: saison, name: saison, year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: saison,
      startVertrauen: { seasonId: saison, wechsel: [{ ab: null, format: "alt" }] },
      schedule: [], standings: {}, matchdayResults: [], disciplineResults: [], playerDisciplinePerformances: [], contractEvents: [], seasonSnapshots: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison(saison), toepfeS1: "neu" },
      kaderRegel: { seasonId: saison, version: "plus2", startkasseGebucht: true },
      vorstandGehaltBasis: { seasonId: saison, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      draftGehaltBoden: { seasonId: saison, wechsel: [{ ab: null, format: boden }], ...(boden === "neu" ? { ursprung: "neu" } : {}) },
      ...(opts.draft ? { ligaDraft: { status: opts.draft, teams: {} } } : {}),
      ...(opts.stand ? { draftGehaltBodenStand: { seasonId: "season-1", teams: { "K-1": opts.stand } } } : {}),
      ...(opts.umschichtung != null ? { vorstandBudget: { "K-1": { seasonId: saison, umschichtung: opts.umschichtung, ruecklageAngezapft: 0, vertrauensKosten: 0, alleAufEineKarte: null, protokoll: [] } } } : {}),
      teamControlSettings: { "K-1": { teamId: "K-1", controlMode: "ai", ownerId: "ai" } },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team], teamIdentities: [identity], players, disciplines: [],
    rosters: players.slice(0, kader).map((p, i) => ({ id: `r-${i}`, teamId: "K-1", playerId: p.id, salary: 5, contractLength: 1 })),
    contracts: [], transferListings: [], transferHistory: [], playerMoraleState: [], logs: [], mappingReport: {},
  } as unknown as GameState;
}

const gehalt = (gs: GameState) => kaufRahmen(gs, "K-1").stand.gehalt;

afterEach(() => {
  delete process.env.OLY_DRAFT_GEHALT_BODEN;
});

describe("Draft-Gehalts-Boden: Saison 1 nach dem Draft", () => {
  it("ohne Stempel liegt der Kader ueber dem Budget, mit Stempel nicht mehr", () => {
    const alt = gehalt(fixture({ boden: "alt", draft: "fertig", stand: { gehalt: 65, spielraum: 0, umschichtung: 0 } }));
    expect(alt.gesamt).toBeLessThan(65);
    const neu = gehalt(fixture({ draft: "fertig", stand: { gehalt: 65, spielraum: 0, umschichtung: 0 } }));
    expect(neu.gesamt).toBeCloseTo(65, 2);
    expect(neu.frei).toBe(0);
    expect(neu.draftBoden).toEqual({ gehalt: 65, spielraum: 0 });
  });

  it("frei gewordenes Gehalt ist voll wieder nutzbar", () => {
    const gs = fixture({ draft: "fertig", kader: 12, stand: { gehalt: 65, spielraum: 0, umschichtung: 0 } });
    expect(gehalt(gs).frei).toBeCloseTo(5, 2);
    expect(kaufRahmen(gs, "K-1").grenzeFuer(12, 0, 0).salary).toBeCloseTo(5, 2);
  });

  it("der Spielraum aus der Kasse kommt einmal obendrauf, auch mit frueherem Umschichten", () => {
    for (const u of [0, 4, -3]) {
      const gs = fixture({ draft: "fertig", umschichtung: u, stand: { gehalt: 65, spielraum: 6, umschichtung: u } });
      expect(gehalt(gs).frei).toBeCloseTo(6, 2);
      expect(kaufRahmen(gs, "K-1").grenzeFuer(13, 0, 0).salary).toBeCloseTo(6, 2);
    }
  });

  it("Abloesen nach dem Draft schmaelern den Spielraum", () => {
    const gs = fixture({ draft: "fertig", stand: { gehalt: 65, spielraum: 9, umschichtung: 0 } });
    const gekauft = { ...gs, transferHistory: [{ id: "t-1", playerId: "p-29", seasonId: "season-1", transferType: "buy", fromTeamId: null, toTeamId: "K-1", fee: 4, salary: 0 }] } as unknown as GameState;
    expect(gehalt(gekauft).frei).toBeCloseTo(5, 2);
  });

  it("nach dem Draft umgeschichtetes Geld wirkt obendrauf", () => {
    const gs = fixture({ draft: "fertig", umschichtung: 3, stand: { gehalt: 65, spielraum: 0, umschichtung: 0 } });
    expect(gehalt(gs).frei).toBeCloseTo(3, 2);
  });

  it("ab Saison 2 gelten die normalen Regeln", () => {
    const gs = fixture({ saison: 2, stand: { gehalt: 65, spielraum: 6, umschichtung: 0 } });
    expect(gehalt(gs).draftBoden).toBeUndefined();
    expect(gehalt(gs).gesamt).toBeLessThan(65);
  });

  it("die Anzeige erklaert es in Alltagssprache", () => {
    const g = gehaltsgeldFuer(fixture({ draft: "fertig", stand: { gehalt: 65, spielraum: 0, umschichtung: 0 } }), "K-1");
    expect(g.erklaerung).toContain("direkt nach dem Draft (65 C)");
    expect(g.ueber).toBe(0);
  });
});

describe("Draft-Gehalts-Boden: Festhalten am Draft-Ende und Anzeige davor", () => {
  it("haelt nur bei beendetem Draft fest, einmal", () => {
    const laeuft = fixture({ draft: "laeuft" });
    expect(friereDraftGehaltBodenEin(laeuft)).toBe(laeuft);
    const fertig = friereDraftGehaltBodenEin(fixture({ draft: "fertig" }));
    const eintrag = fertig.seasonState.draftGehaltBodenStand?.teams["K-1"];
    expect(eintrag?.gehalt).toBeCloseTo(65, 2);
    expect(eintrag?.spielraum).toBeGreaterThanOrEqual(0);
    expect(friereDraftGehaltBodenEin(fertig)).toBe(fertig);
  });

  it("im laufenden Draft: die Zahl nach dem Draft, nie unter den Gehaeltern von heute", () => {
    expect(gehaltsbudgetNachDraft(fixture({ draft: "laeuft" }), "K-1")).toBeCloseTo(65, 2);
    expect(gehaltsbudgetNachDraft(fixture({ draft: "laeuft", kader: 2 }), "K-1")).toBeCloseTo(10, 2);
    expect(gehaltsbudgetNachDraft(fixture({ draft: "laeuft", kader: 0 }), "K-1")).toBe(0);
    expect(gehaltsbudgetNachDraft(fixture({ draft: "laeuft", boden: "alt" }), "K-1")).toBeNull();
    expect(gehaltsbudgetNachDraft(fixture({ draft: "fertig" }), "K-1")).toBeNull();
  });
});

describe("Draft-Gehalts-Boden: Stempel nur fuer neue Spiele", () => {
  const leer = (saison = 1, rest: Record<string, unknown> = {}) =>
    ({ scenarioMeta: { gameMode: "battle" }, season: { id: `season-${saison}`, matchdayIds: [`season-${saison}-md-1`] }, seasonState: { seasonId: `season-${saison}`, matchdayResults: [], ...rest } }) as never;

  it("Schalter und neues Spiel", () => {
    expect(draftGehaltBodenSchalter()).toBe("neu");
    const gs = stempleDraftGehaltBodenNeuesSpiel(leer()) as GameState;
    expect(gs.seasonState.draftGehaltBoden).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(draftGehaltBodenFuer(gs as never)).toBe("neu");
  });

  it("laufender Spielstand ohne Marke bleibt alt; Rueckweg per Schalter", () => {
    const alt = stempleDraftGehaltBoden(leer()) as GameState;
    expect(draftGehaltBodenFuer(alt as never)).toBe("alt");
    process.env.OLY_DRAFT_GEHALT_BODEN = "alt";
    const neu = stempleDraftGehaltBodenNeuesSpiel(leer()) as GameState;
    expect(draftGehaltBodenFuer(neu as never)).toBe("alt");
  });
});
