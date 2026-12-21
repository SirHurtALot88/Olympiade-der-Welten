// Notreserve bewusst aus (wie vorstand-quote-stand.test.ts): die Rechnung der Raten ist davon unabhaengig.
process.env.OLY_NOT_RESERVE = "alt";
/**
 * ABLOESE-RATEN (21.12.): nur der Teil der Ablöse, der in die Saison faellt, zaehlt im Vorstandstopf.
 * Chris-Beispiel: 60 Ablöse, 30 sofort, drei Raten zu 10, Kauf zum Saisonstart: diese Saison 30 + 10 = 40, spaeter 10 + 10.
 * Football-Manager-Logik (21.12.): Sofortbetrag frei (auch 0), 1 bis 5 Raten, der Verkaeufer bewertet Raten dynamisch.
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



import {
  ABLOESE_ABZINSUNG,
  ABLOESE_RATEN_MAX,
  barBezahltBeiKauf,
  bucheFaelligeAbloeseRaten,
  fuegeRatenplanHinzu,
  kiRatenGebot,
  ratenAngebotText,
  ratenAnteilDerSaison,
  ratenBarwert,
  ratenBelegung,
  verkaeuferKassenlage,
  verkaeuferRatenUrteil,
  zerlegeAbloese,
  type VerkaeuferKassenlage,
} from "@/lib/finance/abloese-raten";
import { angebotWert } from "@/lib/market/angebot-vorgang";
import { gebotText, gegenText } from "@/lib/market/angebot-lesen";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";

describe("zerlegeAbloese (Football-Manager-Logik: Sofortbetrag frei, 1 bis 5 Raten)", () => {
  it("Chris-Beispiel: 60, 30 sofort, drei Raten = 30 sofort + 10/10/10", () => {
    const z = zerlegeAbloese({ betrag: 60, raten: 3, sofort: 30, ersteRateSaison: 2 });
    expect(z.sofort).toBe(30);
    expect(z.raten).toEqual([{ saison: 2, betrag: 10 }, { saison: 3, betrag: 10 }, { saison: 4, betrag: 10 }]);
    expect(z.gesamt).toBe(60);
  });
  it("der Sofortbetrag darf 0 sein: „80 in 4 Raten“ sind 4 x 20, keine Anzahlung", () => {
    const z = zerlegeAbloese({ betrag: 80, raten: 4, sofort: 0, ersteRateSaison: 1 });
    expect(z.sofort).toBe(0);
    expect(z.raten.map((r) => r.betrag)).toEqual([20, 20, 20, 20]);
    expect(z.raten.map((r) => r.saison)).toEqual([1, 2, 3, 4]);
  });
  it("hoechstens 5 Raten, Rundungsrest in der letzten Rate", () => {
    const z = zerlegeAbloese({ betrag: 100, raten: 9, sofort: 0, ersteRateSaison: 1 });
    expect(z.raten).toHaveLength(ABLOESE_RATEN_MAX);
    expect(ABLOESE_RATEN_MAX).toBe(5);
    expect(z.gesamt).toBe(100);
    const rest = zerlegeAbloese({ betrag: 10, raten: 3, sofort: 0, ersteRateSaison: 1 });
    expect(rest.raten.map((r) => r.betrag)).toEqual([3.33, 3.33, 3.34]);
  });
  it("ohne Raten, oder wenn der Sofortbetrag den Preis deckt, zahlt der Sofortbetrag alles", () => {
    expect(zerlegeAbloese({ betrag: 42, raten: 0, sofort: 10, ersteRateSaison: 1 })).toEqual({ sofort: 42, raten: [], gesamt: 42 });
    expect(zerlegeAbloese({ betrag: 42, raten: 3, sofort: 99, ersteRateSaison: 1 })).toEqual({ sofort: 42, raten: [], gesamt: 42 });
  });
});

describe("Texte im Football-Manager-Stil", () => {
  const z = (wert: number) => String(wert);
  it("„60 sofort“, „30 sofort + 40 in 3 Raten“, „80 in 4 Raten“", () => {
    expect(ratenAngebotText({ betrag: 60, sofort: 60, raten: 0 }, z)).toBe("60 sofort");
    expect(ratenAngebotText({ betrag: 70, sofort: 30, raten: 3 }, z)).toBe("30 sofort + 40 in 3 Raten");
    expect(ratenAngebotText({ betrag: 80, sofort: 0, raten: 4 }, z)).toBe("80 in 4 Raten");
    expect(ratenAngebotText({ betrag: 30, sofort: 0, raten: 1 }, z)).toBe("30 in 1 Rate");
  });
});

describe("Gebot und Gegenforderung als Text (Postfach, Vorgemerkt, Profil)", () => {
  const z = (wert: number) => String(wert);
  it("ohne Raten bleibt es beim Betrag; mit Raten steht die Zahlweise da", () => {
    expect(gebotText({ betrag: 60 }, z)).toBe("60 C");
    expect(gebotText({ betrag: 70, sofort: 30, raten: 3 }, z)).toBe("30 C sofort + 40 C in 3 Raten");
  });
  it("die Gegenforderung nennt, wenn sich die Zahlweise aendert („alles sofort“), und behaelt sie sonst", () => {
    expect(gegenText({ betrag: 80, sofort: 0, raten: 4, gegenBetrag: 60, gegenSofort: 60, gegenRaten: 0 }, z)).toBe("60 C sofort");
    expect(gegenText({ betrag: 66, sofort: 30, raten: 3, gegenBetrag: 67, gegenSofort: 30, gegenRaten: 3 }, z)).toBe("30 C sofort + 37 C in 3 Raten");
    expect(gegenText({ betrag: 66, sofort: 30, raten: 3, gegenBetrag: 70 }, z)).toBe("30 C sofort + 40 C in 3 Raten");
    expect(gegenText({ betrag: 10, gegenBetrag: 12 }, z)).toBe("12 C");
    expect(gegenText({ betrag: 10 }, z)).toBeNull();
  });
});

describe("Der Verkaeufer bewertet Raten", () => {
  const gs = { season: { id: "season-1", currentMatchday: 1, matchdayIds: ["a", "b", "c", "d"] }, matchdayState: { matchdayId: "a" } } as unknown as GameState;
  const urteil = (e: { betrag: number; sofort: number; raten: number }, lage: VerkaeuferKassenlage = "normal", richtpreis = 60) =>
    verkaeuferRatenUrteil(gs, { ...e, richtpreis, lage, bandUnten: 0.85 });

  it("Kassenlage: Kasse im Verhaeltnis zum Jahresgehalt", () => {
    expect(verkaeuferKassenlage(100, 100)).toBe("komfortabel");
    expect(verkaeuferKassenlage(40, 100)).toBe("normal");
    expect(verkaeuferKassenlage(15, 100)).toBe("knapp");
    expect(verkaeuferKassenlage(2, 100)).toBe("geldnot");
    expect(verkaeuferKassenlage(-5, 100)).toBe("geldnot");
  });
  it("Sofortgeld ist mehr wert als Raten: gleich viel in Raten bringt weniger Barwert", () => {
    const sofort = ratenBarwert({ sofort: 60, raten: [] }, 1, 0.25);
    const raten = ratenBarwert({ sofort: 0, raten: [1, 2, 3, 4].map((s) => ({ saison: s, betrag: 15 })) }, 1, 0.25);
    expect(sofort).toBe(60);
    expect(raten).toBeLessThan(60);
  });
  it("Chris-Beispiele bei normaler Kasse: 60 sofort = Annahme, 30 sofort + 40 in 3 Raten und 80 in 4 Raten liegen nahe am Preis", () => {
    expect(urteil({ betrag: 60, sofort: 60, raten: 0 }).art).toBe("annehmen");
    const a = urteil({ betrag: 70, sofort: 30, raten: 3 });
    const b = urteil({ betrag: 80, sofort: 0, raten: 4 });
    // Beide Zahlweisen sind knapp unter oder ueber dem Preis von 60 (Abzinsung 12 %): hoechstens Annahme oder Gegenforderung, nie Absage.
    expect(a.art).not.toBe("ablehnen");
    expect(b.art).not.toBe("ablehnen");
  });
  it("die Gegenforderung behaelt Sofortbetrag und Ratenzahl und hebt die Gesamtforderung, je laenger desto mehr", () => {
    const kurz = urteil({ betrag: 55, sofort: 30, raten: 1 });
    const lang = urteil({ betrag: 60, sofort: 30, raten: 4 });
    expect(kurz.art).toBe("gegenfordern");
    expect(lang.art).toBe("gegenfordern");
    if (kurz.art !== "gegenfordern" || lang.art !== "gegenfordern") return;
    expect(kurz).toMatchObject({ sofort: 30, raten: 1 });
    expect(lang).toMatchObject({ sofort: 30, raten: 4 });
    // Eine einzige Rate dieser Saison ist fast Sofortgeld (Gesamtforderung = Richtpreis 60), vier Raten kosten spuerbar mehr.
    expect(kurz.betrag).toBeCloseTo(60, 1);
    expect(lang.betrag).toBeGreaterThan(kurz.betrag + 3);
    // Zahlt der Kaeufer die Gegenforderung, ist sie dem Verkaeufer genau den Richtpreis wert.
    const z = zerlegeAbloese({ betrag: lang.betrag, raten: lang.raten, sofort: lang.sofort, ersteRateSaison: 1 });
    expect(ratenBarwert(z, 1, ABLOESE_ABZINSUNG.satzNormal)).toBeCloseTo(60, 0);
  });
  it("ein reicher Verkaeufer (niedriger Satz) verlangt weniger Aufschlag als ein knapper", () => {
    const reich = urteil({ betrag: 62, sofort: 30, raten: 4 }, "komfortabel");
    const knapp = urteil({ betrag: 62, sofort: 30, raten: 4 }, "knapp");
    if (reich.art !== "gegenfordern" || knapp.art !== "gegenfordern") throw new Error("Gegenforderung erwartet");
    expect(knapp.betrag).toBeGreaterThan(reich.betrag);
  });
  it("Geldnot: nur Sofortgeld zaehlt; wer nur Raten bietet, bekommt „alles sofort“ als Gegenforderung", () => {
    const nurRaten = urteil({ betrag: 80, sofort: 0, raten: 4 }, "geldnot");
    expect(nurRaten).toEqual({ art: "gegenfordern", betrag: 60, sofort: 60, raten: 0 });
    expect(urteil({ betrag: 70, sofort: 60, raten: 2 }, "geldnot").art).toBe("annehmen");
  });
  it("viel zu wenig bleibt eine Absage", () => {
    expect(urteil({ betrag: 40, sofort: 10, raten: 3 }).art).toBe("ablehnen");
  });
  it("sortiert nach Sofortgeld: ein Gebot mit Raten ist weniger wert als gleich viel sofort", () => {
    expect(angebotWert({ betrag: 60, sofort: 60, raten: 0 })).toBe(60);
    expect(angebotWert({ betrag: 60, sofort: 20, raten: 4 })).toBeLessThan(60);
  });
});

describe("KI-Kaeufer mit Raten", () => {
  const gs = { season: { id: "season-1", currentMatchday: 1, matchdayIds: ["a", "b", "c", "d"] }, matchdayState: { matchdayId: "a" } } as unknown as GameState;
  it("reicht die Kasse, zahlt er alles sofort", () => {
    expect(kiRatenGebot(gs, { preis: 40, kasseFrei: 50, jahresRahmen: 10, satz: 0.25 })).toEqual({ betrag: 40, sofort: 40, raten: 0 });
  });
  it("fehlt Sofortgeld, bietet er die halbe Kasse sofort und den Rest in so wenigen Raten wie noetig, mit Aufschlag", () => {
    // S6: die erste Rate faellt dort, wo der Kauf ausgefuehrt wird (im Fenster nach der Mitte, also in der naechsten Saison): eine Saison Wartezeit, daher etwas mehr Aufschlag und ein weiterer Rahmen.
    const g = kiRatenGebot(gs, { preis: 60, kasseFrei: 20, jahresRahmen: 25, satz: 0.25 })!;
    expect(g.sofort).toBe(10);
    expect(g.raten).toBeGreaterThan(0);
    expect(g.betrag).toBeGreaterThan(60);
    expect((g.betrag - g.sofort) / g.raten).toBeLessThanOrEqual(25 + 1e-9);
  });
  it("passt auch die fuenfte Rate nicht in sein Jahresbudget, bietet er nichts", () => {
    expect(kiRatenGebot(gs, { preis: 200, kasseFrei: 2, jahresRahmen: 5, satz: 0.25 })).toBeNull();
  });
});

describe("Saisonanteil", () => {
  it("vor der Saisonmitte faellt die erste Rate in die laufende Saison, danach in die naechste", () => {
    const basis = fixture({ saison: 2 });
    const gs = { ...basis, season: { ...basis.season, matchdayIds: ["a", "b", "c", "d"], currentMatchday: 1 } } as GameState;
    const vorher = ratenAnteilDerSaison(gs, { betrag: 60, raten: 3, sofort: 30 });
    expect(vorher.dieseSaison).toBe(40);
    expect(vorher.spaeter).toBe(20);
    const spaeter = ratenAnteilDerSaison({ ...gs, season: { ...gs.season, currentMatchday: 3 } } as GameState, { betrag: 60, raten: 3, sofort: 30 });
    expect(spaeter.dieseSaison).toBe(30);
    expect(spaeter.spaeter).toBe(30);
  });
});

function stateMitKauf(): GameState {
  const gs = fixture({ saison: 2, cash: 200 });
  const z = zerlegeAbloese({ betrag: 60, raten: 3, sofort: 30, ersteRateSaison: 2 });
  // Der Kauf hat bar nur die Anzahlung gekostet.
  const mitKauf = {
    ...gs,
    season: { ...gs.season, matchdayIds: ["season-2-matchday-1", "season-2-matchday-2", "season-2-matchday-3", "season-2-matchday-4"] },
    teams: gs.teams.map((t) => (t.teamId === "H-1" ? { ...t, cash: 200 - 30 } : t.teamId === "K-1" ? { ...t, cash: 200 + 30 } : t)),
    transferHistory: [
      { id: "h1", playerId: "p1", seasonId: "season-2", matchdayId: "season-2-matchday-1", transferType: "buy", fromTeamId: null, toTeamId: "H-1", fee: 60, abloeseSofort: 30, salary: 5, marketValue: 60, remainingContractLength: 3, happenedAt: "2026-01-01T00:00:00Z" },
      { id: "h2", playerId: "p1", seasonId: "season-2", matchdayId: "season-2-matchday-1", transferType: "sell", fromTeamId: "K-1", toTeamId: null, fee: 60, netCashImpact: 30, abloeseSofort: 30, salary: 5, marketValue: 60, remainingContractLength: 3, happenedAt: "2026-01-01T00:00:00Z" },
    ],
  } as unknown as GameState;
  return fuegeRatenplanHinzu(mitKauf, { id: "plan-1", playerId: "p1", kaeuferTeamId: "H-1", verkaeuferTeamId: "K-1", zerlegung: z });
}

describe("Raten im Vorstandstopf und in der Kasse", () => {
  it("der Topf zaehlt Anzahlung + Rate dieser Saison (40), nicht die volle Ablöse (60)", () => {
    const gs = stateMitKauf();
    const ohne = berechneVorstandBudgetStand({ ...gs, seasonState: { ...gs.seasonState, abloeseRatenPlaene: [] } } as GameState, "H-1");
    const mit = berechneVorstandBudgetStand(gs, "H-1");
    expect(barBezahltBeiKauf(gs.transferHistory[0]!)).toBe(30);
    expect(mit.investition.ausgegeben - ohne.investition.ausgegeben).toBeCloseTo(10, 5);
    expect(mit.investition.raten).toMatchObject({ dieseSaison: 10, offenDieseSaison: 10, offenGesamt: 30 });
    expect(mit.investition.raten?.ratenSpaeter).toEqual([{ saison: 3, betrag: 10 }, { saison: 4, betrag: 10 }]);
  });

  it("zur Saisonmitte wird die Rate gebucht (Kaeufer −, Verkaeufer +), idempotent; Kontoauszug und Belegung stimmen", () => {
    const gs = stateMitKauf();
    const vorMitte = bucheFaelligeAbloeseRaten(gs, "season-2-matchday-1");
    expect(vorMitte).toBe(gs);
    const nachMitte = bucheFaelligeAbloeseRaten(gs, "season-2-matchday-2");
    expect(nachMitte.teams.find((t) => t.teamId === "H-1")!.cash).toBe(160);
    expect(nachMitte.teams.find((t) => t.teamId === "K-1")!.cash).toBe(240);
    expect(bucheFaelligeAbloeseRaten(nachMitte, "season-2-matchday-2")).toBe(nachMitte);
    expect(bucheFaelligeAbloeseRaten(nachMitte, "season-2-matchday-3")).toBe(nachMitte);
    const b = ratenBelegung(nachMitte, "H-1");
    expect(b).toMatchObject({ offenDieseSaison: 0, gebuchtDieseSaison: 10, offenGesamt: 20 });
    const stand = berechneVorstandBudgetStand(nachMitte, "H-1");
    const standVorher = berechneVorstandBudgetStand(gs, "H-1");
    expect(stand.investition.ausgegeben).toBeCloseTo(standVorher.investition.ausgegeben, 5);
    const auszug = buildKontoauszuege(nachMitte).get("H-1")!;
    expect(auszug.zeilen.filter((z) => z.art === "abloese_rate").map((z) => z.betrag)).toEqual([-10]);
    expect(auszug.zeilen.filter((z) => z.art === "transfer_kauf").map((z) => z.betrag)).toEqual([-30]);
    const verk = buildKontoauszuege(nachMitte).get("K-1")!;
    expect(verk.zeilen.filter((z) => z.art === "abloese_rate").map((z) => z.betrag)).toEqual([10]);
  });

  it("Folgesaison: die Rate belegt dort den Topf und wird zur Mitte der Folgesaison gebucht", () => {
    const gs = bucheFaelligeAbloeseRaten(stateMitKauf(), "season-2-matchday-2");
    const s3 = { ...gs, season: { ...gs.season, id: "season-3" }, seasonState: { ...gs.seasonState, seasonId: "season-3" } } as GameState;
    expect(ratenBelegung(s3, "H-1")).toMatchObject({ offenDieseSaison: 10, gebuchtDieseSaison: 0 });
    const gebucht = bucheFaelligeAbloeseRaten(s3, "season-3-matchday-2");
    expect(gebucht.teams.find((t) => t.teamId === "H-1")!.cash).toBe(150);
    expect(ratenBelegung(gebucht, "H-1")).toMatchObject({ offenDieseSaison: 0, gebuchtDieseSaison: 10, offenGesamt: 10 });
  });
});
