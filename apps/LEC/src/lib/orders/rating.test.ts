import { describe, expect, it } from "vitest";
import { LIVE_COST_SETTINGS } from "../pricing/costSettings";
import { DEFAULT_EBAY_PROMO, DEFAULT_ORDER_SHIPPING, isTrackedForeign, orderFee, orderShipping, promoApplies, rateOrder, starsForProfit, versandPlausibel } from "./rating";

const S = LIVE_COST_SETTINGS;
const SHOP = { units365d: 2850, unitsAtOrAboveThreshold: 20 };
const AT = new Date("2026-11-28T20:00:00Z");

describe("starsForProfit", () => {
  it("setzt die Schwellen vom 28.11.", () => {
    expect(starsForProfit(6)).toBe(5);
    expect(starsForProfit(5.99)).toBe(4);
    expect(starsForProfit(4)).toBe(4);
    expect(starsForProfit(3.99)).toBe(3);
    expect(starsForProfit(2)).toBe(3);
    expect(starsForProfit(1.99)).toBe(2);
    expect(starsForProfit(0.5)).toBe(2);
    expect(starsForProfit(0.49)).toBe(1);
    expect(starsForProfit(0)).toBe(1);
    expect(starsForProfit(-0.01)).toBeNull();
  });
});

describe("orderFee", () => {
  it("rechnet die Aktion: (0,10 + 4,9 % vom Umsatz) mit 19 % Aufschlag", () => {
    const { fee, kind } = orderFee(4.99, S, AT, DEFAULT_EBAY_PROMO);
    expect(kind).toBe("aktion");
    expect(fee).toBeCloseTo((0.1 + 4.99 * 0.049) * 1.19, 6);
    expect(fee).toBeCloseTo(0.41, 2);
  });
  it("faellt nach dem Ende der Aktion auf die normale Gebuehr zurueck", () => {
    const promo = { ...DEFAULT_EBAY_PROMO, until: "2026-11-27" };
    expect(promoApplies(promo, new Date("2026-11-27T12:00:00Z"))).toBe(true);
    expect(promoApplies(promo, new Date("2026-11-28T12:00:00Z"))).toBe(false);
    const n = orderFee(4.99, S, new Date("2026-11-28T12:00:00Z"), promo);
    expect(n.kind).toBe("normal");
    expect(n.fee).toBeCloseTo(0.45 + 4.99 * 0.11 * 1.19, 6);
  });
});

describe("rateOrder", () => {
  it("gibt fuenf Sterne bei gutem Gewinn", () => {
    const r = rateOrder({ items: [{ qty: 1, unitPrice: 6.99, ek: 2.1 }, { qty: 1, unitPrice: 4.49, ek: 1.6 }, { qty: 1, unitPrice: 9.99, ek: 1.2 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
    expect(r.complete).toBe(true);
    expect(r.revenue).toBeCloseTo(21.47, 2);
    expect(r.ek).toBeCloseTo(4.9, 2);
    expect(r.profit).toBeGreaterThan(6);
    expect(r.stars).toBe(5);
    expect(r.hint).toBeNull();
  });
  it("warnt, wenn Porto bei einem Einzelartikel mehr als ein Fünftel frisst", () => {
    const r = rateOrder({ items: [{ qty: 1, unitPrice: 3.9, ek: 1.2 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
    expect(r.hint).toMatch(/Fünftel/);
    // Warenkorb unter 30 €: Standardbrief, im Schnitt 0,9725 € (85 % zu 0,95 €, 15 % zu 1,10 €)
    expect(r.postage).toBeCloseTo(0.9725, 2);
  });
  it("R2: Einkaufs-Versand je Stueck (904 Bestellungen x 1,15 EUR / 2.850 Stueck) steht im Gewinn, auch bei zwei Stueck", () => {
    const V = { ...S, volumeBasedCosts: true };
    const r = rateOrder({ items: [{ qty: 2, unitPrice: 6, ek: 1 }], settings: V, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO, country: "DE" });
    expect(r.buyShipping).toBeCloseTo(2 * ((904 * 1.15) / 2850), 2);
    // ohne Verkaufsvolumen gilt der Rueckfall 1,15 EUR x Faktor je Stueck
    const rueck = rateOrder({ items: [{ qty: 2, unitPrice: 6, ek: 1 }], settings: { ...S, volumeBasedCosts: false, buyShippingShareFactor: 0.5 }, shop: null, placedAt: AT, promo: DEFAULT_EBAY_PROMO, country: "DE" });
    expect(rueck.buyShipping).toBeCloseTo(2 * 1.15 * 0.5, 2);
  });
  it("gibt ohne Einkaufspreis keine Sterne", () => {
    const r = rateOrder({ items: [{ qty: 1, unitPrice: 3.82, ek: null }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
    expect(r.complete).toBe(false);
    expect(r.stars).toBeNull();
    expect(r.profit).toBeNull();
    expect(r.hint).toMatch(/Einkaufspreis fehlt/);
  });
  it("markiert einen Verlust", () => {
    const r = rateOrder({ items: [{ qty: 1, unitPrice: 2.5, ek: 2.4 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
    expect(r.loss).toBe(true);
    expect(r.stars).toBeNull();
  });
  it("rechnet die Anzeigen ein: Beleg 25-15458-91573 (32,93 €, Aktion, 10 % Anzeigen netto = 3,91 € brutto)", () => {
    const r = rateOrder({ items: [{ qty: 1, unitPrice: 5.94, ek: 1 }, { qty: 1, unitPrice: 26.99, ek: 8.4 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO, adRate: 0.1 });
    expect(r.fee).toBeCloseTo(2.04, 2);
    expect(r.adFee).toBeCloseTo(3.92, 2);
    expect(r.profit).toBeCloseTo(r.revenue - r.ek - r.fee - r.adFee - r.shippingPackaging - r.buyShipping, 1);
    // Ohne Satz je Angebot gilt der EINE globale Satz (Vorgabe 9,2 %), nicht mehr 0: 32,93 x 0,092 x 1,19 = 3,61
    const global = rateOrder({ items: [{ qty: 1, unitPrice: 5.94, ek: 1 }, { qty: 1, unitPrice: 26.99, ek: 8.4 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
    expect(global.adFee).toBeCloseTo(32.93 * 0.092 * 1.19, 2);
    const ohne = rateOrder({ items: [{ qty: 1, unitPrice: 5.94, ek: 1 }, { qty: 1, unitPrice: 26.99, ek: 8.4 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO, adRate: 0 });
    expect(ohne.adFee).toBe(0);
    expect(ohne.profit! - r.profit!).toBeCloseTo(3.92, 1);
  });
  it("schaetzt einen fehlenden EK nach dem Marktwert und gibt trotzdem Sterne, mit Hinweis", () => {
    const r = rateOrder({ items: [{ qty: 1, unitPrice: 12.99, ek: null, ekEstimate: 3 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
    expect(r.complete).toBe(true);
    expect(r.ekEstimated).toBe(true);
    expect(r.ek).toBeCloseTo(3, 2);
    expect(r.stars).not.toBeNull();
    expect(r.hint).toMatch(/Marktwert/);
    // echter EK hat Vorrang vor der Schaetzung
    const echt = rateOrder({ items: [{ qty: 1, unitPrice: 6.99, ek: 2, ekEstimate: 3 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
    expect(echt.ekEstimated).toBe(false);
    expect(echt.ek).toBeCloseTo(2, 2);
  });
  it("Ausland: Brief kompakt international plus Tracking als Porto, Versand vom Kaeufer als Einnahme", () => {
    const base = { items: [{ qty: 1, unitPrice: 8, ek: 2 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO };
    const ausland = rateOrder({ ...base, country: "US", shippingPaid: 6.99 });
    expect(ausland.foreign).toBe(true);
    expect(ausland.postage).toBeCloseTo(1.8 + 3.5, 2);
    expect(ausland.shippingIncome).toBeCloseTo(6.99, 2);
    expect(ausland.profit).toBeCloseTo(8 + 6.99 - 2 - ausland.fee - ausland.adFee - ausland.shippingPackaging - ausland.buyShipping, 1);
    // ohne Wert aus Billbee gilt bei Ausland der uebliche Satz, im Inland keiner
    expect(rateOrder({ ...base, country: "AT", shippingPaid: null }).shippingIncome).toBeCloseTo(6.99, 2);
    expect(rateOrder({ ...base, country: "DE", shippingPaid: null }).shippingIncome).toBe(0);
    expect(rateOrder({ ...base, country: "DE" }).foreign).toBe(false);
  });
  it("eBay-Provision auf Artikel plus Versand vom Kaeufer (Chris, 08.12.: Bestellung USA 7,99 € + 9,99 € Versand)", () => {
    const base = { items: [{ qty: 1, unitPrice: 7.99, ek: 1.49 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO };
    const us = rateOrder({ ...base, country: "US", shippingPaid: 9.99 });
    expect(us.fee).toBeCloseTo((0.1 + (7.99 + 9.99) * 0.049) * 1.19, 2);
    expect(us.fee).toBeCloseTo(1.17, 2);
    // Ohne Kaeufer-Versand (Inland) bleibt es die Provision auf den Artikel.
    expect(rateOrder({ ...base, country: "DE", shippingPaid: 0 }).fee).toBeCloseTo(orderFee(7.99, S, AT, DEFAULT_EBAY_PROMO).fee, 2);
  });
  it("Inland: Standardbrief unter 30 € Warenkorb, ab 30 € Einschreiben Einwurf plus Marke (voller Einwurf)", () => {
    const klein = rateOrder({ items: [{ qty: 1, unitPrice: 4.24, ek: 0.5 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO, country: "DE" });
    expect(klein.postage).toBeCloseTo(0.9725, 2);
    const gross = rateOrder({ items: [{ qty: 1, unitPrice: 32.93, ek: 9.4 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO, country: "DE" });
    expect(gross.postage).toBeCloseTo(1.1 + 2.35, 2);
  });
  it("EK von Hand mit 0 zählt als bekannt (Karte aus dem Display)", () => {
    const base = { settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO };
    const ohne = rateOrder({ ...base, items: [{ qty: 1, unitPrice: 20, ek: 0 }] });
    expect(ohne.complete).toBe(false);
    const mit = rateOrder({ ...base, items: [{ qty: 1, unitPrice: 20, ek: 0, manual: true }] });
    expect(mit.complete).toBe(true);
    expect(mit.ekEstimated).toBe(false);
    expect(mit.ek).toBe(0);
    const teuer = rateOrder({ ...base, items: [{ qty: 1, unitPrice: 20, ek: 0, ekEstimate: 15 }] });
    expect(mit.profit as number).toBeGreaterThan(teuer.profit as number);
  });
});

describe("Auslandsporto: ohne Tracking unter 20 € (Chris, 02.12.2026)", () => {
  const SH = DEFAULT_ORDER_SHIPPING;
  it("EU und Schweiz unter 20 € Artikelwert: ohne Tracking", () => {
    for (const c of ["AT", "IT", "FR", "CH", "se"]) expect(isTrackedForeign(c, 12.59, SH)).toBe(false);
  });
  it("ab 20 € oder außerhalb von EU und Schweiz: mit Tracking", () => {
    expect(isTrackedForeign("AT", 20, SH)).toBe(true);
    expect(isTrackedForeign("AT", 35, SH)).toBe(true);
    expect(isTrackedForeign("US", 5, SH)).toBe(true);
    expect(isTrackedForeign("GB", 5, SH)).toBe(true);
    expect(isTrackedForeign(null, 5, SH)).toBe(true);
  });
  it("Malta geht immer mit Tracking raus", () => {
    expect(isTrackedForeign("MT", 5, SH)).toBe(true);
    expect(isTrackedForeign("mt", 12.59, SH)).toBe(true);
  });
  it("das Porto: 1,80 € ohne Tracking, 5,30 € mit Tracking", () => {
    const klein = orderShipping(1, true, SH, S, SHOP, 12.59, "AT");
    expect(klein.postage).toBeCloseTo(1.8);
    expect(klein.tracked).toBe(false);
    const malta = orderShipping(1, true, SH, S, SHOP, 12.59, "MT");
    expect(malta.postage).toBeCloseTo(5.3);
    expect(malta.tracked).toBe(true);
    const inland = orderShipping(1, false, SH, S, SHOP, 12.59, "DE");
    expect(inland.tracked).toBe(false);
  });
  it("die Bestellung zeigt den Unterschied im Gewinn", () => {
    const base = { items: [{ qty: 1, unitPrice: 12.59, ek: 5.02, ekEstimate: null, title: "x" }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO, shippingPaid: 6.49 } as unknown as Parameters<typeof rateOrder>[0];
    const at = rateOrder({ ...base, country: "AT" });
    const mt = rateOrder({ ...base, country: "MT" });
    expect(at.tracked).toBe(false);
    expect(mt.tracked).toBe(true);
    expect((at.profit ?? 0) - (mt.profit ?? 0)).toBeCloseTo(3.5, 2);
  });
});

describe("Versandart und Positionsrechnung (Review 02.12., B1/B2)", () => {
  it("meldet Standardbrief, Einschreiben und Ausland in `registered`", () => {
    const klein = rateOrder({ items: [{ qty: 1, unitPrice: 5, ek: 1 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
    expect(klein.registered).toBe(false);
    expect(klein.postage).toBeCloseTo(0.9725, 2);
    const gross = rateOrder({ items: [{ qty: 1, unitPrice: 35, ek: 1 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
    expect(gross.registered).toBe(true);
    const aus = rateOrder({ items: [{ qty: 1, unitPrice: 35, ek: 1 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO, country: "FR" });
    expect(aus.registered).toBe(false);
    expect(aus.foreign).toBe(true);
  });
  it("Einschreiben: voller Einwurf, Marke 0,95 / ab 4 Artikeln 1,10 / ab 12 Artikeln 1,80 (Chris, 21.12.)", () => {
    const sh = { ...DEFAULT_ORDER_SHIPPING, domesticStamp: 0.95, domesticRegisteredShare: 0.15 };
    const p = (n: number) => orderShipping(n, false, sh, S, SHOP, 50, "DE").postage;
    expect(p(1)).toBeCloseTo(0.95 + 2.35, 5);
    expect(p(4)).toBeCloseTo(1.1 + 2.35, 5);
    expect(p(12)).toBeCloseTo(1.8 + 2.35, 5);
  });
  it("verteilt die Kosten nach Umsatzanteil, die Positionen ergeben die Rechnung", () => {
    const r = rateOrder({ items: [{ qty: 1, unitPrice: 5.94, ek: 1 }, { qty: 2, unitPrice: 13.5, ek: 8.4 }, { qty: 1, unitPrice: 1.01, ek: 0.3 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO, adRate: 0.1, country: "AT" });
    expect(r.lines).toHaveLength(3);
    const sum = (f: (l: { revenue: number; ek: number; cost: number; profit: number }) => number) => r.lines!.reduce((a, l) => a + f(l), 0);
    expect(sum((l) => l.revenue)).toBeCloseTo(r.revenue, 2);
    expect(sum((l) => l.cost)).toBeCloseTo(r.fee + r.adFee + r.shippingPackaging + r.buyShipping - r.shippingIncome, 2);
    expect(sum((l) => l.profit)).toBeCloseTo(r.profit!, 1);
    // groesserer Umsatz traegt mehr Kosten
    expect(r.lines![1].cost).toBeGreaterThan(r.lines![0].cost);
  });
  it("gibt ohne EK keine Positionsrechnung", () => {
    const r = rateOrder({ items: [{ qty: 1, unitPrice: 3.82, ek: null }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
    expect(r.lines).toBeNull();
  });
});

describe("Umsatzsteuer ab 01.01.2027 (Regel nach Bestelldatum)", () => {
  const VOR = new Date("2026-12-31T22:30:00Z"); // 31.12.2026 23:30 Berlin
  const NACH = new Date("2027-01-02T10:00:00Z");
  const ITEMS = [{ qty: 1, unitPrice: 4.99, ek: 1 }];
  const A = 19 / 119;
  // Beispiel (Inland, Standardbrief, 4,99 EUR, EK 1,00, ohne Anzeigen, normale Gebuehr, keine Aktion):
  //   USt 0,7967 | Gebuehr netto 0,45/1,19 + 4,99 x 11 % = 0,9271 | EK netto 1 - 50 % x 19/119 = 0,9202
  //   Anzeigen: globaler Satz 9,2 % netto = 0,46 | Porto 0,9725 (keine USt) | Verpackung netto = Verpackung brutto / 1,19 (die Rechnung steht im Test)
  it("31.12.2026 bleibt Kleinunternehmer (wie bisher), 02.01.2027 hat USt", () => {
    const alt = rateOrder({ items: ITEMS, settings: S, shop: SHOP, placedAt: VOR });
    const neu = rateOrder({ items: ITEMS, settings: S, shop: SHOP, placedAt: NACH });
    expect(alt.vatRegime).toBe("klein");
    expect(alt.ust).toBe(0);
    expect(alt.fee).toBeCloseTo(0.45 + 4.99 * 0.11 * 1.19, 2);
    expect(alt.ek).toBeCloseTo(1, 2);
    expect(alt.marginPct).toBeCloseTo(alt.profit! / 4.99, 2);
    expect(neu.vatRegime).toBe("regel");
    expect(neu.ust).toBeCloseTo(4.99 * A, 2);
    expect(neu.fee).toBeCloseTo(0.45 / 1.19 + 4.99 * 0.11, 2);
    expect(neu.ek).toBeCloseTo(1 - 0.5 * A, 2);
    expect(neu.postage).toBeCloseTo(0.9725, 2); // Porto ohne USt (Erwartungswert: 85 % x 0,95 + 15 % x 1,10)
    expect(neu.packaging).toBeCloseTo(217 / 2850 / 1.19, 2); // Jahreskosten 217 / 2850 Stueck, netto /1,19
    const expected = 4.99 - 4.99 * A - (0.45 / 1.19 + 4.99 * 0.11) - (1 - 0.5 * A) - neu.adFee - neu.postage - neu.packaging - neu.buyShipping;
    expect(neu.profit!).toBeCloseTo(expected, 1);
    expect(neu.marginPct!).toBeCloseTo(neu.profit! / (4.99 / 1.19), 1); // profit ist auf Cent gerundet
    // bei gleicher Bestellung ist der Gewinn nach USt kleiner als beim Kleinunternehmer
    expect(neu.profit!).toBeLessThan(alt.profit!);
  });
  it("regelt nach placedAt, nicht nach settings.umsatzsteuer", () => {
    const mitRegel = { ...S, umsatzsteuer: { satz: 0.19, ekMitRechnung: 0.5 } };
    const r = rateOrder({ items: ITEMS, settings: mitRegel, shop: SHOP, placedAt: VOR });
    expect(r.vatRegime).toBe("klein");
    expect(r.ust).toBe(0);
    expect(r.profit).toBeCloseTo(rateOrder({ items: ITEMS, settings: S, shop: SHOP, placedAt: VOR }).profit!, 10);
  });
  it("Kaeufer-Versand ist umsatzsteuerpflichtig (Ausland, 6,99)", () => {
    const r = rateOrder({ items: [{ qty: 1, unitPrice: 10, ek: 2 }], settings: S, shop: SHOP, placedAt: NACH, country: "FR" });
    expect(r.shippingIncome).toBeCloseTo(6.99, 2);
    expect(r.ust).toBeCloseTo((10 + 6.99) * A, 2);
    const expected = 10 + 6.99 - r.ust - r.ek - r.fee - r.adFee - r.postage - r.packaging - r.buyShipping;
    expect(r.profit!).toBeCloseTo(expected, 1);
    expect(r.marginPct!).toBeCloseTo(r.profit! / ((10 + 6.99) / 1.19), 2);
  });
  it("Anzeigen netto ohne 1,19", () => {
    const alt = rateOrder({ items: ITEMS, settings: S, shop: SHOP, placedAt: VOR, adRate: 0.1 });
    const neu = rateOrder({ items: ITEMS, settings: S, shop: SHOP, placedAt: NACH, adRate: 0.1 });
    expect(alt.adFee).toBeCloseTo(4.99 * 0.1 * 1.19, 2);
    expect(neu.adFee).toBeCloseTo(4.99 * 0.1, 2);
  });
  it("Aktion (bis 31.03.2027) rechnet mit USt netto: (0,10 + 4,9 %) ohne 1,19", () => {
    const { fee, kind } = orderFee(4.99, S, NACH, DEFAULT_EBAY_PROMO);
    expect(kind).toBe("aktion");
    expect(fee).toBeCloseTo(0.1 + 4.99 * 0.049, 6);
    const r = rateOrder({ items: ITEMS, settings: S, shop: SHOP, placedAt: NACH, promo: DEFAULT_EBAY_PROMO });
    expect(r.feeKind).toBe("aktion");
    expect(r.ust).toBeGreaterThan(0);
    // 31.12.2026 mit Aktion: weiter brutto wie bisher
    expect(orderFee(4.99, S, VOR, DEFAULT_EBAY_PROMO).fee).toBeCloseTo((0.1 + 4.99 * 0.049) * 1.19, 6);
    // nach dem Ende der Aktion (01.04.2027) wieder normale Gebuehr, aber netto
    const spaet = orderFee(4.99, S, new Date("2027-04-01T10:00:00Z"), DEFAULT_EBAY_PROMO);
    expect(spaet.kind).toBe("normal");
    expect(spaet.fee).toBeCloseTo(0.45 / 1.19 + 4.99 * 0.11, 6);
  });
  it("Summe der Positionen ergibt den Gewinn (mit USt, EK-Vorsteuer, Versand)", () => {
    const r = rateOrder({ items: [{ qty: 1, unitPrice: 5.94, ek: 1 }, { qty: 2, unitPrice: 13.5, ek: 8.4 }, { qty: 1, unitPrice: 1.01, ek: 0.3 }], settings: S, shop: SHOP, placedAt: NACH, promo: DEFAULT_EBAY_PROMO, adRate: 0.1, country: "AT" });
    expect(r.vatRegime).toBe("regel");
    expect(r.lines).toHaveLength(3);
    const sum = (f: (l: { revenue: number; ek: number; cost: number; profit: number }) => number) => r.lines!.reduce((a, l) => a + f(l), 0);
    expect(sum((l) => l.revenue)).toBeCloseTo(r.revenue, 2);
    expect(sum((l) => l.ek)).toBeCloseTo(r.ek, 1);
    expect(sum((l) => l.cost)).toBeCloseTo(r.fee + r.adFee + r.ust + r.shippingPackaging + r.buyShipping - r.shippingIncome, 1);
    expect(Math.abs(sum((l) => l.profit) - r.profit!)).toBeLessThan(0.02);
  });
  it("Verlust-Hinweis nennt die Umsatzsteuer erst ab 2027", () => {
    const teuer = [{ qty: 1, unitPrice: 3, ek: 5 }];
    expect(rateOrder({ items: teuer, settings: S, shop: SHOP, placedAt: VOR }).hint).not.toMatch(/Umsatzsteuer/);
    expect(rateOrder({ items: teuer, settings: S, shop: SHOP, placedAt: NACH }).hint).toMatch(/Umsatzsteuer/);
  });
});

describe("Steuertopf je Position ab 2027 (§ 25a, 19 %, gemischt)", () => {
  const NACH = new Date("2027-01-02T10:00:00Z");
  const basis = (items: { qty: number; unitPrice: number; ek: number; stk25a?: number }[], versand = 6.49) =>
    rateOrder({ items, settings: S, shop: SHOP, placedAt: NACH, promo: DEFAULT_EBAY_PROMO, country: "DE", shippingPaid: versand });

  it("reine § 25a-Bestellung: USt 19/119 auf (Verkauf + Versand − EK), EK voll", () => {
    const r = basis([{ qty: 1, unitPrice: 59.99, ek: 29, stk25a: 1 }]);
    expect(r.topf).toBe("25a");
    expect(r.ek).toBeCloseTo(29, 2);
    expect(r.ust).toBeCloseTo(((59.99 + 6.49 - 29) * 19) / 119, 2);
    expect(r.ust).toBeCloseTo(5.98, 2);
    expect(r.lines?.[0].ust).toBeCloseTo(r.ust, 2);
  });

  it("ohne Topf-Angabe bleibt die pauschale Rechnung (halbe Vorsteuer)", () => {
    const r = basis([{ qty: 1, unitPrice: 59.99, ek: 29 }]);
    expect(r.topf).toBeNull();
    expect(r.ust).toBeCloseTo(((59.99 + 6.49) * 19) / 119, 2);
    expect(r.ek).toBeCloseTo(26.68, 2);
  });

  it("19-%-Bestellung: USt auf alles, EK netto wie bisher", () => {
    const r = basis([{ qty: 1, unitPrice: 20, ek: 5, stk25a: 0 }]);
    expect(r.topf).toBe("regel");
    expect(r.ust).toBeCloseTo(((20 + 6.49) * 19) / 119, 2);
  });

  it("gemischt: § 25a auf die Marge, 19er voll samt Versand", () => {
    const r = basis([{ qty: 1, unitPrice: 30, ek: 10, stk25a: 1 }, { qty: 1, unitPrice: 20, ek: 4, stk25a: 0 }]);
    expect(r.topf).toBe("gemischt");
    expect(r.ust).toBeCloseTo(((30 - 10 + 20 + 6.49) * 19) / 119, 2);
    const summe = r.lines!.reduce((s, l) => s + (l.ust ?? 0), 0);
    expect(summe).toBeCloseTo(r.ust, 2);
  });

  it("negative Marge wird nie zu negativer USt", () => {
    const r = basis([{ qty: 1, unitPrice: 5, ek: 20, stk25a: 1 }], 0);
    expect(r.ust).toBe(0);
  });

  it("vor 2027 unverändert (keine USt, kein Topf)", () => {
    const r = rateOrder({ items: [{ qty: 1, unitPrice: 10, ek: 3, stk25a: 1 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
    expect(r.topf).toBeNull();
    expect(r.ust).toBe(0);
  });
});

describe("Käuferversand bei mehreren Artikeln", () => {
  const NACH = new Date("2027-01-02T10:00:00Z");
  const karten = (n: number, versand: number | null) =>
    rateOrder({ items: [{ qty: n, unitPrice: 5, ek: 1 }], settings: S, shop: SHOP, placedAt: NACH, promo: DEFAULT_EBAY_PROMO, country: "AT", shippingPaid: versand });

  it("plausibel: 6,49 + 13 × 0,25 = 9,74 für 14 Karten; 14 × 6,49 nicht", () => {
    expect(versandPlausibel(9.74, 14)).toBe(true);
    expect(versandPlausibel(90.86, 14)).toBe(false);
    expect(versandPlausibel(12.98, 2)).toBe(false);
    expect(versandPlausibel(6.74, 2)).toBe(true);
    expect(versandPlausibel(null, 5)).toBe(true);
  });
  it("echter Wert zählt, ein unglaubwürdiger fällt auf Grundsatz + 0,25 € je weiterem Artikel zurück", () => {
    expect(karten(14, 9.74).shippingIncome).toBeCloseTo(9.74, 2);
    expect(karten(14, 90.86).shippingIncome).toBeCloseTo(6.99 + 13 * 0.25, 2);
    expect(karten(3, null).shippingIncome).toBeCloseTo(6.99 + 0.5, 2);
  });
});
