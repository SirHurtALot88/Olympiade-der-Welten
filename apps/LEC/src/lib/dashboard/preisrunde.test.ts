import { describe, expect, it } from "vitest";
import { buildPreisrunde } from "./preisrunde";
import { rowPriceStep } from "./rowPriceStep";

const market = (dynamicVk: number | null) => ({ dynamicVk, targetMin: null, targetOpt: null });
const row = (id: string, over: Record<string, unknown> = {}) =>
  ({ articleId: id, nameRaw: `Karte ${id}`, active: true, hidden: false, stock: 2, ebayItemId: "123", listingVk: 4.99, perMonth: 0, stockMonthsCover: null, lifecycle: null, market: market(6.99), sortiment: null, ...over }) as Parameters<typeof buildPreisrunde>[0][number];

describe("Preisrunde", () => {
  it("nimmt nur Schritte ≠ halten, aktive Artikel mit Bestand", () => {
    const rows = [row("a"), row("b", { market: market(5.2) }), row("c", { stock: 0 }), row("d", { active: false }), row("e", { hidden: true }), row("f", { listingVk: null })];
    const out = buildPreisrunde(rows, new Map([["a", "BB1"]]));
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ articleId: "a", alt: 4.99, neu: 5.99, action: "+1", billbeeId: "BB1", ebayItemId: "123" });
  });
  it("Ladenhüter wird nie angehoben", () => {
    expect(buildPreisrunde([row("a", { lifecycle: "auslisten" })], new Map())).toHaveLength(0);
    expect(rowPriceStep(row("a", { lifecycle: "preis_senken" }))?.step.action).toBe("halten");
  });
  it("Senken bis höchstens 4,99", () => {
    const out = buildPreisrunde([row("a", { listingVk: 7.99, market: market(5) })], new Map());
    expect(out[0]).toMatchObject({ action: "-1", neu: 6.99 });
  });
});
