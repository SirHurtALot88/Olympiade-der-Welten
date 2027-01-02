import { describe, expect, it, vi } from "vitest";
vi.mock("../ebay/adsSync", () => ({ isEbayConnected: async () => true }));
import { trashFaellig, trashGesperrt, trashWeg, trashZeile, TRASH_GRUND, TRASH_LEER, type TrashLauf } from "./trashRegel";
import type { RegelArtikel } from "./regelwerk";
import type { RateEntry } from "./rates";

const NOW = new Date("2027-01-20T01:30:00Z");
const VOR_START = new Date("2027-01-03T01:30:00Z");
const tage = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const art = (o: Partial<RegelArtikel> = {}): RegelArtikel => ({
  articleId: "a1", name: "Karte", itemId: "1", active: true, stock: 2, price: 4.99, dbBeforeAds: null, organicSold: 0, adSold: 0, organicImpressions: 0, adImpressions: 0,
  trafficDays: 90, lowQuartileImpressions: null, daysSinceSale: 100, listedDays: 200, inTest: false, packQty: 1, ...o,
});
const satz = (rate: number, seit: number) => ({ rate, entry: { articleId: "a1", rate, since: tage(seit), reason: null, prevRate: null, source: "regel", batch: null } as RateEntry });

describe("Trash-Regel", () => {
  it("90 Tage nur mit 20 % seit mindestens 7 Tagen", () => {
    expect(trashWeg(art(), satz(20, 7), NOW)).toBe("90 Tage mit 20 % Werbung");
    expect(trashWeg(art(), satz(20, 3), NOW)).toBeNull();
    expect(trashWeg(art(), satz(15, 30), NOW)).toBeNull();
  });
  it("über 180 Tage auch ohne 20 %", () => {
    expect(trashWeg(art({ daysSinceSale: 181 }), satz(9, 1), NOW)).toBe("180 Tage");
    expect(trashWeg(art({ daysSinceSale: 180 }), satz(9, 1), NOW)).toBeNull();
  });
  it("frisch eingestelltes Angebot zählt ab Einstelldatum, auch wenn der letzte Verkauf viel älter ist", () => {
    expect(trashWeg(art({ daysSinceSale: 2091, listedDays: 4 }), satz(20, 30), NOW)).toBeNull();
    expect(trashWeg(art({ daysSinceSale: 2091, listedDays: 100 }), satz(20, 30), NOW)).toBe("90 Tage mit 20 % Werbung");
    expect(trashWeg(art({ daysSinceSale: 2091, listedDays: 100 }), satz(9, 1), NOW)).toBeNull();
    expect(trashWeg(art({ daysSinceSale: 400, listedDays: 200 }), satz(9, 1), NOW)).toBe("180 Tage");
  });
  it("Preisgrenzen: nur über 3,99 und unter 5 €", () => {
    for (const p of [3.99, 5, 5.99, 0.99]) expect(trashWeg(art({ price: p, daysSinceSale: 400 }), satz(20, 30), NOW)).toBeNull();
    expect(trashWeg(art({ price: 4.49, daysSinceSale: 400 }), satz(9, 1), NOW)).toBe("180 Tage");
  });
  it("Ausnahmen: Test, 3er-Pack, Ladenhüter-Gruppe, kein Bestand, inaktiv", () => {
    const sz = satz(20, 30);
    expect(trashWeg(art({ inTest: true }), sz, NOW)).toBeNull();
    expect(trashWeg(art({ packQty: 3 }), sz, NOW)).toBeNull();
    expect(trashWeg(art({ stock: 0 }), sz, NOW)).toBeNull();
    expect(trashWeg(art({ active: false }), sz, NOW)).toBeNull();
    expect(trashWeg(art({ daysSinceSale: null, listedDays: null }), sz, NOW)).toBeNull();
  });
  it("Chris' Preisänderung nach einer Senkung sperrt 90 Tage", () => {
    expect(trashGesperrt([], NOW)).toBe(false);
    expect(trashGesperrt([{ at: tage(40), reason: TRASH_GRUND }], NOW)).toBe(false);
    expect(trashGesperrt([{ at: tage(40), reason: TRASH_GRUND }, { at: tage(10), reason: null }], NOW)).toBe(true);
    expect(trashGesperrt([{ at: tage(200), reason: TRASH_GRUND }, { at: tage(100), reason: null }], NOW)).toBe(false);
    expect(trashGesperrt([{ at: tage(40), reason: null }, { at: tage(10), reason: TRASH_GRUND }], NOW)).toBe(false);
  });
  it("nachts 2 bis 5 Uhr Berlin, einmal je Tag, Schalter", () => {
    expect(trashFaellig(TRASH_LEER, true, NOW)).toBe(true);
    expect(trashFaellig(TRASH_LEER, true, VOR_START)).toBe(false);
    expect(trashFaellig({ ...TRASH_LEER, an: false }, true, NOW)).toBe(false);
    expect(trashFaellig(TRASH_LEER, false, NOW)).toBe(false);
    expect(trashFaellig({ ...TRASH_LEER, letzteNacht: "2027-01-20" }, true, NOW)).toBe(false);
    expect(trashFaellig(TRASH_LEER, true, new Date("2027-01-20T10:00:00Z"))).toBe(false);
  });
  it("Tagesmeldung nur bei Senkung oder Fehler", () => {
    const l: TrashLauf = { at: NOW.toISOString(), tag: "2027-01-20", gesenkt: [{ articleId: "a", name: "x", vorher: 4.99, weg: "180 Tage" }], fehler: [], rest: 0 };
    expect(trashZeile(l, tage(1))).toContain("1 Trashkarte auf 3,99 € gesenkt");
    expect(trashZeile({ ...l, gesenkt: [] }, tage(1))).toBeNull();
    expect(trashZeile(l, new Date(NOW.getTime() + 1000))).toBeNull();
  });
});
