import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { auffuellKreditBetrag } from "@/lib/ai/ai-notkader-service";
import { computeSeasonEndContractTick } from "@/lib/contracts/contract-renewal-service";
import { guenstigGrenze, jahresRahmenFuer, waehleKaderSicherungVerlaengerungen } from "@/lib/contracts/kader-sicherung-verlaengerung";
import type { GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import { stempleVorvertragNeuesSpiel } from "@/lib/resolve/vorvertrag";
import {
  kaderSicherungAktivFuer,
  kaderSicherungFuer,
  kaderSicherungZiel,
  stempleKaderSicherung,
  vertragsloseOhneRuecklageSperre,
  stempleKaderSicherungNeuesSpiel,
} from "@/lib/resolve/kader-sicherung";

// Feste Einnahmen der Saison (der kleine Teststand hat keine Sponsoren): 20 C.
vi.mock("@/lib/finance/gehalt-nach-einnahmen", async (original) => ({
  ...(await original<typeof import("@/lib/finance/gehalt-nach-einnahmen")>()),
  festeEinnahmenFuer: () => 20,
}));

const ENV = ["OLY_KADER_SICHERUNG", "NEXT_PUBLIC_OLY_KADER_SICHERUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const name of ENV) {
    gemerkt[name] = process.env[name];
    delete process.env[name];
  }
});
afterEach(() => {
  for (const name of ENV) {
    if (gemerkt[name] === undefined) delete process.env[name];
    else process.env[name] = gemerkt[name];
  }
});

function spieler(id: string, gehalt: number, marktwert: number): Player {
  return {
    id,
    name: id,
    rating: 60,
    marketValue: marktwert,
    salaryDemand: gehalt,
    displayMarketValue: marktwert,
    displaySalary: gehalt,
    className: "Hero",
    race: "Human",
    alignment: "N",
    gender: "f",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 40, spe: 40, men: 40, soc: 40 },
    preferredDisciplineIds: [],
    disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    fatigue: 0,
    form: 0,
    potential: 0,
  } as unknown as Player;
}

/** 12 Spieler, 7 davon auslaufend (6 guenstige, 1 teurer), Kasse 0, Krisenfaktor 0,83; 12 billige Vereinslose. */
function krisenStand(neu: boolean, teurerGehalt = 20): PersistedSaveGame {
  const team = {
    teamId: "N-N",
    shortCode: "N-N",
    name: "N-N",
    cash: 0,
    budget: 0,
    identityId: "N-N",
    humanControlled: false,
    rosterLimit: 16,
    logoPath: null,
  } as Team;
  const kader = Array.from({ length: 12 }, (_, i) => spieler(`k${i}`, i === 11 ? teurerGehalt : 2, i === 11 ? 80 : 8));
  const vereinslose = Array.from({ length: 12 }, (_, i) => spieler(`f${i}`, 1.5, 6));
  const rosters: RosterEntry[] = kader.map((player, i) => ({
    id: `roster:N-N:${player.id}`,
    teamId: "N-N",
    playerId: player.id,
    contractLength: i < 5 ? 3 : 1,
    salary: player.salaryDemand!,
    upkeep: player.salaryDemand!,
    purchasePrice: player.marketValue,
    currentValue: player.marketValue,
    joinedSeasonId: "season-1",
  }) as RosterEntry);
  const gameState = {
    gamePhase: "season_end_management",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", name: "Season 2", year: 2026, currentMatchday: 10, matchdayIds: ["matchday-1"] },
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: { "N-N": { points: 0 } },
      teamControlSettings: { "N-N": { teamId: "N-N", controlMode: "ai", ownerId: "ai" } },
      seasonEconomyFactors: [0.83, 1, 1, 1, 1].map((factor, horizonIndex) => ({
        seasonId: "season-2",
        seasonLabel: `S${horizonIndex}`,
        horizonIndex,
        factor,
        source: "sheet_seed",
        rollSeed: null,
        carriedFromSeasonId: null,
        generatedAt: "2026-12-22T00:00:00.000Z",
      })),
    },
    matchdayState: { matchdayId: "matchday-1", status: "resolved", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team],
    teamIdentities: [],
    players: [...kader, ...vereinslose],
    disciplines: [],
    rosters,
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerProgressionEvents: [],
    logs: [],
  } as unknown as GameState;
  return {
    saveId: `kader-sicherung-${neu}-${teurerGehalt}`,
    name: "Krise",
    status: "active",
    createdAt: "2026-12-22T00:00:00.000Z",
    updatedAt: "2026-12-22T00:00:00.000Z",
    gameState: neu ? stempleKaderSicherungNeuesSpiel(gameState) : gameState,
  };
}

const kaderGroesse = (state: GameState) => state.rosters.filter((entry) => entry.teamId === "N-N").length;

describe("kader-sicherung: Stempel, nur neue Spiele, Rueckweg", () => {
  it("neues Spiel ist aktiv, ein laufender Spielstand bleibt alt", () => {
    expect(kaderSicherungAktivFuer(krisenStand(true).gameState)).toBe(true);
    const laufend = stempleKaderSicherung(krisenStand(false).gameState);
    expect(kaderSicherungFuer(laufend)).toBe("alt");
    expect(kaderSicherungAktivFuer(laufend)).toBe(false);
  });

  it("OLY_KADER_SICHERUNG=alt legt neue Spiele ohne Regel an, alt-sofort schaltet laufende ab", () => {
    const neu = krisenStand(true).gameState;
    process.env.OLY_KADER_SICHERUNG = "alt-sofort";
    expect(kaderSicherungAktivFuer(neu)).toBe(false);
    process.env.OLY_KADER_SICHERUNG = "alt";
    expect(kaderSicherungAktivFuer(krisenStand(true).gameState)).toBe(false);
  });

  it("Ziel ist 12, ein hoeherer Pflichtkader gilt", () => {
    expect(kaderSicherungZiel(11)).toBe(12);
    expect(kaderSicherungZiel(14)).toBe(14);
  });

  it("Vertragslose scheitern nie am Budget: nur mit Regel, nie im Startdraft, nie mit Verein", () => {
    const neu = krisenStand(true).gameState;
    expect(vertragsloseOhneRuecklageSperre(neu, 6)).toBe(true);
    expect(vertragsloseOhneRuecklageSperre(neu, null)).toBe(false);
    expect(vertragsloseOhneRuecklageSperre(krisenStand(false).gameState, 6)).toBe(false);
    expect(vertragsloseOhneRuecklageSperre({ ...neu, seasonState: { ...neu.seasonState, leagueSetupStatus: "in_progress" } }, 6)).toBe(false);
  });
});

describe("kader-sicherung: Vertragsende bei leerer Kasse und 7 auslaufenden Vertraegen", () => {
  it("ohne Regel faellt das Team unter 11", () => {
    const ergebnis = computeSeasonEndContractTick(krisenStand(false));
    expect(kaderGroesse(ergebnis.gameState)).toBeLessThan(11);
  });

  it("mit Regel bleiben 11 trotz leerer Kasse: die guenstigen werden verlaengert, der unbezahlbar teure geht", () => {
    const ergebnis = computeSeasonEndContractTick(krisenStand(true, 500));
    expect(kaderGroesse(ergebnis.gameState)).toBe(11);
    expect(ergebnis.gameState.rosters.some((entry) => entry.playerId === "k11")).toBe(false);
    const verlaengert = (ergebnis.gameState.seasonState.contractEvents ?? []).filter((e) => e.decisionReason === "kader_sicherung");
    expect(verlaengert.length).toBeGreaterThan(0);
    expect(verlaengert.every((e) => e.newLength === 1)).toBe(true);
  });

  it("wer per Vorvertrag woanders zugesagt hat, zaehlt nicht: gehalten werden andere bis zum Ziel 12", () => {
    const save = krisenStand(true, 500);
    const stand = save.gameState;
    const extra = [0, 1, 2].map((i) => spieler(`x${i}`, 2, 8));
    const zusagen = ["k5", "k6"].map((playerId, i) => ({
      id: `vv-${i}`, seasonId: "season-2", playerId, vonTeamId: "N-N", zielTeamId: "klub-x", ausland: true, status: "zugesagt", gehalt: 2, laufzeit: 2, handgeld: null,
    }));
    const mitZusage = {
      ...stand,
      // Kasse tief im Minus: die Jahresrechnung traegt nichts, nur das Auffuellen bis 12 greift.
      teams: stand.teams.map((t) => ({ ...t, cash: -1000 })),
      players: [...stand.players, ...extra],
      rosters: [...stand.rosters, ...extra.map((player) => ({ ...stand.rosters[5]!, id: `roster:N-N:${player.id}`, playerId: player.id }))],
      schattenWelt: { teams: [{ id: "klub-x", k: "AUR", liga: 1, kasse: 100, spieler: [] }] },
      seasonState: { ...stand.seasonState, vorvertraege: zusagen },
    } as unknown as GameState;
    const ergebnis = computeSeasonEndContractTick({ ...save, gameState: stempleVorvertragNeuesSpiel(mitZusage) });
    expect(ergebnis.gameState.rosters.some((entry) => entry.playerId === "k5" || entry.playerId === "k6")).toBe(false);
    expect(kaderGroesse(ergebnis.gameState)).toBe(12);
  });

  it("Jahresrechnung: feste Einnahmen + Kasse + normaler Kreditrahmen, ohne Prozentgrenze", () => {
    const stand = krisenStand(true).gameState;
    const mitKasse = { ...stand, teams: stand.teams.map((team) => ({ ...team, cash: 10 })) };
    const ohne = jahresRahmenFuer(stand, "N-N");
    // Leere Kasse: die Einnahmen (20) plus der Kreditrahmen aus dem Kaderwert.
    expect(ohne).toBeGreaterThan(20);
    // 10 C Kasse zaehlen selbst und heben den Kreditrahmen um 15 %.
    expect(jahresRahmenFuer(mitKasse, "N-N")).toBeCloseTo(ohne + 11.5, 1);
    // Ein geplatzter Kredit: kein normaler Kredit mehr, es bleiben die Einnahmen.
    const geplatzt = {
      ...stand,
      seasonState: { ...stand.seasonState, loans: [{ borrowerTeamId: "N-N", status: "defaulted", principalOutstanding: 1 }] },
    } as unknown as GameState;
    expect(jahresRahmenFuer(geplatzt, "N-N")).toBe(20);
  });

  it("der teure Wunschspieler bleibt, solange die Jahresrechnung aufgeht, auch weit ueber den Einnahmen", () => {
    const stand = krisenStand(true).gameState;
    const rahmen = jahresRahmenFuer(stand, "N-N");
    const bleibt = Array.from({ length: 12 }, (_, i) => ({ rosterId: `b${i}`, teamId: "N-N", bleibt: true, gehaltDanach: 0, verlaengerungsGehalt: null, nurKasseFehlt: false }));
    const offen = { teamId: "N-N", bleibt: false, gehaltDanach: 0, nurKasseFehlt: true };
    expect(rahmen).toBeGreaterThan(20 * 1.1);
    expect([...waehleKaderSicherungVerlaengerungen(stand, [...bleibt, { ...offen, rosterId: "passt", verlaengerungsGehalt: rahmen }])]).toEqual(["passt"]);
    expect([...waehleKaderSicherungVerlaengerungen(stand, [...bleibt, { ...offen, rosterId: "zuviel", verlaengerungsGehalt: rahmen + 1 }])]).toEqual([]);
  });

  it("wer mehr verlangt als der mittlere Spieler verdient, wird nicht zum Auffuellen gehalten", () => {
    const stand = krisenStand(true).gameState;
    const grenze = guenstigGrenze(stand);
    const offen = { teamId: "N-N", bleibt: false, gehaltDanach: 0, nurKasseFehlt: false };
    const gewaehlt = waehleKaderSicherungVerlaengerungen(stand, [
      { ...offen, rosterId: "teuer", verlaengerungsGehalt: grenze + 1 },
      { ...offen, rosterId: "billig", verlaengerungsGehalt: 1 },
      { ...offen, rosterId: "verweigert", verlaengerungsGehalt: null },
    ]);
    expect([...gewaehlt]).toEqual(["billig"]);
  });

  it("wo nur die Kasse fehlte, bleibt der Spieler auch ueber 12 hinaus", () => {
    const stand = krisenStand(true).gameState;
    const bleibt = Array.from({ length: 13 }, (_, i) => ({ rosterId: `b${i}`, teamId: "N-N", bleibt: true, gehaltDanach: 1, verlaengerungsGehalt: null, nurKasseFehlt: false }));
    const gewaehlt = waehleKaderSicherungVerlaengerungen(stand, [
      ...bleibt,
      { rosterId: "gewollt", teamId: "N-N", bleibt: false, gehaltDanach: 0, verlaengerungsGehalt: 5, nurKasseFehlt: true },
    ]);
    expect([...gewaehlt]).toEqual(["gewollt"]);
  });
});

describe("kader-sicherung: Betrag des Auffuell-Kredits", () => {
  const krise = { kasse: 0.3, auffuellKosten: 30, gehaltSumme: 30, unterhalt: 2, kreditRaten: 3, festeEinnahmen: 34.9 * 0.83, restAnteil: 1 };

  it("leere Kasse und Krisenfaktor: Auffuellen plus die Gehaltsluecke der Saison", () => {
    const luecke = 30 + 2 + 3 - 34.9 * 0.83;
    expect(auffuellKreditBetrag(krise)).toBeCloseTo(30 + luecke - 0.3, 0);
  });

  it("Gehaelter unter den Einnahmen: nur das Auffuellen", () => {
    expect(auffuellKreditBetrag({ ...krise, gehaltSumme: 10 })).toBeCloseTo(29.7, 1);
  });

  it("reicht die Kasse, wird nichts geliehen", () => {
    expect(auffuellKreditBetrag({ ...krise, gehaltSumme: 10, kasse: 100 })).toBe(0);
  });
});
