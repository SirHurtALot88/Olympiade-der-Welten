import { describe, expect, it, vi } from "vitest";

const aktive = vi.fn();
vi.mock("../ebay/oauth", () => ({ getAccessToken: vi.fn(async () => "tok"), EbayError: class extends Error {} }));
vi.mock("../ebay/trading", async (orig) => ({ ...(await orig<object>()), fetchActiveListings: (...a: unknown[]) => aktive(...a) }));
vi.mock("@/lib/dashboard/sortimentCache", () => ({ loadArticleAggregatesCached: vi.fn() }));
vi.mock("@/lib/dashboard/viewModel", () => ({ shopVolumeFromAggregates: vi.fn() }));

import { repariereHaengende } from "./entwuerfe";

const jetzt = new Date("2026-12-29T13:00:00Z");
const alt = { id: "e1", status: "sendet", code: "CYAC-DE042", name: "Foo", seltenheit: "Ultra Rare", pack: 1, updatedAt: new Date("2026-12-29T12:50:00Z") };

function fakePrisma() {
  const updates: { where: unknown; data: Record<string, unknown> }[] = [];
  return {
    updates,
    prisma: {
      einstellEntwurf: {
        findMany: vi.fn(async () => [alt]),
        updateMany: vi.fn(async (a: { where: unknown; data: Record<string, unknown> }) => (updates.push(a), { count: 1 })),
      },
    } as never,
  };
}

describe("repariereHaengende", () => {
  it("Angebot ist bei eBay online: gilt als eingestellt", async () => {
    aktive.mockResolvedValue([{ itemId: "999", title: "Yu-Gi-Oh! CYAC-DE042 Foo Ultra Rare NM 1st" }]);
    const { prisma, updates } = fakePrisma();
    await repariereHaengende(prisma, fetch, jetzt, 0);
    expect(updates).toHaveLength(1);
    expect(updates[0].data).toMatchObject({ status: "gesendet", ebayItemId: "999" });
  });
  it("nicht online: zurück auf Fehler „erneut prüfen“", async () => {
    aktive.mockResolvedValue([{ itemId: "5", title: "Yu-Gi-Oh! LDK2-DES02 Anderes Ultra Rare NM" }]);
    const { prisma, updates } = fakePrisma();
    await repariereHaengende(prisma, fetch, jetzt, 0);
    expect(updates[0].data).toMatchObject({ status: "fehler", pruefStand: null });
    expect(String(updates[0].data.fehler)).toMatch(/erneut prüfen/);
  });
  it("eBay nicht erreichbar: nichts ändern, nichts doppelt", async () => {
    aktive.mockImplementation(() => {
      throw new Error("offline");
    });
    const { prisma, updates } = fakePrisma();
    await repariereHaengende(prisma, fetch, jetzt, 0);
    expect(updates).toHaveLength(0);
  });
});
