import { describe, expect, it, vi } from "vitest";
import { notifyPriceMoves } from "./priceAlert";

const NOW = new Date("2026-12-01T00:30:00Z");

function fakePrisma(rows: unknown[]) {
  const updateMany = vi.fn(async () => ({ count: 1 }));
  return {
    prisma: { marketPrice: { findMany: vi.fn(async () => rows) }, article: { updateMany }, pushSubscription: { findMany: vi.fn(async () => [{ endpoint: "e", p256dh: "p", auth: "a" }]), deleteMany: vi.fn() } } as never,
    updateMany,
  };
}
const row = (id: string, name: string, trend: number, avg30: number) => ({ articleId: id, priceFrom: 1, priceTrend: trend, priceAvg30: avg30, priceAvg7: avg30, priceAvg1: avg30, available: 5, fetchedAt: NOW, matchQuality: "eindeutig", article: { id, nameRaw: name, packQty: 1 } });

describe("notifyPriceMoves", () => {
  it("meldet Bewegung ab 25 % in einer Sammelmeldung und merkt sich die Artikel", async () => {
    const { prisma, updateMany } = fakePrisma([row("a", "Yu-Gi-Oh! Karte A", 6.5, 5), row("b", "Karte B", 5.1, 5)]);
    const send = vi.fn(async () => ({}));
    const r = await notifyPriceMoves(prisma, NOW, send);
    expect(r).toEqual({ moved: 1, notified: 1 });
    expect(send).toHaveBeenCalledTimes(1);
    expect(String((send.mock.calls[0] as unknown[])[1])).toMatch(/Karte A \+30 %/);
    expect(updateMany).toHaveBeenCalled();
  });
  it("ohne Bewegung keine Meldung", async () => {
    const { prisma } = fakePrisma([row("b", "Karte B", 5.1, 5)]);
    const send = vi.fn(async () => ({}));
    expect(await notifyPriceMoves(prisma, NOW, send)).toEqual({ moved: 0, notified: 0 });
    expect(send).not.toHaveBeenCalled();
  });
});
