import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { clearAccessTokenCache, saveEbayKeys, saveRefreshToken } from "./credentials";
import { buildGetItemSchlank, buildRevisePriceRequest, leseEbayPreis, preisFehler, setzeEbayPreis, setzeEbayPreisFuerAngebot, startPriceOf } from "./price";

const SECRET = "ein-langes-app-geheimnis";
const NOW = new Date("2026-12-09T09:00:00Z");
const ITEM = "227629770496";
const DB_TEST_TIMEOUT_MS = 30_000;

const item = (p: number, q = 15) => `<GetItemResponse><Ack>Success</Ack><Item><ItemID>${ITEM}</ItemID><Title>Karte</Title><Quantity>${q}</Quantity><StartPrice currencyID="EUR">${p.toFixed(2)}</StartPrice><SellingStatus><QuantitySold>0</QuantitySold></SellingStatus></Item></GetItemResponse>`;

function fakeEbay(opts: { fail?: boolean; ignore?: boolean; schlankOhnePreis?: boolean } = {}) {
  let price = 5.99;
  const bodies: string[] = [];
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).includes("/identity/v1/oauth2/token")) return new Response(JSON.stringify({ access_token: "acc", expires_in: 7200 }));
    const name = (init?.headers as Record<string, string>)["X-EBAY-API-CALL-NAME"];
    const body = String(init?.body ?? "");
    bodies.push(name);
    if (name === "GetItem") {
      const schlank = body.includes("<OutputSelector>");
      bodies[bodies.length - 1] = schlank ? "GetItem" : "GetItem voll";
      if (schlank && opts.schlankOhnePreis) return new Response("<GetItemResponse><Ack>Success</Ack><Item><ItemID>1</ItemID></Item></GetItemResponse>");
      return new Response(item(price));
    }
    if (name === "ReviseItem") {
      expect(body).not.toMatch(/Quantity/);
      if (opts.fail) return new Response("<R><Ack>Failure</Ack><Errors><ErrorCode>291</ErrorCode><SeverityCode>Error</SeverityCode><LongMessage>Angebot beendet</LongMessage></Errors></R>");
      if (!opts.ignore) price = Number(/<StartPrice[^>]*>([\d.]+)</.exec(body)![1]);
      return new Response("<R><Ack>Success</Ack></R>");
    }
    return new Response("?", { status: 404 });
  }) as unknown as typeof fetch;
  return { fetchFn, bodies, price: () => price };
}

describe("VK bei eBay setzen: Bausteine", () => {
  it("nur Preise mit ,99, größer 0", () => {
    expect(preisFehler(6.99)).toBeNull();
    expect(preisFehler(0.99)).toBeNull();
    expect(preisFehler(6.49)).toMatch(/,99/);
    expect(preisFehler(0)).toMatch(/größer/);
    expect(preisFehler(NaN)).toMatch(/größer/);
  });
  it("ReviseItem enthält nur Angebot und Preis, nie die Menge", () => {
    const x = buildRevisePriceRequest(ITEM, 6.99);
    expect(x).toContain('<StartPrice currencyID="EUR">6.99</StartPrice>');
    expect(x).not.toMatch(/Quantity|VATDetails|Title/);
    expect(startPriceOf(item(4.99))).toBe(4.99);
  });
  it("Lesen fragt nur Preis und Menge ab, nicht das ganze Angebot", () => {
    const x = buildGetItemSchlank(ITEM);
    expect(x).toContain("<OutputSelector>Item.StartPrice</OutputSelector>");
    expect(x).toContain("<OutputSelector>Item.Quantity</OutputSelector>");
    expect(x).not.toMatch(/ReturnAll/);
  });
});

describe("VK bei eBay setzen mit Datenbank", () => {
  let db: TestDb;
  let id: string;
  beforeEach(async () => {
    process.env.LEC_AUTH_SECRET = SECRET;
    db = await createTestDb();
    clearAccessTokenCache();
    await saveEbayKeys(db.prisma, { appId: "App-ID-ABCD1234", certId: "Cert-ID-WXYZ9876", ruName: "Chris-LEC-PRD-xyz-abcd" }, SECRET);
    await saveRefreshToken(db.prisma, "refresh-1", new Date("2028-01-01T00:00:00Z"), SECRET);
    // ebayPriceAt fehlt: LEC kennt keinen frischen eBay-Preis und fragt vorher bei eBay.
    id = (await db.prisma.article.create({ data: { nameNormalized: "k", nameRaw: "Karte", ebayItemId: ITEM, ebayPrice: 5.99 } })).id;
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("setzt den Preis eines Angebots ohne LEC-Artikel", async () => {
    const f = fakeEbay();
    const r = await setzeEbayPreisFuerAngebot(db.prisma, "999000111222", 6.99, f.fetchFn, NOW);
    expect(r).toMatchObject({ vorher: 5.99, nachher: 6.99, itemId: "999000111222" });
    expect(f.bodies).toEqual(["GetItem", "ReviseItem", "GetItem"]);
    expect((await db.prisma.article.findUnique({ where: { id } }))?.ebayPrice).toBe(5.99);
    await expect(setzeEbayPreisFuerAngebot(db.prisma, "999000111222", 6.5, f.fetchFn, NOW)).rejects.toThrow(/,99/);
  }, DB_TEST_TIMEOUT_MS);

  it("setzt den Preis, liest zurück, merkt ebayPrice und die Preisänderung", async () => {
    const f = fakeEbay();
    const r = await setzeEbayPreis(db.prisma, id, 6.99, f.fetchFn, NOW);
    expect(r).toMatchObject({ vorher: 5.99, nachher: 6.99, itemId: ITEM });
    expect(f.bodies).toEqual(["GetItem", "ReviseItem", "GetItem"]);
    expect((await db.prisma.article.findUnique({ where: { id } }))?.ebayPrice).toBe(6.99);
    const pc = await db.prisma.priceChange.findMany({ where: { articleId: id } });
    expect(pc.map((p) => [p.before, p.after])).toEqual([[5.99, 6.99]]);
  }, DB_TEST_TIMEOUT_MS);

  it("falscher Preis, Ablehnung oder nicht übernommener Preis: Fehler, nichts gemerkt", async () => {
    await expect(setzeEbayPreis(db.prisma, id, 6.5, fakeEbay().fetchFn, NOW)).rejects.toThrow(/,99/);
    await expect(setzeEbayPreis(db.prisma, id, 6.99, fakeEbay({ fail: true }).fetchFn, NOW)).rejects.toThrow(/Angebot beendet/);
    await expect(setzeEbayPreis(db.prisma, id, 6.99, fakeEbay({ ignore: true }).fetchFn, NOW)).rejects.toThrow(/Bitte das Angebot prüfen/);
    expect((await db.prisma.article.findUnique({ where: { id } }))?.ebayPrice).toBe(5.99);
    expect(await db.prisma.priceChange.count()).toBe(0);
  }, DB_TEST_TIMEOUT_MS);

  it("liefert die schlanke Abfrage keinen Preis, fragt LEC einmal voll nach", async () => {
    const f = fakeEbay({ schlankOhnePreis: true });
    const r = await setzeEbayPreis(db.prisma, id, 6.99, f.fetchFn, NOW);
    expect(r).toMatchObject({ vorher: 5.99, nachher: 6.99 });
    expect(f.bodies).toEqual(["GetItem", "GetItem voll", "ReviseItem", "GetItem", "GetItem voll"]);
    const g = fakeEbay();
    expect(await leseEbayPreis(db.prisma, id, g.fetchFn, NOW)).toEqual({ itemId: ITEM, preis: 5.99 });
    expect(g.bodies).toEqual(["GetItem"]);
  }, DB_TEST_TIMEOUT_MS);

  it("frischer eBay-Preis in LEC: nur Ändern und Zurücklesen, Vorher-Preis aus LEC", async () => {
    await db.prisma.article.update({ where: { id }, data: { ebayPriceAt: new Date(NOW.getTime() - 30 * 60_000) } });
    const f = fakeEbay();
    const r = await setzeEbayPreis(db.prisma, id, 7.99, f.fetchFn, NOW);
    expect(r).toMatchObject({ vorher: 5.99, nachher: 7.99 });
    expect(f.bodies).toEqual(["ReviseItem", "GetItem"]);
    const pc = await db.prisma.priceChange.findMany({ where: { articleId: id } });
    expect(pc.map((p) => [p.before, p.after])).toEqual([[5.99, 7.99]]);
    // Älter als zwei Stunden: wieder vorher bei eBay lesen.
    await db.prisma.article.update({ where: { id }, data: { ebayPriceAt: new Date(NOW.getTime() - 3 * 60 * 60_000) } });
    const g = fakeEbay();
    await setzeEbayPreis(db.prisma, id, 8.99, g.fetchFn, NOW);
    expect(g.bodies).toEqual(["GetItem", "ReviseItem", "GetItem"]);
  }, DB_TEST_TIMEOUT_MS);

  it("ohne eBay-Angebot: klare Meldung", async () => {
    const ohne = await db.prisma.article.create({ data: { nameNormalized: "o", nameRaw: "Ohne" } });
    await expect(setzeEbayPreis(db.prisma, ohne.id, 6.99, fakeEbay().fetchFn, NOW)).rejects.toThrow(/kein eBay-Angebot/);
  }, DB_TEST_TIMEOUT_MS);
});
