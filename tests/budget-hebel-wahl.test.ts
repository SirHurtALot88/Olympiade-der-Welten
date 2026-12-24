// Altregel-Test: Notreserve (Stempel notReserve) ist hier bewusst aus; die neue Regel prüft tests/not-reserve-wirkung.test.ts.
process.env.OLY_NOT_RESERVE = "alt";
/**
 * BUDGET-HEBEL (13.12.): die Rechenfunktion des Budget-Gespraechs mit vier Hebeln. Stufen und Grenzen, Gegenangebot, harte Vorgaben
 * (keine Geldstrafe, kein Gehaltsdeckel, Pflichtkader nie gesperrt), Zweckbindung, KI-Wahl ueber dieselbe Funktion und der Rueckweg `alt`.
 * Fixture wie `budget-gespraech-23-11.test.ts`: Saison 1 oder 2, H-1 selbst (Vertrauen 7,4 -> 90 %), H-2 delegiert (2,4), K-1 KI.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { quoteFuerSchritt, ambitionPreisHoch } from "@/lib/finance/budget-hebel-tabellen";
import { baueHebelSpalten } from "@/lib/finance/budget-hebel-zeilen";
import { berechneVorstandBudgetStand, kaufRahmen, pruefeGebaeudeGegenStand, pruefeKaufGegenRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import {
  BUDGET_VORSCHLAG,
  beurteileBudgetWahl,
  fuehreKiBudgetGespraecheAus,
  kiBudgetWahl,
  lesBudgetVereinbarung,
  unterschreibeBudgetVereinbarung,
  waehleGegenangebot,
  wendeGegenangebotAn,
  type BudgetSchritt,
  type BudgetWahl,
} from "@/lib/finance/vorstand-budget-gespraech";
import { baueKopfKennzahlen } from "@/lib/foundation/kopf-kennzahlen";
import { baueGeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { budgetHebelAktivFuer } from "@/lib/resolve/budget-hebel";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team = (teamId: string, human: boolean, cash = 200): Team =>
  ({ teamId, shortCode: teamId, name: `Team ${teamId}`, budget: cash, cash, identityId: teamId, humanControlled: human, rosterLimit: 14, logoPath: null }) as Team;
const identity = (teamId: string, boardConfidence: number, extra: Partial<TeamIdentity> = {}): TeamIdentity =>
  ({ teamId, playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 11, ...extra }) as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 5, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0, potential: 0 }) as unknown as Player;

function fixture(opts: { hebel?: "neu" | "alt" | null; saison?: number; cash?: number; vertrauenH1?: number; extraH1?: Partial<TeamIdentity>; zielZusage?: "neu" | "alt" } = {}): GameState {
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
      // Das hoehere Ziel ohne Mehrgeld (24.12.) hat unten seine eigenen Faelle; die uebrigen pruefen die Stufen davor.
      vorstandZielZusage: { seasonId, wechsel: [{ ab: null, format: opts.zielZusage ?? "alt" }] },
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

const wahl = (p: Partial<BudgetWahl> = {}): BudgetWahl => ({ ...BUDGET_VORSCHLAG, ...p });
const topf = (gs: GameState, w: BudgetWahl, id = "H-1") => beurteileBudgetWahl(gs, id, w).stand.investition.gesamt;

const ENV = ["OLY_BUDGET_HEBEL", "NEXT_PUBLIC_OLY_BUDGET_HEBEL"] as const;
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

describe("Leiter und Stufen (reine Tabellen)", () => {
  it("hoechstens zwei Stufen vom Vorschlag, 70 bis 110 %, in Saison 1 nie unter 80 %", () => {
    expect(quoteFuerSchritt(0.9, 2, 3)).toBe(1.1);
    expect(quoteFuerSchritt(1, 2, 3)).toBeNull();
    expect(quoteFuerSchritt(1, 1, 3)).toBe(1.1);
    // Chris 13.12.: 110 % (Vorgriff auf die Ruecklage) erst ab Saison 3, in Saison 1 und 2 gesperrt.
    expect(quoteFuerSchritt(0.9, 2, 1)).toBeNull();
    expect(quoteFuerSchritt(0.9, 2, 2)).toBeNull();
    expect(quoteFuerSchritt(1, 1, 2)).toBeNull();
    expect(quoteFuerSchritt(0.9, 1, 2)).toBe(1);
    expect(quoteFuerSchritt(0.9, -2, 2)).toBe(0.7);
    expect(quoteFuerSchritt(0.9, -2, 1)).toBeNull();
    expect(quoteFuerSchritt(0.5, -1, 2)).toBeNull();
    expect(quoteFuerSchritt(0.5, 2, 2)).toBe(0.8);
  });

  it("Preis nach oben: 14 je Stufe, die Stufe auf 110 % kostet 16", () => {
    expect(ambitionPreisHoch(0.8, 2)).toBe(28);
    expect(ambitionPreisHoch(0.9, 2)).toBe(30);
    expect(ambitionPreisHoch(0.9, 1)).toBe(14);
    expect(ambitionPreisHoch(1, 1)).toBe(16);
  });
});

describe("Hebel 1 · Ambition", () => {
  it("110 % ist in Saison 2 gesperrt (Satz im UI), ab Saison 3 frei; Pruefung ueber dieselbe Funktion wie die Buchung", () => {
    const s2 = fixture({ saison: 2 });
    const u2 = beurteileBudgetWahl(s2, "H-1", wahl({ ambitionSchritt: 2, ambition: "hoch" }));
    expect(u2.urteil).toBe("ablehnung");
    expect(u2.sperre).toBeTruthy();
    expect(baueHebelSpalten(s2, "H-1", BUDGET_VORSCHLAG, 0.9, false).ambition.find((z) => z.schluessel === "2")?.gesperrt).toMatch(/ab Saison 3/);
    const s3 = fixture({ saison: 3, cash: 300 });
    expect(beurteileBudgetWahl(s3, "H-1", wahl({ ambitionSchritt: 2, ambition: "hoch" })).sperre).toBeFalsy();
    expect(baueHebelSpalten(s3, "H-1", BUDGET_VORSCHLAG, 0.9, false).ambition.find((z) => z.schluessel === "2")?.gesperrt).toBeNull();
  });

  it("die Quote folgt dem Schritt: Vorschlag 90 %, +1 = 100 %, +2 = 110 %, −1 = 80 %", () => {
    const gs = fixture({ saison: 3 });
    const q = (s: number) => beurteileBudgetWahl(gs, "H-1", wahl({ ambitionSchritt: s as never })).standAntrag?.wirksamerAnteil;
    expect(q(0)).toBe(0.9);
    expect(q(1)).toBe(1);
    expect(q(2)).toBe(1.1);
    expect(q(-1)).toBe(0.8);
    expect(q(-2)).toBe(0.7);
  });

  it("mehr Freigabe gibt mehr Topf, bei 110 % kommt der Vorgriff aus der Ruecklage und die Kasse bleibt ueber 5 %", () => {
    const gs = fixture({ saison: 3, cash: 300 });
    const ziel = beurteileBudgetWahl(gs, "H-1", wahl({ ambitionSchritt: 0 }));
    const eh = beurteileBudgetWahl(gs, "H-1", wahl({ ambitionSchritt: 1, ambition: "hoch" }));
    const angriff = beurteileBudgetWahl(gs, "H-1", wahl({ ambitionSchritt: 2, ambition: "hoch" }));
    const s = (u: { standAntrag: unknown }) => u.standAntrag as ReturnType<typeof berechneVorstandBudgetStand>;
    expect(s(eh).investition.gesamt).toBeGreaterThan(ziel.stand.investition.gesamt);
    expect(s(angriff).investition.gesamt).toBeGreaterThan(s(eh).investition.gesamt);
    expect(s(angriff).hebel?.vorgriff).toBeGreaterThan(0);
    // Boden: frei nie ueber Kasse minus 5 %.
    expect(s(angriff).investition.frei).toBeLessThanOrEqual(300 * 0.95 + 1e-6);
    // Der Gehaltstopf bleibt bei 110 % auf 100 % der Basis.
    expect(s(angriff).gehalt.quote).toBe(1);
  });

  it("Preise und Zusagen: Angriff kostet 30 (Vorschlag 90 %), Ehrgeizig 14; Bescheiden und Sicherheitskurs bringen Gewicht", () => {
    const gs = fixture({ saison: 3 });
    const eh = beurteileBudgetWahl(gs, "H-1", wahl({ ambitionSchritt: 1, ambition: "hoch" }));
    expect(eh.preis).toBe(14);
    const an = beurteileBudgetWahl(gs, "H-1", wahl({ ambitionSchritt: 2, ambition: "hoch" }));
    expect(an.preis).toBe(30);
    const si = beurteileBudgetWahl(gs, "H-1", wahl({ ambitionSchritt: -2, ambition: "tief" }));
    expect(si.preis).toBe(15);
    // EIN ZIEL (24.12.): das leichtere Ziel ersetzt das alte, ohne Zusatzwette. Ohne die Regel kommt es wie früher dazu.
    expect(si.folge).toMatchObject({ ok: 0, nein: 0 });
    const alt = { ...gs, seasonState: { ...gs.seasonState, vorstandEinZiel: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "alt" as const }] } } };
    expect(beurteileBudgetWahl(alt, "H-1", wahl({ ambitionSchritt: -2, ambition: "tief" })).folge).toMatchObject({ ok: 0.2, nein: -0.3 });
  });

  it("eine Stufe, die es nicht gibt, ist eine Sperre mit Satz, kein Absturz (Vorschlag 100 %, Angriff)", () => {
    const gs = fixture({ saison: 2, vertrauenH1: 8 });
    const u = beurteileBudgetWahl(gs, "H-1", wahl({ ambitionSchritt: 2, ambition: "hoch" }));
    expect(u.sperre).toMatch(/Stufe/);
    expect(u.urteil).toBe("ablehnung");
  });

  it("Saison 1: nie unter 80 %", () => {
    const gs = fixture({ saison: 1 });
    const u = beurteileBudgetWahl(gs, "H-1", wahl({ ambitionSchritt: -2, ambition: "tief" }));
    expect(u.urteil).toBe("ablehnung");
    expect(u.sperre).toMatch(/80/);
  });
});

describe("Hebel 2 · Ruecklage", () => {
  it("fuenf Stufen: eisern > vorsichtig > normal > locker > mutig im Topf", () => {
    const gs = fixture({ saison: 3, cash: 300 });
    const t = (r: BudgetWahl["ruecklage"]) => beurteileBudgetWahl(gs, "H-1", wahl({ ruecklage: r })).standAntrag!.investition.gesamt;
    expect(t("eisern")).toBeLessThan(t("vorsichtig"));
    expect(t("vorsichtig")).toBeLessThan(t("normal"));
    expect(t("normal")).toBeLessThan(t("locker"));
    expect(t("locker")).toBeLessThan(t("mutig"));
  });

  it("Locker kostet 0,25 Vertrauen sofort, Mutig 0,50, Eisern bringt 0,30, Vorsichtig 0,20", () => {
    const gs = fixture({ saison: 2 });
    const sofort = (r: BudgetWahl["ruecklage"]) => beurteileBudgetWahl(gs, "H-1", wahl({ ruecklage: r })).folge.sofort;
    expect(sofort("locker")).toBe(-0.25);
    expect(sofort("mutig")).toBe(-0.5);
    expect(sofort("eisern")).toBe(0.3);
    expect(sofort("vorsichtig")).toBe(0.2);
    expect(sofort("normal")).toBe(0);
  });

  it("Normal ist die Regel von heute: derselbe Topf wie der Vorschlag", () => {
    const gs = fixture({ saison: 2 });
    expect(topf(gs, wahl({ ruecklage: "normal" }))).toBeCloseTo(beurteileBudgetWahl(gs, "H-1", BUDGET_VORSCHLAG).standVorschlag.investition.gesamt, 5);
  });
});

describe("Hebel 3 · Gehaltsrahmen", () => {
  it("Stars holen +10 %, Grosszuegig +5 %, Sparkurs −10 % (nie unter 75 %), Vorschlag/Diszipliniert unveraendert", () => {
    const gs = fixture({ saison: 2 });
    const g = (r: BudgetWahl["gehaltsrahmen"]) => beurteileBudgetWahl(gs, "H-1", wahl({ gehaltsrahmen: r })).standAntrag!.gehalt.gesamt;
    const basis = g("vorschlag");
    expect(g("stars")).toBeCloseTo(basis * 1.1, 1);
    expect(g("grosszuegig")).toBeCloseTo(basis * 1.05, 1);
    expect(g("diszipliniert")).toBeCloseTo(basis, 5);
    expect(g("sparkurs")).toBeLessThan(basis);
    expect(g("sparkurs")).toBeGreaterThanOrEqual(basis * 0.75 - 0.05);
  });

  it("Preise: Stars holen 12 beim Kaufmann, mit Charakterfaktor; Diszipliniert und Sparkurs bringen Gewicht; kein Geld wird abgezogen", () => {
    const gs = fixture({ saison: 2 });
    const stars = beurteileBudgetWahl(gs, "H-1", wahl({ gehaltsrahmen: "stars" }));
    expect(stars.preis).toBe(12);
    const disz = beurteileBudgetWahl(gs, "H-1", wahl({ gehaltsrahmen: "diszipliniert" }));
    expect(disz.gewicht).toBeGreaterThan(disz.basis);
    expect(disz.bitten).toHaveLength(0);
    // Hebel 3 ist eine Zusage des Managers, kein harter Deckel: ohne sie gilt der Rahmen des Vorstands wie bisher.
    expect(beurteileBudgetWahl(gs, "H-1", BUDGET_VORSCHLAG).stand.gehalt.gesamt).toBeCloseTo(beurteileBudgetWahl(gs, "H-1", wahl({ gehaltsrahmen: "vorschlag" })).stand.gehalt.gesamt, 5);
  });

  it("Diszipliniert sperrt das Umschichten ins Gehalt (Richtung Transfer bleibt erlaubt)", () => {
    const gs = fixture({ saison: 2 });
    expect(beurteileBudgetWahl(gs, "H-1", wahl({ gehaltsrahmen: "diszipliniert", umschichtung: 2 })).urteil).toBe("ablehnung");
    expect(beurteileBudgetWahl(gs, "H-1", wahl({ gehaltsrahmen: "diszipliniert", umschichtung: -1 })).urteil).toBe("zustimmung");
  });

  it("Stars holen: verfehlter Rang kostet zusaetzlich 0,20 Vertrauen (nur Vertrauen, nie Geld)", () => {
    const gs = fixture({ saison: 2 });
    const u = beurteileBudgetWahl(gs, "H-1", wahl({ gehaltsrahmen: "stars" }));
    const nullU = beurteileBudgetWahl(gs, "H-1", BUDGET_VORSCHLAG);
    expect(u.folge.nein).toBeCloseTo(nullU.folge.nein - 0.2, 5);
  });
});

describe("Hebel 4 · Investitionen (Zweckbindung)", () => {
  it("der gebundene Anteil ist fuer Abloesen nicht frei, Gebaeude und Arena duerfen ihn ausgeben", () => {
    let gs = fixture({ saison: 2, cash: 300 });
    const r = unterschreibeBudgetVereinbarung(gs, "H-1", wahl({ investition: 0.1 }), "user_local");
    expect(r.ok).toBe(true);
    gs = r.gameState;
    const st = berechneVorstandBudgetStand(gs, "H-1");
    expect(st.hebel!.gebunden).toBeGreaterThan(0);
    expect(st.hebel!.gebunden).toBeCloseTo(st.investition.gesamt * 0.1, 0);
    expect(st.investition.freiAbloese).toBeCloseTo(st.investition.frei - st.hebel!.gebunden, 1);
    const rahmen = kaufRahmen(gs, "H-1");
    expect(rahmen.abloeseFrei).toBeCloseTo(st.investition.frei - st.hebel!.gebunden, 1);
    // Ablösen ueber dem freien Rest (aber unter `frei`) sind gesperrt, sobald der Pflichtkader steht.
    const kaderVoll = Array.from({ length: 12 }, (_, i) => ({ teamId: "H-1", playerId: `frei-${i}`, salary: 1 }) as unknown as RosterEntry);
    gs = { ...gs, rosters: kaderVoll };
    const rahmen2 = kaufRahmen(gs, "H-1");
    const st2 = rahmen2.stand;
    const zuViel = Math.min(st2.investition.frei, rahmen2.abloeseFrei + st2.hebel!.gebunden * 0.5);
    if (zuViel > rahmen2.abloeseFrei + 0.01) {
      expect(pruefeKaufGegenRahmen(rahmen2, "H-1", { fee: zuViel, salary: 0, rosterBefore: 12 }).ok).toBe(false);
    }
    // Ein Gebaeude im Wert des gebundenen Teils geht durch (Gebaeude lesen `frei`, nicht `freiAbloese`).
    expect(pruefeGebaeudeGegenStand(st2, "H-1", Math.min(st2.hebel!.gebunden, st2.investition.frei)).ok).toBe(true);
  });

  it("Kopfzeile und Markt zeigen dieselbe Zahl für Ablösen (22.12.: „Transfer 12,4“ oben, „73,0 frei“ darunter)", () => {
    const gs = unterschreibeBudgetVereinbarung(fixture({ saison: 2, cash: 300 }), "H-1", wahl({ investition: 0.15 }), "user_local").gameState;
    const st = berechneVorstandBudgetStand(gs, "H-1");
    const kopf = baueKopfKennzahlen({ gameState: gs, teamId: "H-1", ovrVon: () => null, mwVon: () => null });
    const markt = baueGeldFreigabe(gs, "H-1").daten;
    expect(markt.transfer.frei).toBeCloseTo(kopf.transferFrei!, 1);
    expect(markt.transferNurBau).toBeGreaterThan(0);
    expect(markt.transfer.frei + markt.transferNurBau).toBeCloseTo(st.investition.frei, 1);
    expect(kopf.transferNurBau).toBe(markt.transferNurBau);
  });

  it("nicht ausgegebenes gebundenes Geld bleibt in der Kasse: nichts wird abgezogen, nur das Ziel „investiert“ kommt dazu", () => {
    const gs = unterschreibeBudgetVereinbarung(fixture({ saison: 2, cash: 300 }), "H-1", wahl({ investition: 0.15 }), "user_local").gameState;
    expect(gs.teams.find((t) => t.teamId === "H-1")!.cash).toBe(300);
    expect(gs.seasonState.vorstandBudget!["H-1"]!.investitionAnteil).toBe(0.15);
    expect(gs.seasonState.vorstandBudget!["H-1"]!.investitionBetrag).toBeGreaterThan(0);
  });

  it("Gewicht: 15 % bringt mehr als 5 %; der Pflichtkader bleibt nie gesperrt", () => {
    const gs = fixture({ saison: 2, cash: 300 });
    const u15 = beurteileBudgetWahl(gs, "H-1", wahl({ investition: 0.15 }));
    const u5 = beurteileBudgetWahl(gs, "H-1", wahl({ investition: 0.05 }));
    expect(u15.gewicht).toBeGreaterThan(u5.gewicht);
    const rahmen = kaufRahmen(unterschreibeBudgetVereinbarung(gs, "H-1", wahl({ investition: 0.15 }), "user_local").gameState, "H-1");
    expect(pruefeKaufGegenRahmen(rahmen, "H-1", { fee: 9999, salary: 9999, rosterBefore: 3 }).ok).toBe(true);
  });
});

describe("Urteil, Gegenangebot, Sonderantrag", () => {
  it("der Vorschlag ist eine Zusage ohne Preis; eine teure Bitte mit Zusagen in anderen Spalten wird ausgeglichen", () => {
    const gs = fixture({ saison: 3 });
    expect(beurteileBudgetWahl(gs, "H-1", BUDGET_VORSCHLAG).urteil).toBe("zustimmung");
    const teuer = beurteileBudgetWahl(gs, "H-1", wahl({ ambitionSchritt: 2, ambition: "hoch" }));
    expect(teuer.preis).toBe(30);
    const ausgeglichen = beurteileBudgetWahl(gs, "H-1", wahl({ ambitionSchritt: 2, ambition: "hoch", ruecklage: "eisern", gehaltsrahmen: "sparkurs", investition: 0.15 }));
    expect(ausgeglichen.gewicht).toBeGreaterThan(teuer.gewicht);
  });

  it("Gegenangebot: der kleinste einzelne Schritt, der reicht; die Ambition fasst der Vorstand nie an; annehmen = Zusage", () => {
    const gs = fixture({ saison: 2, vertrauenH1: 5 });
    const w = wahl({ ambitionSchritt: 1, ambition: "hoch" });
    const u = beurteileBudgetWahl(gs, "H-1", w);
    expect(u.urteil).toBe("gegenangebot");
    expect(u.luecke).toBeCloseTo(4, 5);
    expect(u.gegenangebot).toHaveLength(1);
    // Kleinster Schritt, der reicht: der Gehaltsrahmen „diszipliniert“ (4) vor Eisern (5) und 10 % Ausbau (5).
    expect(u.gegenangebot[0]!.hebel).toBe("gehaltsrahmen");
    expect(u.gegenangebot[0]!.punkte).toBe(4);
    expect(u.gegenangebot.every((k) => k.patch.ambitionSchritt === undefined && k.patch.ambition === undefined)).toBe(true);
    expect(beurteileBudgetWahl(gs, "H-1", wendeGegenangebotAn(w, u.gegenangebot)).urteil).toBe("zustimmung");
    // Der Antrag wird gezeigt (orange), der gueltige Stand bleibt der Vorschlag.
    expect(u.standAntrag!.wirksamerAnteil).toBe(1);
    expect(u.stand.wirksamerAnteil).toBe(0.9);
  });

  it("Gegenangebot, wenn kein Einzelschritt reicht: die groessten Schritte je Hebel zusammen, sonst Ablehnung", () => {
    const k = (hebel: BudgetSchritt["hebel"], punkte: number): BudgetSchritt => ({ hebel, text: hebel, punkte, patch: {} });
    const kandidaten = [k("ruecklage", 3), k("ruecklage", 5), k("gehaltsrahmen", 4), k("investition", 3), k("investition", 7), k("extra", 3)];
    expect(waehleGegenangebot(kandidaten, 7).map((x) => x.punkte)).toEqual([7]);
    expect(waehleGegenangebot(kandidaten, 8).map((x) => x.punkte)).toEqual([7, 5]);
    expect(waehleGegenangebot(kandidaten, 15).map((x) => x.punkte)).toEqual([7, 5, 4]);
    expect(waehleGegenangebot(kandidaten, 25)).toEqual([]);
  });

  it("Sonderantrag „Alles auf eine Karte“: Preis 20, ab Vertrauen 4, ersetzt Hebel 1 und 2, Hebel 3 und 4 bleiben stellbar", () => {
    const gs = fixture({ saison: 2 });
    const u = beurteileBudgetWahl(gs, "H-1", wahl({ ambition: "alles", ruecklage: "eisern", gehaltsrahmen: "sparkurs", investition: 0.15 }));
    expect(u.bitten.find((b) => b.text.includes("Alles"))?.punkte).toBe(20);
    expect(u.zusagen.some((z) => /Rücklage/.test(z.text))).toBe(false);
    expect(u.zusagen.some((z) => /Sparkurs/.test(z.text))).toBe(true);
    expect(beurteileBudgetWahl(gs, "H-2", wahl({ ambition: "alles" })).urteil).toBe("ablehnung");
    expect(u.folge.ok).toBe(0.75);
    expect(u.folge.nein).toBe(-1);
  });
});

describe("Stempel, KI, Rueckweg alt", () => {
  it("ohne Stempel gilt im neuen Spiel „neu“; ein Stempel „alt“ gibt die drei Karten wie heute", () => {
    expect(budgetHebelAktivFuer(fixture({ hebel: null }))).toBe(true);
    expect(budgetHebelAktivFuer(fixture({ hebel: "alt" }))).toBe(false);
    const alt = beurteileBudgetWahl(fixture({ hebel: "alt" }), "H-1", wahl({ ruecklage: "eisern", gehaltsrahmen: "stars", investition: 0.15 }));
    expect(alt.hebel).toBe(false);
    // Die neuen Felder werden im alten Weg ignoriert: gleiche Zahlen wie der Vorschlag.
    const vor = beurteileBudgetWahl(fixture({ hebel: "alt" }), "H-1", BUDGET_VORSCHLAG);
    expect(alt.stand.investition.gesamt).toBeCloseTo(vor.stand.investition.gesamt, 5);
    expect(alt.stand.gehalt.gesamt).toBeCloseTo(vor.stand.gehalt.gesamt, 5);
  });

  it("alt = heutiges Verhalten: Vorsichtig, Mutig, Ehrgeizig, Bescheiden rechnen wie die drei Karten, und neu trifft dieselben Zahlen", () => {
    const alt = fixture({ hebel: "alt", saison: 2 });
    const neu = fixture({ hebel: "neu", saison: 2 });
    for (const w of [wahl({ ruecklage: "vorsichtig" }), wahl({ ruecklage: "mutig" }), wahl({ ambition: "hoch" }), wahl({ ambition: "tief" })]) {
      const a = beurteileBudgetWahl(alt, "H-1", w);
      const n = beurteileBudgetWahl(neu, "H-1", w);
      expect(a.hebel).toBe(false);
      expect(n.hebel).toBe(true);
      expect(n.preis).toBeCloseTo(a.preis, 5);
      expect(n.gewicht).toBeCloseTo(a.gewicht, 5);
      expect(n.urteil).toBe(a.urteil);
      expect(n.stand.investition.gesamt).toBeCloseTo(a.stand.investition.gesamt, 1);
    }
  });

  it("Notbremse alt-sofort: die neuen Felder wirken auch in einer gestempelten Vereinbarung nicht mehr", () => {
    const gs = unterschreibeBudgetVereinbarung(fixture({ saison: 2, cash: 300 }), "H-1", wahl({ ambitionSchritt: 1, ambition: "hoch", gehaltsrahmen: "grosszuegig", investition: 0.1, ruecklage: "vorsichtig" }), "user_local").gameState;
    const mit = berechneVorstandBudgetStand(gs, "H-1");
    process.env.OLY_BUDGET_HEBEL = "alt-sofort";
    const ohne = berechneVorstandBudgetStand(gs, "H-1");
    expect(budgetHebelAktivFuer(gs)).toBe(false);
    expect(ohne.hebel?.gebunden).toBe(0);
    expect(ohne.hebel?.gehaltAufschlag).toBe(0);
    expect(ohne.investition.freiAbloese).toBeCloseTo(ohne.investition.frei, 5);
    expect(mit.hebel!.gebunden).toBeGreaterThan(0);
  });

  it("die KI waehlt ueber dieselbe Funktion: jede Wahl ist eine Zusage, alle drei Charaktere stempeln, je Team getrennt", () => {
    for (const [fin, amb, risiko] of [[9, 3, 2], [5, 5, 5], [3, 9, 9]] as const) {
      const gs0 = fixture({ saison: 2, cash: 300 });
      gs0.teamIdentities = gs0.teamIdentities.map((i) => (i.teamId === "K-1" ? ({ ...i, finances: fin, ambition: amb, riskTolerance: risiko, boardConfidence: 8 } as TeamIdentity) : i));
      const w = kiBudgetWahl(gs0, "K-1");
      expect(beurteileBudgetWahl(gs0, "K-1", w).urteil).toBe("zustimmung");
      const gs = fuehreKiBudgetGespraecheAus(gs0);
      expect(lesBudgetVereinbarung(gs, "K-1")?.gefuehrtVon).toBe("ki");
      // delegierter Mensch (H-2) fuehrt die KI ueber dieselbe Funktion; wer selbst verhandelt (H-1), bleibt offen.
      expect(lesBudgetVereinbarung(gs, "H-2")?.gefuehrtVon).toBe("ki");
      expect(lesBudgetVereinbarung(gs, "H-1")).toBeNull();
    }
  });

  it("der Stempel haelt die vier Hebel fest (Protokoll, gezeigt = gebucht)", () => {
    const gs = fixture({ saison: 2 });
    const w = wahl({ ambitionSchritt: 1, ambition: "hoch", ruecklage: "vorsichtig", gehaltsrahmen: "diszipliniert", investition: 0.05 });
    const u = beurteileBudgetWahl(gs, "H-1", w);
    const r = unterschreibeBudgetVereinbarung(gs, "H-1", u.urteil === "zustimmung" ? w : wendeGegenangebotAn(w, u.gegenangebot), "user_local");
    expect(r.ok).toBe(true);
    const st = lesBudgetVereinbarung(r.gameState, "H-1")!;
    expect(st.ambitionSchritt).toBe(1);
    expect(st.gehaltsrahmen).toBe("diszipliniert");
    expect(st.investition).toBe(0.05);
    expect(st.ruecklageStufe).toBe("vorsichtig");
    expect(st.transferTopf).toBe(berechneVorstandBudgetStand(r.gameState, "H-1").investition.gesamt);
  });
});

describe("Hoeheres Ziel ohne Mehrgeld (Regel VORSTAND_ZIEL_ZUSAGE, 24.12.)", () => {
  // Antreiber (Ambition 8, Finanzwert 6) mit Zielrang 6; der Kadereintrag sorgt dafuer, dass das gespeicherte Ziel zaehlt.
  const antreiber = (opts: Parameters<typeof fixture>[0] = {}, zielRang = 6): GameState => {
    const gs = fixture({ zielZusage: "neu", vertrauenH1: 9, extraH1: { ambition: 8 }, ...opts });
    return {
      ...gs,
      rosters: [{ teamId: "H-1", playerId: "frei-0" } as unknown as RosterEntry],
      seasonState: {
        ...gs.seasonState,
        teamSeasonObjectives: [{ seasonId: gs.season.id, teamId: "H-1", objectiveId: "expectation-rank", targetValue: zielRang, optional: false }] as never,
      },
    };
  };
  const hoch = (s: 1 | 2, p: Partial<BudgetWahl> = {}) => wahl({ ambitionSchritt: s, ambition: "hoch", ...p });
  const zeile = (gs: GameState, s: string) => baueHebelSpalten(gs, "H-1", BUDGET_VORSCHLAG, beurteileBudgetWahl(gs, "H-1", BUDGET_VORSCHLAG).quoteBasis, false).ambition.find((z) => z.schluessel === s)!;

  it("bei 100 % in Saison 1: gesperrt ohne die Regel, mit ihr eine reine Zusage ohne Preis und ohne mehr Geld", () => {
    expect(beurteileBudgetWahl(antreiber({ zielZusage: "alt" }), "H-1", hoch(1)).sperre).toBeTruthy();
    const gs = antreiber();
    expect(beurteileBudgetWahl(gs, "H-1", BUDGET_VORSCHLAG).quoteBasis).toBe(1);
    for (const [s, punkte, rang] of [[1, 8, 5], [2, 14, 4]] as const) {
      const u = beurteileBudgetWahl(gs, "H-1", hoch(s));
      expect(u.sperre).toBeFalsy();
      expect(u.urteil).toBe("zustimmung");
      expect(u.bitten).toEqual([]);
      expect(u.zusagen.map((z) => z.punkte)).toEqual([punkte]);
      expect(u.zielRang).toBe(rang);
      expect(u.folge).toMatchObject({ ok: 0, nein: 0 });
      expect(u.stand.wirksamerAnteil).toBe(1);
      expect(u.stand.investition.gesamt).toBe(u.standVorschlag.investition.gesamt);
      expect(zeile(gs, String(s))).toMatchObject({ gesperrt: null, gross: 100, zusage: punkte, bitte: 0 });
      expect(zeile(gs, String(s)).text).toContain("kein Geld extra");
    }
  });

  it("die Zusage wird gebucht (Ziel und Plaetze) und wiegt andere Bitten auf", () => {
    const gs = antreiber({ vertrauenH1: 9 });
    const ohne = beurteileBudgetWahl(gs, "H-1", wahl({ gehaltsrahmen: "stars" }));
    const mit = beurteileBudgetWahl(gs, "H-1", hoch(2, { gehaltsrahmen: "stars" }));
    expect(mit.gewicht).toBe(ohne.gewicht + 14);
    const r = unterschreibeBudgetVereinbarung(gs, "H-1", hoch(2), "user_local");
    expect(r.ok).toBe(true);
    expect(lesBudgetVereinbarung(r.gameState, "H-1")).toMatchObject({ ambition: "hoch", ambitionSchritt: 2, quote: 1 });
    expect(r.gameState.seasonState.vorstandGespraeche?.["H-1"]?.zusagen.find((z) => z.art === "zielhoch")).toMatchObject({ zielRang: 4, plaetze: 2 });
  });

  it("geht nur eine Geldstufe, kostet nur diese: 90 % in Saison 1, Angriff = 100 % und 2 Plaetze", () => {
    const gs = antreiber({ vertrauenH1: 7.4 });
    const u = beurteileBudgetWahl(gs, "H-1", hoch(2));
    expect(u.bitten.map((b) => b.punkte)).toEqual([14]);
    expect(u.zusagen.map((z) => z.punkte)).toEqual([14]);
    expect(u.standAntrag?.wirksamerAnteil).toBe(1);
    expect(zeile(gs, "2").text).toContain("Geld nur bis 100 %");
  });

  it("ab Saison 3 geht das Geld ueber 100 % wie bisher; ueber Rang 1 hinaus gibt es nichts", () => {
    const s3 = antreiber({ saison: 3, cash: 300 });
    expect(beurteileBudgetWahl(s3, "H-1", hoch(1)).bitten.map((b) => b.punkte)).toEqual([16]);
    expect(zeile(antreiber({}, 1), "1").gesperrt).toBe("er erwartet schon Rang 1");
    expect(zeile(antreiber({}, 2), "1").gesperrt).toBeNull();
    expect(zeile(antreiber({}, 2), "2").gesperrt).toBe("höher als Rang 1 geht nicht");
  });
});
