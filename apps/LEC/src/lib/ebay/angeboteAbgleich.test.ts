import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { parseMyeBaySelling, type EbayListing } from "./trading";
import { ladeBestandOhneAngebot, planeAbgleich, preiseVon, wendeAbgleichAn, type AbgleichArtikel } from "./angeboteAbgleich";
import { bildKennung, ladeEbayBilder } from "./bilder";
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

  it("löst eine vertauschte Nummer: das Angebot geht an den Artikel mit dem passenden Titel, der Träger verliert die Nummer", () => {
    const qc = art({ id: "qc", nameRaw: "Yu-Gi-Oh! RA03-DE004 Tiefseetaucher 25th QCSCR NM 1st", ebayItemId: "226451057606" });
    const plat = art({ id: "plat", nameRaw: "Yu-Gi-Oh! RA03-DE004 Tiefseetaucher Platinum SecR NM 1st", ebayItemId: "226616299925" });
    const p = planeAbgleich([l("226616299925", qc.nameRaw, 5.99)], [qc, plat]);
    expect(p.zuordnungen).toEqual([expect.objectContaining({ articleId: "qc", weg: "name", alteNummer: "226451057606" })]);
    expect(p.entknuepfen).toEqual([{ articleId: "plat", itemId: "226616299925" }]);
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

  it("hängt ein Angebot aus „Karten einstellen“ nie an einen gesperrten alten Artikel (Chris 28.12.)", () => {
    const a = [
      art({ id: "alt", nameRaw: "Yu-Gi-Oh! CRMS-DE008 Schwarzflügel - Gale der Wirbelwind Rare NM", setCode: "CRMS-DE008", ebayItemId: "555" }),
      art({ id: "alt2", nameRaw: "Yu-Gi-Oh! DUNE-DE060 Sündhafte Beute Secret Rare NM 1st", setCode: "DUNE-DE060", ebayItemId: null }),
      art({ id: "neu", nameRaw: "Yu-Gi-Oh! RA04-DE209 Bujin Yamato QCSR NM 1st", setCode: "RA04-DE209", ebayItemId: "777" }),
    ];
    const sperren = new Map([
      ["555", new Set(["alt"])],
      ["666", new Set(["alt2"])],
      ["777", new Set(["anderer"])],
    ]);
    const p = planeAbgleich(
      [l("555", "Yu-Gi-Oh! CRMS-DE008 Schwarzflügel - Gale der Wirbelwind Rare NM 1st", 4.99), l("666", "Yu-Gi-Oh! DUNE-DE060 Sündhafte Beute Secret Rare NM 1st", 5.99), l("777", "Yu-Gi-Oh! RA04-DE209 Bujin Yamato QCSR NM 1st", 9.99)],
      a,
      new Map(),
      sperren,
    );
    // Nummer am gesperrten alten Artikel: nicht zuordnen, der alte Eintrag gilt als nicht aktiv. Name/Set-Code: nie. Nummer an einem anderen Artikel: ja.
    expect(p.zuordnungen.map((z) => [z.articleId, z.listing.itemId])).toEqual([["neu", "777"]]);
    expect(p.ohneArtikel.map((x) => x.itemId).sort()).toEqual(["555", "666"]);
    expect(p.nichtAktiv).toEqual(["alt"]);
    expect(p.entknuepfen).toEqual([{ articleId: "alt", itemId: "555" }]);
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

describe("Bilder aus eBay", () => {
  it("liest die Bild-URL aus GetMyeBaySelling", () => {
    const xml = `<Ack>Success</Ack><ActiveList><ItemArray><Item><ItemID>5</ItemID><Title>T</Title><PictureDetails><GalleryURL>https://i.ebayimg.com/images/g/AbC~dEf/s-l140.jpg</GalleryURL></PictureDetails><SellingStatus><CurrentPrice currencyID="EUR">8.99</CurrentPrice></SellingStatus></Item></ItemArray></ActiveList>`;
    expect(parseMyeBaySelling(xml).items[0].bildUrl).toBe("https://i.ebayimg.com/images/g/AbC~dEf/s-l140.jpg");
  });
  it("macht aus der URL Kennung und 500-px-Adresse", () => {
    expect(bildKennung("http://i.ebayimg.com/images/g/AbC~dEf/s-l140.jpg")).toEqual({ guid: "AbC~dEf", ladeUrl: "https://i.ebayimg.com/images/g/AbC~dEf/s-l500.jpg" });
    expect(bildKennung("kaputt")).toBeNull();
  });
  it("lädt das eigene Foto, ersetzt ein YGOPRODeck-Bild und lädt nicht doppelt", async () => {
    const db = await createTestDb();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lec-bild-"));
    try {
      const a = await db.prisma.article.create({ data: { nameRaw: "Phoenix", nameNormalized: "phoenix", imageGuid: "ygo:1", imageFile: "x.jpg", imageMatchedBy: "set_code" } });
      let calls = 0;
      const f = (async () => {
        calls++;
        return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "content-type": "image/jpeg" } });
      }) as unknown as typeof fetch;
      const z = [{ articleId: a.id, weg: "nummer" as const, alteNummer: null, listing: l("1", "Phoenix", 1, { bildUrl: "https://i.ebayimg.com/images/g/G1/s-l140.jpg" }) }];
      expect((await ladeEbayBilder(db.prisma, z, dir, f)).geladen).toBe(1);
      expect((await ladeEbayBilder(db.prisma, z, dir, f)).unveraendert).toBe(1);
      expect(calls).toBe(1);
      expect(await db.prisma.article.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ imageGuid: "G1", imageFile: `${a.id}.jpg`, imageMatchedBy: "item_id" });
      expect(fs.existsSync(path.join(dir, `${a.id}.jpg`))).toBe(true);
    } finally {
      await db.cleanup();
    }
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
