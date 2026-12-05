import { describe, expect, it } from "vitest";
import { buildAbverkauf, daysSinceSaleOf } from "./clearanceRows";

const now = new Date("2027-01-10T12:00:00Z");
const win = (q: number) => ({ qty: q }) as never;
const row = (id: string, over: Record<string, unknown> = {}) =>
  ({ articleId: id, nameRaw: `K${id}`, active: true, hidden: false, stock: 2, ek: 2, currentEk: null, listingVk: 4.99, market: { value: 6 }, lastSoldAt: null, windows: {}, listedDays: 400, ...over }) as Parameters<typeof buildAbverkauf>[0][number];

describe("Abverkauf-Zeilen", () => {
  it("Tage seit Verkauf: nie, Datum, alte Verkäufe ohne Datum", () => {
    expect(daysSinceSaleOf({ lastSoldAt: null, windows: {} }, now)).toBeNull();
    expect(daysSinceSaleOf({ lastSoldAt: "2026-01-10T12:00:00Z", windows: {} }, now)).toBe(365);
    expect(daysSinceSaleOf({ lastSoldAt: null, windows: { "365": win(1) } }, now)).toBe(0);
    expect(daysSinceSaleOf({ lastSoldAt: null, windows: { all: win(3) } }, now)).toBe(366);
  });
  it("sortiert nach gebundenem Geld und nimmt aktuellen EK vor realisiertem", () => {
    const out = buildAbverkauf([row("a"), row("b", { stock: 10, currentEk: 5 }), row("c", { lastSoldAt: "2027-01-01T00:00:00Z" })], now);
    expect(out.map((o) => o.articleId)).toEqual(["b", "a"]);
    expect(out[0]).toMatchObject({ bound: 50, action: "aktion", neverSold: true });
  });
  it("frisch gelistete, nie verkaufte Karten stehen nicht im Abverkauf (P6)", () => {
    expect(buildAbverkauf([row("a", { listedDays: 100 }), row("b", { listedDays: null })], now)).toEqual([]);
  });
  it("gebundenes Geld ohne EK nach Marktwert, wie im Kapital-Panel", () => {
    const out = buildAbverkauf([row("a", { ek: 0, stock: 3, market: { value: 6 } })], now);
    expect(out[0]).toMatchObject({ ek: 6, ekGeschaetzt: true, bound: 18 });
  });
});
