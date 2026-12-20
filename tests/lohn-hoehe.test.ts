import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gehaltskurveFaktorFuer, lohnHoeheNachziehen, lohnHoeheSignal, lohnHoeheVon, lohnKlassenRelativFuer, lohnNiveauStart, LOHN_KLASSEN } from "@/lib/contracts/gehaltskurve";
import { aktualisiereLohnKlassen } from "@/lib/contracts/lohn-klassen-spielstand";
import { stempleGehaltskurve } from "@/lib/resolve/gehaltskurve";
import { stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";

// Einnahmen und Ehrgeiz fest, damit das Gehaltsbudget (0,72 + 0,12 × 0,5) × 100 = 78 ohne vollen Spielstand rechenbar ist.
vi.mock("@/lib/finance/loan-service", () => ({ estimateTeamAnnualRevenue: () => 100 }));
vi.mock("@/lib/ai/ai-cash-salary-target-service", () => ({ resolveTeamApronAmbition: () => 5, resolveTeamApronSalaryCeiling: () => 100 }));

const ENV = ["OLY_LOHN_KLASSEN", "NEXT_PUBLIC_OLY_LOHN_KLASSEN", "OLY_GEHALTSKURVE", "NEXT_PUBLIC_OLY_GEHALTSKURVE"] as const;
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

const spieler = (id: string, mw: number) => ({ id, marketValue: mw, displayMarketValue: mw, salaryDemand: mw * 0.3, displaySalary: mw * 0.3 }) as never;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Basis = any;
const basis = () =>
  ({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
    players: Array.from({ length: 80 }, (_, i) => spieler(`p${i}`, 10 + i)),
    teams: [],
    rosters: [],
  }) as never as Basis;
const mitBuch = (gs: Basis, buch: Record<string, unknown>) => ({ ...gs, seasonState: { ...gs.seasonState, lohnNiveau: { saison: "season-0", niveau: lohnNiveauStart(), ...buch } } }) as never as Basis;

describe("lohnhoehe: weicher Regler der allgemeinen Lohnhoehe", () => {
  it("Rechnung: unter der Schwelle bleibt sie, klarer Mangel senkt, klare Luft hebt, je Saison genau 3 %", () => {
    const { schritt, schwelle } = LOHN_KLASSEN.hoehe;
    expect(lohnHoeheNachziehen(1, 0)).toBe(1);
    expect(lohnHoeheNachziehen(1, schwelle)).toBe(1);
    expect(lohnHoeheNachziehen(1, -schwelle)).toBe(1);
    expect(lohnHoeheNachziehen(1, schwelle + 0.01)).toBeCloseTo(1 - schritt, 12);
    expect(lohnHoeheNachziehen(1, -schwelle - 0.01)).toBeCloseTo(1 + schritt, 12);
    expect(lohnHoeheNachziehen(0.8, 0.5)).toBeCloseTo(0.8 * (1 - schritt), 12);
    expect(lohnHoeheNachziehen(Number.NaN, 0.5)).toBeCloseTo(1 - schritt, 12);
    expect(lohnHoeheNachziehen(0.9, Number.NaN)).toBe(0.9);
  });

  it("keine harte Wand: Dauermangel senkt weiter (nie 0, nie negativ), Dauerluft hebt weiter; jeder Schritt hoechstens 3 %", () => {
    let runter = 1;
    let rauf = 1;
    for (let i = 0; i < 300; i++) {
      const r = lohnHoeheNachziehen(runter, 1);
      const h = lohnHoeheNachziehen(rauf, -1);
      expect(r / runter).toBeCloseTo(1 - LOHN_KLASSEN.hoehe.schritt, 12);
      expect(h / rauf).toBeCloseTo(1 + LOHN_KLASSEN.hoehe.schritt, 12);
      runter = r;
      rauf = h;
    }
    expect(runter).toBeGreaterThan(0);
    expect(rauf).toBeGreaterThan(1);
  });

  it("Faktor eines neuen Vertrags: mal die Hoehe aus dem Buch, Verhaeltnisse der Klassen bleiben; ohne Eintrag 1", () => {
    const gs = stempleLohnKlassenNeuesSpiel(basis()) as never as Basis;
    const star = gs.players[79]!;
    const ersatz = gs.players[0]!;
    expect(lohnHoeheVon(gs as never)).toBe(1);
    const f1 = gehaltskurveFaktorFuer(gs as never, star);
    const f2 = gehaltskurveFaktorFuer(gs as never, ersatz);
    const tief = mitBuch(gs, { hoehe: 0.8 });
    expect(lohnHoeheVon(tief as never)).toBe(0.8);
    expect(gehaltskurveFaktorFuer(tief as never, star)).toBeCloseTo(0.8 * f1, 9);
    expect(gehaltskurveFaktorFuer(tief as never, ersatz)).toBeCloseTo(0.8 * f2, 9);
    expect(gehaltskurveFaktorFuer(tief as never, star) / gehaltskurveFaktorFuer(tief as never, ersatz)).toBeCloseTo(f1 / f2, 9);
  });

  it("Rueckweg: alt-sofort und laufende alte Staende ignorieren die Hoehe", () => {
    const gs = stempleLohnKlassenNeuesSpiel(basis()) as never as Basis;
    const star = gs.players[79]!;
    const tief = mitBuch(gs, { hoehe: 0.8 });
    process.env.OLY_LOHN_KLASSEN = "alt-sofort";
    expect(gehaltskurveFaktorFuer(tief as never, star)).toBe(gehaltskurveFaktorFuer(basis() as never, star));
    delete process.env.OLY_LOHN_KLASSEN;
    // nur Kurve vom 19.12. (kein Lohnklassen-Spiel): die Hoehe im Buch bleibt wirkungslos
    process.env.OLY_GEHALTSKURVE = "neu";
    const kurve = stempleGehaltskurve(basis()) as never as Basis;
    const buch = mitBuch(kurve, { hoehe: 0.8 });
    expect(gehaltskurveFaktorFuer(buch as never, kurve.players[79]!)).toBe(gehaltskurveFaktorFuer(kurve as never, kurve.players[79]!));
  });

  it("Auslandswelt folgt derselben Hoehe: Beginn 1, mit Hoehe 0,8 gleich 0,8 mal der Klassen-Faktor", () => {
    const gs = stempleLohnKlassenNeuesSpiel(basis()) as never as Basis;
    expect(lohnKlassenRelativFuer(gs as never)!(50)).toBeCloseTo(1, 9);
    const tief = mitBuch(gs, { hoehe: 0.8 });
    expect(lohnKlassenRelativFuer(tief as never)!(50)).toBeCloseTo(0.8, 9);
    expect(lohnKlassenRelativFuer(tief as never)!(88)).toBeCloseTo(0.8, 9);
  });

  it("Signal: Anteil der Klubs unter 12 minus Anteil ab 15, ohne Klubs 0", () => {
    expect(lohnHoeheSignal([])).toBe(0);
    expect(lohnHoeheSignal([12, 13, 13, 12])).toBe(0);
    expect(lohnHoeheSignal([10, 11, 12, 13])).toBe(0.5);
    expect(lohnHoeheSignal([14, 15, 16, 13])).toBe(-0.5);
    expect(lohnHoeheSignal([11, 15])).toBe(0);
  });

  it("Saisonende: ohne Klubs kein Signal, die Hoehe bleibt 1; lauter zu kleine Kader senken sie um 3 %, das Signal steht im Buch; einmal je Saison", () => {
    const gs = stempleLohnKlassenNeuesSpiel(basis()) as never as Basis;
    const ruhig = aktualisiereLohnKlassen(gs as never) as never as Basis;
    const b0 = ruhig.seasonState.lohnNiveau as { hoehe?: number; hoeheSignal?: number };
    expect(b0.hoehe).toBe(1);
    expect(b0.hoeheSignal).toBe(0);

    const mitKlubs = (je: number) =>
      ({
        ...gs,
        teams: [{ teamId: "t1" }, { teamId: "t2" }],
        rosters: Array.from({ length: 2 * je }, (_, i) => ({ teamId: i < je ? "t1" : "t2", playerId: `p${i}`, salary: 3 })),
      }) as never as Basis;
    const zuKlein = aktualisiereLohnKlassen(mitKlubs(8) as never) as never as Basis;
    const b2 = zuKlein.seasonState.lohnNiveau as { hoehe: number; hoeheSignal: number };
    expect(b2.hoeheSignal).toBe(1);
    expect(b2.hoehe).toBeCloseTo(1 - LOHN_KLASSEN.hoehe.schritt, 6);
    expect(aktualisiereLohnKlassen(zuKlein as never)).toBe(zuKlein);

    const ueberall = aktualisiereLohnKlassen(mitKlubs(16) as never) as never as Basis;
    const b3 = ueberall.seasonState.lohnNiveau as { hoehe: number; hoeheSignal: number };
    expect(b3.hoeheSignal).toBe(-1);
    expect(b3.hoehe).toBeCloseTo(1 + LOHN_KLASSEN.hoehe.schritt, 6);
  });

  it("Waechter: keine Gehaltsrechnung liest den neuen Marktwert (Marktwert-Rework), nur den Leistungswert", () => {
    const dateien = ["lib/contracts/gehaltskurve.ts", "lib/contracts/lohn-klassen-spielstand.ts", "lib/contracts/gehalts-markt.ts", "lib/contracts/marktgehalt-spanne.ts", "lib/schatten/schatten-lohn.ts"];
    for (const d of dateien) {
      const pfad = path.join(process.cwd(), d);
      if (!fs.existsSync(pfad)) continue;
      const text = fs.readFileSync(pfad, "utf8");
      expect(text, d).not.toMatch(/marktwertFuer|marktwertBuch|marktwert-neu|marktwertModell/);
    }
  });
});
