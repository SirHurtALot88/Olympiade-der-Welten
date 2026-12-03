import { afterEach, beforeEach, describe, expect, it } from "vitest";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { loadArticleAggregates } from "../dashboard/queries";
import { normalizedNameKey } from "../parsing/name";
import { describeStorePage, syncArticleImages } from "./sync";

let db: TestDb;
let dir: string;
beforeEach(async () => {
  db = await createTestDb();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "lec-img-"));
});
afterEach(async () => {
  await db.cleanup();
  fs.rmSync(dir, { recursive: true, force: true });
});

const tile = (itemId: string, title: string, guid: string, price: string) =>
  `<article data-testid=ig-${itemId}><a href=https://www.ebay.de/itm/${itemId}?x=1 aria-label="${title}" class=l>` +
  `<img imageId=${guid} src=x><span>EUR ${price}</span></a></article>`;

/** Fake-eBay: Shopseite 1 mit den Kacheln, danach leer; Bilder als JPEG-Bytes. */
function fakeFetch(tiles: string[], failImages = false): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("ebay.de/str/")) {
      const page = Number(new URL(url).searchParams.get("_pgn") ?? "1");
      return new Response(page === 1 ? `<html>${tiles.length} Angebote ${tiles.join("")}</html>` : "<html></html>", { status: 200 });
    }
    if (url.includes("ebayimg.com")) {
      if (failImages) return new Response("nope", { status: 503 });
      return new Response(new Uint8Array([0xff, 0xd8, 0xff]), { status: 200, headers: { "content-type": "image/jpeg" } });
    }
    return new Response("{}", { status: 404 });
  }) as typeof fetch;
}

async function article(name: string, extra: { currentVk?: number; stock?: number } = {}) {
  return db.prisma.article.create({
    data: { nameNormalized: normalizedNameKey(name), nameRaw: name, setCode: null, ...extra },
  });
}

const opts = (f: typeof fetch) => ({ imageDir: dir, fetchFn: f, pageDelayMs: 0, skipFallback: true });

describe("syncArticleImages: aktueller VK live aus dem eBay-Shop", () => {
  it("setzt den Angebotspreis; er gilt als VK, wenn Billbee keinen hat", async () => {
    const a = await article("Yu-Gi-Oh! TST-DE001 Testkarte Ultra Rare NM 1st");
    const f = fakeFetch([tile("111111111", "Yu-Gi-Oh! TST-DE001 Testkarte Ultra Rare NM 1st", "AAAAAAAAAA", "7,49")]);
    const report = await syncArticleImages(db.prisma, opts(f));
    expect(report.priced).toBe(1);
    const row = await db.prisma.article.findUnique({ where: { id: a.id } });
    expect(row?.ebayPrice).toBeCloseTo(7.49);
    const { aggregates } = await loadArticleAggregates(db.prisma);
    expect(aggregates.find((x) => x.articleId === a.id)?.currentVk).toBeCloseTo(7.49);
  });

  it("Aktion: der Originalpreis wird der Preis, der Aktionspreis steht extra und erzeugt keine Preisänderung", async () => {
    const a = await article("Yu-Gi-Oh! TST-DE009 Aktionskarte NM");
    const saleTile = (price: string, original: string) =>
      `<article data-testid=ig-999999999><a href=https://www.ebay.de/itm/999999999?x=1 aria-label="Yu-Gi-Oh! TST-DE009 Aktionskarte NM" class=l><img imageId=GGGGGGGGGG src=x><span>EUR ${price}</span><span class=STRIKETHROUGH>EUR ${original}</span></a></article>`;
    await db.prisma.article.update({ where: { id: a.id }, data: { ebayPrice: 5.99, ebayPriceAt: new Date() } });
    await syncArticleImages(db.prisma, opts(fakeFetch([saleTile("5,09", "5,99")])));
    let row = await db.prisma.article.findUnique({ where: { id: a.id } });
    expect(row?.ebayPrice).toBeCloseTo(5.99);
    expect(row?.ebaySalePrice).toBeCloseTo(5.09);
    expect(await db.prisma.priceChange.count({ where: { articleId: a.id } })).toBe(0);
    // Aktion vorbei: der Aktionspreis verschwindet, der Normalpreis bleibt
    await syncArticleImages(db.prisma, opts(fakeFetch([tile("999999999", "Yu-Gi-Oh! TST-DE009 Aktionskarte NM", "GGGGGGGGGG", "5,99")])));
    row = await db.prisma.article.findUnique({ where: { id: a.id } });
    expect(row?.ebayPrice).toBeCloseTo(5.99);
    expect(row?.ebaySalePrice).toBeNull();
  });

  it("der Preis wird auch gesetzt, wenn der Bilder-Abruf scheitert", async () => {
    const a = await article("Yu-Gi-Oh! TST-DE002 Zweitkarte NM");
    const report = await syncArticleImages(db.prisma, opts(fakeFetch([tile("222222222", "Yu-Gi-Oh! TST-DE002 Zweitkarte NM", "BBBBBBBBBB", "3,19")], true)));
    expect(report.failed).toHaveLength(1);
    expect((await db.prisma.article.findUnique({ where: { id: a.id } }))?.ebayPrice).toBeCloseTo(3.19);
  });

  it("ein Artikel, der nicht mehr im Shop steht, verliert den eBay-Preis (Billbee-Preis gilt wieder)", async () => {
    const stays = await article("Yu-Gi-Oh! TST-DE003 Bleibt NM");
    const gone = await article("Yu-Gi-Oh! TST-DE004 Weg NM", { currentVk: 4.99 });
    await db.prisma.article.update({ where: { id: gone.id }, data: { ebayPrice: 6.5, ebayPriceAt: new Date() } });
    const report = await syncArticleImages(db.prisma, opts(fakeFetch([tile("333333333", "Yu-Gi-Oh! TST-DE003 Bleibt NM", "CCCCCCCCCC", "2,99")])));
    expect(report.delisted).toBe(1);
    expect((await db.prisma.article.findUnique({ where: { id: gone.id } }))?.ebayPrice).toBeNull();
    expect((await db.prisma.article.findUnique({ where: { id: stays.id } }))?.ebayPrice).toBeCloseTo(2.99);
    const { aggregates } = await loadArticleAggregates(db.prisma);
    expect(aggregates.find((x) => x.articleId === gone.id)?.currentVk).toBeCloseTo(4.99);
  });

  it("bei eBay beendet: alle werden einmal ausgeblendet, Wiedereinblenden bleibt", async () => {
    const stays = await article("Yu-Gi-Oh! TST-DE005 Bleibt NM");
    const sold = await article("Yu-Gi-Oh! TST-DE006 Ausverkauft NM", { stock: 0 });
    const stocked = await article("Yu-Gi-Oh! TST-DE007 Mit Bestand NM", { stock: 3 });
    const never = await article("Yu-Gi-Oh! TST-DE008 Nie gelistet NM", { stock: 0 });
    const reorder = await article("Yu-Gi-Oh! TST-DE009 Ausverkauft aber gelaufen NM", { stock: 0 });
    await db.prisma.article.update({ where: { id: reorder.id }, data: { ebayItemId: "888000009" } });
    await db.prisma.sale.create({ data: { articleId: reorder.id, soldAt: new Date(), qty: 1, unitPrice: 5, source: "test" } });
    for (const x of [sold, stocked]) await db.prisma.article.update({ where: { id: x.id }, data: { ebayItemId: "999" + x.id.slice(-6).replace(/\D/g, "1") } });
    const run = () => syncArticleImages(db.prisma, { ...opts(fakeFetch([tile("555555555", "Yu-Gi-Oh! TST-DE005 Bleibt NM", "DDDDDDDDDD", "2,99")])), minListingsForEnded: 1 });
    const report = await run();
    expect(report.ended).toBe(3);
    expect(report.endedHidden).toBe(3);
    expect((await db.prisma.article.findUnique({ where: { id: reorder.id } }))?.hidden).toBe(true);
    const get = (id: string) => db.prisma.article.findUnique({ where: { id } });
    expect((await get(sold.id))?.hidden).toBe(true);
    expect((await get(stocked.id))?.hidden).toBe(true);
    expect((await get(stocked.id))?.ebayEndedAt).not.toBeNull();
    expect((await get(never.id))?.ebayEndedAt).toBeNull();
    expect((await get(stays.id))?.ebayEndedAt).toBeNull();
    await db.prisma.article.update({ where: { id: sold.id }, data: { hidden: false } });
    await run();
    expect((await get(sold.id))?.hidden).toBe(false);
  });

  it("eine Aenderung des eBay-Preises wird als Preisaenderung mitgeschrieben", async () => {
    const a = await article("Yu-Gi-Oh! TST-DE010 Preisaenderung NM");
    await db.prisma.article.update({ where: { id: a.id }, data: { ebayPrice: 5.99, ebayPriceAt: new Date() } });
    await syncArticleImages(db.prisma, opts(fakeFetch([tile("666666666", "Yu-Gi-Oh! TST-DE010 Preisaenderung NM", "EEEEEEEEEE", "6,99")])));
    const log = await db.prisma.priceChange.findMany({ where: { articleId: a.id } });
    expect(log).toHaveLength(1);
    expect(log[0].before).toBeCloseTo(5.99);
    expect(log[0].after).toBeCloseTo(6.99);
    // gleicher Preis bei erneutem Abruf: keine zweite Zeile
    await syncArticleImages(db.prisma, opts(fakeFetch([tile("666666666", "Yu-Gi-Oh! TST-DE010 Preisaenderung NM", "EEEEEEEEEE", "6,99")])));
    expect(await db.prisma.priceChange.count({ where: { articleId: a.id } })).toBe(1);
  });
});

describe("describeStorePage", () => {
  it("erkennt eine Sperrseite", () => {
    const t = describeStorePage(200, "<html><head><title>Error Page | eBay</title></head><body></body></html>");
    expect(t).toContain("Titel „Error Page | eBay“");
    expect(t).toContain("0 Kachel-Marker");
    expect(t).toContain("sieht nach Sperrseite aus");
  });
  it("zählt Kacheln und Angebotslinks", () => {
    const html = '<title>Shop</title><article data-testid="ig-123456789012"><a href="/itm/123456789012">x</a></article>';
    const t = describeStorePage(200, html);
    expect(t).toContain("1 Kachel-Marker");
    expect(t).toContain("1 Angebotslinks");
    expect(t).not.toContain("Sperrseite");
  });
});

describe("syncArticleImages: eBay-Shopseite gesperrt", () => {
  it("bricht nicht ab: neue Karten bekommen trotzdem das YGOPRODeck-Bild, der Sperrgrund steht im Bericht", async () => {
    const a = await db.prisma.article.create({ data: { nameNormalized: "betb-de090 engelechy", nameRaw: "Yu-Gi-Oh! BETB-DE090 Engelechy Schlossvogt Ultra Rare NM 1st", setCode: "BETB-DE090" } });
    const f = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("ebay.de/str/")) return new Response("<html>Access Denied</html>", { status: 403 });
      if (url.includes("cardinfo.php")) return new Response(JSON.stringify({ data: [{ card_sets: [{ set_code: "BETB-EN090" }], card_images: [{ id: 50284408 }] }] }), { status: 200 });
      if (url.includes("images.ygoprodeck.com")) return new Response(new Uint8Array([0xff, 0xd8, 0xff]), { status: 200, headers: { "content-type": "image/jpeg" } });
      return new Response("{}", { status: 404 });
    }) as typeof fetch;
    const report = await syncArticleImages(db.prisma, { imageDir: dir, fetchFn: f, pageDelayMs: 0 });
    expect(report.storeError).toMatch(/HTTP 403/);
    expect(report.listings).toBe(0);
    const after = await db.prisma.article.findUnique({ where: { id: a.id } });
    expect(after?.imageGuid).toBe("ygo:50284408");
    expect(after?.imageMatchedBy).toBe("set_code");
  });
});
