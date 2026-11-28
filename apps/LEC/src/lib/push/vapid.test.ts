import { afterEach, beforeEach, describe, expect, it } from "vitest";
import webpush from "web-push";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { getVapidKeys, vapidSubject } from "./vapid";

describe("VAPID-Schluessel", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });
  it("entstehen einmal, bleiben gleich und werden von web-push angenommen", async () => {
    const a = await getVapidKeys(db.prisma);
    const b = await getVapidKeys(db.prisma);
    expect(b).toEqual(a);
    expect(a.publicKey.length).toBeGreaterThan(40);
    expect(() => webpush.setVapidDetails(vapidSubject(), a.publicKey, a.privateKey)).not.toThrow();
  });
  it("nimmt als Absender eine https-Adresse, keinen persoenlichen Kontakt", () => {
    expect(vapidSubject()).toMatch(/^https:\/\//);
  });
});
