import { describe, expect, it } from "vitest";
import { buildImportPlan } from "./importPlan";
import type { BillbeeImportResult, BillbeeRow } from "./rows";
import { normalizeArticleName } from "../parsing/name";
import { extractSetCode } from "../parsing/setCode";
import { DEFAULT_COST_SETTINGS } from "../pricing/costSettings";
import { REGEL_UST, ustAnteil } from "../tax/regime";

const NAME = "Yu-Gi-Oh! TST-DE905 Versandkarte";
const KEY = normalizeArticleName(NAME).normalized;
const row = (o: Partial<BillbeeRow> = {}): BillbeeRow => {
  const { normalized, packQty } = normalizeArticleName(NAME);
  return { sku: null, nameRaw: NAME, nameNormalized: normalized, packQty, setCode: extractSetCode(NAME), isCard: true, qty: 2, revenue: 20, ek: 4, marge: 16, ...o };
};
const fenster = (rows: BillbeeRow[]): BillbeeImportResult[] => [{ window: "365", windowFrom: new Date("2026-02-10"), windowTo: new Date("2027-02-10"), rows }];
const ohneVersand = (rows: BillbeeRow[], versand?: Map<"365", Map<string, { klein: number; regel: number }>>) =>
  buildImportPlan(fenster(rows), DEFAULT_COST_SETTINGS, { windowFees: new Map([["365" as const, new Map([[KEY, 0]])]]), windowShipping: versand }).saleWindows.find((s) => s.nameNormalized === KEY)!;

describe("Versand des Käufers im Nettoumsatz und DB", () => {
  it("ohne Eintrag bleibt alles wie bisher", () => {
    const a = ohneVersand([row({ regel: { qty: 0, revenue: 0, ek: 0 } })]);
    expect(a.revenueNetto).toBe(20);
    expect(a.dbI).toBe(16);
  });

  it("Versand vor 2027 zählt brutto in Nettoumsatz und DB I, das Porto bleibt in den Kosten", () => {
    const v = new Map([["365" as const, new Map([[KEY, { klein: 6.49, regel: 0 }]])]]);
    const a = ohneVersand([row({ regel: { qty: 0, revenue: 0, ek: 0 } })], v);
    expect(a.revenueNetto).toBeCloseTo(20 + 6.49, 8);
    expect(a.dbI).toBeCloseTo(16 + 6.49, 8);
    expect(a.revenue).toBe(20);
  });

  it("Versand ab 2027 ohne USt, Verkäufe davor mit Vorjahr-Regel", () => {
    const v = new Map([["365" as const, new Map([[KEY, { klein: 0, regel: 7.99 }]])]]);
    const a = ohneVersand([row({ regel: { qty: 2, revenue: 20, ek: 4 } })], v);
    expect(a.revenueNetto).toBeCloseTo(20 * (1 - ustAnteil(REGEL_UST)) + 7.99 * (1 - ustAnteil(REGEL_UST)), 8);
    expect(a.dbI).toBeCloseTo(20 * (1 - ustAnteil(REGEL_UST)) - 4 * (1 - 0.5 * ustAnteil(REGEL_UST)) + 7.99 * (1 - ustAnteil(REGEL_UST)), 8);
  });
});

describe("Versand als eigene Fensterspalte (Cockpit-Umsatz)", () => {
  it("das Fenster trägt den Versand, der Artikelumsatz bleibt unverändert", () => {
    const v = new Map([["365" as const, new Map([[KEY, { klein: 6.49, regel: 7.99 }]])]]);
    const a = ohneVersand([row({ regel: { qty: 1, revenue: 10, ek: 2 } })], v);
    expect(a.versand).toBeCloseTo(6.49 + 7.99, 8);
    expect(a.revenue).toBe(20);
  });

  it("ohne Versand-Eintrag ist die Spalte 0", () => {
    expect(ohneVersand([row()]).versand).toBe(0);
  });
});
