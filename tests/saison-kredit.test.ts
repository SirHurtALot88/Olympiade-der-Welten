/**
 * SAISON_KREDIT (22.12., Chris): ein Kredit bis Saisonende statt jeden Spieltag ein kleiner, nur ganze C, die Kasse bleibt nicht im Minus.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { ganzeMillionen, saisonKreditBetragFuer } from "@/lib/finance/kredit-konditionen-rein";
import { baueKreditVorschau } from "@/lib/finance/kredite-seite-modell";
import { originateLoan } from "@/lib/finance/loan-service";
import { kassenPrognose, saisonKreditVorschlag, sichereKiZahlungsfaehigkeit } from "@/lib/finance/saison-kredit";
import { buildSaisonKreditWarnung } from "@/lib/foundation/inbox-neue-meldungen";
import { stempleSaisonKreditNeuesSpiel } from "@/lib/resolve/saison-kredit";

const ENV = ["OLY_SAISON_KREDIT", "NEXT_PUBLIC_OLY_SAISON_KREDIT"] as const;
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

/** Ein Team mit 12 Spielern zu je 2 C Gehalt, ohne Sponsor: die Vorschau zeigt weit ins Minus. */
function stand(neu = true, controlMode: "ai" | "manual" = "ai", cash = 1, gehalt = 2): GameState {
  const team = { teamId: "N-N", shortCode: "N-N", name: "N-N", cash, budget: cash, identityId: "N-N", humanControlled: controlMode === "manual", rosterLimit: 16, logoPath: null } as Team;
  const kader = Array.from({ length: 12 }, (_, i) => ({ id: `k${i}`, name: `k${i}`, rating: 60, marketValue: 8, displayMarketValue: 8, salaryDemand: gehalt, displaySalary: gehalt, className: "Hero", race: "Human", traitsPositive: [], traitsNegative: [], subclasses: [], coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, disciplineRatings: {}, fatigue: 0, form: 0 }) as unknown as Player);
  const rosters = kader.map((p) => ({ id: `r:${p.id}`, teamId: "N-N", playerId: p.id, contractLength: 3, salary: gehalt, upkeep: gehalt, purchasePrice: 8, currentValue: 8, joinedSeasonId: "season-1" }) as RosterEntry);
  const gameState = {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      standings: { "N-N": { points: 0 } },
      teamControlSettings: { "N-N": { teamId: "N-N", controlMode, ownerId: controlMode === "ai" ? "ai" : "user_local" } },
    },
    matchdayState: { matchdayId: "md-1", status: "pending", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team],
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
  return neu ? stempleSaisonKreditNeuesSpiel(gameState) : gameState;
}

describe("saison-kredit: ganze C", () => {
  it("rundet auf und legt etwas Luft drauf", () => {
    expect(ganzeMillionen(0.3)).toBe(1);
    expect(ganzeMillionen(3)).toBe(3);
    expect(saisonKreditBetragFuer(15)).toBe(17);
    expect(saisonKreditBetragFuer(0.3)).toBe(2);
    expect(saisonKreditBetragFuer(0)).toBe(0);
  });

  it("jeder Kredit wird aufgerundet; ohne Regel bleibt der Betrag wie eingegeben", () => {
    const mit = originateLoan(stand(), { borrowerTeamId: "N-N", principal: 2.4, termSeasons: 4 });
    expect(mit.loan?.principalOriginal).toBe(3);
    const ohne = originateLoan(stand(false), { borrowerTeamId: "N-N", principal: 2.4, termSeasons: 4 });
    expect(ohne.loan?.principalOriginal).toBe(2.4);
  });

  it("fuer die Zahlungsfaehigkeit sperrt der Rahmen nicht, der Kredit ist dann teurer; sonst bleibt der Rahmen", () => {
    const basis = stand();
    const gesperrt = originateLoan(basis, { borrowerTeamId: "N-N", principal: 200, termSeasons: 6 });
    expect(gesperrt.reason).toBe("over_capacity");
    const zahlung = originateLoan(basis, { borrowerTeamId: "N-N", principal: 200, termSeasons: 6 }, { saison: true });
    expect(zahlung.ok).toBe(true);
    const klein = originateLoan(basis, { borrowerTeamId: "N-N", principal: 2, termSeasons: 6 }, { saison: true });
    expect(zahlung.loan!.interestRatePerSeason).toBeGreaterThan(klein.loan!.interestRatePerSeason);
  });
});

describe("saison-kredit: ein Kredit bis Saisonende", () => {
  it("das KI-Team nimmt genau einen Kredit, der die Vorschau deckt, und danach keinen weiteren", () => {
    const basis = stand();
    expect(kassenPrognose(basis, "N-N").tief).toBeLessThan(0);
    const erst = sichereKiZahlungsfaehigkeit(basis);
    expect(erst.kredite).toHaveLength(1);
    expect(Number.isInteger(erst.kredite[0]!.betrag)).toBe(true);
    expect(kassenPrognose(erst.gameState, "N-N").tief).toBeGreaterThanOrEqual(-0.05);
    expect(sichereKiZahlungsfaehigkeit(erst.gameState).kredite).toHaveLength(0);
  });

  it("ein Mensch bekommt nichts automatisch, aber die Warnung mit dem Vorschlag", () => {
    const basis = stand(true, "manual");
    expect(sichereKiZahlungsfaehigkeit(basis).kredite).toHaveLength(0);
    const vorschlag = saisonKreditVorschlag(basis, "N-N")!;
    const meldung = buildSaisonKreditWarnung({ saveId: "s", gameState: basis, team: basis.teams[0]!, createdAt: "2026-12-22T00:00:00.000Z" });
    expect(meldung).toHaveLength(1);
    expect(meldung[0]!.description).toContain(`Ein Kredit über ${vorschlag.betrag} C`);
  });

  it("liegt der Vorschlag ueber dem Kreditrahmen, bleibt er auf der Kreditseite bei der Bank aufnehmbar", () => {
    const basis = stand(true, "manual", 1, 5);
    const vorschlag = saisonKreditVorschlag(basis, "N-N")!;
    const vorschau = baueKreditVorschau(basis, "N-N", { betrag: vorschlag.betrag, laufzeit: vorschlag.laufzeit, geberId: null, guvAktuell: null });
    expect(vorschau.gewaehlt?.geberId).toBeNull();
    expect(vorschau.sperreGrund).toBeNull();
    const ueberRahmen = originateLoan(basis, { borrowerTeamId: "N-N", principal: vorschlag.betrag, termSeasons: vorschlag.laufzeit });
    expect(ueberRahmen.reason).toBe("over_capacity");
  });

  it("eine bis Saisonende faellige Abloese-Rate steht in der Vorschau, die eines spaeteren Jahres nicht", () => {
    // Raten werden zur Saisonmitte gebucht; die gibt es ab vier Spieltagen.
    const kurz = stand();
    const basis = { ...kurz, season: { ...kurz.season, matchdayIds: ["md-1", "md-2", "md-3", "md-4"] } } as GameState;
    const mitRaten = (saison: number) =>
      ({
        ...basis,
        seasonState: {
          ...basis.seasonState,
          abloeseRatenPlaene: [{ id: "p", playerId: "k0", kaeuferTeamId: "N-N", verkaeuferTeamId: "X-X", raten: [{ saison, betrag: 10 }] }],
        },
      }) as unknown as GameState;
    const ohne = kassenPrognose(basis, "N-N").tief;
    expect(kassenPrognose(mitRaten(1), "N-N").tief).toBeCloseTo(ohne - 10, 1);
    expect(kassenPrognose(mitRaten(2), "N-N").tief).toBeCloseTo(ohne, 1);
  });

  it("ohne die Regel passiert nichts", () => {
    const basis = stand(false);
    expect(sichereKiZahlungsfaehigkeit(basis).gameState).toBe(basis);
    expect(saisonKreditVorschlag(basis, "N-N")).toBeNull();
  });
});
