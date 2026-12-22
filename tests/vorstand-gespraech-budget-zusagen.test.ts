// Altregel-Test: Notreserve (Stempel notReserve) ist hier bewusst aus; die neue Regel prüft tests/not-reserve-wirkung.test.ts.
process.env.OLY_NOT_RESERVE = "alt";
/**
 * VORSTAND_GESPRAECH_REGEL „neu" (13.12.): die Gegenleistungen „Freigabe eine Stufe tiefer“ und „Rücklage voll halten“ im Office-Gespräch.
 * Wirkung auf dieselben Budgetfelder wie im Budget-Gespräch (Hebel-Regel an und aus), Sperren gegen Bitten, Neuverhandeln im Budget-Gespräch.
 * Fixture wie `budget-hebel-wahl.test.ts`: Saison 3, H-1 selbst (Vertrauen 7,4 -> 90 %, Kaufmann), K-1 KI.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand, lesVorstandZustand } from "@/lib/finance/vorstand-budgetfreigabe";
import { BUDGET_VORSCHLAG, beurteileBudgetWahl, unterschreibeBudgetVereinbarung, type BudgetWahl } from "@/lib/finance/vorstand-budget-gespraech";
import {
  BUDGET_ZUSAGE_WERT,
  beurteileGespraech,
  bindeZusagen,
  stelleGespraechAntrag,
  zusagenFuer,
  ZUSAGE_TEXT_NEU,
  ZUSAGE_WERT,
  type GespraechCharakter,
} from "@/lib/finance/vorstand-gespraech";
import { gegenleistungInfo, GEGENLEISTUNGEN_REIHE } from "@/lib/finance/vorstand-gespraech-bezug";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { budgetHebelAktivFuer } from "@/lib/resolve/budget-hebel";
import { stempleVorstandGespraechRegel, vorstandGespraechNeuFuer } from "@/lib/resolve/vorstand-gespraech-regel";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team = (teamId: string, human: boolean): Team =>
  ({ teamId, shortCode: teamId, name: `Team ${teamId}`, budget: 200, cash: 200, identityId: teamId, humanControlled: human, rosterLimit: 14, logoPath: null }) as Team;
const identity = (teamId: string, extra: Partial<TeamIdentity> = {}): TeamIdentity =>
  ({ teamId, playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence: 7.4, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 11, ...extra }) as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 5, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0, potential: 0 }) as unknown as Player;

function fixture(opts: { hebel: "neu" | "alt"; saison?: number; finances?: number; ambition?: number } = { hebel: "neu" }): GameState {
  const saison = opts.saison ?? 3;
  const seasonId = `season-${saison}`;
  const gs = {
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
      budgetHebel: { seasonId, wechsel: [{ ab: null, format: opts.hebel }] },
      boardConfidence: { "H-1": { teamId: "H-1", value: 7.4, pressure: 3, warnings: [] }, "K-1": { teamId: "K-1", value: 9, pressure: 2, warnings: [] } },
      teamControlSettings: {
        "H-1": { teamId: "H-1", controlMode: "manual", ownerId: "user_local", displayLabel: "Chris" },
        "K-1": { teamId: "K-1", controlMode: "ai", ownerId: "ai" },
      },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team("H-1", true), team("K-1", false)],
    teamIdentities: [identity("H-1", { finances: opts.finances ?? 6, ambition: opts.ambition ?? 6 }), identity("K-1", { boardConfidence: 9 })],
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
  return stempleVorstandGespraechRegel(gs);
}

const ENV = ["OLY_VORSTAND_GESPRAECH", "NEXT_PUBLIC_OLY_VORSTAND_GESPRAECH", "OLY_BUDGET_HEBEL", "NEXT_PUBLIC_OLY_BUDGET_HEBEL"] as const;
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

const anteil = (gs: GameState) => berechneVorstandBudgetStand(gs, "H-1").wirksamerAnteil;
const ruecklage = (gs: GameState) => berechneVorstandBudgetStand(gs, "H-1").herleitung.ruecklageZiel;
const protokolliert = (gs: GameState) => lesVorstandZustand(gs, "H-1").protokoll.length;

describe("Liste und Punktwerte", () => {
  it("Regel neu listet beide, Regel alt nicht", () => {
    const gs = fixture();
    expect(vorstandGespraechNeuFuer(gs)).toBe(true);
    expect(zusagenFuer(gs)).toEqual(expect.arrayContaining(["stufeTiefer", "ruecklageVoll"]));
    expect(GEGENLEISTUNGEN_REIHE).toEqual(expect.arrayContaining(["stufeTiefer", "ruecklageVoll"]));
    process.env.OLY_VORSTAND_GESPRAECH = "alt";
    const alt = fixture();
    expect(vorstandGespraechNeuFuer(alt)).toBe(false);
    expect(zusagenFuer(alt)).toEqual(["zielhoch", "deckel", "vertrauen", "binden"]);
  });

  it("Wert je Charakter ist der des Budget-Gespraechs (eine Wahrheit)", () => {
    for (const c of ["antreiber", "kaufmann", "kassenwart"] as GespraechCharakter[]) {
      expect(ZUSAGE_WERT.stufeTiefer[c]).toBe(BUDGET_ZUSAGE_WERT.stufeTiefer[c]);
      expect(ZUSAGE_WERT.ruecklageVoll[c]).toBe(BUDGET_ZUSAGE_WERT.ruecklageVoll[c]);
    }
    expect(ZUSAGE_WERT.ruecklageVoll).toEqual({ antreiber: 1, kaufmann: 3, kassenwart: 5 });
    expect(ZUSAGE_WERT.stufeTiefer).toEqual({ antreiber: 4, kaufmann: 4, kassenwart: 4 });
  });

  it("Bezug zeigt beide mit Titel, Punkten und ohne Sperre", () => {
    const gs = fixture();
    const e = beurteileGespraech(gs, "H-1", { bitte: "sonder", betrag: 1, zusagen: [] });
    const t = gegenleistungInfo(gs, "H-1", "kaufmann", "stufeTiefer", e);
    const r = gegenleistungInfo(gs, "H-1", "kaufmann", "ruecklageVoll", e);
    expect(t.titel).toBe("Freigabe eine Stufe tiefer");
    expect(t.punkte).toBe(4);
    expect(t.neu).toBe(true);
    expect(t.kurz).toMatch(/90 → 80 %/);
    expect(r.titel).toBe("Rücklage voll halten");
    expect(r.punkte).toBe(3);
    expect(ZUSAGE_TEXT_NEU.ruecklageVoll.kurz).toMatch(/kein Anzapfen/);
  });
});

describe.each([["Hebel-Regel an", "neu"], ["Hebel-Regel aus", "alt"]] as const)("Wirkung beim Binden, %s", (_n, hebel) => {
  it("Stufe tiefer senkt die Freigabe um eine Stufe, Rücklage unverändert", () => {
    const gs = fixture({ hebel });
    expect(budgetHebelAktivFuer(gs)).toBe(hebel === "neu");
    const vorher = anteil(gs);
    const next = bindeZusagen(gs, "H-1", ["stufeTiefer"]);
    expect(vorher).toBeCloseTo(0.9, 5);
    expect(anteil(next)).toBeCloseTo(0.8, 5);
    const z = lesVorstandZustand(next, "H-1");
    if (hebel === "neu") expect(z.quoteSchritte).toBe(-1);
    else expect(z.stufenSenkung).toBe(1);
    expect(lesVorstandGespraech(next, "H-1").zusagen.map((x) => x.art)).toContain("stufeTiefer");
    expect(protokolliert(next)).toBe(protokolliert(gs) + 1);
    // zweimal binden zaehlt nicht doppelt
    expect(anteil(bindeZusagen(next, "H-1", ["stufeTiefer"]))).toBeCloseTo(0.8, 5);
  });

  it("Rücklage voll setzt die Rücklage-Stufe bzw. das Feld und hält die volle Rücklage", () => {
    const gs = fixture({ hebel, saison: 2 });
    const next = bindeZusagen(gs, "H-1", ["ruecklageVoll"]);
    const z = lesVorstandZustand(next, "H-1");
    if (hebel === "neu") expect(z.ruecklageStufe).toBe("vorsichtig");
    else expect(z.ruecklageVoll).toBe(true);
    expect(ruecklage(next)).toBeGreaterThan(ruecklage(gs) - 1e-9);
    expect(berechneVorstandBudgetStand(next, "H-1").ruecklageAnzapfen.bereitsAngezapft).toBe(0);
    expect(protokolliert(next)).toBe(protokolliert(gs) + 1);
  });

  it("ohne die Zusagen bleibt der Zustand gleich (alt bit-gleich)", () => {
    const gs = fixture({ hebel });
    expect(bindeZusagen(gs, "H-1", ["vertrauen"]).seasonState.vorstandBudget).toEqual(gs.seasonState.vorstandBudget);
  });
});

describe("Sperren gegen Bitten", () => {
  it("Stufe tiefer widerspricht den Bitten stufe und alles; Rücklage voll anzapf und alles", () => {
    const gs = fixture();
    const sp = (bitte: "stufe" | "alles" | "anzapf" | "sonder", art: "stufeTiefer" | "ruecklageVoll") =>
      beurteileGespraech(gs, "H-1", { bitte, betrag: 1, zusagen: [] }).zusagenVerfuegbar[art];
    expect(sp("stufe", "stufeTiefer")).toMatch(/Widerspricht/);
    expect(sp("alles", "stufeTiefer")).toMatch(/Widerspricht/);
    expect(sp("sonder", "stufeTiefer")).toBeNull();
    expect(sp("anzapf", "ruecklageVoll")).toMatch(/Widerspricht/);
    expect(sp("alles", "ruecklageVoll")).toMatch(/Widerspricht/);
    expect(sp("sonder", "ruecklageVoll")).toBeNull();
  });

  it("Stufe tiefer ist gesperrt, wenn die Freigabe in dieser Saison angehoben wurde", () => {
    for (const hebel of ["neu", "alt"] as const) {
      const gs = fixture({ hebel });
      const z = lesVorstandZustand(gs, "H-1");
      const feld = hebel === "neu" ? { quoteSchritte: 1 } : { stufenAnhebung: 1 };
      const hoch = { ...gs, seasonState: { ...gs.seasonState, vorstandBudget: { ...(gs.seasonState.vorstandBudget ?? {}), "H-1": { ...z, ...feld } } } } as GameState;
      const e = beurteileGespraech(hoch, "H-1", { bitte: "sonder", betrag: 1, zusagen: [] });
      expect(e.zusagenVerfuegbar.stufeTiefer).toMatch(/angehoben/);
    }
  });

  it("gesperrt, wenn schon gesenkt, schon angezapft oder schon voll gehalten; Saison 1 nicht unter 80 %", () => {
    for (const hebel of ["neu", "alt"] as const) {
      const gs = fixture({ hebel });
      const mit = bindeZusagen(gs, "H-1", ["stufeTiefer", "ruecklageVoll"]);
      const e = beurteileGespraech(mit, "H-1", { bitte: "sonder", betrag: 1, zusagen: [] });
      expect(e.zusagenVerfuegbar.stufeTiefer).toBe("Schon zugesagt.");
      // Zustand direkt: gesenkt/voll ohne Zusage im Gespraech
      const roh = { ...mit, seasonState: { ...mit.seasonState, vorstandGespraeche: {} } } as GameState;
      const e2 = beurteileGespraech(roh, "H-1", { bitte: "sonder", betrag: 1, zusagen: [] });
      expect(e2.zusagenVerfuegbar.stufeTiefer).toMatch(/schon gesenkt|Untergrenze/);
      expect(e2.zusagenVerfuegbar.ruecklageVoll).toMatch(/schon voll/);
      const angezapft = {
        ...gs,
        seasonState: { ...gs.seasonState, vorstandBudget: { "H-1": { ...lesVorstandZustand(gs, "H-1"), ruecklageAngezapft: 2 } } },
      } as GameState;
      expect(beurteileGespraech(angezapft, "H-1", { bitte: "sonder", betrag: 1, zusagen: [] }).zusagenVerfuegbar.ruecklageVoll).toMatch(/angezapft/);
    }
    // Saison 1: Vertrauen so, dass die Freigabe 80 % ist
    const s1 = fixture({ hebel: "neu", saison: 1 });
    const q = berechneVorstandBudgetStand(s1, "H-1").anteil;
    if (q <= 0.8 + 1e-9) {
      expect(beurteileGespraech(s1, "H-1", { bitte: "sonder", betrag: 1, zusagen: [] }).zusagenVerfuegbar.stufeTiefer).toMatch(/mindestens 80 %/);
    }
  });

  it("gebundene Zusage sperrt die Gegenbitte mit klarem Text", () => {
    const gs = fixture();
    const mitR = bindeZusagen(gs, "H-1", ["ruecklageVoll"]);
    const anzapf = beurteileGespraech(mitR, "H-1", { bitte: "anzapf", betrag: 1, zusagen: [] });
    expect(anzapf.sperre).toMatch(/Rücklage voll zu halten/);
    expect(beurteileGespraech(mitR, "H-1", { bitte: "alles", zusagen: [] }).sperre).toMatch(/Rücklage voll zu halten/);
    const mitS = bindeZusagen(gs, "H-1", ["stufeTiefer"]);
    expect(beurteileGespraech(mitS, "H-1", { bitte: "stufe", zusagen: [] }).sperre).toMatch(/eine Stufe tiefer/);
    expect(beurteileGespraech(mitS, "H-1", { bitte: "alles", zusagen: [] }).sperre).toMatch(/eine Stufe tiefer/);
  });
});

describe("Antrag mit Gegenleistung bucht die Wirkung", () => {
  it("Sonderbudget gegen Freigabe tiefer: Vereinbarung senkt die Freigabe, kein Vertrauensabzug", () => {
    const gs = fixture();
    const vorher = anteil(gs);
    const r = stelleGespraechAntrag(gs, "H-1", { bitte: "sonder", betrag: 0.5, zusagen: ["stufeTiefer", "ruecklageVoll", "vertrauen"] });
    expect(r.ok).toBe(true);
    if (r.ausgang === "zustimmung") {
      const arten = lesVorstandGespraech(r.gameState, "H-1").zusagen.map((x) => x.art);
      if (arten.includes("stufeTiefer")) expect(anteil(r.gameState)).toBeLessThan(vorher);
      if (arten.includes("ruecklageVoll")) expect(lesVorstandZustand(r.gameState, "H-1").ruecklageStufe).toBe("vorsichtig");
    }
    expect(r.gameState.seasonState.boardConfidence?.["H-1"]?.value).toBe(7.4);
  });
});

describe("Budget-Neuverhandlung erhält die Wirkung", () => {
  it.each([["neu"], ["alt"]] as const)("Hebel %s: Unterschreiben nach den Office-Zusagen lässt Stufe tiefer und Rücklage voll stehen", (hebel) => {
    const gs = fixture({ hebel, saison: 2 });
    const mit = bindeZusagen(gs, "H-1", ["stufeTiefer", "ruecklageVoll"]);
    const quoteMit = anteil(mit);
    const wahl: BudgetWahl = { ...BUDGET_VORSCHLAG };
    const u = beurteileBudgetWahl(mit, "H-1", wahl);
    expect(u.sperre ?? u.urteil).toBe("zustimmung");
    const sig = unterschreibeBudgetVereinbarung(mit, "H-1", wahl, "user_local");
    expect(sig.ok).toBe(true);
    const z = lesVorstandZustand(sig.gameState, "H-1");
    if (hebel === "neu") {
      expect(z.quoteSchritte).toBe(-1);
      expect(z.ruecklageStufe).toBe("vorsichtig");
    } else {
      expect(z.stufenSenkung).toBe(1);
      expect(z.ruecklageVoll).toBe(true);
    }
    expect(anteil(sig.gameState)).toBeCloseTo(quoteMit, 5);
    expect(lesVorstandGespraech(sig.gameState, "H-1").zusagen.map((x) => x.art)).toEqual(expect.arrayContaining(["stufeTiefer", "ruecklageVoll"]));
  });

  it("Budget-Wahl Bescheiden zählt die Senkung nicht doppelt", () => {
    for (const hebel of ["neu", "alt"] as const) {
      const gs = fixture({ hebel, saison: 2 });
      const mit = bindeZusagen(gs, "H-1", ["stufeTiefer"]);
      const wahl: BudgetWahl = { ...BUDGET_VORSCHLAG, ambition: "tief", ambitionSchritt: -1 };
      const sig = unterschreibeBudgetVereinbarung(mit, "H-1", wahl, "user_local");
      if (sig.ok) {
        const z = lesVorstandZustand(sig.gameState, "H-1");
        expect(hebel === "neu" ? z.quoteSchritte : z.stufenSenkung).toBe(hebel === "neu" ? -1 : 1);
      }
    }
  });
});

describe("Budget-Unterschrift behält, was das Office-Gespräch zugesagt hat", () => {
  it("angezapfte Rücklage bleibt im Transfertopf (vorher verschwand sie beim Unterschreiben)", () => {
    const gs = fixture({ hebel: "neu", saison: 2 });
    const vorher = berechneVorstandBudgetStand(gs, "H-1");
    const r = stelleGespraechAntrag(gs, "H-1", { bitte: "anzapf", betrag: 1, zusagen: ["vertrauen"] });
    expect(r.ausgang).toBe("zustimmung");
    expect(lesVorstandZustand(r.gameState, "H-1").ruecklageAngezapft).toBeCloseTo(1, 5);
    const sig = unterschreibeBudgetVereinbarung(r.gameState, "H-1", { ...BUDGET_VORSCHLAG }, "user_local");
    expect(sig.ok).toBe(true);
    expect(lesVorstandZustand(sig.gameState, "H-1").ruecklageAngezapft).toBeCloseTo(1, 5);
    expect(berechneVorstandBudgetStand(sig.gameState, "H-1").investition.gesamt).toBeGreaterThan(vorher.investition.gesamt);
  });
});
