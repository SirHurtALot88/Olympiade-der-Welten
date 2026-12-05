import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildImportPlan } from "./importPlan";
import type { BillbeeImportResult, BillbeeRow } from "../importers/billbee";
import { mapOrders } from "../billbee/map";
import { normalizeArticleName } from "../parsing/name";
import { extractSetCode } from "../parsing/setCode";
import { DEFAULT_COST_SETTINGS } from "../pricing/costSettings";
import { REGEL_UST, ustAnteil } from "../tax/regime";
import { buildDashboardViewModel, umsatzNetto, type ArticleAggregate, type WindowAggregate } from "../dashboard/viewModel";
import { sumWindow } from "../cockpit/windowSums";
import { buildBridge } from "../cockpit/bridge";

// Die Uhr steht im Februar 2027: Importdatum nach Beginn der Regelbesteuerung, das 365-Tage-Fenster umfasst Dezember und Januar.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-02-10T12:00:00Z"));
});
afterAll(() => vi.useRealTimers());

const NAME = "Yu-Gi-Oh! TST-DE901 Jahreswechselkarte";
const KEY = normalizeArticleName(NAME).normalized;
// 2,38 € je Stueck: die Fenstergebuehr haengt an der Stueckzahl des Artikels (wie aus den Einzelverkaeufen gerechnet).
const feeFor = (rows: BillbeeRow[]) => new Map([["365" as const, new Map([[KEY, rows.reduce((a, r) => a + r.qty, 0) * 2.38]])]]);

function row(overrides: Partial<BillbeeRow> = {}): BillbeeRow {
  const { normalized, packQty } = normalizeArticleName(NAME);
  return { sku: null, nameRaw: NAME, nameNormalized: normalized, packQty, setCode: extractSetCode(NAME), isCard: true, qty: 1, revenue: 10, ek: 3, marge: 7, ...overrides };
}
const fenster = (rows: BillbeeRow[]): BillbeeImportResult[] => [{ window: "365", windowFrom: new Date("2026-02-10"), windowTo: new Date("2027-02-10"), rows }];
// Fuellzeile (Summe immer 1000 Stueck): haelt die shopweiten Stueckzahlen (Fixkosten-Umlage, Einschreiben) in allen Vergleichslaeufen gleich.
const FILL = "Yu-Gi-Oh! TST-DE902 Fuellkarte";
const fill = (n: number): BillbeeRow => {
  const { normalized, packQty } = normalizeArticleName(FILL);
  return { sku: null, nameRaw: FILL, nameNormalized: normalized, packQty, setCode: extractSetCode(FILL), isCard: true, qty: n, revenue: n * 4, ek: n, marge: n * 3 };
};
const plan = (rows: BillbeeRow[], extra: Parameters<typeof buildImportPlan>[3] = {}) =>
  buildImportPlan(fenster([...rows, fill(1000 - rows.reduce((a, r) => a + r.qty, 0))]), null, DEFAULT_COST_SETTINGS, { windowFees: feeFor(rows), ...extra }).saleWindows.find((s) => s.nameNormalized === KEY)!;

describe("Fenster ueber den Jahreswechsel: Steuer-Regel je Verkauf", () => {
  // 6 Stueck Dezember 2026 (ohne USt) und 4 Stueck Januar 2027 (mit USt), 10 EUR je Stueck, EK 4 je Stueck
  const gemischt = row({ qty: 10, revenue: 100, ek: 40, marge: 60, regel: { qty: 4, revenue: 40, ek: 16 } });

  it("Summe = Dezember-Teil brutto + Januar-Teil netto", () => {
    const dez = plan([row({ qty: 6, revenue: 60, ek: 24, regel: { qty: 0, revenue: 0, ek: 0 } })]);
    const jan = plan([row({ qty: 4, revenue: 40, ek: 16, regel: { qty: 4, revenue: 40, ek: 16 } })]);
    const w = plan([gemischt]);
    expect(w.qty).toBe(10);
    expect(w.revenue).toBe(100);
    expect(w.ek).toBe(40);
    expect(w.dbI).toBeCloseTo(dez.dbI + jan.dbI, 8);
    expect(w.ebayFeeTotal).toBeCloseTo(dez.ebayFeeTotal + jan.ebayFeeTotal, 8);
    expect(w.shippingCost).toBeCloseTo(dez.shippingCost + jan.shippingCost, 8);
    expect(w.dbII).toBeCloseTo(dez.dbII + jan.dbII, 8);
    // Dezember: brutto wie bisher, Gebuehr 2,38 je Stueck; Januar: Gebuehr /1,19
    expect(w.ebayFeeTotal).toBeCloseTo(6 * 2.38 + (4 * 2.38) / 1.19, 8);
    expect(dez.dbI).toBeCloseTo(60 - 24, 8);
    expect(jan.dbI).toBeCloseTo(40 - 40 * ustAnteil(REGEL_UST) - 16 * (1 - 0.5 * ustAnteil(REGEL_UST)), 8);
  });

  it("Nettoumsatz: Dezember brutto, Januar ohne USt", () => {
    const w = plan([gemischt]);
    expect(w.revenueNetto).toBeCloseTo(60 + 40 * (1 - ustAnteil(REGEL_UST)), 8);
    expect(plan([gemischt], { umsatzsteuer: null }).revenueNetto).toBe(100);
  });

  it("alles vor 2027 (regel mit 0) bleibt exakt wie im Kleinunternehmer-Modell, auch bei Importdatum 2027", () => {
    const alt = row({ qty: 10, revenue: 100, ek: 40, regel: { qty: 0, revenue: 0, ek: 0 } });
    const klein = plan([row({ qty: 10, revenue: 100, ek: 40 })], { umsatzsteuer: null });
    const w = plan([alt]);
    for (const k of ["dbI", "dbII", "ebayFeeTotal", "shippingCost", "fixedCostShare", "revenueNetto"] as const) expect(w[k]).toBeCloseTo(klein[k], 10);
  });

  it("alles ab 2027 rechnet netto wie die Regel-Ueberschreibung", () => {
    const neu = row({ qty: 10, revenue: 100, ek: 40, regel: { qty: 10, revenue: 100, ek: 40 } });
    const ref = plan([row({ qty: 10, revenue: 100, ek: 40 })], { umsatzsteuer: REGEL_UST });
    const w = plan([neu]);
    for (const k of ["dbI", "dbII", "ebayFeeTotal", "shippingCost", "fixedCostShare", "revenueNetto"] as const) expect(w[k]).toBeCloseTo(ref[k], 10);
  });

  it("Zeile ohne Verkaufsdaten (Datei-Import) folgt dem Importdatum; die Option ueberschreibt je Verkauf", () => {
    const ohne = row({ qty: 10, revenue: 100, ek: 40 });
    expect(plan([ohne]).dbII).toBeCloseTo(plan([ohne], { umsatzsteuer: REGEL_UST }).dbII, 10);
    expect(plan([gemischt], { umsatzsteuer: null }).dbI).toBeCloseTo(60, 8);
  });
});

describe("mapOrders: Verkaeufe ab 01.01.2027 getrennt mitgezaehlt", () => {
  const item = (qty: number, total: number) => ({ Quantity: qty, TotalPrice: total, Product: { Title: NAME, SKU: "S1", CostPrice: 4 } });
  const orders = [
    { CreatedAt: "2026-12-31T22:30:00Z", State: 4, OrderItems: [item(6, 60)] }, // 31.12.2026 23:30 Berlin
    { CreatedAt: "2026-12-31T23:30:00Z", State: 4, OrderItems: [item(1, 10)] }, // 01.01.2027 00:30 Berlin
    { CreatedAt: "2027-01-20T09:00:00Z", State: 4, OrderItems: [item(3, 30)] },
  ];
  const res = mapOrders(orders, [], { now: new Date("2027-02-10T12:00:00Z") });
  it("Dezember-Verkaeufe zaehlen nicht in regel, Januar-Verkaeufe schon (Berliner Kalendertag)", () => {
    const r = res.find((x) => x.window === "365")!.rows[0];
    expect(r).toMatchObject({ qty: 10, revenue: 100, ek: 40, regel: { qty: 4, revenue: 40, ek: 16 } });
    const r30 = res.find((x) => x.window === "30")!.rows[0];
    expect(r30.regel).toEqual({ qty: 3, revenue: 30, ek: 12 }); // 30 Tage ab 11.01.: nur die Bestellung vom 20.01.
  });
});

describe("Prozent-Kennzahlen auf Nettoumsatz", () => {
  const w = (o: Partial<WindowAggregate>): WindowAggregate => ({ qty: 10, revenue: 100, ek: 40, ebayFeeTotal: 10, shippingCost: 5, dbI: 50, dbII: 35, fixedCostShare: 5, avgPrice: 10, rank: null, ...o });
  const art = (win: WindowAggregate): ArticleAggregate => ({ articleId: "a", nameRaw: "A", setCode: null, packQty: 1, stock: 0, active: true, currentVk: null, currentEk: null, latestMarketTrend: null, windows: { "365": win } });

  it("ohne revenueNetto (alter Stand) teilt durch den Umsatz wie bisher", () => {
    expect(umsatzNetto(w({}))).toBe(100);
    const vm = buildDashboardViewModel([art(w({}))], DEFAULT_COST_SETTINGS);
    expect(vm.windows["365"].dbIIPercent).toBeCloseTo(0.35, 10);
  });

  it("mit revenueNetto teilt DB II % durch den Nettoumsatz", () => {
    const vm = buildDashboardViewModel([art(w({ revenueNetto: 80 }))], DEFAULT_COST_SETTINGS);
    expect(vm.windows["365"].dbIIPercent).toBeCloseTo(35 / 80, 10);
    expect(vm.windows["365"].dbIPercent).toBeCloseTo(50 / 80, 10);
    expect(vm.windows["365"].revenue).toBe(100); // angezeigter Umsatz bleibt der Kundenumsatz
  });

  it("Cockpit: Summen tragen den Nettoumsatz, die Bruecke zeigt die Umsatzsteuer und rechnet in Anteilen am Nettoumsatz", () => {
    const sums = sumWindow([art(w({ revenueNetto: 84 }))], "365");
    expect(sums.revenueNetto).toBe(84);
    const b = buildBridge(sums);
    const ust = b.steps.find((s) => s.key === "ust")!;
    expect(ust.value).toBeCloseTo(16, 8);
    expect(b.steps.find((s) => s.key === "dbI")!.shareOfRevenue).toBeCloseTo(50 / 84, 8);
    // ohne Umsatzsteuer keine zusaetzliche Zeile
    expect(buildBridge(sumWindow([art(w({}))], "365")).steps.some((s) => s.key === "ust")).toBe(false);
  });
});
