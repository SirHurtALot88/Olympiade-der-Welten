// Altregel-Test: Notreserve (Stempel notReserve) ist hier bewusst aus; die neue Regel prüft tests/not-reserve-wirkung.test.ts.
process.env.OLY_NOT_RESERVE = "alt";
/**
 * RUECKLAGE IM STARTDRAFT FEST (24.12., Chris): im Draft ist die Stufe „Normal“, ohne Punkte und ohne Vertrauen, auch ueber den Server; danach frei waehlbar,
 * mit Rueckweg wie vorher, und eine schon gespeicherte Stufe wirkt weiter.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState, Player, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { baueHebelSpalten } from "@/lib/finance/budget-hebel-zeilen";
import { ruecklageImStartdraftFest } from "@/lib/finance/draft-ruecklage";
import { zapfeRuecklageAn } from "@/lib/finance/vorstand-budget-aktionen";
import {
  BUDGET_VORSCHLAG,
  beurteileBudgetWahl,
  kiBudgetWahl,
  standFuerWahl,
  unterschreibeBudgetVereinbarung,
  type BudgetWahl,
} from "@/lib/finance/vorstand-budget-gespraech";
import { ruecklageVollZustandsSperre } from "@/lib/finance/vorstand-gespraech-budget-zusagen";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const ENV = ["OLY_DRAFT_RUECKLAGE_FEST", "NEXT_PUBLIC_OLY_DRAFT_RUECKLAGE_FEST", "OLY_KI_GELD", "OLY_BUDGET_HEBEL"] as const;
const gemerkt: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const n of ENV) {
    gemerkt[n] = process.env[n];
    delete process.env[n];
  }
});
afterEach(() => {
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
});

const team = (teamId: string, human: boolean): Team => ({ teamId, shortCode: teamId, name: `Team ${teamId}`, budget: 280, cash: 280, identityId: teamId, humanControlled: human, rosterLimit: 14, logoPath: null }) as Team;
const identity = (teamId: string, finances: number): TeamIdentity =>
  ({ teamId, playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances, boardConfidence: 7.4, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 11 }) as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 5, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0, potential: 0 }) as unknown as Player;

function fixture(draft: "laeuft" | "fertig", opts: { schalter?: "alt" } = {}): GameState {
  const seasonId = "season-1";
  const stempel = (format: "neu" | "alt") => ({ seasonId, wechsel: [{ ab: null, format }] });
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, name: "Season 1", year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2"] },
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
      budgetHebel: stempel("neu"),
      vorstandVerhandlung: stempel("alt"),
      kiGeldNutzen: { ...stempel("neu"), ursprung: "neu" },
      draftRuecklageFest: stempel(opts.schalter ?? "neu"),
      ligaDraft: { saisonId: seasonId, status: draft, verlauf: [], teams: {} },
      boardConfidence: { "H-1": { value: 7.4 }, "K-1": { value: 9 } },
      teamControlSettings: {
        "H-1": { teamId: "H-1", controlMode: "manual", ownerId: "user_local", displayLabel: "Chris" },
        "K-1": { teamId: "K-1", controlMode: "ai", ownerId: "ai" },
      },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team("H-1", true), team("K-1", false)],
    teamIdentities: [identity("H-1", 6), identity("K-1", 9)],
    players: Array.from({ length: 30 }, (_, i) => spieler(`frei-${i}`)),
    disciplines: [],
    rosters: [],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerMoraleState: [],
    logs: [],
    mappingReport: {},
  } as unknown as GameState;
}

const wahl = (p: Partial<BudgetWahl> = {}): BudgetWahl => ({ ...BUDGET_VORSCHLAG, ...p });

describe("Ruecklage im Startdraft fest auf Normal", () => {
  it("Eisern zaehlt wie Normal: keine Punkte, kein Vertrauen, nichts gespeichert, auch beim Unterschreiben ueber den Server", () => {
    const gs = fixture("laeuft");
    expect(ruecklageImStartdraftFest(gs)).toBe(true);
    const normal = beurteileBudgetWahl(gs, "H-1", wahl());
    const eisern = beurteileBudgetWahl(gs, "H-1", wahl({ ruecklage: "eisern" }));
    expect(eisern.wirksam.ruecklage).toBe("normal");
    expect(eisern.gewicht).toBe(normal.gewicht);
    expect(eisern.folge.sofort).toBe(normal.folge.sofort);
    const u = unterschreibeBudgetVereinbarung(gs, "H-1", wahl({ ruecklage: "eisern" }), "user_local");
    expect(u.ok).toBe(true);
    expect(u.gameState.seasonState.budgetVereinbarung?.["H-1"]?.ruecklageStufe).toBe("normal");
    expect(u.gameState.seasonState.vorstandBudget?.["H-1"]?.ruecklageStufe ?? null).toBeNull();
  });

  it("die Spalte ist grau: nur Normal mit Zahl, keine Punkte", () => {
    const zeilen = baueHebelSpalten(fixture("laeuft"), "H-1", wahl(), 0.9, false).ruecklage;
    expect(zeilen.every((z) => z.gesperrt != null && z.zusage === 0 && z.bitte === 0)).toBe(true);
    expect(zeilen.filter((z) => z.gewaehlt).map((z) => z.schluessel)).toEqual(["normal"]);
    expect(zeilen.filter((z) => z.gross > 0).map((z) => z.schluessel)).toEqual(["normal"]);
  });

  it("KI, Office-Zusage und Anzapfen folgen derselben Regel", () => {
    const gs = fixture("laeuft");
    expect(kiBudgetWahl(gs, "K-1").ruecklage).toBe("normal");
    expect(ruecklageVollZustandsSperre(gs, "H-1")).toMatch(/Startdraft/);
    expect(zapfeRuecklageAn(gs, "H-1", 3).ok).toBe(false);
  });

  it("nach dem Draft und mit dem Rueckweg alt ist die Stufe wieder waehlbar", () => {
    for (const gs of [fixture("fertig"), fixture("laeuft", { schalter: "alt" })]) {
      expect(ruecklageImStartdraftFest(gs)).toBe(false);
      expect(beurteileBudgetWahl(gs, "H-1", wahl({ ruecklage: "eisern" })).wirksam.ruecklage).toBe("eisern");
    }
  });

  it("eine schon gespeicherte Stufe wirkt weiter: die Regel aendert keine unterschriebene Vereinbarung", () => {
    const alt = fixture("laeuft", { schalter: "alt" });
    const unterschrieben = unterschreibeBudgetVereinbarung(alt, "H-1", wahl({ ruecklage: "eisern" }), "user_local").gameState;
    const neu = { ...unterschrieben, seasonState: { ...unterschrieben.seasonState, draftRuecklageFest: fixture("laeuft").seasonState.draftRuecklageFest } };
    expect(neu.seasonState.vorstandBudget?.["H-1"]?.ruecklageStufe).toBe("eisern");
    expect(standFuerWahl(neu, "H-1", wahl())?.herleitung.ruecklageZiel).toBeGreaterThan(0);
  });
});
