import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { webhookAutoAnmelden } from "./webhookAuto";

const T = 30_000;
const h = (v: Record<string, string>) => ({ get: (n: string) => v[n.toLowerCase()] ?? null });

describe("Webhook von selbst anmelden", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  }, T);
  afterEach(async () => {
    await db.cleanup();
  });

  it("ohne https-Adresse passiert nichts; nach einem Fehlversuch wartet LEC eine Stunde", async () => {
    expect(await webhookAutoAnmelden(db.prisma, h({ host: "localhost", "x-forwarded-proto": "http" }))).toBe("keine Adresse");
    // Billbee ist in der Testdatenbank nicht eingerichtet: der Versuch scheitert und wird vermerkt.
    const jetzt = new Date("2027-01-01T13:00:00Z");
    expect(await webhookAutoAnmelden(db.prisma, h({ host: "lec.example", "x-forwarded-proto": "https" }), jetzt)).toBe("fehler");
    expect(await webhookAutoAnmelden(db.prisma, h({ host: "lec.example", "x-forwarded-proto": "https" }), new Date(jetzt.getTime() + 10 * 60_000))).toBe("pause");
  }, T);
});
