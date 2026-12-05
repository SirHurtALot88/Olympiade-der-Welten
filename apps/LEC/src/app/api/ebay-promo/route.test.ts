import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createTestDb, type TestDb } from "@/lib/pipeline/testDb";

const holder = vi.hoisted(() => ({ prisma: null as unknown as PrismaClient }));
vi.mock("@/lib/db/client", () => ({
  get prisma() {
    return holder.prisma;
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

import { POST } from "./route";
import { loadAdRate, loadEbayPromo, saveEbayPromo } from "@/lib/orders/ebayPromo";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
  holder.prisma = db.prisma;
});
afterEach(async () => {
  await db.cleanup();
});

const post = (body: unknown) => POST(new Request("http://x/api/ebay-promo", { method: "POST", body: JSON.stringify(body) }) as never);

describe("POST /api/ebay-promo", () => {
  it("nur { adPercent } ändert allein den Anzeigensatz, die Gebührenaktion bleibt (T8)", async () => {
    await saveEbayPromo(db.prisma, { rate: 0.049, fixedPerOrder: 0.1, until: "2027-03-31" });
    const res = await post({ adPercent: 9.3 });
    expect(res.status).toBe(200);
    expect(await loadAdRate(db.prisma)).toBeCloseTo(0.093, 4);
    expect(await loadEbayPromo(db.prisma)).toEqual({ rate: 0.049, fixedPerOrder: 0.1, until: "2027-03-31" });
  });
  it("ohne enabled und ohne adPercent bleibt es ein Fehler, ein unsinniger Satz wird abgelehnt", async () => {
    expect((await post({})).status).toBe(400);
    expect((await post({ adPercent: 80 })).status).toBe(400);
  });
});
