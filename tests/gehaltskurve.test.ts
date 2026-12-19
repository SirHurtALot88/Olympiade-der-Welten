import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  baueGehaltskurveTabelle,
  gehaltskurveFaktorAusTabelle,
  gehaltskurveFaktorFuer,
  gehaltskurvePerzentil,
  gehaltskurveStatusFaktor,
} from "@/lib/contracts/gehaltskurve";
import { stempleGehaltskurve } from "@/lib/resolve/gehaltskurve";

describe("gehaltskurve: Rechnung", () => {
  it("Statusfaktor trifft die Stufen und ist stetig", () => {
    expect(gehaltskurveStatusFaktor(0)).toBeCloseTo(0.92, 6);
    expect(gehaltskurveStatusFaktor(0.125)).toBeCloseTo(0.92, 6);
    expect(gehaltskurveStatusFaktor(0.5)).toBeCloseTo(1.0, 6);
    expect(gehaltskurveStatusFaktor(0.825)).toBeCloseTo(1.08, 6);
    expect(gehaltskurveStatusFaktor(0.94)).toBeCloseTo(1.18, 6);
    expect(gehaltskurveStatusFaktor(1)).toBeCloseTo(1.3, 6);
    let letzter = gehaltskurveStatusFaktor(0);
    for (let p = 0.001; p <= 1; p += 0.001) {
      const f = gehaltskurveStatusFaktor(p);
      expect(f).toBeGreaterThanOrEqual(letzter - 1e-9);
      expect(f - letzter).toBeLessThan(0.02);
      letzter = f;
    }
  });

  it("Perzentil: Gleichstaende zaehlen halb, Ränder", () => {
    const m = [1, 2, 3, 4];
    expect(gehaltskurvePerzentil(m, 0)).toBe(0);
    expect(gehaltskurvePerzentil(m, 99)).toBe(1);
    expect(gehaltskurvePerzentil(m, 2)).toBeCloseTo(0.375, 6);
  });

  it("Normierung haelt die Gehaltssumme gleich, Stars werden teurer, Ersatz guenstiger", () => {
    const spieler = Array.from({ length: 1000 }, (_, i) => {
      const marktwert = 5 + i * 0.1;
      return { marktwert, gehalt: marktwert * (0.34 - 0.08 * (i / 999)) };
    });
    const tabelle = baueGehaltskurveTabelle(spieler);
    const alt = spieler.reduce((s, x) => s + x.gehalt, 0);
    const neu = spieler.reduce((s, x) => s + x.gehalt * gehaltskurveFaktorAusTabelle(tabelle, x.marktwert), 0);
    expect(Math.abs(neu / alt - 1)).toBeLessThan(0.001);
    const fErsatz = gehaltskurveFaktorAusTabelle(tabelle, 6);
    const fStar = gehaltskurveFaktorAusTabelle(tabelle, 104);
    expect(fErsatz).toBeLessThan(1);
    expect(fStar).toBeGreaterThan(1.2);
    // Verhaeltnis Gehalt / Marktwert steigt jetzt mit der Staerke
    expect(spieler[999]!.gehalt * fStar / spieler[999]!.marktwert).toBeGreaterThan(spieler[0]!.gehalt * fErsatz / spieler[0]!.marktwert);
  });

  it("ohne Marktwert oder leere Tabelle: Faktor 1", () => {
    expect(gehaltskurveFaktorAusTabelle({ marktwerte: [], norm: 1 }, 10)).toBe(1);
    expect(gehaltskurveFaktorAusTabelle(baueGehaltskurveTabelle([{ marktwert: 10, gehalt: 3 }]), null)).toBe(1);
  });
});

describe("gehaltskurve: Stempel schaltet die Wirkung", () => {
  const ENV = ["OLY_GEHALTSKURVE", "NEXT_PUBLIC_OLY_GEHALTSKURVE"] as const;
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

  const spieler = (id: string, marktwert: number) => ({ id, marketValue: marktwert, displayMarketValue: marktwert, salaryDemand: marktwert * 0.3, displaySalary: marktwert * 0.3 }) as never;
  const basis = () => {
    const players = Array.from({ length: 50 }, (_, i) => spieler(`p${i}`, 10 + i)) as never[];
    return {
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
      seasonState: { seasonId: "season-1", matchdayResults: [] },
      players,
    } as never;
  };

  it("Rueckweg alt: Faktor genau 1", () => {
    process.env.OLY_GEHALTSKURVE = "alt";
    const gs = stempleGehaltskurve(basis()) as { players: never[] };
    expect(gehaltskurveFaktorFuer(gs as never, gs.players[49])).toBe(1);
  });

  it("neu: Star > 1, Ersatz < 1; Notbremse alt-sofort wieder 1", () => {
    process.env.OLY_GEHALTSKURVE = "neu";
    const gs = stempleGehaltskurve(basis()) as { players: never[] };
    expect(gehaltskurveFaktorFuer(gs as never, gs.players[49])).toBeGreaterThan(1.1);
    expect(gehaltskurveFaktorFuer(gs as never, gs.players[0])).toBeLessThan(1);
    process.env.OLY_GEHALTSKURVE = "alt-sofort";
    expect(gehaltskurveFaktorFuer(gs as never, gs.players[49])).toBe(1);
  });
  it("gefuellte Kader: die Normierung rechnet ueber die Spieler unter Vertrag (Gehaltssumme dort gleich)", () => {
    process.env.OLY_GEHALTSKURVE = "neu";
    const gs = stempleGehaltskurve(basis()) as { players: Array<{ id: string; salaryDemand: number }> };
    // nur die oberen 20 stehen unter Vertrag, 2 Teams x 10 Mindestbesetzung
    const rosters = gs.players.slice(30).map((p) => ({ playerId: p.id }));
    const voll = { ...gs, rosters, teams: [{}, {}] } as never;
    const summeAlt = gs.players.slice(30).reduce((s, p) => s + p.salaryDemand, 0);
    const summeNeu = gs.players.slice(30).reduce((s, p) => s + p.salaryDemand * gehaltskurveFaktorFuer(voll, p as never), 0);
    expect(Math.abs(summeNeu / summeAlt - 1)).toBeLessThan(0.001);
    // ohne gefuellte Kader (1 Team braucht 10, hier 2 Teams und nur 5 Eintraege) gilt die Normierung der ganzen Liste
    const leer = { ...gs, rosters: rosters.slice(0, 5), teams: [{}, {}] } as never;
    expect(gehaltskurveFaktorFuer(leer, gs.players[49] as never)).not.toBe(gehaltskurveFaktorFuer(voll, gs.players[49] as never));
  });
});
