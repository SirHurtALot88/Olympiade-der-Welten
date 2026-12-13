import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { applyStichtag, STICHTAG_AM } from "./lotsDb";
import { abgleichLose, herkunftNach, loadOffeneZugaenge, loadZugaenge, setzeTopf } from "./lotsSync";
import { loadEbayVatStand, setEbayVatAuto, syncEbayVat } from "./ebayVat";
import { saveEbayKeys, saveRefreshToken, clearAccessTokenCache } from "../ebay/credentials";

const DB_TEST_TIMEOUT_MS = 30_000;
const JAN = new Date("2027-01-05T10:00:00Z");
const SECRET = "ein-langes-app-geheimnis";

describe("Zugänge ab 01.01.2027 und Steuer am eBay-Angebot", () => {
  let db: TestDb;
  let alt: string;
  beforeEach(async () => {
    process.env.LEC_AUTH_SECRET = SECRET;
    db = await createTestDb();
    // Set-Erscheinungsdaten (sonst gilt jedes Set als unbekannt → Topf 19).
    await db.prisma.appSetting.create({ data: { key: "ygo.setDates", value: JSON.stringify({ at: "2026-12-08T00:00:00.000Z", dates: { JUSH: "2025-07-31" } }) } });
    clearAccessTokenCache();
    alt = (await db.prisma.article.create({ data: { nameNormalized: "alt", nameRaw: "Alt", stock: 2, currentEk: 0.5, ebayItemId: "111111111", setCode: "JUSH-DE002", createdAt: new Date("2025-01-01T00:00:00Z") } })).id;
    await db.prisma.sale.create({ data: { articleId: alt, soldAt: new Date("2025-03-01T10:00:00Z"), qty: 1, unitPrice: 3, source: "t" } });
    await applyStichtag(db.prisma, JAN);
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("Nachkauf eines bekannten Artikels → § 25a; neuer Artikel → 19; ohne Zugang kein Los; nichts doppelt", async () => {
    await db.prisma.purchase.create({ data: { articleId: alt, date: new Date("2027-01-03T10:00:00Z"), qty: 3, unitEk: 0.8, source: "Billbee-Abgleich" } });
    // Vor dem Stichtag gekauft: steckt schon im Stichtag-Los.
    await db.prisma.purchase.create({ data: { articleId: alt, date: new Date("2026-12-20T10:00:00Z"), qty: 5, unitEk: 0.8, source: "Billbee-Abgleich" } });
    const neu = await db.prisma.article.create({ data: { nameNormalized: "neu", nameRaw: "Neu", stock: 4, currentEk: null, createdAt: new Date("2027-01-04T10:00:00Z") } });
    // Bestand höher als die Lose, aber ohne Einkauf: kein Los.
    await db.prisma.article.update({ where: { id: alt }, data: { stock: 9 } });
    expect(await abgleichLose(db.prisma)).toEqual({ neu: 1, nachkauf: 1 });
    expect(await abgleichLose(db.prisma)).toEqual({ neu: 0, nachkauf: 0 });
    const lots = await db.prisma.stockLot.findMany({ where: { herkunft: { not: "stichtag" } }, orderBy: { am: "asc" } });
    expect(lots.map((l) => [l.articleId, l.topf, l.herkunft, l.rest, l.ekBrutto])).toEqual([
      [alt, "25a", "nachkauf", 3, 0.8],
      [neu.id, "19", "neu", 4, null],
    ]);
    expect(lots[1].am >= STICHTAG_AM).toBe(true);
  }, DB_TEST_TIMEOUT_MS);

  it("Einkauf eines nach dem Stichtag neu angelegten Artikels ohne Los: ohne EK neu (19 %), mit EK privat gekauft (§ 25a, EK-Regel 13.12.)", async () => {
    const neu = await db.prisma.article.create({ data: { nameNormalized: "neu2", nameRaw: "Neu2", stock: 0, createdAt: new Date("2027-01-02T10:00:00Z") } });
    await db.prisma.purchase.create({ data: { articleId: neu.id, date: new Date("2027-01-03T10:00:00Z"), qty: 2, unitEk: 0, source: "Billbee-Abgleich" } });
    const mitEk = await db.prisma.article.create({ data: { nameNormalized: "neu3", nameRaw: "Neu3", stock: 0, createdAt: new Date("2027-01-02T10:00:00Z") } });
    await db.prisma.purchase.create({ data: { articleId: mitEk.id, date: new Date("2027-01-03T10:00:00Z"), qty: 2, unitEk: 1, source: "Billbee-Abgleich" } });
    await abgleichLose(db.prisma);
    expect((await db.prisma.stockLot.findFirst({ where: { articleId: neu.id } }))?.topf).toBe("19");
    expect(await db.prisma.stockLot.findFirst({ where: { articleId: mitEk.id } })).toMatchObject({ topf: "25a", herkunft: "neu_ek" });
  }, DB_TEST_TIMEOUT_MS);

  it("Pflicht beim Wareneingang: Zugang ist offen, bis der Topf bestätigt ist; Stichtag-Lose bleiben fest", async () => {
    await db.prisma.purchase.create({ data: { articleId: alt, date: new Date("2027-01-03T10:00:00Z"), qty: 1, unitEk: 2, source: "Billbee-Abgleich" } });
    await abgleichLose(db.prisma);
    const [z] = await loadZugaenge(db.prisma);
    expect(z).toMatchObject({ topf: "25a", herkunft: "nachkauf", name: "Alt", bestaetigt: null });
    expect(await loadOffeneZugaenge(db.prisma)).toEqual({ anzahl: 1, neuestesId: z.id });
    expect(await setzeTopf(db.prisma, z.id, "19", JAN)).toEqual({ ok: true, verkauft: 0 });
    expect((await db.prisma.stockLot.findUnique({ where: { id: z.id } }))).toMatchObject({ topf: "19", herkunft: "nachkauf_19", topfBestaetigt: JAN });
    expect(await loadOffeneZugaenge(db.prisma)).toEqual({ anzahl: 0, neuestesId: null });
    expect((await loadZugaenge(db.prisma))[0].bestaetigt).toBe(JAN.toISOString());
    const stichtagLot = await db.prisma.stockLot.findFirst({ where: { herkunft: "stichtag" } });
    expect((await setzeTopf(db.prisma, stichtagLot!.id, "19")).ok).toBe(false);
  }, DB_TEST_TIMEOUT_MS);

  it("Herkunft nach dem Bestätigen: neuer Artikel ohne Rechnung wird „hand“ (§ 25a), zurück auf 19 % wieder „neu“", () => {
    expect(herkunftNach("neu", "25a")).toBe("hand");
    expect(herkunftNach("hand", "19")).toBe("neu");
    expect(herkunftNach("neu_ek", "19")).toBe("neu");
    expect(herkunftNach("neu_ek", "25a")).toBe("hand");
    expect(herkunftNach("nachkauf", "19")).toBe("nachkauf_19");
    expect(herkunftNach("nachkauf_19", "25a")).toBe("nachkauf");
  });

  it("eBay: 19 % solange Topf-19-Ware da ist, sonst 0; nur Änderungen werden geschrieben; Notschalter", async () => {
    await saveEbayKeys(db.prisma, { appId: "App-ID-ABCD1234", certId: "Cert-ID-WXYZ9876", ruName: "Chris-LEC-PRD-xyz-abcd" }, SECRET);
    await saveRefreshToken(db.prisma, "refresh-1", new Date("2028-01-01T00:00:00Z"), SECRET);
    const display = await db.prisma.article.create({ data: { nameNormalized: "display", nameRaw: "Display", stock: 0, ebayItemId: "222222222", createdAt: new Date("2025-06-01T00:00:00Z") } });
    await db.prisma.stockLot.create({ data: { articleId: display.id, topf: "19", menge: 2, rest: 2, herkunft: "stichtag", am: STICHTAG_AM } });
    const calls: string[] = [];
    const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).includes("/identity/v1/oauth2/token")) return new Response(JSON.stringify({ access_token: "acc", expires_in: 7200 }));
      const body = String(init?.body ?? "");
      calls.push(`${/<ItemID>(\d+)/.exec(body)?.[1]}=${/<VATPercent>(\d+)/.exec(body)?.[1]}`);
      expect(body).not.toMatch(/Quantity|StartPrice/);
      return new Response("<ReviseItemResponse><Ack>Success</Ack></ReviseItemResponse>");
    }) as unknown as typeof fetch;
    expect(await syncEbayVat(db.prisma, fetchFn, JAN)).toMatchObject({ geschrieben: 1, fehler: 0 });
    expect(calls).toEqual(["222222222=19"]);
    expect(await syncEbayVat(db.prisma, fetchFn, JAN)).toMatchObject({ geschrieben: 0 });
    // Display leer verkauft → zurück auf 0.
    await db.prisma.stockLot.updateMany({ where: { articleId: display.id }, data: { rest: 0 } });
    await syncEbayVat(db.prisma, fetchFn, JAN);
    expect(calls).toEqual(["222222222=19", "222222222=0"]);
    expect(await loadEbayVatStand(db.prisma)).toMatchObject({ auf19: 0, offen: 0, auto: true });
    await setEbayVatAuto(db.prisma, false);
    await db.prisma.stockLot.updateMany({ where: { articleId: display.id }, data: { rest: 1 } });
    expect((await syncEbayVat(db.prisma, fetchFn, JAN)).skipped).toMatch(/Notschalter/);
    expect(calls).toHaveLength(2);
  }, DB_TEST_TIMEOUT_MS);
});
