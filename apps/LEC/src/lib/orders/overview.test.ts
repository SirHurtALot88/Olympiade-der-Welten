import { describe, expect, it } from "vitest";
import { groupByDay } from "./days";
import { monthSeries, todoEntries, topSellersThisWeek } from "./overview";
import type { OrderView } from "./view";

type It = { articleId: string | null; title: string; shortTitle: string; qty: number; unitPrice: number; stock: number | null; verdict: { answer: string } | null; line: { revenue: number } | null };
const item = (p: Partial<It> & { title: string }): It => ({ articleId: p.title, shortTitle: p.title.replace(/^.*?-DE\d+\s+/, ""), qty: 1, unitPrice: 5, stock: 3, verdict: null, line: null, ...p });
const order = (id: string, placedAt: string, items: It[], r: { revenue?: number; profit?: number | null; loss?: boolean; complete?: boolean } = {}) =>
  ({ id, placedAt, items, rating: { revenue: r.revenue ?? 10, shippingIncome: 0, ek: 4, profit: r.profit === undefined ? 3 : r.profit, ekEstimated: false, loss: r.loss ?? false, complete: r.complete ?? true } }) as unknown as OrderView;

describe("monthSeries", () => {
  const orders = [order("a", "2026-12-05T09:00:00Z", [], { revenue: 20, profit: 8 }), order("b", "2026-12-03T09:00:00Z", [], { revenue: 10, profit: null }), order("c", "2026-11-30T09:00:00Z", [], { revenue: 99, profit: 50 })];
  const s = monthSeries(groupByDay(orders), "2026-12-05", 2);
  it("jeder Tag des Monats, Zukunft ohne Zahlen", () => {
    expect(s).toHaveLength(31);
    expect(s[4]).toMatchObject({ key: "2026-12-05", revenue: 20, profit: 8, gewinn: 6, future: false });
    expect(s[5]).toMatchObject({ future: true, profit: null, gewinn: null });
  });
  it("Tag ohne Bestellung kostet die Fixkosten, Tag ohne EK bleibt offen", () => {
    expect(s[0]).toMatchObject({ revenue: 0, profit: 0, gewinn: -2 });
    expect(s[2]).toMatchObject({ revenue: 10, profit: null, gewinn: null });
  });
  it("Vormonat zählt nicht", () => {
    expect(s.reduce((a, d) => a + d.revenue, 0)).toBe(30);
  });
});

describe("todoEntries", () => {
  const ash = item({ title: "RA03-DE009 Ash Blossom", articleId: "ash", stock: 1, verdict: { answer: "ja" } });
  const maxx = item({ title: "RA02-DE001 Maxx C", articleId: "maxx", stock: 0, verdict: { answer: "ja" } });
  const orders = [
    order("o1", "2026-12-05T10:00:00Z", [ash]),
    order("o2", "2026-12-04T10:00:00Z", [ash, maxx]),
    order("o3", "2026-12-04T09:00:00Z", [item({ title: "PHRA-DE006 Fenrir" })], { loss: true, profit: -0.8 }),
    order("o4", "2026-11-20T09:00:00Z", [item({ title: "X-DE001 Alt" })], { loss: true, profit: -1 }),
    order("o5", "2026-12-01T09:00:00Z", [item({ title: "Y-DE001 Offen" })], { complete: false, profit: null }),
  ];
  const t = todoEntries(orders, "2026-12-05");
  it("Nachbestellen je Artikel einmal, aus der neuesten Bestellung, mit Bestand", () => {
    const n = t.filter((e) => e.kind === "nachbestellen");
    expect(n.map((e) => e.href)).toEqual(["/bestellungen/o1", "/bestellungen/o2"]);
    expect(n[0].label).toBe("Ash Blossom RA03");
    expect(n[0].note).toBe("nachbestellen · letztes Stück");
    expect(n[1].note).toBe("nachbestellen · 0 im Lager");
  });
  it("Verluste nur der letzten sieben Tage, dazu die Bestellungen ohne EK", () => {
    expect(t.filter((e) => e.kind === "verlust").map((e) => e.href)).toEqual(["/bestellungen/o3"]);
    expect(t.find((e) => e.kind === "verlust")?.note).toBe("Preis prüfen · −0,80 €");
    expect(t.find((e) => e.kind === "ek")).toMatchObject({ label: "1 Bestellung ohne EK", href: "/bestellungen/o5" });
  });
});

describe("topSellersThisWeek", () => {
  it("ab Montag, nach Stück, dann Umsatz", () => {
    const orders = [
      order("a", "2026-12-05T10:00:00Z", [item({ title: "YS18-DE001 3x Marshmallon", articleId: "m", qty: 2, line: { revenue: 9 } })]),
      order("b", "2026-12-01T10:00:00Z", [item({ title: "YS18-DE001 3x Marshmallon", articleId: "m", qty: 1, line: { revenue: 4.5 } }), item({ title: "RA03-DE009 Ash", articleId: "ash", qty: 3, line: { revenue: 118 } })]),
      order("c", "2026-11-29T10:00:00Z", [item({ title: "Z-DE001 Alt", articleId: "z", qty: 9 })]),
    ];
    const top = topSellersThisWeek(orders, "2026-12-05");
    expect(top.map((x) => x.key)).toEqual(["ash", "m"]);
    expect(top[1]).toMatchObject({ qty: 3, revenue: 13.5, orders: 2 });
  });
});
