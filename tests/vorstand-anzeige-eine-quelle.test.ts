/**
 * Gehaltsbudget und Vertrauensstufen aus EINER Quelle (22.12.): Finanzen und Buero zeigten die alte Leiter („100 % ab 7,5“), gebucht wird
 * mit `notReserve` ab 5,0; die Herleitung zeigte auch unter „Gehalt nach Einnahmen“ noch die alte Formel.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sponsor = vi.hoisted(() => ({ wert: 40 }));
vi.mock("@/lib/finance/sponsor-erwartung", async (orig) => {
  const mod = await orig<typeof import("@/lib/finance/sponsor-erwartung")>();
  return { ...mod, erwarteterSponsorFuerKaufplanung: () => sponsor.wert, erwarteterSponsorFuerPlanung: () => sponsor.wert };
});

import type { GameState, Player, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import {
  VORSTAND_STUFEN,
  VORSTAND_STUFEN_NEU,
  berechneVorstandBudgetStand,
  vereinbarterGehaltsTopf,
  vorstandBereichText,
  vorstandStufenBereiche,
} from "@/lib/finance/vorstand-budgetfreigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team: Team = { teamId: "K-1", shortCode: "K-1", name: "Team K", budget: 200, cash: 200, identityId: "K-1", humanControlled: false, rosterLimit: 16, logoPath: null } as Team;
const identity = { teamId: "K-1", playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence: 4, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 14 } as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 8, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0 }) as unknown as Player;

function fixture(opts: { regler: "neu" | "alt"; draft: "laeuft" | "fertig" | null }): GameState {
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
      vorstandRegler: { seasonId: "season-1", wechsel: [{ ab: null, format: opts.regler }], ...(opts.regler === "neu" ? { ursprung: "neu" } : {}) },
      ...(opts.draft ? { ligaDraft: { status: opts.draft } } : {}),
      boardConfidence: { "K-1": { value: 4 } },
      teamControlSettings: { "K-1": { teamId: "K-1", controlMode: "ai", ownerId: "ai" } },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team], teamIdentities: [identity], players: Array.from({ length: 30 }, (_, i) => spieler(`frei-${i}`)), disciplines: [], rosters: Array.from({ length: 14 }, (_, i) => ({ teamId: "K-1", playerId: `frei-${i}`, salary: 1 })), contracts: [], transferListings: [], transferHistory: [], playerMoraleState: [], logs: [], mappingReport: {},
  } as unknown as GameState;
}

beforeEach(() => {
  sponsor.wert = 40;
});

describe("Vertrauensstufen: Anzeige liest die gebuchte Leiter", () => {
  it("mit notReserve beginnt 100 % bei 5", () => {
    expect(vorstandStufenBereiche(VORSTAND_STUFEN_NEU).map((b) => vorstandBereichText(b))).toEqual(["ab 5", "3 bis 5", "1,5 bis 3", "unter 1,5"]);
  });
  it("ohne den Stempel bleibt die alte Leiter", () => {
    expect(vorstandStufenBereiche(VORSTAND_STUFEN).map((b) => vorstandBereichText(b, " bis unter "))).toEqual(["ab 7,5", "5 bis unter 7,5", "3 bis unter 5", "1,5 bis unter 3", "unter 1,5"]);
  });
  it("Finanzen und Buero haben keine eigene Schwellen-Liste mehr", () => {
    for (const datei of ["app/foundation/finances/FinanzenModern.tsx", "app/foundation/office/OfficeVorstandTab.tsx"]) {
      expect(readFileSync(datei, "utf8")).not.toMatch(/"ab 7,5"|5 bis 7,5|5 bis unter 7,5/);
    }
  });
});

describe("Herleitung des Gehaltstopfs nennt die Rechnung, die gilt", () => {
  it("mit festen Einnahmen stehen sie in der Herleitung", () => {
    const h = berechneVorstandBudgetStand(fixture({ regler: "neu", draft: "fertig" }), "K-1").herleitung;
    expect(h.festeEinnahmen).toBe(40);
    expect(h.ohneEinnahmen).toBeUndefined();
  });
  it("ohne Sponsor ist der Topf als vorlaeufig markiert (Zahl unveraendert)", () => {
    sponsor.wert = 0;
    const h = berechneVorstandBudgetStand(fixture({ regler: "neu", draft: "fertig" }), "K-1").herleitung;
    expect(h.ohneEinnahmen).toBe(true);
    expect(h.festeEinnahmen).toBeUndefined();
    expect(h.tragbaresGehalt).toBe(h.zielgehalt);
  });
  it("das Budget-Gespraech nennt den Aufschlag fuer die leeren Kaderplaetze, der im Topf steckt", () => {
    const quelle = readFileSync("app/foundation/office/BudgetGespraech.tsx", "utf8");
    expect(quelle).toContain("v0.stand.kaderpflicht.zuschlagGehalt");
    expect(quelle).toContain("s.kaderpflicht.zuschlagGehalt");
  });
  it("die im Gespraech vereinbarte Zahl wird nur bei Abweichung genannt", () => {
    const gs = fixture({ regler: "neu", draft: "fertig" });
    const mit = (gehaltsTopf: number, seasonId = "season-1") =>
      ({ ...gs, seasonState: { ...gs.seasonState, budgetVereinbarung: { "K-1": { seasonId, gehaltsTopf } } } }) as unknown as GameState;
    expect(vereinbarterGehaltsTopf(mit(87.7), "K-1", 60.7)).toBe(87.7);
    expect(vereinbarterGehaltsTopf(mit(60.7), "K-1", 60.7)).toBeNull();
    expect(vereinbarterGehaltsTopf(mit(87.7, "season-0"), "K-1", 60.7)).toBeNull();
    expect(vereinbarterGehaltsTopf(gs, "K-1", 60.7)).toBeNull();
  });
});
