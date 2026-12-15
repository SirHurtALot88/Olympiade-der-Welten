import { describe, expect, it } from "vitest";
import { planeSichtbarkeit, sichtWochen, sortiereSchwaechste, teileDrei, werteSichtbarkeitAus, NULL_SICHT_WOCHE, type SichtKandidat } from "./sichtbarkeit";
import { addDays } from "../ads/weeks";
import { weekStartKey } from "../orders/days";

const k = (i: number, o: Partial<SichtKandidat> = {}): SichtKandidat => ({
  articleId: `a${String(i).padStart(3, "0")}`,
  name: `Karte ${i}`,
  price: 3 + (i % 15),
  stock: 1,
  rate: 14,
  sold: i % 7,
  clicks: i,
  impressions: i * 100,
  days: 90,
  sold90: i % 3,
  ...o,
});

describe("Sichtbarkeitstest", () => {
  it("sortiert nach Verkäufen, dann Klicks je Tag", () => {
    const s = sortiereSchwaechste([k(1, { sold: 2, clicks: 0 }), k(2, { sold: 0, clicks: 50 }), k(3, { sold: 0, clicks: 5 })]);
    expect(s.map((x) => x.articleId)).toEqual(["a003", "a002", "a001"]);
  });

  it("nimmt die schwächsten 25 % und teilt sie überschneidungsfrei in drei fast gleich große Gruppen", () => {
    const kand = Array.from({ length: 400 }, (_, i) => k(i));
    const p = planeSichtbarkeit(kand, "2026-12-16");
    expect(p.schwaechste).toBe(100);
    const all = [...p.arme.vergleich, ...p.arme["17.5"], ...p.arme["20"]];
    expect(new Set(all).size).toBe(100);
    for (const arm of Object.values(p.arme)) expect(Math.abs(arm.length - 100 / 3)).toBeLessThanOrEqual(2);
    expect(Object.keys(p.testRates).length).toBe(p.arme["17.5"].length + p.arme["20"].length);
    for (const id of p.arme["20"]) expect(p.testRates[id]).toBe(20);
    for (const id of p.arme["17.5"]) expect(p.testRates[id]).toBe(17.5);
    expect(p.kosten.mehrkosten30).toBeGreaterThan(0);
    // gleiche Eingabe → gleiche Aufteilung
    expect(planeSichtbarkeit([...kand].reverse(), "2026-12-16").arme).toEqual(p.arme);
  });

  it("senkt keinen Satz, der schon höher ist", () => {
    const p = planeSichtbarkeit(Array.from({ length: 40 }, (_, i) => k(i, { rate: 19 })), "2026-12-16");
    for (const id of p.arme["17.5"]) expect(p.testRates[id]).toBe(19);
  });

  it("teilt je Preisband", () => {
    const arme = teileDrei(Array.from({ length: 30 }, (_, i) => k(i, { price: i < 15 ? 3 : 12 })), 7);
    expect(arme.vergleich.length + arme["17.5"].length + arme["20"].length).toBe(30);
  });

  it("Wochen: Test ab dem Montag nach dem Start, 4 Wochen davor", () => {
    const w = sichtWochen("2026-12-16", weekStartKey, addDays);
    expect(w.test).toEqual(["2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11"]);
    expect(w.vorher).toEqual(["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"]);
    expect(w.ende).toBe("2027-01-18");
  });

  it("Auswertung gegen die Vergleichsgruppe", () => {
    const arme = { vergleich: ["v"], "17.5": ["m"], "20": ["h"] };
    const w = (imp: number) => ({ ...NULL_SICHT_WOCHE, adImpressions: imp, adClicks: imp / 100 });
    const a = werteSichtbarkeitAus(arme, ["w1"], ["w2"], new Set(["w1", "w2"]), (m, id) => (m === "w1" ? w(1000) : w(id === "v" ? 1100 : id === "m" ? 1500 : 2000)));
    const h = a.arme.find((x) => x.arm === "20")!;
    expect(h.aenderung.impressionen).toBeCloseTo(1);
    expect(h.gegenVergleich?.impressionen).toBeCloseTo(0.9);
    expect(a.arme.find((x) => x.arm === "vergleich")!.gegenVergleich).toBeNull();
  });
});

describe("Sichtbarkeitstest ohne Vergleichsgruppe", () => {
  it("alle schwächsten 25 % in 17,5/20 %, Referenz sind die nächsten 25 %", () => {
    const kand = Array.from({ length: 400 }, (_, i) => k(i));
    const p = planeSichtbarkeit(kand, "2026-12-16", { ohneVergleich: true });
    expect(p.arme["17.5"].length + p.arme["20"].length).toBe(100);
    expect(Math.abs(p.arme["17.5"].length - p.arme["20"].length)).toBeLessThanOrEqual(2);
    expect(p.arme.vergleich).toHaveLength(100);
    expect(p.arme.vergleich.filter((id) => id in p.testRates)).toEqual([]);
    const schwach = new Set(sortiereSchwaechste(kand).slice(0, 100).map((x) => x.articleId));
    expect([...p.arme["17.5"], ...p.arme["20"]].every((id) => schwach.has(id))).toBe(true);
  });
});
