import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";

/** Tests, die die Test-DB im Testkörper aufbauen (alle Migrationen): unter CI-Last dauert das über die 5 s der Vorgabe (CI 08.12.2026). */
const DB_TEST_TIMEOUT_MS = 30_000;
import {
  clearAccessTokenCache,
  deleteEbayCredentials,
  loadEbayCredentials,
  mask,
  saveEbayKeys,
  saveRefreshToken,
  statusOf,
} from "./credentials";
import { buildAuthUrl, consumeState, EBAY_SCOPES, EBAY_TOKEN_URL, exchangeCode, getAccessToken, rememberState, STATE_TTL_MS, tokenErrorMessage } from "./oauth";
import { buildMyeBaySellingRequest, fetchActiveListings, parseMyeBaySelling, tradingHeaders } from "./trading";
import { abgleichT1, runT1 } from "./t1";
import { loadTestStatus, normalizeStatus, saveTestEntry } from "./testplan";

const SECRET = "ein-langes-app-geheimnis";
const KEYS = { appId: "App-ID-ABCD1234", certId: "Cert-ID-WXYZ9876", ruName: "Chris-LEC-PRD-xyz-abcd" };

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
function xmlRes(xml: string, status = 200): Response {
  return new Response(xml, { status, headers: { "Content-Type": "text/xml" } });
}

const PAGE1 = `<?xml version="1.0" encoding="UTF-8"?>
<GetMyeBaySellingResponse xmlns="urn:ebay:apis:eBLBaseComponents">
  <Ack>Success</Ack>
  <ActiveList>
    <ItemArray>
      <Item>
        <ItemID>111</ItemID>
        <Title>Blue-Eyes &amp; Co Karte</Title>
        <QuantityAvailable>3</QuantityAvailable>
        <SellingStatus><CurrentPrice currencyID="EUR">4.99</CurrentPrice></SellingStatus>
        <WatchCount>2</WatchCount>
      </Item>
      <Item>
        <ItemID>222</ItemID>
        <Title>Dunkler Magier</Title>
        <Quantity>5</Quantity>
        <SellingStatus><CurrentPrice currencyID="EUR">12.5</CurrentPrice></SellingStatus>
      </Item>
    </ItemArray>
    <PaginationResult><TotalNumberOfPages>2</TotalNumberOfPages><TotalNumberOfEntries>3</TotalNumberOfEntries></PaginationResult>
  </ActiveList>
</GetMyeBaySellingResponse>`;
const PAGE2 = `<GetMyeBaySellingResponse><Ack>Warning</Ack><ActiveList><ItemArray>
  <Item><ItemID>333</ItemID><Title>Dritte</Title><SellingStatus><CurrentPrice>1</CurrentPrice></SellingStatus><WatchCount>4</WatchCount></Item>
</ItemArray><PaginationResult><TotalNumberOfPages>2</TotalNumberOfPages><TotalNumberOfEntries>3</TotalNumberOfEntries></PaginationResult></ActiveList></GetMyeBaySellingResponse>`;

describe("Anmelde-URL", () => {
  it("enthält App-ID, RuName als redirect_uri, code-Typ, alle Scopes und den state", () => {
    const u = new URL(buildAuthUrl(KEYS.ruName, KEYS.appId, "st4te"));
    expect(u.origin + u.pathname).toBe("https://auth.ebay.com/oauth2/authorize");
    expect(u.searchParams.get("client_id")).toBe(KEYS.appId);
    expect(u.searchParams.get("redirect_uri")).toBe(KEYS.ruName);
    expect(u.searchParams.get("response_type")).toBe("code");
    expect(u.searchParams.get("state")).toBe("st4te");
    const scopes = u.searchParams.get("scope")!.split(" ");
    expect(scopes).toEqual([...EBAY_SCOPES]);
    expect(scopes).toContain("https://api.ebay.com/oauth/api_scope/sell.analytics.readonly");
    expect(scopes).toContain("https://api.ebay.com/oauth/api_scope/commerce.notification.subscription");
  });
});

describe("Geheimnisse, Token, state", () => {
  let db: TestDb;
  beforeEach(async () => {
    process.env.LEC_AUTH_SECRET = SECRET;
    db = await createTestDb();
    clearAccessTokenCache();
  });
  afterEach(async () => {
    await db.cleanup();
    vi.restoreAllMocks();
  });

  it("maskiert Werte auf die letzten vier Zeichen", () => {
    expect(mask("abcdef1234")).toEqual({ set: true, last4: "1234" });
    expect(mask("")).toEqual({ set: false, last4: null });
    const s = statusOf({ ...KEYS }, new Date());
    expect(JSON.stringify(s)).not.toContain(KEYS.certId);
    expect(JSON.stringify(s)).not.toContain(KEYS.appId);
    expect(s.state).toBe("schluessel_da");
  });

  it("speichert verschlüsselt, behält die Anmeldung bei gleichen Schlüsseln und verwirft sie bei anderen", async () => {
    await saveEbayKeys(db.prisma, KEYS, SECRET);
    const row = await db.prisma.integrationSecret.findUnique({ where: { key: "ebay" } });
    expect(row!.value).not.toContain(KEYS.certId);
    await saveRefreshToken(db.prisma, "refresh-1", new Date("2028-01-01T00:00:00Z"), SECRET);
    await saveEbayKeys(db.prisma, { ...KEYS, ruName: "neuer-ru" }, SECRET);
    expect((await loadEbayCredentials(db.prisma, SECRET))?.refreshToken).toBe("refresh-1");
    await saveEbayKeys(db.prisma, { ...KEYS, certId: "andere-cert" }, SECRET);
    expect((await loadEbayCredentials(db.prisma, SECRET))?.refreshToken).toBeUndefined();
    await deleteEbayCredentials(db.prisma);
    expect(await loadEbayCredentials(db.prisma, SECRET)).toBeNull();
  });

  it("Status: verbunden bis Ablauf, danach abgelaufen", () => {
    const c = { ...KEYS, refreshToken: "r", refreshExpiresAt: "2028-06-01T00:00:00.000Z" };
    expect(statusOf(c, new Date("2027-01-01")).state).toBe("verbunden");
    expect(statusOf(c, new Date("2028-06-02")).state).toBe("abgelaufen");
    expect(statusOf(null).state).toBe("nicht_eingerichtet");
  });

  it("state ist einmalig und läuft nach 15 Minuten ab", async () => {
    const t0 = new Date("2027-01-10T10:00:00Z");
    await rememberState(db.prisma, "abc", t0);
    expect(await consumeState(db.prisma, "abc", new Date(t0.getTime() + 60_000))).toBe(true);
    expect(await consumeState(db.prisma, "abc", new Date(t0.getTime() + 60_000))).toBe(false);
    await rememberState(db.prisma, "abc", t0);
    expect(await consumeState(db.prisma, "falsch", t0)).toBe(false);
    await rememberState(db.prisma, "abc", t0);
    expect(await consumeState(db.prisma, "abc", new Date(t0.getTime() + STATE_TTL_MS + 1000))).toBe(false);
    expect(await consumeState(db.prisma, null)).toBe(false);
  });

  it("tauscht den Code gegen Token (Basic-Auth, authorization_code) und speichert das Refresh-Token", async () => {
    await saveEbayKeys(db.prisma, KEYS, SECRET);
    const f = vi.fn().mockResolvedValue(jsonRes(200, { access_token: "acc-1", expires_in: 7200, refresh_token: "ref-1", refresh_token_expires_in: 47304000 }));
    const now = new Date("2027-01-10T10:00:00Z");
    await exchangeCode(db.prisma, "CODE", f as unknown as typeof fetch, now);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe(EBAY_TOKEN_URL);
    expect(init.headers.Authorization).toBe(`Basic ${Buffer.from(`${KEYS.appId}:${KEYS.certId}`).toString("base64")}`);
    const body = new URLSearchParams(init.body);
    expect(body.get("grant_type")).toBe("authorization_code");
    expect(body.get("code")).toBe("CODE");
    expect(body.get("redirect_uri")).toBe(KEYS.ruName);
    const c = await loadEbayCredentials(db.prisma, SECRET);
    expect(c?.refreshToken).toBe("ref-1");
    expect(new Date(c!.refreshExpiresAt!).getTime()).toBe(now.getTime() + 47304000 * 1000);
    // Access-Token liegt im Speicher: kein zweiter Aufruf nötig
    expect(await getAccessToken(db.prisma, f as unknown as typeof fetch, now)).toBe("acc-1");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("erneuert per Refresh-Token, wenn das Access-Token fehlt oder abgelaufen ist", async () => {
    await saveEbayKeys(db.prisma, KEYS, SECRET);
    await saveRefreshToken(db.prisma, "ref-1", new Date("2028-01-01T00:00:00Z"), SECRET);
    const f = vi.fn().mockImplementation(async () => jsonRes(200, { access_token: "acc-2", expires_in: 7200 }));
    const t0 = new Date("2027-02-01T08:00:00Z");
    expect(await getAccessToken(db.prisma, f as unknown as typeof fetch, t0)).toBe("acc-2");
    const body = new URLSearchParams(f.mock.calls[0][1].body);
    expect(body.get("grant_type")).toBe("refresh_token");
    expect(body.get("refresh_token")).toBe("ref-1");
    // nach 1 h noch im Speicher, nach 2 h neu geholt
    await getAccessToken(db.prisma, f as unknown as typeof fetch, new Date(t0.getTime() + 3600_000));
    expect(f).toHaveBeenCalledTimes(1);
    await getAccessToken(db.prisma, f as unknown as typeof fetch, new Date(t0.getTime() + 7200_000));
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("meldet abgelaufene oder fehlende Anmeldung auf Deutsch, ohne eBay aufzurufen", async () => {
    const f = vi.fn();
    await expect(getAccessToken(db.prisma, f as unknown as typeof fetch)).rejects.toThrow(/nicht eingerichtet/);
    await saveEbayKeys(db.prisma, KEYS, SECRET);
    await expect(getAccessToken(db.prisma, f as unknown as typeof fetch)).rejects.toThrow(/Mit eBay verbinden/);
    await saveRefreshToken(db.prisma, "ref", new Date("2020-01-01"), SECRET);
    await expect(getAccessToken(db.prisma, f as unknown as typeof fetch)).rejects.toThrow(/abgelaufen/);
    expect(f).not.toHaveBeenCalled();
  });

  it("übersetzt 400 und 401 des Token-Endpunkts", async () => {
    await saveEbayKeys(db.prisma, KEYS, SECRET);
    const f401 = vi.fn().mockResolvedValue(jsonRes(401, { error: "invalid_client", error_description: "client authentication failed" }));
    await expect(exchangeCode(db.prisma, "X", f401 as unknown as typeof fetch)).rejects.toThrow(/lehnt App-ID oder Cert-ID ab/);
    const f400 = vi.fn().mockResolvedValue(jsonRes(400, { error: "invalid_grant" }));
    await expect(exchangeCode(db.prisma, "X", f400 as unknown as typeof fetch)).rejects.toThrow(/Anmeldecode/);
    expect(tokenErrorMessage(400, { error: "unsupported" })).toMatch(/RuName/);
    expect(tokenErrorMessage(503, null)).toMatch(/nicht erreichbar/);
    const fNet = vi.fn().mockRejectedValue(new Error("ECONNRESET"));
    await expect(exchangeCode(db.prisma, "X", fNet as unknown as typeof fetch)).rejects.toThrow(/Verbindung zu eBay fehlgeschlagen/);
  });
});

describe("GetMyeBaySelling", () => {
  it("parst Seite 1 (Entities, Preis, Menge, Beobachter, Seitenzahl)", () => {
    const p = parseMyeBaySelling(PAGE1);
    expect(p.totalPages).toBe(2);
    expect(p.totalEntries).toBe(3);
    expect(p.items).toMatchObject([
      { itemId: "111", title: "Blue-Eyes & Co Karte", price: 4.99, quantity: 3, watchCount: 2 },
      { itemId: "222", title: "Dunkler Magier", price: 12.5, quantity: 5, watchCount: 0 },
    ]);
  });

  it("wirft bei Ack=Failure mit deutscher Meldung", () => {
    const xml = `<Ack>Failure</Ack><Errors><ErrorCode>931</ErrorCode><LongMessage>Auth token is invalid</LongMessage></Errors>`;
    expect(() => parseMyeBaySelling(xml)).toThrow(/neu mit eBay verbinden/);
  });

  it("leere Liste ergibt 0 Seiten", () => {
    const p = parseMyeBaySelling(`<Ack>Success</Ack><ActiveList><PaginationResult><TotalNumberOfPages>0</TotalNumberOfPages><TotalNumberOfEntries>0</TotalNumberOfEntries></PaginationResult></ActiveList>`);
    expect(p).toEqual({ items: [], totalPages: 0, totalEntries: 0 });
  });

  it("holt alle Seiten mit den richtigen Headern", async () => {
    const f = vi.fn().mockResolvedValueOnce(xmlRes(PAGE1)).mockResolvedValueOnce(xmlRes(PAGE2));
    const items = await fetchActiveListings("TOKEN", f as unknown as typeof fetch);
    expect(items.map((i) => i.itemId)).toEqual(["111", "222", "333"]);
    expect(f).toHaveBeenCalledTimes(2);
    const init = f.mock.calls[0][1];
    expect(init.headers).toMatchObject({
      "X-EBAY-API-IAF-TOKEN": "TOKEN",
      "X-EBAY-API-CALL-NAME": "GetMyeBaySelling",
      "X-EBAY-API-SITEID": "77",
    });
    expect(init.headers["X-EBAY-API-COMPATIBILITY-LEVEL"]).toBeTruthy();
    expect(init.body).toContain("<PageNumber>1</PageNumber>");
    expect(f.mock.calls[1][1].body).toContain("<PageNumber>2</PageNumber>");
    expect(buildMyeBaySellingRequest(1)).toContain("<EntriesPerPage>200</EntriesPerPage>");
    expect(tradingHeaders("t", "X")["X-EBAY-API-CALL-NAME"]).toBe("X");
  });
});

describe("T1-Abgleich", () => {
  const listing = (itemId: string, watchCount = 0) => ({ itemId, title: `T${itemId}`, price: 1, quantity: 1, watchCount });
  it("zählt zugeordnet, nur LEC, nur eBay und Beobachter", () => {
    const r = abgleichT1(
      [listing("1", 2), listing("2", 3), listing("9", 5), listing("9", 5)],
      [
        { ebayItemId: "1", nameRaw: "A", active: true },
        { ebayItemId: "2", nameRaw: "B", active: true },
        { ebayItemId: "3", nameRaw: "C", active: true },
        { ebayItemId: "4", nameRaw: "D", active: false }, // inaktiv zählt nicht
        { ebayItemId: null, nameRaw: "E", active: true },
      ],
      new Date("2027-01-10T10:00:00Z")
    );
    expect(r).toMatchObject({ ebayActive: 3, matched: 2, lecWithoutEbay: 1, ebayWithoutLec: 1, watchersTotal: 10, allMatch: false });
    expect(r.samples.lecWithoutEbay).toEqual([{ itemId: "3", name: "C" }]);
    expect(r.samples.ebayWithoutLec).toEqual([{ itemId: "9", title: "T9" }]);
  });
  it("allMatch bei vollständiger Deckung", () => {
    expect(abgleichT1([listing("1")], [{ ebayItemId: "1", nameRaw: "A", active: true }]).allMatch).toBe(true);
  });

  it("runT1 liest per gemocktem eBay, gleicht mit der Datenbank ab und speichert das Ergebnis", async () => {
    process.env.LEC_AUTH_SECRET = SECRET;
    const db = await createTestDb();
    try {
      clearAccessTokenCache();
      await saveEbayKeys(db.prisma, KEYS, SECRET);
      await saveRefreshToken(db.prisma, "ref", new Date("2030-01-01"), SECRET);
      await db.prisma.article.create({ data: { nameNormalized: "a", nameRaw: "Karte A", ebayItemId: "111", active: true } });
      await db.prisma.article.create({ data: { nameNormalized: "b", nameRaw: "Karte B", ebayItemId: "555", active: true } });
      const f = vi
        .fn()
        .mockResolvedValueOnce(jsonRes(200, { access_token: "acc", expires_in: 7200 }))
        .mockResolvedValueOnce(xmlRes(PAGE1))
        .mockResolvedValueOnce(xmlRes(PAGE2));
      const r = await runT1(db.prisma, f as unknown as typeof fetch, new Date("2027-01-10T10:00:00Z"));
      expect(r).toMatchObject({ ebayActive: 3, matched: 1, lecWithoutEbay: 1, ebayWithoutLec: 2, watchersTotal: 6 });
      const row = await db.prisma.appSetting.findUnique({ where: { key: "ebay.t1" } });
      expect(JSON.parse(row!.value).matched).toBe(1);
      clearAccessTokenCache();
    } finally {
      await db.cleanup();
    }
  }, DB_TEST_TIMEOUT_MS);
});

describe("Testliste", () => {
  it("füllt fehlende Tests mit offen auf und verwirft Unsinn", () => {
    const m = normalizeStatus({ T1: { state: "bestanden", note: "ok", at: "2027-01-01T00:00:00Z" }, T2: { state: "kaputt" }, X9: { state: "offen" } });
    expect(Object.keys(m)).toHaveLength(10);
    expect(m.T1.state).toBe("bestanden");
    expect(m.T2.state).toBe("offen");
    expect(m.X9).toBeUndefined();
    expect(normalizeStatus("quatsch").T10.state).toBe("offen");
  });

  it("speichert Status und Notiz, lehnt Unbekanntes ab", async () => {
    const db = await createTestDb();
    try {
      expect(await saveTestEntry(db.prisma, "T99", "bestanden", "")).toBeNull();
      expect(await saveTestEntry(db.prisma, "T3", "vielleicht", "")).toBeNull();
      await saveTestEntry(db.prisma, "T3", "abgebrochen", "Limit zu klein", new Date("2027-01-12T10:00:00Z"));
      const m = await loadTestStatus(db.prisma);
      expect(m.T3).toEqual({ state: "abgebrochen", note: "Limit zu klein", at: "2027-01-12T10:00:00.000Z" });
      expect(m.T1.state).toBe("offen");
    } finally {
      await db.cleanup();
    }
  }, DB_TEST_TIMEOUT_MS);
});
