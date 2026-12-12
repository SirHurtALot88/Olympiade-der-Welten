import { describe, expect, it } from "vitest";
import type { RegelArtikel } from "./regelwerk";
import type { RateEntry } from "./rates";
import { bewertungsWochen } from "./regelwerkLoad";
import { planeStartsaetze } from "./startsaetze";

const art = (o: Partial<RegelArtikel> = {}): RegelArtikel => ({
  articleId: "a1",
  name: "Dunkler Dragoner",
  itemId: "100",
  active: true,
  stock: 3,
  price: 20,
  dbBeforeAds: 10,
  organicSold: 6,
  adSold: 4,
  organicImpressions: 3000,
  adImpressions: 6000,
  trafficDays: 90,
  lowQuartileImpressions: 20,
  daysSinceSale: 5,
  listedDays: 400,
  inTest: false,
  ...o,
});

const plan1 = (a: RegelArtikel, alt: number | null = 11, history = new Map<string, RateEntry[]>()) => planeStartsaetze([a], history, new Map([[a.itemId, alt]]));

describe("Startsätze je Stufe", () => {
  it("Selbstläufer (organisch ≥ 50 %) startet bei 5 %", () => {
    const [p] = plan1(art());
    expect(p.stufe).toBe("selbstlaeufer");
    expect(p.satz).toBe(5);
    expect(p.alt).toBe(11);
    expect(p.grund).toContain("vorher bei eBay 11 %");
  });

  it("Läufer 7 %, überwiegend über Anzeigen 9 %", () => {
    expect(plan1(art({ organicSold: 3, adSold: 7 }))[0].satz).toBe(7);
    expect(plan1(art({ organicSold: 1, adSold: 9 }))[0].satz).toBe(9);
  });

  it("Ladenhüter mit tragender Marge 15 %, sonst bis an die DB-Obergrenze, ohne EK unterer Rand (13 %)", () => {
    const lh = { organicSold: 0, adSold: 0, daysSinceSale: 300 };
    expect(plan1(art(lh))[0].satz).toBe(15);
    expect(plan1(art({ ...lh, dbBeforeAds: null }))[0].satz).toBe(13);
    // Obergrenze 35 % des DB: 0,35 × 4 / 20 = 7 %.
    expect(plan1(art({ ...lh, dbBeforeAds: 4 }))[0].satz).toBe(7);
    // 0,35 × 6,3 / 20 = 11,0 % → 11 (trägt die 13 nicht, aber mehr als 9).
    expect(plan1(art({ ...lh, dbBeforeAds: 6.3 }))[0].satz).toBe(11);
  });

  it("Obergrenze drückt auch Selbstläufer (DB klein)", () => {
    // 0,35 × 2 / 20 = 3,5 %
    expect(plan1(art({ dbBeforeAds: 2 }))[0].satz).toBe(3.5);
  });

  it("ohne Traffic-Zahlen 9 % (unter der Obergrenze)", () => {
    expect(plan1(art({ organicSold: null, adSold: null, daysSinceSale: 20 }))[0].satz).toBe(9);
  });

  it("Artikel mit Verlauf, im Test, ohne Bestand bleiben außen vor", () => {
    const h = new Map<string, RateEntry[]>([["a1", [{ articleId: "a1", rate: 8, since: new Date(), reason: null, prevRate: 9, source: "hand", batch: null }]]]);
    expect(plan1(art(), 11, h)).toHaveLength(0);
    expect(plan1(art({ inTest: true }))).toHaveLength(0);
    expect(plan1(art({ stock: 0 }))).toHaveLength(0);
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
