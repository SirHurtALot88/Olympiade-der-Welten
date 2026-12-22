/**
 * KADER_SICHERUNG in der Oberflaeche (22.12., Spieltest-Blocker): der Server erlaubt Verlaengern und Vertragslose auch ueber dem Gehaltsbudget,
 * der Verhandlungstisch, die Tafel „Geld & Freigabe“ und die Marktkarte sperrten trotzdem. Alle drei lesen `baueGeldFreigabe(...).pruefe`.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", async (orig) => {
  const mod = await orig<typeof import("@/lib/finance/sponsor-erwartung")>();
  return { ...mod, erwarteterSponsorFuerKaufplanung: () => 40, erwarteterSponsorFuerPlanung: () => 40 };
});

import type { GameState, Player, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { gehaltsgeldFuer } from "@/lib/finance/gehaltsgeld";
import { pruefeKaufGegenVorstandFreigabe, pruefeVerlaengerungGegenVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { baueGeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team = (id: string): Team => ({ teamId: id, shortCode: id, name: id, budget: 200, cash: 200, identityId: id, humanControlled: id === "K-1", rosterLimit: 16, logoPath: null }) as Team;
const identity = { teamId: "K-1", playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence: 7, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 14 } as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 5, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0 }) as unknown as Player;

/** 13 Spieler zu je 5 C (65 C) bei 40 C festen Einnahmen: ueber dem Gehaltsbudget. p-20 spielt bei K-2, p-21 ist vereinslos. */
function fixture(sicherung: boolean): GameState {
  const saison = "season-1";
  const players = Array.from({ length: 30 }, (_, i) => spieler(`p-${i}`));
  const eintrag = (teamId: string, p: Player, i: number) => ({ id: `r-${teamId}-${i}`, teamId, playerId: p.id, salary: 5, contractLength: 1 });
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
      ...(sicherung ? { kaderSicherung: { seasonId: saison, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
      teamControlSettings: { "K-1": { teamId: "K-1", controlMode: "manual", ownerId: "user_local" } },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team("K-1"), team("K-2")], teamIdentities: [identity], players, disciplines: [],
    rosters: [...players.slice(0, 13).map((p, i) => eintrag("K-1", p, i)), eintrag("K-2", players[20]!, 0)],
    contracts: [], transferListings: [], transferHistory: [], playerMoraleState: [], logs: [], mappingReport: {},
  } as unknown as GameState;
}

const verlaengern = { fee: 0, salary: 2, playerId: "p-0", verlaengerung: true };

describe("Verlaengern ueber dem Gehaltsbudget", () => {
  it("mit Kader-Sicherung gesperrt weder Server noch Tisch, der Tisch nennt den Ueberhang", () => {
    const gs = fixture(true);
    expect(pruefeVerlaengerungGegenVorstandFreigabe(gs, "K-1", { altesGehalt: 5, neuesGehalt: 7, laufzeit: 2 }).ok).toBe(true);
    const p = baueGeldFreigabe(gs, "K-1").pruefe(verlaengern);
    expect(p.passt).toBe(true);
    expect(p.hinweis).toMatch(/über dem Budget\. Verlängern darfst du trotzdem\./);
    expect(baueGeldFreigabe(gs, "K-1").plane(verlaengern)).toBeNull();
  });

  it("ohne Kader-Sicherung bleibt die Sperre wie vorher, auf beiden Seiten", () => {
    const gs = fixture(false);
    expect(pruefeVerlaengerungGegenVorstandFreigabe(gs, "K-1", { altesGehalt: 5, neuesGehalt: 7, laufzeit: 2 }).ok).toBe(false);
    const p = baueGeldFreigabe(gs, "K-1").pruefe(verlaengern);
    expect(p.passt).toBe(false);
    expect(p.art).toBe("gehalt");
  });
});

describe("Vertragslose ueber dem Gehaltsbudget", () => {
  const vertragslos = { fee: 0, salary: 8, playerId: "p-21" };

  it("passen ueberall, mit Hinweis statt Sperre", () => {
    const gs = fixture(true);
    expect(pruefeKaufGegenVorstandFreigabe(gs, "K-1", { fee: 0, salary: 8, rosterBefore: 13, playerMin: null, vereinslosMarktwert: 20 }).ok).toBe(true);
    const p = baueGeldFreigabe(gs, "K-1").pruefe(vertragslos);
    expect(p.passt).toBe(true);
    expect(p.hinweis).toMatch(/Vertragslose darfst du trotzdem holen\./);
  });

  it("ein Klubspieler zaehlt nie als vertragslos, auch wenn sein Marktwert mitgegeben wird", () => {
    const p = baueGeldFreigabe(fixture(true), "K-1").pruefe({ fee: 12, salary: 8, playerId: "p-20", vereinslosMarktwert: 20 });
    expect(p.passt).toBe(false);
    expect(p.art).toBe("gehalt");
    expect(p.hinweis ?? null).toBeNull();
  });

  it("die Gehaltszeile sagt nicht mehr „keine neuen Verträge“", () => {
    expect(gehaltsgeldFuer(fixture(true), "K-1").kurz).not.toContain("keine neuen Verträge");
    expect(gehaltsgeldFuer(fixture(true), "K-1").erklaerung).toContain("Vertragslose holen darfst du trotzdem");
    expect(gehaltsgeldFuer(fixture(false), "K-1").erklaerung).toContain("Neue Verträge und Erhöhungen sperrt der Vorstand");
  });
});
