import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { clearAccessTokenCache, saveEbayKeys, saveRefreshToken } from "./credentials";
import { buildReviseVatRequest, checkAck, isItemId, parseItemVat, runS1, runS2 } from "./vatTest";

const SECRET = "ein-langes-app-geheimnis";
const NOW = new Date("2026-12-08T17:00:00Z");
const ITEM = "227629770496";
const DB_TEST_TIMEOUT_MS = 30_000;

const itemXml = (vat: number | null, qty = 15) =>
  `<GetItemResponse><Ack>Success</Ack><Item><ItemID>${ITEM}</ItemID><Title>3x Geisteroger &amp; Schneehase</Title><Quantity>${qty}</Quantity><SKU>GS-1</SKU>${vat == null ? "" : `<VATDetails><BusinessSeller>true</BusinessSeller><VATPercent>${vat}</VATPercent></VATDetails>`}<SellingStatus><QuantitySold>0</QuantitySold></SellingStatus></Item></GetItemResponse>`;

/** eBay im Speicher: ein Angebot, ReviseItem ändert nur die Steuer. */
function fakeEbay(opts: { reviseFails?: boolean } = {}) {
  let vat: number | null = null;
  const calls: string[] = [];
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    if (u.includes("/identity/v1/oauth2/token")) return new Response(JSON.stringify({ access_token: "acc", expires_in: 7200 }), { status: 200 });
    const name = (init?.headers as Record<string, string>)["X-EBAY-API-CALL-NAME"];
    const body = String(init?.body ?? "");
    calls.push(name);
    if (name === "GetUser") return new Response("<GetUserResponse><Ack>Success</Ack><User><VATStatus>NoVATTax</VATStatus><SellerInfo><SellerBusinessType>Commercial</SellerBusinessType></SellerInfo></User></GetUserResponse>");
    if (name === "GetItem") return new Response(itemXml(vat));
    if (name === "ReviseItem") {
      if (opts.reviseFails) return new Response("<ReviseItemResponse><Ack>Failure</Ack><Errors><ErrorCode>21916</ErrorCode><SeverityCode>Error</SeverityCode><LongMessage>MwSt nicht erlaubt</LongMessage></Errors></ReviseItemResponse>");
      expect(body).not.toMatch(/Quantity/);
      vat = Number(/<VATPercent>(\d+)<\/VATPercent>/.exec(body)![1]);
      return new Response("<ReviseItemResponse><Ack>Success</Ack></ReviseItemResponse>");
    }
    return new Response("?", { status: 404 });
  }) as unknown as typeof fetch;
  return { fetchFn, calls, vat: () => vat };
}

describe("Steuer am eBay-Angebot: Bausteine", () => {
  it("liest Steuer, Titel, Bestand; ohne VATDetails = keine Steuer", () => {
    expect(parseItemVat(itemXml(19))).toMatchObject({ title: "3x Geisteroger & Schneehase", vatPercent: 19, quantity: 15, sold: 0, businessSeller: true });
    expect(parseItemVat(itemXml(null)).vatPercent).toBeNull();
  });
  it("Fehler wird deutsch gemeldet, Warnungen zurückgegeben", () => {
    expect(() => checkAck("<R><Ack>Failure</Ack><Errors><ErrorCode>17</ErrorCode><SeverityCode>Error</SeverityCode><LongMessage>weg</LongMessage></Errors></R>")).toThrow(/eBay meldet einen Fehler \(17\): weg/);
    expect(checkAck("<R><Ack>Warning</Ack><Errors><ErrorCode>1</ErrorCode><SeverityCode>Warning</SeverityCode><ShortMessage>na</ShortMessage></Errors></R>")).toEqual(["1: na"]);
  });
  it("ReviseItem enthält nur Angebot und Steuer, nie den Bestand", () => {
    const x = buildReviseVatRequest(ITEM, 19);
    expect(x).toContain(`<ItemID>${ITEM}</ItemID>`);
    expect(x).toContain("<VATPercent>19</VATPercent>");
    expect(x).not.toMatch(/Quantity|StartPrice/);
  });
  it("Artikelnummer prüfen", () => {
    expect(isItemId(ITEM)).toBe(true);
    expect(isItemId("12; DROP")).toBe(false);
  });
});

describe("S1 und S2 mit Datenbank", () => {
  let db: TestDb;
  beforeEach(async () => {
    process.env.LEC_AUTH_SECRET = SECRET;
    db = await createTestDb();
    clearAccessTokenCache();
    await saveEbayKeys(db.prisma, { appId: "App-ID-ABCD1234", certId: "Cert-ID-WXYZ9876", ruName: "Chris-LEC-PRD-xyz-abcd" }, SECRET);
    await saveRefreshToken(db.prisma, "refresh-1", new Date("2028-01-01T00:00:00Z"), SECRET);
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("S1 liest nur", async () => {
    const f = fakeEbay();
    const r = await runS1(db.prisma, ITEM, f.fetchFn, NOW);
    expect(r.ok).toBe(true);
    expect(r.steps[0].detail).toContain("VATStatus NoVATTax");
    expect(r.steps[1].detail).toContain("keine Steuer hinterlegt");
    expect(f.calls.every((c) => c.startsWith("Get"))).toBe(true);
  }, DB_TEST_TIMEOUT_MS);

  it("S2 setzt 19 % und stellt zurück", async () => {
    const f = fakeEbay();
    const r = await runS2(db.prisma, ITEM, f.fetchFn, NOW);
    expect(r.steps.map((s) => [s.name, s.ok])).toEqual([
      ["Anfangsstand", true],
      ["Steuer auf 19 % setzen", true],
      ["Billbee-Artikel direkt danach", null],
      ["Anfangsstand wiederhergestellt", true],
    ]);
    expect(f.vat()).toBe(0);
  }, DB_TEST_TIMEOUT_MS);

  it("S2: eBay lehnt ab, dann kein Zurückstellen nötig", async () => {
    const f = fakeEbay({ reviseFails: true });
    const r = await runS2(db.prisma, ITEM, f.fetchFn, NOW);
    expect(r.ok).toBe(false);
    expect(r.steps.find((s) => s.name === "Steuer auf 19 % setzen")?.detail).toMatch(/MwSt nicht erlaubt/);
    expect(r.steps.some((s) => s.name === "Anfangsstand wiederhergestellt")).toBe(false);
  }, DB_TEST_TIMEOUT_MS);
});
