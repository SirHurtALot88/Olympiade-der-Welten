import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { clearAccessTokenCache, saveEbayKeys, saveRefreshToken } from "../ebay/credentials";
import { buildMorningReport, EMPTY_STATE, type MorningInput } from "../report/morning";
import { loadWeekSync, runWeekSync, runWeekSyncIfDue, weekSyncPlan } from "./weekSync";
import { EMPTY_WEEK_SYNC } from "./weekState";
import { computeWeekReview, loadWeeksPage } from "./weeksLoad";
import { setHandRate } from "./rates";

const SECRET = "ein-langes-app-geheimnis";
const KEYS = { appId: "App-ID-ABCD1234", certId: "Cert-ID-WXYZ9876", ruName: "Chris-LEC-PRD-xyz-abcd" };
/** Montag 14.12.2026, 02:30 Berliner Zeit: Nachtfenster. */
const MONDAY_NIGHT = new Date("2026-12-14T01:30:00Z");
const TRADING = `<GetMyeBaySellingResponse><Ack>Success</Ack><ActiveList><ItemArray><Item><ItemID>111111111</ItemID><Title>Yu-Gi-Oh! ABCD-DE001 Karte A</Title><Quantity>2</Quantity><SellingStatus><CurrentPrice>5.99</CurrentPrice></SellingStatus></Item></ItemArray><PaginationResult><TotalNumberOfPages>1</TotalNumberOfPages><TotalNumberOfEntries>1</TotalNumberOfEntries></PaginationResult></ActiveList></GetMyeBaySellingResponse>`;

interface Calls {
  posts: string[];
  methods: string[];
}
function fakeEbay(opts: { tokenFail?: boolean; failWeek?: string; adRows?: string } = {}): { f: typeof fetch; calls: Calls } {
  const calls: Calls = { posts: [], methods: [] };
  const f = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    calls.methods.push(`${init?.method ?? "GET"} ${u.split("?")[0]}`);
    if (u.includes("/identity/v1/oauth2/token")) return opts.tokenFail ? new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 }) : new Response(JSON.stringify({ access_token: "acc", expires_in: 7200 }), { status: 200 });
    if (u.includes("/ws/api.dll")) return new Response(TRADING, { status: 200 });
    if (init?.method === "POST" && u.endsWith("/ad_report_task")) {
      const body = String(init.body ?? "");
      calls.posts.push(body);
      if (opts.failWeek && body.includes(`"dateFrom":"${opts.failWeek}`)) return new Response(JSON.stringify({ errors: [{ message: "kaputt" }] }), { status: 500 });
      return new Response("", { status: 201, headers: { Location: "https://api.ebay.com/sell/marketing/v1/ad_report_task/T9" } });
    }
    if (u.endsWith("/ad_report_task/T9")) return new Response(JSON.stringify({ reportTaskStatus: "SUCCESS" }), { status: 200 });
    if (u.endsWith("/ad_report/T9")) return new Response(opts.adRows ?? "listing_id\timpressions\tclicks\tsales\tsale_amount_listingsite_currency\tad_fees_listingsite_currency\n111111111\t100\t4\t2\t12.00\t1.20\n", { status: 200 });
    if (u.includes("/traffic_report")) return new Response(JSON.stringify({ header: { metrics: [{ key: "LISTING_IMPRESSION_TOTAL" }, { key: "LISTING_VIEWS_TOTAL" }, { key: "TRANSACTION" }] }, records: [{ dimensionValues: [{ value: "111111111" }], metricValues: [{ value: 300 }, { value: 20 }, { value: 3 }] }] }), { status: 200 });
    return new Response("?", { status: 404 });
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe("Wochen-Schnappschuss mit Datenbank", () => {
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
  async function seedArticle() {
    const art = await db.prisma.article.create({ data: { nameNormalized: "karte-a", nameRaw: "Yu-Gi-Oh! ABCD-DE001 Karte A", ebayItemId: "111111111", stock: 2, currentVk: 5.99, ebayActive: true } });
    // 3 Stück in der Woche 07.–13.12.
    await db.prisma.sale.create({ data: { articleId: art.id, soldAt: new Date("2026-12-10T10:00:00Z"), qty: 3, unitPrice: 5.99, source: "t" } });
    return art;
  }

  it("nicht verbunden: kein Abruf", async () => {
    const { f, calls } = fakeEbay();
    expect(await runWeekSyncIfDue(db.prisma, f, MONDAY_NIGHT)).toBeNull();
    expect(calls.methods).toHaveLength(0);
  });

  it("Montag nachts: holt die vier letzten Wochen, speichert Summen und Zeilen, nichts in AdReport, danach nichts mehr fällig", async () => {
    await connect();
    const art = await seedArticle();
    // Satz 9 -> 8 am Mittwoch der Woche vom 07.12.
    await db.prisma.adRate.create({ data: { articleId: art.id, rate: 8, since: new Date("2026-12-09T10:00:00Z"), reason: "Sweetspot suchen", prevRate: 9, source: "regel", batch: "b1" } });
    const { f, calls } = fakeEbay();
    const res = await runWeekSyncIfDue(db.prisma, f, MONDAY_NIGHT);
    expect(res?.ok).toBe(true);
    expect(res?.saved).toEqual(["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"]);
    expect(calls.posts).toHaveLength(4);
    expect(calls.posts[3]).toContain('"dateFrom":"2026-12-07T00:00:00.000Z"');
    expect(calls.posts[3]).toContain('"dateTo":"2026-12-13T23:59:59.000Z"');
    expect(calls.methods.every((m) => m.startsWith("GET") || m.startsWith("POST"))).toBe(true);
    expect(await db.prisma.adReport.count()).toBe(0);
    const weeks = await db.prisma.adWeek.findMany({ orderBy: { weekStart: "asc" }, include: { rows: true } });
    expect(weeks).toHaveLength(4);
    const last = weeks[3];
    expect(last.weekStart.toISOString()).toBe("2026-12-07T12:00:00.000Z");
    expect(last).toMatchObject({ offers: 1, adImpressions: 100, adClicks: 4, adSold: 2, organicSold: 1, adRevenue: 12, adFees: 1.2, organicImpressions: 200, rateMin: 8, rateMax: 8, rateAvg: 8 });
    expect(last.rows[0]).toMatchObject({ itemId: "111111111", articleId: art.id, rate: 8, title: "Yu-Gi-Oh! ABCD-DE001 Karte A" });
    // Woche davor: Satz noch 9, keine eigenen Verkäufe -> organisch 0
    expect(weeks[2]).toMatchObject({ organicSold: 0, rateMin: 9, rateMax: 9 });
    // Auswertung gespeichert und enthält die Änderung
    const review = JSON.parse(last.review as string) as string[];
    expect(review.join("\n")).toMatch(/Gesenkt \(1 Artikel, Ø −1,0 Punkte\)/);
    expect(JSON.parse(weeks[0].review as string)[0]).toMatch(/Erste Woche im Tracking/);
    const st = await loadWeekSync(db.prisma);
    expect(st).toMatchObject({ lastError: null, lastWeek: "2026-12-07", lastOkAt: MONDAY_NIGHT.toISOString() });
    // nächste Stunde: nichts mehr zu holen
    expect(await runWeekSyncIfDue(db.prisma, f, new Date(MONDAY_NIGHT.getTime() + 3_600_000))).toBeNull();
    expect(calls.posts).toHaveLength(4);
  });

  it("Seite lädt nur aus der Datenbank: Veränderung gegen die Vorwoche und geänderte Artikel", async () => {
    await connect();
    const art = await seedArticle();
    await setHandRate(db.prisma, art.id, 7, new Date("2026-12-09T10:00:00Z"));
    const { f } = fakeEbay();
    await runWeekSync(db.prisma, f, MONDAY_NIGHT);
    const page = await loadWeeksPage(db.prisma);
    expect(page.weeks.map((w) => w.key)).toEqual(["2026-12-07", "2026-11-30", "2026-11-23", "2026-11-16"]);
    const w = page.weeks[0];
    expect(w).toMatchObject({ kw: 50, actualRate: 10, sold: 3 });
    expect(w.delta?.sold).toBeCloseTo(50); // Vorwoche 2 Stück (nur Anzeige), diese Woche 3 Stück
    expect(w.changes).toHaveLength(1);
    expect(w.changes[0]).toMatchObject({ name: "Yu-Gi-Oh! ABCD-DE001 Karte A", from: 9, to: 7, reason: "von Hand gesetzt" });
    expect(w.changes[0].before?.adImpressions).toBe(100);
    expect(w.changes[0].after?.adImpressions).toBe(100);
    expect(page.weeks[1].changes).toEqual([]);
    expect(await computeWeekReview(db.prisma, "2026-12-07")).toEqual(JSON.parse((await db.prisma.adWeek.findFirstOrThrow({ orderBy: { weekStart: "desc" } })).review as string));
  });

  it("Fehler mittendrin: bereits geholte Wochen bleiben, Fehler sichtbar gespeichert, Wiederholung erst nach der Wartezeit und nur das Fehlende", async () => {
    await connect();
    await seedArticle();
    const bad = fakeEbay({ failWeek: "2026-12-07" });
    const res = await runWeekSyncIfDue(db.prisma, bad.f, MONDAY_NIGHT);
    expect(res?.ok).toBe(false);
    expect(res?.saved).toEqual(["2026-11-16", "2026-11-23", "2026-11-30"]);
    expect(await db.prisma.adWeek.count()).toBe(3);
    const st = await loadWeekSync(db.prisma);
    expect(st.lastError).toBeTruthy();
    expect(st.lastWeek).toBe("2026-11-30");
    // 2 Stunden später: Wartezeit läuft
    const soon = new Date(MONDAY_NIGHT.getTime() + 2 * 3_600_000);
    expect(await runWeekSyncIfDue(db.prisma, fakeEbay().f, soon)).toBeNull();
    // nächste Nacht: nur die fehlende Woche
    const ok = fakeEbay();
    const next = await runWeekSyncIfDue(db.prisma, ok.f, new Date(MONDAY_NIGHT.getTime() + 24 * 3_600_000));
    expect(next?.ok).toBe(true);
    expect(next?.saved).toEqual(["2026-12-07"]);
    // ein Anzeigenbericht für die fehlende Woche, einer für die laufende Woche (Dienstag: Montag bis gestern)
    expect(ok.calls.posts).toHaveLength(2);
    expect((await loadWeekSync(db.prisma)).lastError).toBeNull();
    expect(await db.prisma.adWeek.count()).toBe(4);
  });

  it("Token-Fehler: Fehlerstand, nichts gespeichert", async () => {
    await connect();
    const res = await runWeekSync(db.prisma, fakeEbay({ tokenFail: true }).f, MONDAY_NIGHT);
    expect(res.ok).toBe(false);
    expect(await db.prisma.adWeek.count()).toBe(0);
    expect((await loadWeekSync(db.prisma)).lastError).toMatch(/Anmeldecode|Token/);
  });

  it("Plausibilität: Verkäufe ohne Umsatz und Gebühr speichern nichts", async () => {
    await connect();
    const res = await runWeekSync(db.prisma, fakeEbay({ adRows: "listing_id\timpressions\tclicks\tsales\n111111111\t100\t4\t2\n" }).f, MONDAY_NIGHT);
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/weder Umsatz noch Gebühr/);
    expect(await db.prisma.adWeek.count()).toBe(0);
  });

  it("Plan: nur nachts (nie 6 bis 9 Uhr), nur wenn verbunden, Wartezeit nach Fehler", () => {
    const have: string[] = [];
    const at = (iso: string) => new Date(iso);
    expect(weekSyncPlan(EMPTY_WEEK_SYNC, have, true, at("2026-12-14T01:30:00Z"))).toHaveLength(4); // 02:30
    expect(weekSyncPlan(EMPTY_WEEK_SYNC, have, true, at("2026-12-14T00:30:00Z"))).toEqual([]); // 01:30 (vor dem Fenster)
    expect(weekSyncPlan(EMPTY_WEEK_SYNC, have, true, at("2026-12-14T05:30:00Z"))).toEqual([]); // 06:30
    expect(weekSyncPlan(EMPTY_WEEK_SYNC, have, true, at("2026-12-14T07:30:00Z"))).toEqual([]); // 08:30
    expect(weekSyncPlan(EMPTY_WEEK_SYNC, have, true, at("2026-12-14T13:00:00Z"))).toEqual([]); // 14:00
    expect(weekSyncPlan(EMPTY_WEEK_SYNC, have, false, at("2026-12-14T01:30:00Z"))).toEqual([]);
    const err = { ...EMPTY_WEEK_SYNC, lastError: "x", lastAttemptAt: "2026-12-14T00:50:00Z" };
    expect(weekSyncPlan(err, have, true, at("2026-12-14T01:30:00Z"))).toEqual([]);
    expect(weekSyncPlan(err, have, true, at("2026-12-15T01:30:00Z"))).toHaveLength(4);
  });
});

describe("Morgenbericht: Wochenauswertung der Anzeigen", () => {
  const input = (o: Partial<MorningInput>): MorningInput => ({ articles: [], priceMoves: [], tax: [], calendar: [], reportAt: "2026-12-10", state: EMPTY_STATE, ...o });
  const aw = { weekStart: "2026-12-07", kw: 50, readyDay: "2026-12-14", bullets: ["Umsatz über Anzeigen 120,00 € (+20 %).", "Keine Auffälligkeiten."] };
  it("am Abruftag ein Eintrag mit den Stichpunkten, an anderen Tagen keiner", () => {
    const r = buildMorningReport(input({ adsWoche: aw }), "2026-12-14");
    const e = r.entries.find((x) => x.key === "ads-woche:2026-12-07");
    expect(e).toMatchObject({ kind: "kampagne", title: "Anzeigen: Auswertung KW 50", href: "/anzeigen/wochen" });
    expect(e?.detail).toContain("Umsatz über Anzeigen 120,00 €");
    expect(buildMorningReport(input({ adsWoche: aw }), "2026-12-15").entries.find((x) => x.key.startsWith("ads-woche"))).toBeUndefined();
    expect(buildMorningReport(input({ adsWoche: aw, days: ["2026-12-13", "2026-12-14"] }), "2026-12-14").entries.some((x) => x.key.startsWith("ads-woche"))).toBe(true);
  });
  it("ohne Woche oder ohne Stichpunkte kein Eintrag", () => {
    expect(buildMorningReport(input({ adsWoche: null }), "2026-12-14").entries.some((x) => x.key.startsWith("ads-woche"))).toBe(false);
    expect(buildMorningReport(input({ adsWoche: { ...aw, bullets: [] } }), "2026-12-14").entries.some((x) => x.key.startsWith("ads-woche"))).toBe(false);
  });
});
