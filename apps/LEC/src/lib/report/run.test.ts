import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_STATE, type MorningInput } from "./morning";
import { notifyPriceMoves } from "../market/priceAlert";

const loadInput = vi.fn();
vi.mock("./load", () => ({ loadMorningInput: (...a: unknown[]) => loadInput(...a) }));
import { runMorningReport } from "./run";

const store = new Map<string, string>();
const updateMany = vi.fn(async () => ({ count: 1 }));
const prisma = {
  appSetting: {
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (store.has(where.key) ? { key: where.key, value: store.get(where.key)! } : null)),
    upsert: vi.fn(async ({ where, create }: { where: { key: string }; create: { value: string } }) => void store.set(where.key, create.value)),
  },
  article: { updateMany },
  pushSubscription: { findMany: vi.fn(async () => [{ endpoint: "e", p256dh: "p", auth: "a" }]), deleteMany: vi.fn() },
  marketPrice: { findMany: vi.fn(async () => []) },
} as never;

// 08:00 Berliner Zeit im Winter = 07:00 UTC
const AT_8 = new Date("2026-12-07T07:00:00Z");
const base = (o: Partial<MorningInput> = {}): MorningInput => ({ articles: [{ id: "a1", name: "Karte", active: true, hidden: false, stock: 0, units365: 6, lastSoldAt: "2026-11-28", snoozeUntil: null, reorderedAt: null }], priceMoves: [], tax: [], calendar: [], reportAt: null, state: EMPTY_STATE, ...o });

beforeEach(() => {
  store.clear();
  updateMany.mockClear();
  loadInput.mockReset();
  loadInput.mockResolvedValue({ today: "2026-12-07", state: EMPTY_STATE, input: base() });
});

describe("runMorningReport", () => {
  it("schickt zur eingestellten Stunde genau einen Push „LEC heute“ und speichert den Bericht", async () => {
    const send = vi.fn(async () => ({}));
    const r = await runMorningReport(prisma, AT_8, send);
    expect(r).toEqual({ ran: true, entries: 1, pushed: true });
    expect(send).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(String((send.mock.calls[0] as unknown[])[1]));
    expect(payload).toMatchObject({ title: "LEC heute", body: "1 Renner ausverkauft", url: "/heute" });
    expect(JSON.parse(store.get("morningLastReport")!)).toMatchObject({ day: "2026-12-07", pushed: true });
    expect(JSON.parse(store.get("morningState")!)).toMatchObject({ lastRunDay: "2026-12-07", rennerShown: { a1: "2026-12-07" } });
  });
  it("kein Doppelversand am selben Tag (auch nach Neustart)", async () => {
    const send = vi.fn(async () => ({}));
    await runMorningReport(prisma, AT_8, send);
    loadInput.mockClear();
    expect((await runMorningReport(prisma, new Date(AT_8.getTime() + 20 * 60_000), send)).ran).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
    expect(loadInput).not.toHaveBeenCalled();
  });
  it("außerhalb der Stunde nichts", async () => {
    const send = vi.fn(async () => ({}));
    expect((await runMorningReport(prisma, new Date("2026-12-07T06:59:00Z"), send)).ran).toBe(false);
    expect((await runMorningReport(prisma, new Date("2026-12-07T08:00:00Z"), send)).ran).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
  it("die Stunde ist einstellbar", async () => {
    store.set("morningSettings", JSON.stringify({ hour: 6, marketAlertsInReport: true }));
    const send = vi.fn(async () => ({}));
    expect((await runMorningReport(prisma, AT_8, send)).ran).toBe(false);
    expect((await runMorningReport(prisma, new Date("2026-12-07T05:10:00Z"), send)).ran).toBe(true);
  });
  it("leerer Bericht: kein Push, aber der Tag ist gemerkt und der Bericht gespeichert", async () => {
    loadInput.mockResolvedValue({ today: "2026-12-07", state: EMPTY_STATE, input: base({ articles: [] }) });
    const send = vi.fn(async () => ({}));
    expect(await runMorningReport(prisma, AT_8, send)).toEqual({ ran: true, entries: 0, pushed: false });
    expect(send).not.toHaveBeenCalled();
    expect(JSON.parse(store.get("morningState")!).lastRunDay).toBe("2026-12-07");
    expect(JSON.parse(store.get("morningLastReport")!).entries).toEqual([]);
  });
  it("Marktwert-Sprünge im Bericht setzen die 7-Tage-Sperre", async () => {
    loadInput.mockResolvedValue({ today: "2026-12-07", state: EMPTY_STATE, input: base({ articles: [], priceMoves: [{ id: "m1", name: "Karte M", pct: 0.4 }] }) });
    const send = vi.fn(async () => ({}));
    await runMorningReport(prisma, AT_8, send);
    expect(updateMany).toHaveBeenCalledWith({ where: { id: { in: ["m1"] } }, data: { priceAlertAt: AT_8 } });
  });
});

describe("Schalter „Marktwert in den Morgenbericht“", () => {
  const move = { articleId: "x", priceFrom: 1, priceTrend: 6.5, priceAvg30: 5, priceAvg7: 5, priceAvg1: 5, available: 5, fetchedAt: AT_8, matchQuality: "eindeutig", article: { id: "x", nameRaw: "Karte X", packQty: 1 } };
  const mp = { marketPrice: { findMany: vi.fn(async () => [move]) }, article: { updateMany }, pushSubscription: { findMany: vi.fn(async () => [{ endpoint: "e", p256dh: "p", auth: "a" }]), deleteMany: vi.fn() } } as never;
  it("an: keine eigene Meldung mehr", async () => {
    const send = vi.fn(async () => ({}));
    expect(await notifyPriceMoves(mp, AT_8, send, true)).toEqual({ moved: 0, notified: 0 });
    expect(send).not.toHaveBeenCalled();
  });
  it("aus: Verhalten wie bisher", async () => {
    const send = vi.fn(async () => ({}));
    expect(await notifyPriceMoves(mp, AT_8, send, false)).toEqual({ moved: 1, notified: 1 });
    expect(send).toHaveBeenCalledTimes(1);
  });
});
