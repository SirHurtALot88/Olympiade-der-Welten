import { describe, expect, it } from "vitest";
import { assessTraffic, buildAdInfo, minViewsFor, soldWithOwnSales, viewedButRarelyBought, type TrafficInput } from "./assess";

const NOW = new Date("2026-12-01T12:00:00Z");
const base: TrafficInput = { views: 50, impressions: 1000, sold: 0, at: new Date("2026-11-29T12:00:00Z"), now: NOW, active: true, stock: 2, listedDays: 200, vk: 9.99, marketValue: 6 };

describe("assessTraffic", () => {
  it("angesehen, nicht gekauft, Preis zu hoch -> Preisvorschlag", () => {
    const r = assessTraffic(base)!;
    expect(r.kind).toBe("angesehen");
    expect(r.action).toBe(true);
    expect(r.text).toMatch(/67 % über dem Marktwert/);
  });
  it("angesehen bei Marktpreis -> Foto/Titel prüfen", () => {
    expect(assessTraffic({ ...base, vk: 6 })!.text).toMatch(/Foto/);
  });
  it("keine Aufrufe seit langem gelistet -> unsichtbar", () => {
    const r = assessTraffic({ ...base, views: 0 })!;
    expect(r.kind).toBe("unsichtbar");
    expect(r.action).toBe(true);
  });
  it("keine Aufrufe, aber neu -> ruhig, keine Aufgabe", () => {
    const r = assessTraffic({ ...base, views: 0, listedDays: 5 })!;
    expect(r.kind).toBe("ruhig");
    expect(r.action).toBe(false);
  });
  it("ohne Bestand keine Aufgabe", () => {
    expect(assessTraffic({ ...base, stock: 0 })!.action).toBe(false);
  });
  it("verkauft -> läuft", () => {
    const r = assessTraffic({ ...base, sold: 3 })!;
    expect(r.kind).toBe("laeuft");
    expect(r.text).toMatch(/6 %/);
  });
  it("veralteter Bericht zählt nicht", () => {
    expect(assessTraffic({ ...base, at: new Date("2026-06-01T12:00:00Z") })).toBeNull();
  });
  it("ohne Bericht null", () => {
    expect(assessTraffic({ ...base, views: null })).toBeNull();
  });
});

describe("soldWithOwnSales", () => {
  it("nimmt das Größere aus Bericht und eigenen Verkäufen der letzten 90 Tage", () => {
    expect(soldWithOwnSales(0, 1)).toBe(1);
    expect(soldWithOwnSales(3, 1)).toBe(3);
    expect(soldWithOwnSales(0, 0)).toBe(0);
    expect(soldWithOwnSales(0, undefined)).toBe(0);
  });
  it("ohne Bericht bleibt es null", () => {
    expect(soldWithOwnSales(null, 5)).toBeNull();
    expect(soldWithOwnSales(undefined, 5)).toBeNull();
  });
  it("mit dem Verkauf nach dem Berichtstag ist die Conversion nicht mehr 0", () => {
    const sold = soldWithOwnSales(0, 1) as number;
    const t = assessTraffic({ views: 46, impressions: 38415, sold, at: new Date("2026-11-29T12:00:00Z"), now: new Date("2026-12-02T12:00:00Z"), active: true, stock: 6, listedDays: 200, vk: 8.99, marketValue: 7.9 });
    expect(t?.conv).toBeCloseTo(2.2, 1);
    expect(t?.kind).toBe("laeuft");
  });
});

describe("viewedButRarelyBought", () => {
  const rank = (top: number) => ({ rank: top, of: 100, top });
  const t = (views: number, vTop: number | null, cTop: number | null, kind: "angesehen" | "laeuft" = "laeuft") =>
    ({ views, kind, ranks: { impressions: null, views: vTop === null ? null : rank(vTop), ctr: null, conv: cTop === null ? null : rank(cTop) } }) as Parameters<typeof viewedButRarelyBought>[0];
  it("viele Aufrufe und schwächste Conversion: Tag", () => {
    expect(viewedButRarelyBought(t(80, 20, 85), true, 3)).toBe(true);
  });
  it("kein Tag bei guter Conversion, wenigen Aufrufen, ohne Bestand oder ausgelaufen", () => {
    expect(viewedButRarelyBought(t(80, 20, 40), true, 3)).toBe(false);
    expect(viewedButRarelyBought(t(80, 60, 90), true, 3)).toBe(false);
    expect(viewedButRarelyBought(t(10, 5, 90), true, 3)).toBe(false);
    expect(viewedButRarelyBought(t(80, 20, 85), true, 0)).toBe(false);
    expect(viewedButRarelyBought(t(80, 20, 85), false, 3)).toBe(false);
  });
  it("wer schon die Marke „0 Verkäufe“ trägt, bekommt kein zweites Tag", () => {
    expect(viewedButRarelyBought(t(80, 20, 85, "angesehen"), true, 3)).toBe(false);
  });
  it("ohne Einordnung kein Tag", () => {
    expect(viewedButRarelyBought(t(80, null, 85), true, 3)).toBe(false);
    expect(viewedButRarelyBought(null, true, 3)).toBe(false);
  });
});


describe("buildAdInfo", () => {
  it("rechnet Klickrate, Conversion, ROAS, Gebühr je Verkauf und Satz", () => {
    const a = buildAdInfo({ impressions: 11860, clicks: 40, sold: 4, revenue: 80, fees: 8 }, 5);
    expect(a).toMatchObject({ ctr: 0.34, conv: 10, roas: 10, feePerSale: 2, rate: 10, organicSold: 1 });
  });
  it("ohne Impressions, Klicks, Gebühren oder Verkauf bleibt es null", () => {
    const a = buildAdInfo({ impressions: 0, clicks: 0, sold: 0, revenue: 0, fees: 0 }, 0);
    expect(a).toMatchObject({ ctr: null, conv: null, roas: null, feePerSale: null, rate: null, organicSold: 0 });
  });

describe("Berichtslänge (T5)", () => {
  it("Texte nennen die echte Länge, 90 Tage bleiben der Standard", () => {
    expect(assessTraffic({ ...base, views: 0 })!.text).toContain("In 90 Tagen");
    const r = assessTraffic({ ...base, views: 0, days: 60 })!;
    expect(r.days).toBe(60);
    expect(r.text).toContain("In 60 Tagen");
    expect(assessTraffic({ ...base, days: 60, views: 25 })!.text).toContain("kein Verkauf in 60 Tagen");
  });
  it("die Schwelle für „angesehen, nicht gekauft“ ist anteilig: 30 bei 90 Tagen, 20 bei 60, 60 bei 180", () => {
    expect(minViewsFor(90)).toBe(30);
    expect(minViewsFor(60)).toBe(20);
    expect(minViewsFor(180)).toBe(60);
    expect(minViewsFor(null)).toBe(30);
    expect(assessTraffic({ ...base, days: 60, views: 25 })!.kind).toBe("angesehen");
    expect(assessTraffic({ ...base, days: 90, views: 25 })!.kind).toBe("laeuft");
    expect(assessTraffic({ ...base, days: 180, views: 40 })!.kind).toBe("laeuft");
  });
  it("organische Zahlen: Klickrate organisch und organisch verkaufte Stück aus dem Bericht", () => {
    const r = assessTraffic({ ...base, sold: 5, organic: { clicks: 4, impressions: 800, sold: 3 }, ads: { impressions: 9000, clicks: 40, sold: 2, revenue: 10, fees: 1 } })!;
    expect(r.orgCtr).toBe(0.5);
    expect(r.ads!.organicSold).toBe(3);
    expect(assessTraffic({ ...base })!.orgCtr).toBeUndefined();
    expect(assessTraffic({ ...base, organic: { clicks: 0, impressions: 0, sold: 0 } })!.orgCtr).toBeNull();
  });
});
});
