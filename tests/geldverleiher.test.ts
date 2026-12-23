/**
 * GELDVERLEIHER (22.12., Chris): der Saison-Kredit nimmt das guenstigste Angebot, die Cash Creators verleihen auch ins Ausland, beide Seiten buchen dieselben
 * Betraege, ihr Verleihgeld bleibt frei.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { GELDVERLEIHER, verleihPufferFuer, verleihRahmenFuer, verliehenOffen } from "@/lib/finance/geldverleiher";
import { computeLenderOfferAmount } from "@/lib/finance/loan-service";
import { offeneSaisonKredite } from "@/lib/ai/ki-kredit-sperre";
import { sichereKiZahlungsfaehigkeit } from "@/lib/finance/saison-kredit";
import { stempleGeldverleiherNeuesSpiel } from "@/lib/resolve/geldverleiher";
import { stempleSaisonKreditNeuesSpiel } from "@/lib/resolve/saison-kredit";
import { verbucheKlubDarlehen } from "@/lib/schatten/klub-darlehen";
import { sichereAuslandsKader } from "@/lib/schatten/schatten-kader-sicherung";
import { bedieneKredite } from "@/lib/schatten/schatten-kredit";
import { gehaltZiel } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenTeam, SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

const ENV = ["OLY_SAISON_KREDIT", "NEXT_PUBLIC_OLY_SAISON_KREDIT", "OLY_GELDVERLEIHER", "NEXT_PUBLIC_OLY_GELDVERLEIHER"] as const;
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

const team = (teamId: string, cash: number, mensch = false) =>
  ({ teamId, shortCode: teamId, name: teamId, cash, budget: cash, identityId: teamId, humanControlled: mensch, rosterLimit: 16, logoPath: null }) as Team;

/** N-N braucht Geld (12 Spieler, kaum Kasse); C-C ist reich; M-M ist ein reicher Mensch ohne Kredit-Budget. Feste Einnahmen von C-C: 100 C. */
function stand({ geldverleiher = true, ccKasse = 500 } = {}): GameState {
  const kader = Array.from({ length: 12 }, (_, i) => ({ id: `k${i}`, name: `k${i}`, rating: 60, marketValue: 8, displayMarketValue: 8, salaryDemand: 2, displaySalary: 2, className: "Hero", race: "Human", traitsPositive: [], traitsNegative: [], subclasses: [], coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, disciplineRatings: {}, fatigue: 0, form: 0 }) as unknown as Player);
  const rosters = kader.map((p) => ({ id: `r:${p.id}`, teamId: "N-N", playerId: p.id, contractLength: 3, salary: 2, upkeep: 2, purchasePrice: 8, currentValue: 8, joinedSeasonId: "season-1" }) as RosterEntry);
  const control = (teamId: string, mensch = false) => ({ teamId, controlMode: mensch ? "manual" : "ai", ownerId: mensch ? "user_local" : "ai" });
  const gameState = {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      standings: { "N-N": { points: 0 } },
      sponsorPayoutLogs: [{ teamId: "C-C", seasonId: "season-0", cashDelta: 100 }],
      teamControlSettings: { "N-N": control("N-N"), "C-C": control("C-C"), "M-M": control("M-M", true) },
    },
    matchdayState: { matchdayId: "md-1", status: "pending", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team("N-N", 1), team("C-C", ccKasse), team("M-M", 900, true)],
    teamIdentities: [],
    players: kader,
    disciplines: [],
    rosters,
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerProgressionEvents: [],
    logs: [],
  } as unknown as GameState;
  const mitKredit = stempleSaisonKreditNeuesSpiel(gameState);
  return geldverleiher ? stempleGeldverleiherNeuesSpiel(mitKredit) : mitKredit;
}

const geber = (basis: GameState) => offeneSaisonKredite(sichereKiZahlungsfaehigkeit(basis).gameState, "N-N").map((l) => l.lenderTeamId ?? null);

describe("geldverleiher: der Saison-Kredit nimmt das guenstigste Angebot", () => {
  it("ein KI-Klub leiht bei den Cash Creators, nie bei einem Menschen ohne Kredit-Budget; ohne die Regel nur die Bank", () => {
    expect(geber(stand())).toEqual(["C-C"]);
    expect(geber(stand({ geldverleiher: false }))).toEqual([null]);
  });

  it("kann C-C nicht leihen, gibt es den Bankkredit", () => {
    expect(geber(stand({ ccKasse: 0 }))).toEqual([null]);
  });

  it("der Geldgeber wird belastet und die Summe zaehlt als verliehen", () => {
    const basis = stand();
    const danach = sichereKiZahlungsfaehigkeit(basis).gameState;
    const betrag = offeneSaisonKredite(danach, "N-N")[0]!.principalOriginal;
    expect(danach.teams[1]!.cash).toBeCloseTo(500 - betrag, 1);
    expect(verliehenOffen(danach, "C-C")).toBeCloseTo(betrag, 1);
    expect(verliehenOffen(danach, "C-C", "N-N")).toBeCloseTo(betrag, 1);
  });
});

describe("geldverleiher: Grenzen und Puffer", () => {
  it("je Schuldner hoechstens das 0,75-fache der festen Einnahmen", () => {
    const basis = stand();
    const rahmen = verleihRahmenFuer(basis, "C-C");
    expect(rahmen).toEqual({ gesamt: 200, jeSchuldner: 75 });
    expect(computeLenderOfferAmount(basis, "C-C", { borrowerTeamId: "N-N", relationshipValue: 0 })).toBe(75);
  });

  it("der Puffer schrumpft um das Verliehene und gilt nur fuer C-C mit Regel", () => {
    const basis = stand();
    expect(verleihPufferFuer(basis, "C-C")).toBe(100 * GELDVERLEIHER.puffer);
    expect(verleihPufferFuer(basis, "N-N")).toBe(0);
    expect(verleihPufferFuer(stand({ geldverleiher: false }), "C-C")).toBe(0);
    const verliehen = sichereKiZahlungsfaehigkeit(basis).gameState;
    expect(verleihPufferFuer(verliehen, "C-C")).toBeCloseTo(75 - verliehenOffen(verliehen, "C-C"), 1);
  });
});

describe("geldverleiher: ins Ausland, auf beiden Seiten gebucht", () => {
  const mws = new Map<string, number>();
  const klub: SchattenTeam = {
    id: "BRU-2-01",
    k: "BRU",
    liga: 2,
    kasse: 0,
    spieler: Array.from({ length: 12 }, (_, i) => {
      mws.set(`x${i}`, 30);
      return { p: `x${i}`, g: gehaltZiel(30, "BRU") * 1.5, e: 9 };
    }),
  };
  const welt: SchattenWeltDaten = { version: 1, angelegtNach: 0, letzterAbschluss: 0, teams: [klub], verlauf: [] };
  const sichern = () =>
    sichereAuslandsKader({
      welt,
      stamm: SCHATTEN_STAMM,
      mwVon: (id) => mws.get(id),
      freiePool: [],
      saison: 1,
      kennung: "1:ende",
      seed: "t",
      saisonKredit: true,
      deckt: 2,
      geldgeber: { teamId: "C-C", frei: 500, jeSchuldner: 500, zins: (bank) => bank - 0.02 },
    }).welt;

  it("der Klub leiht bei C-C, und jede Zahlung landet in Kasse und Buchung von C-C", () => {
    const geliehen = sichern();
    const kredit = geliehen.teams[0]!.kredite![0]!;
    expect(kredit.geber).toBe("C-C");
    const vergabe = geliehen.darlehenBuchungen!;
    expect(vergabe.map((b) => b.art)).toEqual(["vergabe"]);
    expect(vergabe[0]!.betrag).toBeCloseTo(kredit.rest, 1);

    const basis = { ...stand(), schattenWelt: geliehen } as GameState;
    const nachVergabe = verbucheKlubDarlehen(basis);
    expect(nachVergabe.teams[1]!.cash).toBeCloseTo(500 - vergabe[0]!.betrag, 1);
    expect(nachVergabe.schattenWelt!.darlehenBuchungen).toBeUndefined();
    expect(verbucheKlubDarlehen(nachVergabe)).toBe(nachVergabe);

    const schuldner = { ...geliehen.teams[0]!, kasse: 100 };
    const zahlungen = bedieneKredite(schuldner, 1);
    expect(zahlungen.map((b) => b.art).sort()).toEqual(["tilgung", "zins"]);
    const summe = zahlungen.reduce((s, b) => s + b.betrag, 0);
    expect(100 - schuldner.kasse).toBeCloseTo(summe, 1);
    const nachRate = verbucheKlubDarlehen({ ...nachVergabe, schattenWelt: { ...geliehen, darlehenBuchungen: zahlungen } } as GameState);
    expect(nachRate.teams[1]!.cash - nachVergabe.teams[1]!.cash).toBeCloseTo(summe, 1);
    expect(nachRate.seasonState.klubDarlehen).toHaveLength(3);
  });
});
