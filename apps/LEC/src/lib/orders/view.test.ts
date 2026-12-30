import { describe, expect, it } from "vitest";
import { LIVE_COST_SETTINGS } from "../pricing/costSettings";
import { DEFAULT_ORDER_SHIPPING } from "./rating";
import { ekKey, itemLabel, shortTitle, singleItemLabel, todoFor, viewOrder, type OrderItemView, type OrdersContext } from "./view";

const item = (title: string, answer: "ja" | "nein" | "abwarten" | "unklar"): OrderItemView => ({
  articleId: "a", title, shortTitle: shortTitle(title), qty: 1, unitPrice: 5, ek: 1, ekEstimated: false, ekManual: false, marginPct: 0.5, stock: 1, hasImage: false, imageVersion: "1",
  cmUrl: null, line: null, verdict: { answer, label: answer, reason: "" }, reorderedAt: null, reorderedQty: null,
});

describe("shortTitle", () => {
  it("laesst nur den Kartennamen uebrig", () => {
    expect(shortTitle("3x Yu-Gi-Oh! DLCS-DE001 Legendärer Ritter Timaeus Critias Hermos UR NM 1st Ed")).toBe("Legendärer Ritter Timaeus Critias Hermos");
    expect(shortTitle("Yu-Gi-Oh! MZMU-DE012 Timaeus der vereinte magische Drache Ultra Rare 1st NM")).toBe("Timaeus der vereinte magische Drache");
    expect(shortTitle("Irgendein Titel")).toBe("Irgendein Titel");
  });
});

describe("todoFor", () => {
  it("nennt zuerst, was nachbestellt werden soll", () => {
    const t = todoFor([item("Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", "ja"), item("Yu-Gi-Oh! AAAA-DE002 Beta Rare NM", "abwarten")]);
    expect(t).toEqual({ kind: "nachbestellen", text: "Einkauf: Alpha" });
  });
  it("fasst mehr als zwei zusammen", () => {
    const t = todoFor(["A", "B", "C", "D"].map((n) => item(`Yu-Gi-Oh! AAAA-DE00${n.charCodeAt(0) - 64} ${n}name Rare NM`, "ja")));
    expect(t.text).toContain("und 2 weitere");
  });
  it("EK eintragen vor nichts zu tun, sonst nichts zu tun", () => {
    expect(todoFor([item("Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", "unklar")]).kind).toBe("pruefen");
    expect(todoFor([item("Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", "abwarten")])).toEqual({ kind: "nichts", text: "Nichts zu tun, Bestand reicht" });
    expect(todoFor([item("Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", "nein")])).toEqual({ kind: "nichts", text: "Nichts zu tun, kein Nachbestellen nötig" });
  });
  it("nennt einen verkauften Ladenhueter beim Namen", () => {
    const it1 = { ...item("Yu-Gi-Oh! OLD-DE005 Ladenhüter der Zeit Rare NM 1st", "nein"), verdict: { answer: "nein" as const, label: "n", reason: "Ladenhüter: seit über 36 Monaten eingestellt." } };
    expect(todoFor([it1])).toEqual({ kind: "nichts", text: "Ladenhüter verkauft (Ladenhüter der Zeit), nicht nachbestellen" });
  });
});

describe("itemLabel", () => {
  it("Set-Code, Kurzname und Seltenheit", () => {
    expect(itemLabel("3x Yu-Gi-Oh! LEDD-DEA04 Robe des Magiers Common NM")).toBe("3x LEDD-DEA04 · Robe des Magiers · Common");
    expect(itemLabel("Yu-Gi-Oh! MZMI-DE014 Clorless Chaoskönig der Finsteren Welt Super Rare NM 1st")).toBe("MZMI-DE014 · Clorless Chaoskönig der Finsteren Welt · Super Rare");
  });
  it("nur bei genau einer Position, mit Menge", () => {
    expect(singleItemLabel([{ title: "Yu-Gi-Oh! MZMI-DE014 Clorless Super Rare NM", qty: 1 }])).toMatch(/^MZMI-DE014/);
    expect(singleItemLabel([{ title: "Yu-Gi-Oh! MZMI-DE014 Clorless Super Rare NM", qty: 2 }])).toMatch(/^2× /);
    expect(singleItemLabel([{ title: "a", qty: 1 }, { title: "b", qty: 1 }])).toBeNull();
  });
});

/** Vor Dezember 2026: das Urteil rechnet noch nach der Regel des Bestelldatums. */
const VOR_REGEL = new Date("2026-11-20T12:00:00Z");

describe("viewOrder: EK-Rangfolge und Urteil (B3/B4)", () => {
  const ctx = (rows: Map<string, unknown> = new Map()) => ({ shop: null, promo: null, adRate: 0, shipping: DEFAULT_ORDER_SHIPPING, settings: LIVE_COST_SETTINGS, rows, ekOverrides: new Map<string, number>() }) as unknown as OrdersContext;
  const order = (ekAtSale: number | null, currentEk: number | null, unitPrice = 6) => ({
    id: "o1", ref: "R1", placedAt: new Date("2026-12-01T10:00:00Z"), country: null,
    items: [{ articleId: "a1", title: "Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", qty: 1, unitPrice, ekAtSale, article: { currentEk, stock: 2, imageFile: "x.jpg", imageGuid: "g1" } }],
  });
  const row = { articleId: "a1", active: true, ekMissing: false, stock: 2, windows: { "90": { qty: 4 }, "365": { qty: 12 } }, stockMonthsCover: 2, today: { profitPerUnit: 3, marginPct: 0.5 }, reorderDue: true, nameRaw: "Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", setCode: "AAAA-DE001" };

  it("EK zum Verkaufszeitpunkt vor dem heutigen EK, Hand-EK davor", () => {
    expect(viewOrder(order(1.5, 4), ctx()).items[0].ek).toBe(1.5);
    expect(viewOrder(order(null, 4), ctx()).items[0].ek).toBe(4);
    const c = ctx();
    (c.ekOverrides as Map<string, number>).set(ekKey("R1", "Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM"), 0.2);
    expect(viewOrder(order(1.5, 4), c).items[0].ek).toBe(0.2);
    expect(viewOrder(order(1.5, 4), ctx()).items[0].imageVersion).toBe("g1");
  });
  it("rechnet das Urteil mit dem Gewinn der Bestellung neu und uebernimmt es, auch wenn es kippt", () => {
    const v = viewOrder(order(5.9, 5.9), ctx(new Map([["a1", row]])), VOR_REGEL);
    expect(v.rating.profit).toBeLessThanOrEqual(0);
    expect(v.items[0].verdict?.answer).toBe("nein");
    expect(v.items[0].verdict?.reason).toMatch(/nichts übrig/);
    const gut = viewOrder(order(1, 1), ctx(new Map([["a1", row]])), VOR_REGEL);
    expect(gut.items[0].verdict?.answer).toBe("ja");
    expect(gut.items[0].verdict?.reason).toContain(`Gewinn ${gut.items[0].line!.profit.toFixed(2).replace(".", ",")} € je Stück`);
  });
});

describe("Nachbestell-Urteil rechnet mit der Regel, unter der der Nachkauf verkauft wird (R8)", () => {
  const ctx = (rows: Map<string, unknown>) => ({ shop: null, promo: null, adRate: 0, shipping: DEFAULT_ORDER_SHIPPING, settings: LIVE_COST_SETTINGS, rows, ekOverrides: new Map<string, number>() }) as unknown as OrdersContext;
  const row = { articleId: "a1", active: true, ekMissing: false, stock: 0, windows: { "90": { qty: 6 }, "365": { qty: 20 } }, stockMonthsCover: 0, today: { profitPerUnit: 1, marginPct: 0.3 }, reorderDue: true, nameRaw: "Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", setCode: "AAAA-DE001" };
  // Einzelbestellung 3,99 €, EK 1,20 €, ohne Aktion und Anzeigen, Inland: DB II Kleinunternehmer +0,22 €, Regel 2027 -0,16 €
  const order = { id: "o1", ref: "R1", placedAt: new Date("2026-12-02T10:00:00Z"), country: null, items: [{ articleId: "a1", title: "Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", qty: 1, unitPrice: 3.99, ekAtSale: 1.2, article: { currentEk: 1.2, stock: 0, imageFile: null, imageGuid: null } }] };

  it("ab Dezember 2026: die Rechnung der Bestellung bleibt Kleinunternehmer (Gewinn positiv), das Urteil rechnet mit Regel 2027", () => {
    const dez = viewOrder(order, ctx(new Map([["a1", row]])), new Date("2026-12-05T12:00:00Z"));
    expect(dez.rating.vatRegime).toBe("klein");
    expect(dez.rating.profit).toBeGreaterThan(0);
    expect(dez.items[0].verdict?.answer).toBe("nein");
  });
  it("vor Dezember 2026 gilt noch die Regel des Bestelldatums", () => {
    const nov = viewOrder({ ...order, placedAt: new Date("2026-11-10T10:00:00Z") }, ctx(new Map([["a1", row]])), new Date("2026-11-20T12:00:00Z"));
    expect(nov.items[0].verdict?.answer).toBe("ja");
  });
});

import { bestellungFuerSpiel } from "./view";
describe("bestellungFuerSpiel (Spielfilter)", () => {
  const row = { shippingPaid: 4, items: [{ title: "Yu-Gi-Oh! RA04-DE050 Fuwalos NM", qty: 1, unitPrice: 6 }, { title: "Pokémon Glurak EX 199/165 NM", qty: 2, unitPrice: 3 }] };
  it("ohne Filter unveraendert", () => expect(bestellungFuerSpiel(row, null)).toBe(row));
  it("behaelt nur die Positionen des Spiels und verteilt den Versand nach Umsatz", () => {
    const y = bestellungFuerSpiel(row, "yugioh")!;
    const p = bestellungFuerSpiel(row, "pokemon")!;
    expect(y.items).toHaveLength(1);
    expect(p.items).toHaveLength(1);
    expect(y.shippingPaid! + p.shippingPaid!).toBeCloseTo(4);
    expect(bestellungFuerSpiel(row, "magic")).toBeNull();
  });
});
