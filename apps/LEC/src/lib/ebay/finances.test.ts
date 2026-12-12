import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { aktualisiereGuthaben, guthabenFaellig, holeGuthaben, parseAuszahlungen, parseGuthaben, GUTHABEN_GUELTIG_MS } from "./finances";

const summe = { totalFunds: { value: "412.50", currency: "EUR" }, processingFunds: { value: "80.00", currency: "EUR" }, availableFunds: { value: "320.00", currency: "EUR" }, fundsOnHold: { value: "12.50", currency: "EUR" } };

describe("eBay-Guthaben umrechnen", () => {
  it("Beträge aus der Guthaben-Übersicht", () => {
    expect(parseGuthaben(summe)).toEqual({ verfuegbar: 320, inBearbeitung: 80, zurueckgehalten: 12.5, gesamt: 412.5, waehrung: "EUR" });
  });
  it("Auszahlungen nur mit Datum, Betrag, Status (keine Bankdaten)", () => {
    const r = parseAuszahlungen({ payouts: [{ payoutDate: "2026-12-10T10:00:00.000Z", amount: { value: "250.00" }, payoutStatus: "SUCCEEDED", payoutInstrument: { accountLastFourDigits: "1234" } } as never] });
    expect(r).toEqual([{ datum: "2026-12-10T10:00:00.000Z", betrag: 250, status: "SUCCEEDED" }]);
  });
});

describe("eBay-Guthaben abrufen", () => {
  it("Guthaben plus Auszahlungen; Auszahlungen scheitern still, 403 mit Hinweis", async () => {
    const urls: string[] = [];
    const ok = (async (url: string) => {
      urls.push(url);
      return url.includes("seller_funds_summary") ? new Response(JSON.stringify(summe)) : new Response("{}", { status: 500 });
    }) as unknown as typeof fetch;
    const g = await holeGuthaben("t", ok);
    expect(g.verfuegbar).toBe(320);
    expect(g.auszahlungen).toEqual([]);
    expect(urls[0]).toContain("apiz.ebay.com/sell/finances/v1/seller_funds_summary");
    const verboten = (async () => new Response("{}", { status: 403 })) as unknown as typeof fetch;
    await expect(holeGuthaben("t", verboten)).rejects.toThrow(/Finanzen lesen/);
  });
  it("fällig nach 30 Minuten", () => {
    const now = new Date("2026-12-12T12:00:00Z");
    expect(guthabenFaellig({ guthaben: null, stand: null, fehler: null, versuch: null }, now)).toBe(true);
    expect(guthabenFaellig({ guthaben: null, stand: new Date(now.getTime() - GUTHABEN_GUELTIG_MS + 1000).toISOString(), fehler: null, versuch: null }, now)).toBe(false);
  });
});

describe("eBay-Guthaben speichern (Datenbank)", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });
  it("ohne eBay-Verbindung: Fehler gespeichert, wirft nicht", async () => {
    const s = await aktualisiereGuthaben(db.prisma, { now: new Date("2026-12-12T12:00:00Z") });
    expect(s.guthaben).toBeNull();
    expect(s.fehler).toBeTruthy();
    expect(s.versuch).toBe("2026-12-12T12:00:00.000Z");
  });
});
