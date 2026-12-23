import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { buildMorningReport, EMPTY_STATE, type MorningInput } from "../report/morning";
import { fetchTraffic, buildTrafficUrl, parseTrafficResponse } from "./analytics";
import { adsSyncDue, adsSyncPlan, adsSyncPeriod, adsSyncRunningSince, compareWithCsv, runAdsSyncExclusive, startAdsSyncInBackground, EMPTY_ADS_SYNC, isEbayConnected, loadAdsSync, loadCsvComparison, runAdsSync, runAdsSyncIfDue, type AdsSyncState } from "./adsSync";
import { buildCampaignFromApi } from "./campaignFromApi";
import { clearAccessTokenCache, saveEbayKeys, saveRefreshToken } from "./credentials";
import { buildReportTaskBody, chooseMetricKeys, fetchAdListingReport, parseAdReportTsv } from "./marketing";

const SECRET = "ein-langes-app-geheimnis";
const KEYS = { appId: "App-ID-ABCD1234", certId: "Cert-ID-WXYZ9876", ruName: "Chris-LEC-PRD-xyz-abcd" };
const NOW = new Date("2026-12-20T09:00:00Z");
/** 02:30 Berliner Zeit: im Nachtfenster des täglichen Abrufs. */
const NIGHT = new Date("2026-12-20T01:30:00Z");

describe("Parser Anzeigenbericht (TSV)", () => {
  it("liest über die Kopfzeile, egal in welcher Reihenfolge, und addiert doppelte Angebote", () => {
    const tsv = ["ad_fees_listingsite_currency\tlisting_id\timpressions\tclicks\tsales\tsale_amount_listingsite_currency", "1.50\t111111111\t1000\t20\t3\t30.00", "0.50\t111111111\t500\t5\t1\t10.00", "0\tx\t1\t1\t1\t1", "2.00\t222222222\t10\t0\t0\t0"].join("\n");
    const rows = parseAdReportTsv(tsv);
    expect(rows).toEqual([
      { itemId: "111111111", impressions: 1500, clicks: 25, sold: 4, revenue: 40, fees: 2 },
      { itemId: "222222222", impressions: 10, clicks: 0, sold: 0, revenue: 0, fees: 2 },
    ]);
  });
  it("ohne Angebotsspalte ein Fehler mit den gefundenen Spalten", () => {
    expect(() => parseAdReportTsv("a\tb\n1\t2")).toThrow(/keine Angebotsspalte/);
  });
  it("Körper der Anfrage: Zeitraum, Markt, Dimension Angebot", () => {
    const b = buildReportTaskBody(new Date("2026-12-06T12:00:00Z"), new Date("2026-12-19T12:00:00Z"));
    expect(b).toMatchObject({ reportType: "LISTING_PERFORMANCE_REPORT", marketplaceId: "EBAY_DE", dateFrom: "2026-12-06T00:00:00.000Z", dateTo: "2026-12-19T23:59:59.000Z", dimensions: [{ dimensionKey: "listing_id" }, { dimensionKey: "campaign_id" }] });
  });
  it("Gesamtablauf: anlegen, warten, gzip-Datei laden", async () => {
    const tsv = gzipSync(Buffer.from("listing_id\timpressions\tclicks\tsales\tsale_amount_listingsite_currency\tad_fees_listingsite_currency\n333333333\t10\t2\t1\t5\t0.5\n"));
    let polls = 0;
    const f = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (init?.method === "POST") return new Response("", { status: 201, headers: { Location: "https://api.ebay.com/sell/marketing/v1/ad_report_task/TASK1" } });
      if (u.endsWith("/ad_report_task/TASK1")) return new Response(JSON.stringify({ reportTaskId: "TASK1", reportTaskStatus: ++polls < 2 ? "PENDING" : "SUCCESS" }), { status: 200 });
      if (u.endsWith("/ad_report/TASK1")) return new Response(tsv, { status: 200 });
      return new Response("?", { status: 404 });
    }) as unknown as typeof fetch;
    const rows = await fetchAdListingReport("tok", new Date("2026-12-06T12:00:00Z"), new Date("2026-12-19T12:00:00Z"), f, { sleep: async () => undefined });
    expect(rows).toEqual([{ itemId: "333333333", impressions: 10, clicks: 2, sold: 1, revenue: 5, fees: 0.5 }]);
    expect(polls).toBe(2);
  });
  it("Kennzahlen nach den Metadaten von eBay: Umsatz unter anderem Namen, Muster als Rückfall", () => {
    expect(chooseMetricKeys(["clicks", "impressions", "sales", "sales_amount_listingsite_currency", "ad_fees_listingsite_currency", "ctr"])).toEqual([
      "impressions",
      "clicks",
      "sales",
      "sales_amount_listingsite_currency",
      "ad_fees_listingsite_currency",
    ]);
    expect(chooseMetricKeys(["impressions", "clicks", "attributed_sales", "sale_amount_payout_currency", "ad_fees_payout_currency"])).toEqual([
      "impressions",
      "clicks",
      "attributed_sales",
      "sale_amount_payout_currency",
      "ad_fees_payout_currency",
    ]);
  });
  it("Gesamtablauf fragt erst die Metadaten und schickt nur Kennzahlen, die eBay kennt", async () => {
    let body: { metricKeys?: string[] } = {};
    const f = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/ad_report_metadata/LISTING_PERFORMANCE_REPORT"))
        return new Response(JSON.stringify({ reportType: "LISTING_PERFORMANCE_REPORT", dimensionMetadata: [{ dimensionKey: "listing_id", metricMetadata: [{ metricKey: "impressions" }, { metricKey: "clicks" }, { metricKey: "sales" }, { metricKey: "sales_amount_listingsite_currency" }, { metricKey: "ad_fees_listingsite_currency" }] }] }), { status: 200 });
      if (init?.method === "POST") {
        body = JSON.parse(String(init.body));
        return new Response("", { status: 201, headers: { Location: "https://api.ebay.com/sell/marketing/v1/ad_report_task/T2" } });
      }
      if (u.endsWith("/ad_report_task/T2")) return new Response(JSON.stringify({ reportTaskStatus: "SUCCESS" }), { status: 200 });
      if (u.endsWith("/ad_report/T2")) return new Response("listing_id\tcampaign_id\timpressions\tclicks\tsales\tsales_amount_listingsite_currency\tad_fees_listingsite_currency\n444444444\t1\t10\t1\t1\t8.99\t0.81\n444444444\t2\t5\t0\t0\t0\t0\n", { status: 200 });
      return new Response("?", { status: 404 });
    }) as unknown as typeof fetch;
    const rows = await fetchAdListingReport("tok", NOW, NOW, f, { sleep: async () => undefined });
    expect(body.metricKeys).toEqual(["impressions", "clicks", "sales", "sales_amount_listingsite_currency", "ad_fees_listingsite_currency"]);
    expect(rows).toEqual([{ itemId: "444444444", impressions: 15, clicks: 1, sold: 1, revenue: 8.99, fees: 0.81 }]);
  });
  it("Kennzahlen: Groß-/Kleinschreibung egal, Name wie bei eBay", () => {
    expect(chooseMetricKeys(["Impressions", "Clicks", "Sales", "Sale_Amount_Listingsite_Currency", "Ad_Fees_Listingsite_Currency"])).toEqual([
      "Impressions",
      "Clicks",
      "Sales",
      "Sale_Amount_Listingsite_Currency",
      "Ad_Fees_Listingsite_Currency",
    ]);
  });
  it("Parser: unbekannte Spaltennamen über Muster, Währung im Wert", () => {
    const tsv = ["Listing ID\tImpressions\tClicks\tSales\tTotal Sale Amount (EUR)\tTotal Ad Fee (EUR)", "555555555\t10\t1\t1\tEUR 8,99\t0,81 €"].join("\n");
    expect(parseAdReportTsv(tsv)).toEqual([{ itemId: "555555555", impressions: 10, clicks: 1, sold: 1, revenue: 8.99, fees: 0.81 }]);
  });
  it("Technik des Berichts: angefragte Kennzahlen, Kopfzeile, Zeilen", async () => {
    const diag = { available: null as string[] | null, requested: [] as string[], header: "", rows: 0 };
    const f = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/ad_report_metadata/")) return new Response(JSON.stringify({ dimensionMetadata: [{ metricMetadata: [{ metricKey: "impressions" }, { metricKey: "sales" }] }] }), { status: 200 });
      if (init?.method === "POST") return new Response("", { status: 201, headers: { Location: "https://api.ebay.com/sell/marketing/v1/ad_report_task/T3" } });
      if (u.endsWith("/ad_report_task/T3")) return new Response(JSON.stringify({ reportTaskStatus: "SUCCESS" }), { status: 200 });
      if (u.endsWith("/ad_report/T3")) return new Response("listing_id\timpressions\tsales\n666666666\t3\t0\n", { status: 200 });
      return new Response("?", { status: 404 });
    }) as unknown as typeof fetch;
    await fetchAdListingReport("tok", NOW, NOW, f, { sleep: async () => undefined, diag });
    expect(diag).toEqual({ available: ["impressions", "sales"], requested: ["impressions", "sales"], header: "listing_id, impressions, sales", rows: 1 });
  });
  it("Ablehnung (400) nennt die bei eBay verfügbaren Kennzahlen", async () => {
    const f = (async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).includes("/ad_report_metadata/")) return new Response(JSON.stringify({ dimensionMetadata: [{ metricMetadata: [{ metricKey: "impressions" }, { metricKey: "xyz" }] }] }), { status: 200 });
      if (init?.method === "POST") return new Response(JSON.stringify({ errors: [{ message: "nicht unterstützt", errorId: 35115 }] }), { status: 400 });
      return new Response("?", { status: 404 });
    }) as unknown as typeof fetch;
    await expect(fetchAdListingReport("tok", NOW, NOW, f)).rejects.toThrow(/Bei eBay verfügbar: impressions, xyz/);
  });
  it("Sperre: läuft schon ein Abruf, startet weder Knopf noch Takt einen zweiten", async () => {
    const g = globalThis as unknown as Record<symbol, unknown>;
    const k = Symbol.for("lec.adsSync.runningSince");
    g[k] = "2026-12-08T15:00:00.000Z";
    try {
      expect(adsSyncRunningSince()).toBe("2026-12-08T15:00:00.000Z");
      expect(await runAdsSyncExclusive({} as never)).toBeNull();
      expect(startAdsSyncInBackground({} as never)).toBe(false);
    } finally {
      g[k] = null;
    }
    expect(adsSyncRunningSince()).toBeNull();
  });
  it("Fehlerantwort wird deutsch gemeldet", async () => {
    const f = (async () => new Response(JSON.stringify({ errors: [{ message: "kein Recht", errorId: 1 }] }), { status: 403 })) as unknown as typeof fetch;
    await expect(fetchAdListingReport("tok", NOW, NOW, f)).rejects.toThrow(/verweigert den Zugriff auf die Anzeigenberichte/);
  });
});

describe("Traffic", () => {
  it("wertet die Antwort über die Kopfzeile aus und teilt in Pakete zu 200", async () => {
    const body = { header: { metrics: [{ key: "LISTING_VIEWS_TOTAL" }, { key: "LISTING_IMPRESSION_TOTAL" }, { key: "TRANSACTION" }] }, records: [{ dimensionValues: [{ value: "111" }], metricValues: [{ value: 7 }, { value: 100 }, { value: 2 }] }, { dimensionValues: [], metricValues: [] }] };
    expect(parseTrafficResponse(body)).toEqual([{ itemId: "111", impressions: 100, views: 7, transactions: 2 }]);
    const ids = Array.from({ length: 450 }, (_, i) => String(100000000 + i));
    const f = vi.fn(async () => new Response(JSON.stringify({ header: { metrics: [] }, records: [] }), { status: 200 })) as unknown as typeof fetch;
    await fetchTraffic("tok", ids, new Date("2026-12-06T12:00:00Z"), new Date("2026-12-19T12:00:00Z"), f);
    expect(f).toHaveBeenCalledTimes(3);
    expect(buildTrafficUrl(["1", "2"], new Date("2026-12-06T12:00:00Z"), new Date("2026-12-19T12:00:00Z"))).toContain("date_range:[20261206..20261219],listing_ids:{1|2}");
  });
});

describe("Zusammenbau CampaignReport", () => {
  const base = { periodStart: new Date("2026-12-06T12:00:00Z"), periodEnd: new Date("2026-12-19T12:00:00Z") };
  it("organisch = gesamt minus Anzeigen, nie negativ", () => {
    const r = buildCampaignFromApi({
      ...base,
      listings: [{ itemId: "111", title: "A", price: 5, quantity: 2, watchCount: 0 }, { itemId: "222", title: "B", price: 9, quantity: 1, watchCount: 0 }],
      ads: [{ itemId: "111", impressions: 800, clicks: 30, sold: 4, revenue: 20, fees: 2 }, { itemId: "222", impressions: 50, clicks: 5, sold: 3, revenue: 27, fees: 2.555 }, { itemId: "999", impressions: 5, clicks: 1, sold: 0, revenue: 0, fees: 0.2 }],
      traffic: [{ itemId: "111", impressions: 1000, views: 50, transactions: 9 }, { itemId: "222", impressions: 40, views: 3, transactions: 1 }],
      salesByItem: new Map([["111", 6], ["222", 1]]),
    });
    const by = Object.fromEntries(r.rows.map((x) => [x.itemId, x]));
    expect(by["111"]).toMatchObject({ active: true, adSold: 4, organicSold: 2, organicImpressions: 200, organicClicks: 20, price: 5, stock: 2 });
    // mehr Anzeigenverkäufe als Gesamtverkäufe, mehr Anzeigen-Impressionen als Traffic: nie negativ
    expect(by["222"]).toMatchObject({ organicSold: 0, organicImpressions: 0, organicClicks: 0, adFees: 2.56 });
    // nicht mehr aktiv, Gebühr trotzdem erhalten
    expect(by["999"]).toMatchObject({ active: false, status: "Beendet", adFees: 0.2 });
    expect(r.periodStart).toEqual(base.periodStart);
  });
  it("ohne Verkaufsdaten zählt TRANSACTION aus dem Traffic", () => {
    const r = buildCampaignFromApi({ ...base, listings: [{ itemId: "111", title: "A", price: 5, quantity: 2, watchCount: 0 }], ads: [], traffic: [{ itemId: "111", impressions: 10, views: 2, transactions: 3 }], salesByItem: null });
    expect(r.rows[0].organicSold).toBe(3);
  });
});

describe("Fälligkeit", () => {
  const ok = (iso: string): AdsSyncState => ({ ...EMPTY_ADS_SYNC, lastAttemptAt: iso, lastOkAt: iso });
  it("nur verbunden; nie abgerufen = fällig; nach 14 Tagen fällig", () => {
    expect(adsSyncDue(EMPTY_ADS_SYNC, false, NOW)).toBe(false);
    expect(adsSyncDue(EMPTY_ADS_SYNC, true, NOW)).toBe(true);
    expect(adsSyncDue(ok("2026-12-07T09:00:01Z"), true, NOW)).toBe(false);
    expect(adsSyncDue(ok("2026-12-06T09:00:00Z"), true, NOW)).toBe(true);
  });
  it("nach einem Fehler erst nach 6 Stunden wieder", () => {
    const failed: AdsSyncState = { ...ok("2026-11-01T00:00:00Z"), lastAttemptAt: "2026-12-20T06:00:00Z", lastError: "x" };
    expect(adsSyncDue(failed, true, NOW)).toBe(false);
    expect(adsSyncDue({ ...failed, lastAttemptAt: "2026-12-20T02:00:00Z" }, true, NOW)).toBe(true);
  });
  it("Plan: Artikelzahlen täglich nachts, nie 6 bis 9 Uhr, Schnappschuss alle 14 Tage", () => {
    const night = new Date("2026-12-20T01:30:00Z"); // 02:30 Berlin
    const day1 = { ...EMPTY_ADS_SYNC, lastOkAt: "2026-12-19T01:30:00Z", articlesOkAt: "2026-12-19T01:30:00Z" };
    expect(adsSyncPlan(day1, false, night)).toBeNull();
    expect(adsSyncPlan(day1, true, night)).toEqual({ articles: true, snapshot: false });
    // heute schon geholt
    expect(adsSyncPlan({ ...day1, articlesOkAt: "2026-12-20T00:30:00Z" }, true, night)).toBeNull();
    // Schnappschuss 14 Berliner Tage her
    expect(adsSyncPlan({ ...day1, lastOkAt: "2026-12-06T01:00:00Z" }, true, night)).toEqual({ articles: true, snapshot: true });
    // tagsüber: nichts, auch wenn fällig
    expect(adsSyncPlan(day1, true, new Date("2026-12-20T12:00:00Z"))).toBeNull();
    // 6 bis 9 Uhr Berlin (5:00 bis 7:59 UTC im Winter): nie, auch beim ersten Abruf
    for (const h of [5, 6, 7]) expect(adsSyncPlan(EMPTY_ADS_SYNC, true, new Date(`2026-12-20T0${h}:15:00Z`))).toBeNull();
    // nie abgerufen, außerhalb des Fensters: sofort beides
    expect(adsSyncPlan(EMPTY_ADS_SYNC, true, new Date("2026-12-20T12:00:00Z"))).toEqual({ articles: true, snapshot: true });
    // nach einem Fehler: erst nach 6 Stunden, dann auch tagsüber
    const failed = { ...day1, lastError: "x", lastAttemptAt: "2026-12-20T05:00:00Z" };
    expect(adsSyncPlan(failed, true, new Date("2026-12-20T09:30:00Z"))).toBeNull();
    expect(adsSyncPlan(failed, true, new Date("2026-12-20T12:00:00Z"))).toEqual({ articles: true, snapshot: false });
  });
  it("Zeitraum: 14 Tage, Ende gestern", () => {
    const p = adsSyncPeriod(NOW);
    expect(p.to.toISOString()).toBe("2026-12-19T12:00:00.000Z");
    expect(p.from.toISOString()).toBe("2026-12-06T12:00:00.000Z");
    // Artikelzahlen: 90 Tage, Ende gestern
    const q = adsSyncPeriod(NOW, 90);
    expect(q.to.toISOString()).toBe("2026-12-19T12:00:00.000Z");
    expect(q.from.toISOString()).toBe("2026-09-21T12:00:00.000Z");
  });
  it("Gegenüberstellung mit Abweichung in Prozent", () => {
    const l = compareWithCsv({ rows: 1, adImpressions: 105, adClicks: 0, adSold: 10, organicSold: 5, adRevenue: 100, adFees: 9 }, { adImpressions: 100, adClicks: 0, adSold: 10, organicSold: 5, adRevenue: 100, adFees: 10 });
    expect(l[0]).toMatchObject({ diffPct: 5 });
    expect(l[1].diffPct).toBeNull();
    expect(l[5].diffPct).toBe(-10);
  });
});

describe("Ablauf mit Datenbank", () => {
  let db: TestDb;
  beforeEach(async () => {
    process.env.LEC_AUTH_SECRET = SECRET;
    db = await createTestDb();
    clearAccessTokenCache();
  });
  afterEach(async () => {
    await db.cleanup();
  });
  async function connect() {
    await saveEbayKeys(db.prisma, KEYS, SECRET);
    await saveRefreshToken(db.prisma, "refresh-1", new Date("2028-01-01T00:00:00Z"), SECRET);
  }
  const TRADING = `<GetMyeBaySellingResponse><Ack>Success</Ack><ActiveList><ItemArray><Item><ItemID>111111111</ItemID><Title>Yu-Gi-Oh! ABCD-DE001 Karte A</Title><Quantity>2</Quantity><SellingStatus><CurrentPrice>5.99</CurrentPrice></SellingStatus></Item></ItemArray><PaginationResult><TotalNumberOfPages>1</TotalNumberOfPages><TotalNumberOfEntries>1</TotalNumberOfEntries></PaginationResult></ActiveList></GetMyeBaySellingResponse>`;
  function fakeEbay(opts: { tokenFail?: boolean } = {}): typeof fetch {
    return (async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/identity/v1/oauth2/token")) {
        return opts.tokenFail ? new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 }) : new Response(JSON.stringify({ access_token: "acc", expires_in: 7200 }), { status: 200 });
      }
      if (u.includes("/ws/api.dll")) return new Response(TRADING, { status: 200 });
      if (init?.method === "POST" && u.endsWith("/ad_report_task")) return new Response("", { status: 201, headers: { Location: "https://api.ebay.com/sell/marketing/v1/ad_report_task/T9" } });
      if (u.endsWith("/ad_report_task/T9")) return new Response(JSON.stringify({ reportTaskStatus: "SUCCESS" }), { status: 200 });
      if (u.endsWith("/ad_report/T9")) return new Response("listing_id\timpressions\tclicks\tsales\tsale_amount_listingsite_currency\tad_fees_listingsite_currency\n111111111\t100\t4\t2\t12.00\t1.20\n", { status: 200 });
      if (u.includes("/traffic_report")) return new Response(JSON.stringify({ header: { metrics: [{ key: "LISTING_IMPRESSION_TOTAL" }, { key: "LISTING_VIEWS_TOTAL" }, { key: "TRANSACTION" }] }, records: [{ dimensionValues: [{ value: "111111111" }], metricValues: [{ value: 300 }, { value: 20 }, { value: 3 }] }] }), { status: 200 });
      return new Response("?", { status: 404 });
    }) as unknown as typeof fetch;
  }

  it("nicht verbunden: kein Abruf", async () => {
    expect(await isEbayConnected(db.prisma, NOW)).toBe(false);
    expect(await runAdsSyncIfDue(db.prisma, fakeEbay(), NIGHT)).toBeNull();
  });

  it("Erfolg: Schnappschuss mit Zeilen, Stand gespeichert, danach nicht mehr fällig", async () => {
    await connect();
    const art = await db.prisma.article.create({ data: { nameNormalized: "karte-a", nameRaw: "Yu-Gi-Oh! ABCD-DE001 Karte A", ebayItemId: "111111111", stock: 2, currentVk: 5.99, ebayActive: true } });
    await db.prisma.sale.create({ data: { articleId: art.id, soldAt: new Date("2026-12-10T10:00:00Z"), qty: 3, unitPrice: 5.99, source: "t" } });
    const res = await runAdsSyncIfDue(db.prisma, fakeEbay(), NIGHT);
    expect(res?.ok).toBe(true);
    const reports = await db.prisma.adReport.findMany({ include: { rows: true } });
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ adImpressions: 100, adClicks: 4, adSold: 2, organicSold: 1, adRevenue: 12, adFees: 1.2, organicImpressions: 200 });
    expect(reports[0].rows[0].articleId).toBe(art.id);
    const st = await loadAdsSync(db.prisma);
    expect(st).toMatchObject({ lastError: null, appliedToArticles: true, snapshotId: reports[0].id, articlesDays: 90 });
    // 90-Tage-Artikelzahlen sind geschrieben (Zeitraum 90 Tage, Stand gestern), aber ohne zweiten Schnappschuss und ohne Rückgängig-Protokoll
    const after = await db.prisma.article.findUnique({ where: { id: art.id } });
    expect(after).toMatchObject({ adImpressions: 100, adClicks: 4, trafficImpressions: 300, trafficViews: 20 });
    expect(after?.trafficAt?.toISOString()).toBe("2026-12-19T12:00:00.000Z");
    expect(after?.trafficFrom?.toISOString()).toBe("2026-09-21T12:00:00.000Z");
    expect(await db.prisma.appSetting.findUnique({ where: { key: "trafficLastImport" } })).toBeNull();
    expect(await runAdsSyncIfDue(db.prisma, fakeEbay(), NIGHT)).toBeNull();
    // nächste Nacht: nur Artikelzahlen, der 14-Tage-Schnappschuss bleibt der eine
    const next = await runAdsSyncIfDue(db.prisma, fakeEbay(), new Date(NIGHT.getTime() + 86_400_000));
    expect(next?.ok).toBe(true);
    expect(await db.prisma.adReport.count()).toBe(1);
    expect((await loadAdsSync(db.prisma)).articlesOkAt).toBe(new Date(NIGHT.getTime() + 86_400_000).toISOString());
    expect(await loadCsvComparison(db.prisma, st)).toBeNull();
  });

  it("Fehler bei den Artikelzahlen: alte Zahlen bleiben, Schnappschuss-Stand bleibt, Fehler gemeldet", async () => {
    await connect();
    const art = await db.prisma.article.create({ data: { nameNormalized: "karte-a", nameRaw: "Yu-Gi-Oh! ABCD-DE001 Karte A", ebayItemId: "111111111", stock: 2, currentVk: 5.99, ebayActive: true, trafficImpressions: 7, trafficAt: new Date("2026-12-10T12:00:00Z") } });
    const base = fakeEbay();
    // Traffic-Report scheitert nur beim langen Zeitraum (Tageslimit o. ä.)
    const f = (async (url: string | URL | Request, init?: RequestInit) =>
      String(url).includes("/traffic_report") && String(url).includes("20260921") ? new Response("{}", { status: 429 }) : base(url, init)) as typeof fetch;
    const res = await runAdsSync(db.prisma, f, NIGHT, undefined, { articles: true, snapshot: true });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/Tageslimit/);
    expect((await db.prisma.article.findUnique({ where: { id: art.id } }))?.trafficImpressions).toBe(7);
    const st = await loadAdsSync(db.prisma);
    expect(st.lastError).toMatch(/Tageslimit/);
    expect(st.lastOkAt).toBe(NIGHT.toISOString());
    expect(st.articlesOkAt).toBeNull();
    expect(await db.prisma.adReport.count()).toBe(1);
  });

  it("eBay lehnt 90 Tage mit 400 ab: Rückfall auf 60 Tage, Überschrift zeigt die echte Tageszahl", async () => {
    await connect();
    const art = await db.prisma.article.create({ data: { nameNormalized: "karte-a", nameRaw: "Yu-Gi-Oh! ABCD-DE001 Karte A", ebayItemId: "111111111", stock: 2, currentVk: 5.99, ebayActive: true } });
    const base = fakeEbay();
    const f = (async (url: string | URL | Request, init?: RequestInit) =>
      String(url).includes("/traffic_report") && String(url).includes("20260921") ? new Response(JSON.stringify({ errors: [{ message: "date range" }] }), { status: 400 }) : base(url, init)) as typeof fetch;
    const res = await runAdsSync(db.prisma, f, NIGHT, undefined, { articles: true, snapshot: false });
    expect(res.ok).toBe(true);
    expect(res.state.articlesDays).toBe(60);
    const a = await db.prisma.article.findUnique({ where: { id: art.id } });
    expect(a?.trafficFrom?.toISOString()).toBe("2026-10-21T12:00:00.000Z");
    expect(await db.prisma.adReport.count()).toBe(0);
  });

  it("jüngerer Stand (CSV) wird von den API-Zahlen nicht überschrieben", async () => {
    await connect();
    const art = await db.prisma.article.create({ data: { nameNormalized: "karte-a", nameRaw: "Yu-Gi-Oh! ABCD-DE001 Karte A", ebayItemId: "111111111", stock: 2, currentVk: 5.99, ebayActive: true, trafficImpressions: 7, trafficAt: new Date("2026-12-20T12:00:00Z") } });
    const res = await runAdsSync(db.prisma, fakeEbay(), NIGHT, undefined, { articles: true, snapshot: false });
    expect(res.ok).toBe(true);
    expect((await db.prisma.article.findUnique({ where: { id: art.id } }))?.trafficImpressions).toBe(7);
  });

  it("Token-Fehler: Fehlerstand, kein Schnappschuss; Morgenbericht meldet ihn", async () => {
    await connect();
    const res = await runAdsSync(db.prisma, fakeEbay({ tokenFail: true }), NOW);
    expect(res.ok).toBe(false);
    const st = await loadAdsSync(db.prisma);
    expect(st.lastError).toMatch(/Anmeldecode|Token/);
    expect(st.lastAttemptAt).toBe(NOW.toISOString());
    expect(await db.prisma.adReport.count()).toBe(0);
    const input: MorningInput = { articles: [], priceMoves: [], tax: [], calendar: [], reportAt: "2026-10-01", autoAds: { connected: true, attempted: true, error: st.lastError }, state: EMPTY_STATE };
    const rep = buildMorningReport(input, "2026-12-20");
    expect(rep.entries[0].title).toMatch(/^Automatischer Abruf der Anzeigenzahlen fehlgeschlagen: /);
    expect(rep.summary).toContain("Anzeigen-Abruf fehlgeschlagen");
  });

  it("Verkäufe ohne Umsatz und ohne Gebühr: Fehler mit Technik, nichts gespeichert", async () => {
    await connect();
    const { from, to } = adsSyncPeriod(NOW);
    const bad = await db.prisma.adReport.create({ data: { periodStart: from, periodEnd: to, importedAt: NOW, adImpressions: 100, adClicks: 4, adSold: 2, organicSold: 1, adRevenue: 0, adFees: 0, organicImpressions: 0, measuredAdRate: null, roas: null } });
    await db.prisma.appSetting.create({ data: { key: "ebay.adsSync", value: JSON.stringify({ ...EMPTY_ADS_SYNC, snapshotId: bad.id }) } });
    const base = fakeEbay();
    const f = (async (url: string | URL | Request, init?: RequestInit) =>
      String(url).endsWith("/ad_report/T9") ? new Response("listing_id\timpressions\tclicks\tsales\n111111111\t100\t4\t2\n", { status: 200 }) : base(url, init)) as typeof fetch;
    const res = await runAdsSync(db.prisma, f, NOW);
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/2 Verkäufe, aber weder Umsatz noch Gebühr.*Spalten: listing_id, impressions, clicks, sales/);
    expect(await db.prisma.adReport.count()).toBe(0);
    const st = await loadAdsSync(db.prisma);
    expect(st.diag).toMatchObject({ header: "listing_id, impressions, clicks, sales", rows: 1 });
    expect(st.snapshotId).toBeNull();
  });

  it("vorhandener CSV-Schnappschuss desselben Zeitraums bleibt und wird gegenübergestellt", async () => {
    await connect();
    const { from, to } = adsSyncPeriod(NOW);
    await db.prisma.adReport.create({ data: { periodStart: from, periodEnd: to, importedAt: NOW, adImpressions: 100, adClicks: 4, adSold: 2, organicSold: 1, adRevenue: 12, adFees: 1.5, organicImpressions: 200, measuredAdRate: null, roas: null } });
    const res = await runAdsSync(db.prisma, fakeEbay(), NOW);
    expect(res.ok).toBe(true);
    expect(res.state.snapshotId).toBeNull();
    expect(await db.prisma.adReport.count()).toBe(1);
    const cmp = await loadCsvComparison(db.prisma, res.state);
    expect(cmp?.lines.find((l) => l.label === "Anzeigengebühr")).toMatchObject({ api: 1.2, csv: 1.5, diffPct: -20 });
  });
});

describe("Morgenbericht: Eintrag je Zustand", () => {
  const input = (o: Partial<MorningInput>): MorningInput => ({ articles: [], priceMoves: [], tax: [], calendar: [], reportAt: "2026-10-01", state: EMPTY_STATE, ...o });
  it("nicht verbunden oder noch kein Versuch: alter Hinweis zum Hochladen", () => {
    expect(buildMorningReport(input({ autoAds: { connected: false, attempted: true, error: null } }), "2026-12-20").entries[0].title).toBe("Kampagnenbericht neu hochladen");
    expect(buildMorningReport(input({ autoAds: { connected: true, attempted: false, error: null } }), "2026-12-20").entries[0].title).toBe("Kampagnenbericht neu hochladen");
  });
  it("verbunden und Abruf erfolgreich: kein Eintrag", () => {
    expect(buildMorningReport(input({ autoAds: { connected: true, attempted: true, error: null } }), "2026-12-20").entries).toHaveLength(0);
  });
  it("verbunden und Abruf gescheitert: Fehlereintrag, jeden Tag", () => {
    const st = { ...EMPTY_STATE, kampagneShown: "2026-12-19" };
    const r = buildMorningReport(input({ autoAds: { connected: true, attempted: true, error: "Limit" }, state: st }), "2026-12-20");
    expect(r.entries).toHaveLength(1);
    expect(r.entries[0]).toMatchObject({ kind: "kampagne", key: "kampagne-abruf", title: "Automatischer Abruf der Anzeigenzahlen fehlgeschlagen: Limit" });
  });
});
