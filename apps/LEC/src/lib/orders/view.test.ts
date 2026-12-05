import { describe, expect, it } from "vitest";
import { LIVE_COST_SETTINGS } from "../pricing/costSettings";
import { DEFAULT_ORDER_SHIPPING } from "./rating";
import { ekKey, itemLabel, shortTitle, singleItemLabel, todoFor, viewOrder, type OrderItemView, type OrdersContext } from "./view";

const item = (title: string, answer: "ja" | "nein" | "abwarten" | "unklar"): OrderItemView => ({
  articleId: "a", title, shortTitle: shortTitle(title), qty: 1, unitPrice: 5, ek: 1, ekEstimated: false, ekManual: false, marginPct: 0.5, stock: 1, hasImage: false, imageVersion: "1", line: null, verdict: { answer, label: answer, reason: "" }, cardmarketUrl: null, reorderQty: null, reorderedAt: null, reorderedQty: null, priceStepLine: null,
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
    expect(t).toEqual({ kind: "nachbestellen", text: "Nachbestellen: Alpha" });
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
    const v = viewOrder(order(5.9, 5.9), ctx(new Map([["a1", row]])));
    expect(v.rating.profit).toBeLessThanOrEqual(0);
    expect(v.items[0].verdict?.answer).toBe("nein");
    expect(v.items[0].verdict?.reason).toMatch(/nichts übrig/);
    const gut = viewOrder(order(1, 1), ctx(new Map([["a1", row]])));
    expect(gut.items[0].verdict?.answer).toBe("ja");
    expect(gut.items[0].verdict?.reason).toContain(`Gewinn ${gut.items[0].line!.profit.toFixed(2).replace(".", ",")} € je Stück`);
  });
});
