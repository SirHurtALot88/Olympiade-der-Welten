// Altregel-Test: Notreserve ist hier bewusst aus (wie budget-hebel-wahl.test.ts); die dynamische Quote prueft diese Datei.
process.env.OLY_NOT_RESERVE = "alt";
/**
 * KAUF HALTBAR im Vorstands-Stand (Stempel `kaufHaltbar`, 21.12., Chris-Korrektur): KEIN harter 110-%-Deckel, der Polster-Bonus der Quote bleibt (Feste Einnahmen 80, Quote 150 -> Gehalt bis 120).
 * Neu ist die Haltbarkeit: das Gehalt ueber den festen Einnahmen muss ueber die Vertragslaufzeit aus dem Polster gedeckt sein (`gehaltPolsterBedarf`), geprueft in `pruefeKaufGegenRahmen`.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", () => ({ erwarteterSponsorFuerPlanung: () => 80, erwarteterSponsorFuerKaufplanung: () => 100 }));

import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand, gehaltPolsterBedarf, pruefeKaufGegenRahmen, pruefeVerlaengerungGegenVorstandFreigabe, type KaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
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
const haltbar = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const eintrag = (punkte: number, boostMax = 150) => ({ "H-1": { seasonId: "season-2", punkte, ziel: punkte, boostMax, grund: Math.min(punkte, 110), boost: Math.max(0, punkte - 110), zeilen: [{ schluessel: "polster", punkte: 10, text: "Kassenpolster" }], kasse: 100, festeEinnahmen: 80 } });
const mitHaltbar = (gs: GameState, wert: unknown = haltbar): GameState => ({ ...gs, seasonState: { ...gs.seasonState, kaufHaltbar: wert } }) as unknown as GameState;
const stand = (gs: GameState) => berechneVorstandBudgetStand(gs, "H-1");

describe("Kauf haltbar: kein harter Deckel, Polster-Bonus bleibt", () => {
  it("mit Stempel bleibt die Quote 150 (Gehalt bis 120), die Gehaltsreserve steht wie ohne Stempel", () => {
    const alt = stand(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) }));
    const neu = stand(mitHaltbar(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) })));
    expect(neu.gehalt.gesamt).toBeCloseTo(120, 1);
    expect(neu.gehalt.gehaltReserve).toBe(alt.gehalt.gehaltReserve);
    expect(neu.herleitung.verfuegbar).toBe(alt.herleitung.verfuegbar);
  });
  it("der Stand nennt die festen Einnahmen nur mit Stempel", () => {
    expect(stand(mitHaltbar(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) }))).gehalt.haltbarFeste).toBeCloseTo(80, 1);
    expect(stand(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) })).gehalt.haltbarFeste).toBeUndefined();
    const alt = { seasonId: "season-2", wechsel: [{ ab: null, format: "alt" }], ursprung: "neu" };
    expect(stand(mitHaltbar(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) }), alt)).gehalt.haltbarFeste).toBeUndefined();
  });
});

describe("Kauf haltbar: Gehalt ueber den festen Einnahmen ueber die Laufzeit aus dem Polster", () => {
  const standMit = (ausgegeben: number) => ({ gehalt: { haltbarFeste: 80, ausgegeben } }) as never;
  it("bindet nur den Teil ueber den festen Einnahmen, ab dem zweiten Jahr", () => {
    expect(gehaltPolsterBedarf(standMit(70), 20, 3)).toBeCloseTo(20, 9);
    expect(gehaltPolsterBedarf(standMit(90), 5, 4)).toBeCloseTo(15, 9);
  });
  it("0 innerhalb der festen Einnahmen, bei Laufzeit 1, ohne Laufzeit und ohne Stempel", () => {
    expect(gehaltPolsterBedarf(standMit(50), 10, 5)).toBe(0);
    expect(gehaltPolsterBedarf(standMit(90), 10, 1)).toBe(0);
    expect(gehaltPolsterBedarf(standMit(90), 10, null)).toBe(0);
    expect(gehaltPolsterBedarf({ gehalt: { ausgegeben: 90 } } as never, 10, 4)).toBe(0);
  });
  it("die Sperre im Kaufweg: Abloese passt, Abloese plus Polster-Bedarf nicht", () => {
    const rahmen = { gedeckelt: true, pflichtKader: 8, abloeseFrei: 30, gehaltFrei: 100, grenzeFuer: () => ({ fee: 30, salary: 100 }), stand: standMit(70) } as unknown as KaufRahmen;
    const eingabe = { fee: 15, salary: 20, rosterBefore: 12 };
    expect(pruefeKaufGegenRahmen(rahmen, "H-1", { ...eingabe, laufzeit: 1 }).ok).toBe(true);
    const zuLang = pruefeKaufGegenRahmen(rahmen, "H-1", { ...eingabe, laufzeit: 3 });
    expect(zuLang.ok).toBe(false);
    expect(zuLang.reason).toBe("vorstand_gehaltsbudget_nicht_freigegeben");
    expect(pruefeKaufGegenRahmen(rahmen, "H-1", { fee: 10, salary: 20, rosterBefore: 12, laufzeit: 3 }).ok).toBe(true);
  });
  it("der Pflichtkader bleibt ungesperrt", () => {
    const rahmen = { gedeckelt: true, pflichtKader: 8, abloeseFrei: 0, gehaltFrei: 0, grenzeFuer: () => ({ fee: 0, salary: 0 }), stand: standMit(70) } as unknown as KaufRahmen;
    expect(pruefeKaufGegenRahmen(rahmen, "H-1", { fee: 50, salary: 20, rosterBefore: 7, laufzeit: 5 }).ok).toBe(true);
  });
});

describe("Kauf haltbar: auch die Verlaengerung rechnet ueber die Laufzeit (nicht nur der Kauf)", () => {
  const mitKader = (gs: GameState, n: number, gehalt: number): GameState =>
    ({
      ...gs,
      rosters: Array.from({ length: n }, (_, i) => ({ id: `r-${i}`, teamId: "H-1", playerId: `frei-${i}`, salary: gehalt, contractLength: 2 })),
    }) as unknown as GameState;
  const basis = () => mitKader(mitHaltbar(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150), cash: 40 })), 12, 8);

  it("Gehalt ueber den festen Einnahmen (80): Erhoehung kostet Polster ueber die Laufzeit, zu viel wird gesperrt", () => {
    const gs = basis();
    const s = stand(gs);
    const polster = s.investition.freiAbloese ?? s.investition.frei;
    expect(s.gehalt.ausgegeben).toBeGreaterThan(80);
    const erhoehung = s.gehalt.frei * 0.9;
    expect(erhoehung * 3).toBeGreaterThan(polster);
    const kurz = pruefeVerlaengerungGegenVorstandFreigabe(gs, "H-1", { altesGehalt: 8, neuesGehalt: 8 + erhoehung, laufzeit: 1 });
    const lang = pruefeVerlaengerungGegenVorstandFreigabe(gs, "H-1", { altesGehalt: 8, neuesGehalt: 8 + erhoehung, laufzeit: 4 });
    expect(kurz.ok).toBe(true);
    expect(lang.ok).toBe(false);
    expect(lang.reason).toBe("vorstand_gehaltsbudget_nicht_freigegeben");
  });
  it("kleine Erhoehung, die das Polster ueber die Laufzeit deckt, geht durch", () => {
    const gs = mitKader(mitHaltbar(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150), cash: 200 })), 12, 8);
    const s = stand(gs);
    const polster = s.investition.freiAbloese ?? s.investition.frei;
    const erhoehung = Math.min(s.gehalt.frei * 0.5, polster / 6);
    expect(erhoehung).toBeGreaterThan(0);
    expect(pruefeVerlaengerungGegenVorstandFreigabe(gs, "H-1", { altesGehalt: 8, neuesGehalt: 8 + erhoehung, laufzeit: 4 }).ok).toBe(true);
  });
  it("ohne Stempel, ohne Laufzeit oder bis zum Pflichtkader wie bisher", () => {
    const gs = basis();
    const s = stand(gs);
    const polster = s.investition.freiAbloese ?? s.investition.frei;
    const erhoehung = s.gehalt.frei * 0.9;
    const e = { altesGehalt: 8, neuesGehalt: 8 + erhoehung };
    expect(pruefeVerlaengerungGegenVorstandFreigabe(gs, "H-1", e).ok).toBe(true);
    const ohne = mitKader(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) }), 12, 8);
    expect(pruefeVerlaengerungGegenVorstandFreigabe(ohne, "H-1", { ...e, laufzeit: 4 }).ok).toBe(true);
    const klein = mitKader(mitHaltbar(fixture({ saison: 2, stempel: stempelMit, quote: eintrag(150) })), 8, 12);
    expect(pruefeVerlaengerungGegenVorstandFreigabe(klein, "H-1", { ...e, laufzeit: 4 }).ok).toBe(true);
  });
});
