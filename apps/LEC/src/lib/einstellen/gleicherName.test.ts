import { describe, expect, it, vi } from "vitest";

const findMany = vi.fn();
vi.mock("@/lib/db/client", () => ({ prisma: { article: { findMany: (...a: unknown[]) => findMany(...a) } } }));
vi.mock("@/lib/dashboard/sortimentCache", () => ({ loadArticleAggregatesCached: vi.fn() }));
vi.mock("@/lib/dashboard/viewModel", () => ({ shopVolumeFromAggregates: vi.fn() }));
vi.mock("@/lib/einstellen/katalog", () => ({ einstellKatalog: vi.fn() }));

import { gleicherNameHinweise } from "./berechne";

describe("gleicherNameHinweise", () => {
  it("meldet andere Drucke desselben Namens, nicht die Karte selbst", async () => {
    findMany.mockResolvedValue([
      { nameRaw: "Yu-Gi-Oh! DUAD-DE035 Urerz Drache Nieder-Berzelius Ultra Rare NM 1st", setCode: "DUAD-DE035", stock: 1, active: true, hidden: false, ebayEndedAt: null },
      { nameRaw: "Yu-Gi-Oh! DUAD-DE035 Urerz Drache Nieder-Berzelius Starlight Rare NM 1st", setCode: "DUAD-DE035", stock: 0, active: false, hidden: false, ebayEndedAt: null },
      { nameRaw: "Yu-Gi-Oh! MP24-DE001 Urerz Drache Nieder-Berzelius Secret Rare NM", setCode: "MP24-DE001", stock: 2, active: true, hidden: false, ebayEndedAt: null },
    ]);
    const h = await gleicherNameHinweise("Urerz Drache Nieder-Berzelius", "DUAD-DE035", "Ultra Rare");
    expect(h).toHaveLength(1);
    expect(h[0]).toContain("MP24-DE001");
    expect(h[0]).toContain("Starlight");
    expect(h[0]).not.toContain("Ultra Rare NM 1st (aktiv");
  });
  it("schweigt, wenn es nur die Karte selbst gibt", async () => {
    findMany.mockResolvedValue([{ nameRaw: "Yu-Gi-Oh! DUAD-DE035 Urerz Drache Nieder-Berzelius Ultra Rare NM 1st", setCode: "DUAD-DE035", stock: 1, active: true, hidden: false, ebayEndedAt: null }]);
    expect(await gleicherNameHinweise("Urerz Drache Nieder-Berzelius", "DUAD-DE035", "Ultra Rare")).toEqual([]);
  });
});
