/**
 * GEBAEUDE_ARTEN (21.12., Konzept G3 + G4): Fanartikel-Fanshop (kleine Rendite mal Fan-Faktor, Fanbindung) und Marketing-Zentrale (Beliebtheit).
 * Stempel `gebaeudeArten`, nur neue Spiele; ohne Stempel gelten die alten Zahlen und die Zentrale gibt es nicht.
 */
import { describe, expect, it } from "vitest";
import { FACILITY_CATALOG_BY_ID } from "@/lib/facilities/facility-catalog";
import { calculateFacilityIncome, facilityBaseIncome, facilityEffectText, fanSchwundFaktor, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { fanGruendeSpieltag } from "@/lib/arena/fan-modell";
import { berechneGebaeudeSaisonbetraege } from "@/lib/facilities/gebaeude-saisonbetraege";
import { einnahmeBeliebtheitSkaliert, fanartikelBetragFuerStufe, fanartikelFanFaktor, GEBAEUDE_ARTEN, stempleGebaeudeArtenNeuesSpiel } from "@/lib/resolve/gebaeude-arten";

const eintrag = (level: number, conditionPct = 100) => ({ level, enabled: level > 0, conditionPct });

function spielstand(neu: boolean, fan: Record<string, number> = { A: 6500, B: 6500 }, anlagen: Record<string, unknown> = {}) {
  let gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["season-1-md-1"] },
    teams: [{ teamId: "A" }, { teamId: "B" }],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      arena: Object.fromEntries(Object.entries(fan).map(([id, fanbasis]) => [id, { fanbasis }])),
      teamFacilities: { A: { facilities: anlagen } },
    },
  } as never as { seasonState: Record<string, unknown> };
  if (neu) gs = stempleGebaeudeArtenNeuesSpiel(gs as never) as never;
  return gs as never;
}

describe("Fanartikel: Betraege und Fan-Faktor", () => {
  it("Betrag je Stufe ist etwa 1,5 % der aufgelaufenen Baukosten des Fanshops (Endmodell V7)", () => {
    const kosten = FACILITY_CATALOG_BY_ID.fan_shop.levels.map((l) => l.upgradeCost);
    let aufgelaufen = 0;
    kosten.forEach((k, i) => {
      aufgelaufen += k;
      expect(Math.abs(fanartikelBetragFuerStufe(i + 1) - 0.015 * aufgelaufen)).toBeLessThan(0.06);
    });
    expect(fanartikelBetragFuerStufe(0)).toBe(0);
    expect(fanartikelBetragFuerStufe(5, 1.35)).toBeCloseTo(2.2 * 1.35, 9);
  });

  it("Fan-Faktor: Wurzel aus Fanbasis geteilt durch Schnitt, weich begrenzt auf 0,75 bis 1,35", () => {
    const mittel = spielstand(true, { A: 6500, B: 6500 });
    expect(fanartikelFanFaktor(mittel, "A")).toBe(1);
    const gross = spielstand(true, { A: 20000, B: 2000 });
    // Weiche Grenze: gleitet gegen 1,35 und 0,75, ohne sie je zu erreichen, und bleibt monoton.
    expect(fanartikelFanFaktor(gross, "A")).toBeLessThan(GEBAEUDE_ARTEN.fanFaktorMax);
    expect(fanartikelFanFaktor(gross, "A")).toBeGreaterThan(1.2);
    expect(fanartikelFanFaktor(gross, "B")).toBeGreaterThan(GEBAEUDE_ARTEN.fanFaktorMin);
    expect(fanartikelFanFaktor(gross, "B")).toBeLessThan(0.8);
    const leicht = spielstand(true, { A: 8000, B: 5000 });
    // Nahe 1 ist der Faktor fast die Wurzel selbst.
    expect(Math.abs(fanartikelFanFaktor(leicht, "A") - Math.sqrt(8000 / 6500))).toBeLessThan(0.01);
    expect(fanartikelFanFaktor(leicht, "A")).toBeGreaterThan(fanartikelFanFaktor(spielstand(true, { A: 7000, B: 6000 }), "A"));
    expect(fanartikelFanFaktor(spielstand(true, {}), "A")).toBe(1);
  });
});

describe("Fanshop je Regelstand", () => {
  it("alter Regelstand: Katalogbetraege (25 C auf Stufe 5), kein Fan-Faktor, keine Fanbindung", () => {
    const gs = spielstand(false, { A: 6500, B: 6500 }, { fan_shop: eintrag(5) });
    const s = getTeamFacilityState(gs, "A");
    expect(s.fanartikelFaktor).toBeUndefined();
    expect(facilityBaseIncome(s, "fan_shop", 5)).toBe(25);
    expect(calculateFacilityIncome(s)).toBe(25);
    expect(fanSchwundFaktor(gs, "A")).toBe(1);
    expect(facilityEffectText(s, "fan_shop", 5)).toBe("+25.0 Cash/Saison");
  });

  it("neuer Regelstand: Fanartikel-Betrag mal Fan-Faktor, Fanbindung 5 % je Stufe, eigener Wirkungstext", () => {
    const gs = spielstand(true, { A: 8000, B: 5000 }, { fan_shop: eintrag(5) });
    const s = getTeamFacilityState(gs, "A");
    const faktor = Math.sqrt(8000 / 6500);
    expect(s.fanartikelFaktor).toBeCloseTo(faktor, 1);
    expect(facilityBaseIncome(s, "fan_shop", 5)).toBeCloseTo(2.2 * s.fanartikelFaktor!, 9);
    expect(calculateFacilityIncome(s)).toBeCloseTo(2.2 * s.fanartikelFaktor!, 1);
    expect(fanSchwundFaktor(gs, "A")).toBeCloseTo(0.75, 9);
    expect(facilityEffectText(s, "fan_shop", 5)).toContain("Fan-Schwund −25 %");
    // Ohne Fanshop keine Bremse.
    expect(fanSchwundFaktor(gs, "B")).toBe(1);
  });

  it("Zustand senkt die Fanbindung mit (verfallener Fanshop bremst weniger)", () => {
    const gs = spielstand(true, { A: 6500, B: 6500 }, { fan_shop: eintrag(4, 40) });
    const f = fanSchwundFaktor(gs, "A");
    expect(f).toBeGreaterThan(0.8);
    expect(f).toBeLessThan(1);
  });

  it("Saison-Buchung (buildRows) liest dieselbe Rechnung: Fanshop Stufe 5 im neuen Spiel bucht Fanartikel, im alten 25 C", () => {
    const neu = berechneGebaeudeSaisonbetraege(Object.assign(spielstand(true, undefined, { fan_shop: eintrag(5) }), { teamIdentities: [], players: [], standings: {} }) as never, "A");
    const alt = berechneGebaeudeSaisonbetraege(Object.assign(spielstand(false, undefined, { fan_shop: eintrag(5) }), { teamIdentities: [], players: [], standings: {} }) as never, "A");
    expect(alt.income).toBeCloseTo(25, 1);
    expect(neu.income).toBeLessThan(3);
    expect(neu.income).toBeGreaterThan(1.5);
  });
});

describe("Fanbindung im Fan-Modell", () => {
  const basis = { anker: 6000, fanbasis: 8000, deltaPunkte: null, erwartetePunkte: 2, serie: 0 } as const;
  const anker = (e: Parameters<typeof fanGruendeSpieltag>[0]) => fanGruendeSpieltag(e).find((g) => g.id === "anker")!.delta;

  it("bremst nur den Abkuehl-Schwund (Anker unter Fanbasis), um den Faktor", () => {
    expect(anker({ ...basis, schwundFaktor: 0.75 })).toBeCloseTo(anker(basis) * 0.75, 9);
  });

  it("die Rueckkehr nach oben (Anker ueber Fanbasis) bleibt unberuehrt", () => {
    const hoch = { ...basis, anker: 9000, fanbasis: 7000 };
    expect(anker({ ...hoch, schwundFaktor: 0.5 })).toBe(anker(hoch));
  });

  it("ohne Faktor wie bisher", () => {
    expect(anker(basis)).toBeCloseTo((6000 - 8000) * 0.011, 9);
  });
});

describe("Marketing-Zentrale", () => {
  it("steht im Katalog mit fuenf Stufen, Kosten 8/14/23/36/56 und Unterhalt bis 4,8", () => {
    const e = FACILITY_CATALOG_BY_ID.marketing_center;
    expect(e.levels.map((l) => l.upgradeCost)).toEqual([8, 14, 23, 36, 56]);
    expect(e.levels[4]!.seasonUpkeep).toBe(4.8);
  });

  it("Ertrag ist etwa 4,5 % der aufgelaufenen Baukosten (Endmodell V7)", () => {
    const e = FACILITY_CATALOG_BY_ID.marketing_center;
    let summe = 0;
    e.levels.forEach((l) => {
      summe += l.upgradeCost;
      expect(Math.abs((l.seasonIncome ?? 0) - 0.045 * summe)).toBeLessThan(0.1);
    });
  });

  it("zahlt mal Beliebtheit des Teams (wie die Arena), der Fanshop bleibt flach", () => {
    expect(einnahmeBeliebtheitSkaliert("marketing_center")).toBe(true);
    expect(einnahmeBeliebtheitSkaliert("arena_upgrade")).toBe(true);
    expect(einnahmeBeliebtheitSkaliert("fan_shop")).toBe(false);
    const s = { facilities: { marketing_center: eintrag(5) } } as never;
    expect(calculateFacilityIncome(s, { arenaPopularityFactor: 1.2 })).toBeCloseTo(6.2 * 1.2, 1);
    expect(calculateFacilityIncome(s)).toBeCloseTo(6.2, 1);
  });

  it("Netto nach Unterhalt und Pflege ist etwa null: eine Senke, keine Geldmaschine", () => {
    const l5 = FACILITY_CATALOG_BY_ID.marketing_center.levels[4]!;
    const pflege = 0.3 * 56 * 0.1;
    expect((l5.seasonIncome ?? 0) - l5.seasonUpkeep - pflege).toBeGreaterThan(-2);
    expect((l5.seasonIncome ?? 0) - l5.seasonUpkeep - pflege).toBeLessThan(1);
  });
});
