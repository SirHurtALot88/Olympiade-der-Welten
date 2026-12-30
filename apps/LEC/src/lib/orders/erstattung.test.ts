import { describe, expect, it } from "vitest";
import { LIVE_COST_SETTINGS } from "../pricing/costSettings";
import { DEFAULT_EBAY_PROMO, rateOrder } from "./rating";
import { grundVorschlag, istVoll, wendeErstattungAn, type ErstattungInfo } from "./erstattung";
import { ausEbayBestellung, refundsJeBestellung } from "./erstattungDb";

const S = LIVE_COST_SETTINGS;
const SHOP = { units365d: 2850, unitsAtOrAboveThreshold: 20 };
const AT = new Date("2026-12-17T10:00:00Z");
const items = [
  { title: "Karte A", qty: 1, unitPrice: 4.99 },
  { title: "Karte B", qty: 1, unitPrice: 3.99 },
];
const basis = () => rateOrder({ items: [{ qty: 1, unitPrice: 4.99, ek: 1.5 }, { qty: 1, unitPrice: 3.99, ek: 1 }], settings: S, shop: SHOP, placedAt: AT, promo: DEFAULT_EBAY_PROMO });
const info = (x: Partial<ErstattungInfo>): ErstattungInfo => ({
  ref: "X",
  netto: 7.5,
  brutto: 8.98,
  gesamt: 8.98,
  erstattetAm: "2026-12-29T10:00:00Z",
  versandt: true,
  storniert: false,
  positionen: [],
  grund: "weg",
  offen: false,
  quelle: "auto",
  zurueckgeholt: false,
  ...x,
});

describe("grundVorschlag", () => {
  it("nie versandt: Karte ist noch da, sicher", () => {
    expect(grundVorschlag({ versandt: false, storniert: true, brutto: 5, gesamt: 5, positionen: [] })).toEqual({ grund: "zurueck", sicher: true });
  });
  it("Teilerstattung ohne volle Position: Kulanz, Karte bleibt beim Käufer, sicher", () => {
    expect(grundVorschlag({ versandt: true, storniert: false, brutto: 1.57, gesamt: 87, positionen: [{ titel: "a", betrag: 1.57, voll: false }] })).toEqual({ grund: "weg", sicher: true });
  });
  it("voll erstattet nach Versand: Vorschlag Karte weg, Chris entscheidet", () => {
    expect(grundVorschlag({ versandt: true, storniert: false, brutto: 12.97, gesamt: 12.97, positionen: [] })).toEqual({ grund: "weg", sicher: false });
  });
});

describe("wendeErstattungAn", () => {
  it("voll erstattet, Karte weg: kein Umsatz, Einkauf und Porto bleiben als Verlust", () => {
    const r0 = basis();
    const r = wendeErstattungAn(r0, items, info({}), AT);
    expect(r.revenue).toBe(0);
    expect(r.shippingIncome).toBe(0);
    expect(r.ek).toBeCloseTo(r0.ek, 2);
    expect(r.shippingPackaging).toBeCloseTo(r0.shippingPackaging, 2);
    // Gebührengutschrift 8,98 − 7,50 = 1,48
    expect(r.fee).toBeCloseTo(Math.max(0, r0.fee - 1.48), 2);
    expect(r.profit!).toBeLessThan(0);
    expect(r.loss).toBe(true);
    expect(r.lines!.reduce((s, l) => s + l.profit, 0)).toBeCloseTo(r.profit!, 1);
  });
  it("voll erstattet, Karte wieder da: Einkauf zählt nicht", () => {
    const r = wendeErstattungAn(basis(), items, info({ grund: "zurueck" }), AT);
    expect(r.ek).toBe(0);
    expect(r.revenue).toBe(0);
    expect(r.profit!).toBeLessThan(0);
    expect(r.profit!).toBeGreaterThan(-5);
  });
  it("Storno vor Versand: kein Porto, keine Anzeigengebühr", () => {
    const r = wendeErstattungAn(basis(), items, info({ grund: "zurueck", versandt: false, netto: 8.98 }), AT);
    expect(r.shippingPackaging).toBe(0);
    expect(r.adFee).toBe(0);
    expect(r.ek).toBe(0);
  });
  it("Teilerstattung: nur der Betrag fällt weg, Einkauf bleibt", () => {
    const r0 = basis();
    const r = wendeErstattungAn(r0, items, info({ brutto: 1.5, netto: 1.5, gesamt: 8.98 }), AT);
    expect(r.revenue).toBeCloseTo(r0.revenue - 1.5, 2);
    expect(r.ek).toBeCloseTo(r0.ek, 2);
    expect(r.profit!).toBeCloseTo(r0.profit! - 1.5, 1);
  });
  it("Karte wieder da bei einer voll erstatteten Position: nur deren Einkauf fällt weg", () => {
    const r0 = basis();
    const r = wendeErstattungAn(r0, items, info({ grund: "zurueck", brutto: 4.99, netto: 4.5, gesamt: 8.98, positionen: [{ titel: "Karte A", betrag: 4.99, voll: true }] }), AT);
    expect(r.ek).toBeCloseTo(r0.lines![1].ek, 2);
  });
  it("ab 2027 sinkt die Umsatzsteuer mit", () => {
    const at = new Date("2027-01-05T10:00:00Z");
    const r0 = rateOrder({ items: [{ qty: 1, unitPrice: 10, ek: 2 }], settings: S, shop: SHOP, placedAt: at, promo: DEFAULT_EBAY_PROMO });
    const r = wendeErstattungAn(r0, [{ title: "a", qty: 1, unitPrice: 10 }], info({ brutto: 10, netto: 9, gesamt: 10 }), at);
    expect(r0.ust).toBeGreaterThan(0);
    expect(r.ust).toBe(0);
  });
});

describe("eBay-Angaben", () => {
  it("summiert REFUND je Bestellung, Verkäufe zählen nicht", () => {
    const m = refundsJeBestellung([
      { orderId: "1", typ: "SALE", datum: "2026-12-01", betrag: 10, gebuehr: 1 },
      { orderId: "1", typ: "REFUND", datum: "2026-12-05", betrag: -9.2, gebuehr: 0 },
      { orderId: "2", typ: "REFUND", datum: "2026-12-06", betrag: -1.57, gebuehr: 0 },
    ]);
    expect(m.get("1")).toEqual({ netto: 9.2, datum: "2026-12-05", verkaufNetto: 10 });
    expect(m.get("2")?.verkaufNetto).toBeNull();
    expect(m.get("2")?.netto).toBe(1.57);
  });
  it("liest Erstattung, Summe, Positionen und Versand aus der Bestellung", () => {
    const a = ausEbayBestellung(
      {
        orderFulfillmentStatus: "FULFILLED",
        pricingSummary: { total: { value: "12.97" } },
        paymentSummary: { refunds: [{ amount: { value: "12.97" }, refundStatus: "REFUNDED" }] },
        lineItems: [{ title: "Karte A", lineItemCost: { value: "4.99" }, refunds: [{ amount: { value: "4.99" } }] }],
      },
      11.5
    );
    expect(a).toMatchObject({ brutto: 12.97, gesamt: 12.97, versandt: true, storniert: false });
    expect(a.positionen).toEqual([{ titel: "Karte A", betrag: 4.99, voll: true }]);
    expect(istVoll({ brutto: a.brutto, gesamt: a.gesamt, positionen: a.positionen })).toBe(true);
    expect(ausEbayBestellung(null, 3).brutto).toBe(3);
  });
  it("erkennt eine volle Erstattung am abgezogenen Betrag, auch ohne Erstattungsangaben in der Bestellung", () => {
    const o = { orderFulfillmentStatus: "FULFILLED", pricingSummary: { total: { value: "6.99" } }, lineItems: [{ title: "Karte A", lineItemCost: { value: "6.99" } }] };
    // Verkaufsgutschrift 6,40, abgezogen 6,46 (inkl. einbehaltener Festgebühr): voll, der Käufer bekam 6,99 zurück.
    const voll = ausEbayBestellung(o, 6.46, 6.4);
    expect(voll).toMatchObject({ brutto: 6.99, gesamt: 6.99 });
    expect(voll.positionen).toEqual([{ titel: "Karte A", betrag: 6.99, voll: true }]);
    expect(grundVorschlag(voll)).toEqual({ grund: "weg", sicher: false });
    // Abgezogen nur 1,57 von 6,40: Teilerstattung, Kulanz.
    const teil = ausEbayBestellung(o, 1.57, 6.4);
    expect(teil).toMatchObject({ brutto: 1.57, positionen: [] });
    expect(grundVorschlag(teil)).toEqual({ grund: "weg", sicher: true });
    // Storniert: immer voll.
    expect(ausEbayBestellung({ ...o, orderFulfillmentStatus: "NOT_STARTED", cancelStatus: { cancelState: "CANCELED" } }, 6.2, null)).toMatchObject({ brutto: 6.99, versandt: false, storniert: true });
  });
});
