import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { parseMyeBaySelling, type EbayListing } from "./trading";
import { ladeBestandOhneAngebot, planeAbgleich, preiseVon, wendeAbgleichAn, type AbgleichArtikel } from "./angeboteAbgleich";
import { ebayPreisFrisch } from "./preisFrisch";

const art = (p: Partial<AbgleichArtikel> & { id: string; nameRaw: string }): AbgleichArtikel => ({
  nameNormalized: p.nameRaw.toLowerCase(),
  packQty: 1,
  setCode: null,
  ebayItemId: null,
  ebayPrice: null,
  ebayActive: null,
  ebayEndedAt: null,
  ...p,
});
const l = (itemId: string, title: string, price: number, extra: Partial<EbayListing> = {}): EbayListing => ({ itemId, title, price, quantity: 1, watchCount: 0, ...extra });

describe("planeAbgleich", () => {
  it("ordnet über die Nummer zu und korrigiert eine alte Nummer über den Titel", () => {
    const a = [
      art({ id: "a", nameRaw: "Yu-Gi-Oh! MP22-DE209 Schicksals-HELD Destroyer Phoenix Enforcer SecRare NM 1st", ebayItemId: "111" }),
      art({ id: "b", nameRaw: "Yu-Gi-Oh! RA03-DE184 Elementar-HELD Another Neos QCSR NM 1st", ebayItemId: "999" }),
    ];
    const p = planeAbgleich([l("111", a[0].nameRaw, 16.99), l("222", a[1].nameRaw, 29.99)], a);
    expect(p.zuordnungen).toEqual([
      expect.objectContaining({ articleId: "a", weg: "nummer", alteNummer: null }),
      expect.objectContaining({ articleId: "b", weg: "name", alteNummer: "999" }),
    ]);
    expect(p.nichtAktiv).toEqual([]);
    expect(p.ohneArtikel).toEqual([]);
  });

  it("meldet Artikel, deren Nummer nicht mehr aktiv ist, und Angebote ohne Artikel", () => {
    const a = [art({ id: "b", nameRaw: "Neos", ebayItemId: "226451069944" })];
    const p = planeAbgleich([l("333", "Ganz anderer Titel", 1.99)], a);
    expect(p.nichtAktiv).toEqual(["b"]);
    expect(p.ohneArtikel.map((x) => x.itemId)).toEqual(["333"]);
  });

  it("findet ein Angebot über den Set-Code, wenn genau ein Artikel passt", () => {
    const a = [art({ id: "c", nameRaw: "Yu-Gi-Oh! LOB-DE001 Blauäugiger w. Drache UR", setCode: "LOB-DE001", ebayItemId: "1" })];
    const p = planeAbgleich([l("444", "Yu-Gi-Oh! LOB-DE001 Blauäugiger weißer Drache Ultra Rare NM", 99.99)], a);
    expect(p.zuordnungen).toEqual([expect.objectContaining({ articleId: "c", weg: "set_code", alteNummer: "1" })]);
  });

  it("gibt einem Artikel mit aktiver Nummer kein zweites Angebot über den Namen", () => {
    const a = [art({ id: "a", nameRaw: "Karte X", ebayItemId: "111" })];
    const p = planeAbgleich([l("111", "Karte X", 2.99), l("112", "Karte X", 3.99)], a);
    expect(p.zuordnungen.map((z) => z.listing.itemId)).toEqual(["111"]);
    expect(p.ohneArtikel.map((x) => x.itemId)).toEqual(["112"]);
  });
});

describe("preiseVon", () => {
  it("übernimmt einen Aktionspreis nie als Normalpreis", () => {
    expect(preiseVon(l("1", "x", 8.99, { originalPrice: 9.99 }))).toEqual({ normal: 9.99, aktion: 8.99 });
    expect(preiseVon(l("1", "x", 9.99))).toEqual({ normal: 9.99, aktion: null });
  });

  it("liest Aktion, SKU und Startzeit aus GetMyeBaySelling", () => {
    const xml = `<Ack>Success</Ack><ActiveList><ItemArray><Item><ItemID>5</ItemID><Title>T</Title><SKU>ABC</SKU><ListingDetails><StartTime>2025-02-25T13:50:16.000Z</StartTime></ListingDetails><QuantityAvailable>1</QuantityAvailable><SellingStatus><CurrentPrice currencyID="EUR">8.99</CurrentPrice><PromotionalSaleDetails><OriginalPrice currencyID="EUR">9.99</OriginalPrice></PromotionalSaleDetails></SellingStatus></Item></ItemArray></ActiveList>`;
    const [it0] = parseMyeBaySelling(xml).items;
    expect(it0).toMatchObject({ itemId: "5", price: 8.99, originalPrice: 9.99, sku: "ABC", startTime: "2025-02-25T13:50:16.000Z", quantity: 1 });
  });
});

describe("wendeAbgleichAn", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });

  it("schreibt Preis, Nummer und Status, löscht nichts und listet Bestand ohne Angebot", async () => {
    const now = new Date("2026-12-15T15:00:00Z");
    const mk = (nameRaw: string, data: Record<string, unknown>) =>
      db.prisma.article.create({ data: { nameRaw, nameNormalized: nameRaw.toLowerCase(), active: true, stock: 1, ...data } });
    const phoenix = await mk("Phoenix", { ebayItemId: "111", currentVk: 12.99, ebayPrice: 12.99 });
    const neos = await mk("Neos", { ebayItemId: "226451069944", currentVk: 29.99 });
    const listings = Array.from({ length: 120 }, (_, i) => l(String(1000 + i), `Füller ${i}`, 1.99));
    listings.push(l("111", "Phoenix", 16.99, { startTime: "2025-02-25T13:50:16.000Z" }));
    const r = await wendeAbgleichAn(db.prisma, listings, now);
    expect(r.beendet).toBe(1);
    const p = await db.prisma.article.findUniqueOrThrow({ where: { id: phoenix.id } });
    expect(p).toMatchObject({ ebayItemId: "111", ebayPrice: 16.99, ebayActive: true, ebayEndedAt: null });
    expect(p.ebayListedAt?.toISOString()).toBe("2025-02-25T13:50:16.000Z");
    expect(ebayPreisFrisch(p, now)).toBe(true);
    const n = await db.prisma.article.findUniqueOrThrow({ where: { id: neos.id } });
    expect(n).toMatchObject({ ebayItemId: "226451069944", ebayActive: false, hidden: false, stock: 1 });
    expect(n.ebayEndedAt).not.toBeNull();
    expect((await ladeBestandOhneAngebot(db.prisma)).map((z) => z.name)).toEqual(["Neos"]);
    expect(await db.prisma.priceChange.count()).toBe(1);
  });

  it("markiert bei einem zu kleinen Abruf nichts als beendet", async () => {
    await db.prisma.article.create({ data: { nameRaw: "Neos", nameNormalized: "neos", active: true, stock: 1, ebayItemId: "9" } });
    const r = await wendeAbgleichAn(db.prisma, [l("1", "X", 1.99)]);
    expect(r.beendet).toBe(0);
  });
});
