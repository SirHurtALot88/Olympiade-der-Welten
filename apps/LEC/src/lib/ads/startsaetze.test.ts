import { describe, expect, it } from "vitest";
import { zielspanne, type RegelArtikel } from "./regelwerk";
import type { RateEntry } from "./rates";
import { bewertungsWochen } from "./regelwerkLoad";
import { planeStartsaetze } from "./startsaetze";

let n = 0;
const art = (o: Partial<RegelArtikel> = {}): RegelArtikel => {
  n++;
  return {
    articleId: `a${n}`,
    name: `Karte ${n}`,
    itemId: `${100 + n}`,
    active: true,
    stock: 3,
    price: 20,
    dbBeforeAds: 10,
    organicSold: 1,
    adSold: 1,
    organicImpressions: 3000,
    adImpressions: 6000,
    trafficDays: 90,
    lowQuartileImpressions: 20,
    daysSinceSale: 5,
    listedDays: 400,
    inTest: false,
    ...o,
  };
};

const satzVon = (plan: ReturnType<typeof planeStartsaetze>, a: RegelArtikel) => plan.find((p) => p.articleId === a.articleId)?.satz;

describe("Startsätze relativ", () => {
  it("Verkäufer nach organischem Anteil in Viertel: 5, 7, 8, 10 %", () => {
    const a = [art({ organicSold: 4, adSold: 0 }), art({ organicSold: 2, adSold: 1 }), art({ organicSold: 1, adSold: 2 }), art({ organicSold: 0, adSold: 3 })];
    const plan = planeStartsaetze(a, new Map(), new Map(a.map((x) => [x.itemId, 11])));
    expect(a.map((x) => satzVon(plan, x))).toEqual([5, 7, 8, 10]);
    expect(plan.every((p) => p.gruppe === "verkaeufer")).toBe(true);
    expect(plan[0].grund).toContain("vorher bei eBay 11 %");
  });

  it("ein einzelner organischer Verkauf zählt weniger als vier", () => {
    const viel = art({ organicSold: 4, adSold: 0 });
    const einer = art({ organicSold: 1, adSold: 0 });
    const plan = planeStartsaetze([einer, viel], new Map(), new Map());
    expect(satzVon(plan, viel)).toBeLessThan(satzVon(plan, einer) as number);
  });

  it("Ladenhüter: am wenigsten gesehen 15, dann 14, dann 13 %, ohne Deckel beim DB", () => {
    const lh = { organicSold: 0, adSold: 0, daysSinceSale: 300 };
    const a = [art({ ...lh, organicImpressions: 0, adImpressions: 90 }), art({ ...lh, organicImpressions: 0, adImpressions: 900 }), art({ ...lh, organicImpressions: 0, adImpressions: 9000 })];
    const plan = planeStartsaetze(a, new Map(), new Map());
    expect(a.map((x) => satzVon(plan, x))).toEqual([15, 14, 13]);
    // Kleiner DB oder EK unbekannt: trotzdem 13–15 % (Chris 12.12.2026: „dann soll er einfach nur raus“).
    const b = [art({ ...lh, dbBeforeAds: 0.2, adImpressions: 0 }), art({ ...lh, dbBeforeAds: null, adImpressions: 1 })];
    const plan2 = planeStartsaetze(b, new Map(), new Map());
    expect(b.map((x) => satzVon(plan2, x))).toEqual([15, 14]);
  });

  it("teure Ladenhüter: ab 30 € bis 15, über 50 € höchstens 10 %, über 100 € höchstens 8 %", () => {
    const lh = { organicSold: 0, adSold: 0, daysSinceSale: 300, adImpressions: 0 };
    const a = [art({ ...lh, price: 35 }), art({ ...lh, price: 65 }), art({ ...lh, price: 150 })];
    const plan = planeStartsaetze(a, new Map(), new Map());
    expect(a.map((x) => satzVon(plan, x))).toEqual([15, 10, 8]);
  });

  it("Übrige (kein Verkauf in 90 Tagen, kein Ladenhüter): obere Hälfte Sichtbarkeit 9, untere 10 %", () => {
    const u = { organicSold: 0, adSold: 0, daysSinceSale: 120 };
    const a = [art({ ...u, adImpressions: 9000 }), art({ ...u, adImpressions: 10 })];
    const plan = planeStartsaetze(a, new Map(), new Map());
    expect(a.map((x) => satzVon(plan, x))).toEqual([9, 10]);
  });

  it("außer Ladenhütern gilt die 35-%-DB-Obergrenze; ohne Zahlen 9 %", () => {
    const klein = art({ organicSold: 0, adSold: 3, dbBeforeAds: 2 });
    const ohne = art({ organicSold: null, adSold: null, organicImpressions: null, adImpressions: null, daysSinceSale: 20 });
    const plan = planeStartsaetze([klein, ohne], new Map(), new Map());
    expect(satzVon(plan, klein)).toBe(3.5);
    expect(satzVon(plan, ohne)).toBe(9);
  });

  it("Artikel mit Verlauf, im Test, ohne Bestand bleiben außen vor", () => {
    const a = art();
    const h = new Map<string, RateEntry[]>([[a.articleId, [{ articleId: a.articleId, rate: 8, since: new Date(), reason: null, prevRate: 9, source: "hand", batch: null }]]]);
    expect(planeStartsaetze([a], h, new Map())).toHaveLength(0);
    expect(planeStartsaetze([art({ inTest: true }), art({ stock: 0 })], new Map(), new Map())).toHaveLength(0);
  });
});

describe("Regelwerk: Ladenhüter ohne DB-Deckel", () => {
  it("Ladenhüter-Spanne 13–15 % (über 365 Tage 15–20 %), auch bei kleinem DB oder ohne EK; teure Karten gedeckelt", () => {
    const lh = { organicSold: 0, adSold: 0, daysSinceSale: 300 };
    for (const db of [0.2, 1, 10, null]) expect(zielspanne(art({ ...lh, dbBeforeAds: db }))).toMatchObject({ obergrenze: 15, min: 13, max: 15, margeTraegt: true });
    expect(zielspanne(art({ ...lh, price: 35 }))).toMatchObject({ obergrenze: 15, max: 15 });
    expect(zielspanne(art({ ...lh, daysSinceSale: 400, price: 35 }))).toMatchObject({ obergrenze: 20, min: 15, max: 20 });
    expect(zielspanne(art({ ...lh, price: 65 }))).toMatchObject({ obergrenze: 10, min: 10, max: 10 });
    expect(zielspanne(art({ ...lh, daysSinceSale: 700, price: 150 }))).toMatchObject({ obergrenze: 8, max: 8 });
  });
});

describe("Bewertungswochen", () => {
  it("Montag (Runde): Woche ab Montag und die folgende", () => {
    expect(bewertungsWochen("2026-12-14")).toEqual({ vorher: ["2026-11-30", "2026-12-07"], nachher: ["2026-12-14", "2026-12-21"], bewertbarAb: "2026-12-28" });
  });
  it("Samstag (Startsätze): vorher 2 volle Wochen vor der Woche, nachher ab dem nächsten Montag", () => {
    expect(bewertungsWochen("2026-12-12")).toEqual({ vorher: ["2026-11-23", "2026-11-30"], nachher: ["2026-12-14", "2026-12-21"], bewertbarAb: "2026-12-28" });
  });
});
