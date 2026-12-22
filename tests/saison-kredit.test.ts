/**
 * SAISON_KREDIT (22.12., Chris): ein Kredit bis Saisonende statt jeden Spieltag ein kleiner, nur ganze C, die Kasse bleibt nicht im Minus.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { uebergangsFensterZielSaison, uebergangsKreditVon } from "@/lib/finance/saison-kredit-fenster";
import { kiBauKreditGrenze, kiKaufOhneKreditTragbar, offeneSaisonKredite } from "@/lib/ai/ki-kredit-sperre";
import { resolveAiLoanDecision } from "@/lib/ai/ai-loan-decision-service";
import { ganzeMillionen, SAISON_KREDIT_AUFSTOCKEN_RATEN_GRENZE, saisonKreditBetragFuer } from "@/lib/finance/kredit-konditionen-rein";
import { baueKreditVorschau } from "@/lib/finance/kredite-seite-modell";
import { applyInsolvencyBackstop, getTeamAnnualLoanInstallment, originateLoan } from "@/lib/finance/loan-service";
import { erwarteterSponsorFuerPlanung } from "@/lib/finance/sponsor-erwartung";
import { kassenPrognose, saisonKreditVorschlag, sichereKiZahlungsfaehigkeit } from "@/lib/finance/saison-kredit";
import { buildSaisonKreditWarnung } from "@/lib/foundation/inbox-neue-meldungen";
import { stempleSaisonKreditNeuesSpiel } from "@/lib/resolve/saison-kredit";
import { ausbauJahr } from "@/lib/schatten/auslands-ausbau";
import { sichereAuslandsKader } from "@/lib/schatten/schatten-kader-sicherung";
import { gehaltZiel } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenTeam, SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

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

/** Ein Spieltag ist gewertet: das Uebergangsfenster ist zu. */
function gespielt(basis: GameState): GameState {
  return { ...basis, seasonState: { ...basis.seasonState, matchdayResults: [{ seasonId: basis.season.id, matchdayId: "md-1" }] } } as unknown as GameState;
}

/** Derselbe Stand in Saison 2 (in Saison 1 sperrt nichts). */
function saison2(basis: GameState): GameState {
  return { ...basis, season: { ...basis.season, id: "season-2" }, seasonState: { ...basis.seasonState, seasonId: "season-2" } } as GameState;
}

const mitKasse = (basis: GameState, cash: number) => ({ ...basis, teams: basis.teams.map((t) => ({ ...t, cash, budget: cash })) }) as GameState;

describe("saison-kredit: Kreditgeld ist kein Baugeld", () => {
  it("mit offenem Saison-Kredit ist das Baugeld null, ohne die Regel gibt es keine Grenze", () => {
    const nachKredit = sichereKiZahlungsfaehigkeit(stand()).gameState;
    expect(offeneSaisonKredite(nachKredit, "N-N")).toHaveLength(1);
    expect(kiBauKreditGrenze(nachKredit, "N-N")).toBe(0);
    expect(kiBauKreditGrenze(stand(false), "N-N")).toBeNull();
  });

  it("ohne Kredit ist es hoechstens, was die Vorschau bis Saisonende uebrig laesst", () => {
    const reich = stand(true, "ai", 500);
    expect(kiBauKreditGrenze(reich, "N-N")).toBeCloseTo(kassenPrognose(reich, "N-N").tief, 5);
  });
});

describe("saison-kredit: hoechstens ein Kredit je Saison", () => {
  it("faellt die Kasse danach ins Minus, wird derselbe Kredit aufgestockt", () => {
    const erst = sichereKiZahlungsfaehigkeit(stand());
    const vorher = offeneSaisonKredite(erst.gameState, "N-N")[0]!;
    const minus = sichereKiZahlungsfaehigkeit(mitKasse(erst.gameState, -20));
    const danach = offeneSaisonKredite(minus.gameState, "N-N");
    expect(danach).toHaveLength(1);
    expect(danach[0]!.loanId).toBe(vorher.loanId);
    expect(danach[0]!.principalOutstanding).toBeGreaterThan(vorher.principalOutstanding);
    expect(minus.gameState.teams[0]!.cash).toBeGreaterThanOrEqual(0);
  });

  it("waehrend der Saison nimmt die KI daneben keinen Kauf- oder Liquiditaetskredit", () => {
    const basis = gespielt(saison2(stand(true, "ai", -5)));
    expect(resolveAiLoanDecision(basis, "N-N").reason).toBe("saison_kredit_ist_der_einzige");
  });
});

describe("saison-kredit: ein zweiter Kredit im Uebergangsfenster", () => {
  it("dort darf die KI wieder leihen, aber nur einmal", () => {
    const fenster = saison2(stand(true, "ai", -5));
    expect(uebergangsFensterZielSaison(fenster)).toBe(2);
    expect(resolveAiLoanDecision(fenster, "N-N").reason).not.toBe("saison_kredit_ist_der_einzige");
    const geliehen = originateLoan(fenster, { borrowerTeamId: "N-N", principal: 3, termSeasons: 4 }, { execute: true });
    expect(geliehen.loan?.uebergangsFensterSaison).toBe(2);
    expect(resolveAiLoanDecision(geliehen.gameState, "N-N").reason).toBe("uebergangskredit_genutzt");
  });

  it("waehrend der Saison und fuer Menschen wird nichts markiert", () => {
    const laufend = gespielt(saison2(stand(true, "ai", -5)));
    expect(originateLoan(laufend, { borrowerTeamId: "N-N", principal: 3, termSeasons: 4 }, { execute: true }).loan?.uebergangsFensterSaison).toBeUndefined();
    const mensch = saison2(stand(true, "manual", -5));
    expect(originateLoan(mensch, { borrowerTeamId: "N-N", principal: 3, termSeasons: 4 }, { execute: true }).loan?.uebergangsFensterSaison).toBeUndefined();
  });

  it("der Saison-Kredit zaehlt nicht als Fenster-Kredit", () => {
    const fenster = saison2(stand(true, "ai", -5));
    const danach = sichereKiZahlungsfaehigkeit(fenster).gameState;
    expect(offeneSaisonKredite(danach, "N-N")).toHaveLength(1);
    expect(uebergangsKreditVon(danach, "N-N", 2)).toBeNull();
  });

  it("der Ausgleich am Fensterende stockt den Fenster-Kredit auf, statt einen dritten zu nehmen", () => {
    const fenster = saison2(stand(true, "ai", -5));
    const geliehen = originateLoan(fenster, { borrowerTeamId: "N-N", principal: 3, termSeasons: 4 }, { execute: true }).gameState;
    const danach = applyInsolvencyBackstop({ gameState: mitKasse(geliehen, -6), saveId: "s" }).gameState;
    const eigene = (danach.seasonState.loans ?? []).filter((l) => l.borrowerTeamId === "N-N");
    expect(eigene).toHaveLength(1);
    expect(eigene[0]!.principalOutstanding).toBe(9);
    expect(danach.teams[0]!.cash).toBeGreaterThanOrEqual(0);
  });
});

describe("saison-kredit: teure Vertraege nur ohne weiteren Kredit", () => {
  const kauf = { fee: 100, gehalt: 10, kaderVorher: 12, vertragslos: false };

  it("sperrt, was die Vorschau nicht traegt, und laesst durch, was sie traegt", () => {
    const basis = saison2(stand(true, "ai", 60));
    expect(kiKaufOhneKreditTragbar(basis, "N-N", kauf)).toBe(false);
    expect(kiKaufOhneKreditTragbar(saison2(stand(true, "ai", 500)), "N-N", kauf)).toBe(true);
  });

  it("Vertragslose, der Pflichtkader, Menschen und Staende ohne Regel bleiben frei", () => {
    const basis = saison2(stand(true, "ai", 1));
    expect(kiKaufOhneKreditTragbar(basis, "N-N", { ...kauf, vertragslos: true })).toBe(true);
    expect(kiKaufOhneKreditTragbar(basis, "N-N", { ...kauf, kaderVorher: 7 })).toBe(true);
    expect(kiKaufOhneKreditTragbar(saison2(stand(true, "manual", 1)), "N-N", kauf)).toBe(true);
    expect(kiKaufOhneKreditTragbar(saison2(stand(false, "ai", 1)), "N-N", kauf)).toBe(true);
  });
});

describe("saison-kredit: im Ausland gilt dasselbe", () => {
  const klub = (kasse: number, mws: Map<string, number>): SchattenTeam => ({
    id: "BRU-2-01",
    k: "BRU",
    liga: 2,
    kasse,
    spieler: Array.from({ length: 12 }, (_, i) => {
      mws.set(`x${i}`, 30);
      return { p: `x${i}`, g: gehaltZiel(30, "BRU") * 1.5, e: 9 };
    }),
  });
  const welt = (teams: SchattenTeam[]): SchattenWeltDaten => ({ version: 1, angelegtNach: 0, letzterAbschluss: 0, teams, verlauf: [] });
  const sichern = (w: SchattenWeltDaten, mws: Map<string, number>) =>
    sichereAuslandsKader({ welt: w, stamm: SCHATTEN_STAMM, mwVon: (id) => mws.get(id), freiePool: [], saison: 1, kennung: "1:ende", seed: "t", saisonKredit: true, deckt: 2 });

  it("je gedeckter Saison ein Kredit; ein zweiter Lauf stockt nur bei Kasse im Minus auf", () => {
    const mws = new Map<string, number>();
    const erst = sichern(welt([klub(0, mws)]), mws);
    expect(erst.welt.teams[0]!.kredite).toHaveLength(1);
    expect(sichern(erst.welt, mws).kredite).toHaveLength(0);
    const minus = welt(erst.welt.teams.map((t) => ({ ...t, kasse: -10 })));
    const zweit = sichern(minus, mws).welt.teams[0]!;
    expect(zweit.kredite).toHaveLength(1);
    expect(zweit.kredite![0]!.rest).toBeGreaterThan(erst.welt.teams[0]!.kredite![0]!.rest);
  });

  it("mit offenem Kredit baut der Klub nicht", () => {
    const team = { ...klub(400, new Map()), kredite: [{ rest: 10, zins: 0.1, rate: 3, raten: 4 }] } as SchattenTeam;
    expect(ausbauJahr(team, 3, "neu", null).ausbau ?? 0).toBeGreaterThan(0);
    expect(ausbauJahr(team, 3, "neu", 0).ausbau ?? 0).toBe(0);
  });
});

describe("saison-kredit: die Aufstockung hat eine Obergrenze", () => {
  it("die Raten aller Kredite bleiben nach dem Aufstocken aus den Einnahmen tragbar", () => {
    const leer = stand();
    const basis = { ...leer, seasonState: { ...leer.seasonState, sponsorPayoutLogs: [{ teamId: "N-N", seasonId: "season-0", cashDelta: 30 }] } } as unknown as GameState;
    const mit = originateLoan(basis, { borrowerTeamId: "N-N", principal: 10, termSeasons: 10 }, { execute: true, saison: true }).gameState;
    const einnahmen = erwarteterSponsorFuerPlanung(mit, "N-N");
    expect(einnahmen).toBeGreaterThan(0);
    const danach = sichereKiZahlungsfaehigkeit(mitKasse(mit, -2000)).gameState;
    expect(offeneSaisonKredite(danach, "N-N")).toHaveLength(1);
    expect(offeneSaisonKredite(danach, "N-N")[0]!.principalOutstanding).toBeGreaterThan(10);
    expect(getTeamAnnualLoanInstallment(danach, "N-N")).toBeLessThanOrEqual(einnahmen * SAISON_KREDIT_AUFSTOCKEN_RATEN_GRENZE + 1e-6);
  });

  it("auch der erste Saison-Kredit bleibt unter der Grenze", () => {
    const leer = stand();
    const basis = { ...leer, seasonState: { ...leer.seasonState, sponsorPayoutLogs: [{ teamId: "N-N", seasonId: "season-0", cashDelta: 30 }] } } as unknown as GameState;
    const danach = sichereKiZahlungsfaehigkeit(mitKasse(basis, -2000)).gameState;
    expect(offeneSaisonKredite(danach, "N-N")).toHaveLength(1);
    expect(getTeamAnnualLoanInstallment(danach, "N-N")).toBeLessThanOrEqual(erwarteterSponsorFuerPlanung(danach, "N-N") * SAISON_KREDIT_AUFSTOCKEN_RATEN_GRENZE + 1e-6);
  });

  it("ein menschliches Team behaelt seine Kreditwege", () => {
    const basis = saison2(stand(true, "manual", -5));
    expect(resolveAiLoanDecision(basis, "N-N").reason).not.toBe("saison_kredit_ist_der_einzige");
  });

  it("auch im Ausland waechst der Kredit nicht ueber die tragbaren Raten", () => {
    const mws = new Map<string, number>();
    const spieler = Array.from({ length: 12 }, (_, i) => {
      mws.set(`x${i}`, 30);
      return { p: `x${i}`, g: gehaltZiel(30, "BRU"), e: 9 };
    });
    const klub = { id: "BRU-2-01", k: "BRU", liga: 2, kasse: -5000, spieler, kredite: [{ rest: 10, zins: 0.1, rate: 3, raten: 4, saison: 2 }] } as SchattenTeam;
    const welt: SchattenWeltDaten = { version: 1, angelegtNach: 0, letzterAbschluss: 0, teams: [klub], verlauf: [] };
    const neu = sichereAuslandsKader({ welt, stamm: SCHATTEN_STAMM, mwVon: (id) => mws.get(id), freiePool: [], saison: 1, kennung: "1:ende", seed: "t", saisonKredit: true, deckt: 2 }).welt.teams[0]!;
    expect(neu.kredite).toHaveLength(1);
    expect(neu.kredite![0]!.rest).toBeLessThan(500);
  });
});
