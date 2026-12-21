import { describe, expect, it } from "vitest";

import { EIGENE_SPONSOREN_MARKE, markenAnteile, markenIndex, rufTraege, starsWert, type MarkenTeam, type MarkenZutaten } from "@/lib/sponsors/eigene-sponsoren-marke";
import { berechneTopf, type SponsorLiga, type TopfEingabe, type TopfTeamEingabe } from "@/lib/sponsors/sponsor-topf-modell";

/** 20 Teams je Liga; Liga 2 hat durchweg kleinere Marke (Ruf, Fans, Stars, Beliebtheit), innerhalb der Liga fallen die Werte mit dem Platz. */
function marke(liga: 1 | 2, i: number): MarkenZutaten {
  const f = liga === 1 ? 1 : 0.8;
  const s = 1.3 - i * 0.035;
  return { ruf: 60 * f * s, fans: 40000 * f * s, stars: 120 * f * s * s, beliebtheit: 30 * f * s };
}
const teams = (): MarkenTeam[] => ([1, 2] as const).flatMap((liga) => Array.from({ length: 20 }, (_, i) => ({ teamId: `L${liga}-${i + 1}`, liga, marke: marke(liga, i) })));

describe("eigene Sponsoren nach Marke (S6)", () => {
  it("die Anteile summieren sich auf genau 1", () => {
    const a = markenAnteile(teams());
    expect(Object.values(a).reduce((s, x) => s + x, 0)).toBeCloseTo(1, 10);
  });

  it("Stadt-Sponsoren: ein Klub ohne jede Marke bekommt trotzdem den Sockel (25 % des Mittels seiner Liga)", () => {
    const t = teams();
    t[19] = { ...t[19]!, marke: { ruf: 0, fans: 0, stars: 0, beliebtheit: 0 } };
    const a = markenAnteile(t);
    const mittelL1 = (Object.entries(a).filter(([id]) => id.startsWith("L1-")).reduce((s, [, x]) => s + x, 0)) / 20;
    expect(a["L1-20"]).toBeGreaterThan(0.2 * mittelL1);
    expect(a["L1-20"]).toBeLessThan(0.3 * mittelL1);
  });

  it("Exponent 0,8: doppelte Marke bringt weniger als doppelt so viel Index", () => {
    const m = markenIndex([
      { teamId: "a", liga: 1, marke: { ruf: 50, fans: 50, stars: 50, beliebtheit: 50 } },
      { teamId: "b", liga: 1, marke: { ruf: 100, fans: 100, stars: 100, beliebtheit: 100 } },
    ]);
    const verhaeltnis = m.b! / m.a!;
    expect(verhaeltnis).toBeCloseTo(Math.pow(2, 0.8), 6);
    expect(verhaeltnis).toBeLessThan(2);
  });

  it("Liga 1 bekommt rund doppelt so viel wie Liga 2 je Klub; Platz 1 gegen Platz 20 bleibt unter 2", () => {
    const a = markenAnteile(teams());
    const mittel = (l: number) => Object.entries(a).filter(([id]) => id.startsWith(`L${l}-`)).reduce((s, [, x]) => s + x, 0) / 20;
    expect(mittel(1) / mittel(2)).toBeGreaterThan(1.7);
    expect(mittel(1) / mittel(2)).toBeLessThan(2.6);
    expect(a["L1-1"]! / a["L1-20"]!).toBeGreaterThan(1.1);
    expect(a["L1-1"]! / a["L1-20"]!).toBeLessThan(2);
  });

  it("ohne Marke Unterschied (alle gleich) bekommt jeder Klub einer Liga gleich viel, Liga 2 mit der Liga-Sicht", () => {
    const gleich: MarkenZutaten = { ruf: 50, fans: 1000, stars: 50, beliebtheit: 10 };
    const a = markenAnteile([
      { teamId: "x", liga: 1, marke: gleich },
      { teamId: "y", liga: 1, marke: gleich },
      { teamId: "z", liga: 2, marke: gleich },
    ]);
    expect(a.x).toBeCloseTo(a.y!, 12);
    expect(a.z! / a.x!).toBeCloseTo(EIGENE_SPONSOREN_MARKE.ligaSicht[2], 10);
  });

  it("Ruf traege: 50/30/20, fehlende Saisons rechnen auf 100 % hoch", () => {
    expect(rufTraege(80, [60, 40])).toBeCloseTo(0.5 * 80 + 0.3 * 60 + 0.2 * 40, 10);
    expect(rufTraege(80, [60])).toBeCloseTo((0.5 * 80 + 0.3 * 60) / 0.8, 10);
    expect(rufTraege(80, undefined)).toBe(80);
  });

  it("Stars: die zwei teuersten Spieler", () => {
    expect(starsWert([10, 90, 50, 70, 0])).toBe(160);
    expect(starsWert([30])).toBe(30);
  });
});

describe("berechneTopf mit Marke", () => {
  const eingabeMarke = (kosten: number): TopfEingabe => ({
    teams: teams().map((t, i): TopfTeamEingabe => ({
      teamId: t.teamId, liga: t.liga as SponsorLiga, erwartungsrang: (i % 20) + 1, beliebtheit: 5, passungRoh: 1, treue: 0, kosten, planEinnahmen: 10, kaderwert: 200, marke: t.marke,
    })),
    faktor: 1, saison1: true, kaderErsatz: 0, betriebsteilVorjahr: null, uebertrag: 0, festerTopf: 18 * 40, ohneBremse: true,
  });

  it("Gehaelter und Kosten aendern die Verteilung nicht mehr", () => {
    const a = berechneTopf(eingabeMarke(30));
    const b = berechneTopf(eingabeMarke(120));
    for (const id of Object.keys(a.teams)) expect(a.teams[id]!.grundbetrag).toBeCloseTo(b.teams[id]!.grundbetrag, 6);
  });

  it("die Summe der Grundbetraege ist der Hauptsponsor-Topf, Liga 1 etwa doppelt Liga 2", () => {
    const e = berechneTopf(eingabeMarke(60));
    const summe = (l: number) => Object.entries(e.teams).filter(([id]) => id.startsWith(`L${l}-`)).reduce((s, [, t]) => s + t.grundbetrag, 0);
    expect(summe(1) + summe(2)).toBeCloseTo(e.hauptTopf, 0);
    expect(summe(1) / summe(2)).toBeGreaterThan(1.7);
    expect(e.teams["L1-1"]!.grundbetrag).toBeGreaterThan(e.teams["L1-20"]!.grundbetrag);
    expect(e.teams["L1-20"]!.markenAnteil).toBeGreaterThan(0);
  });

  it("ohne Marke bei einem Team (oder ohne festen Topf) bleibt die alte Verteilung", () => {
    const ohne = eingabeMarke(60);
    ohne.teams[3] = { ...ohne.teams[3]!, marke: undefined };
    expect(berechneTopf(ohne).teams["L1-1"]!.markenAnteil).toBeUndefined();
    const kein = { ...eingabeMarke(60), festerTopf: undefined };
    expect(berechneTopf(kein).teams["L1-1"]!.markenAnteil).toBeUndefined();
  });
});
