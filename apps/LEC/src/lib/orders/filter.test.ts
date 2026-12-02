import { describe, expect, it } from "vitest";
import { matchesFilters, parseFilters, parseWindowDays } from "./filter";
import type { OrderView } from "./view";

const o = (r: Partial<OrderView["rating"]>) => ({ rating: { loss: false, foreign: false, complete: true, ...r } }) as unknown as OrderView;

describe("Filter der Bestellliste", () => {
  it("liest Query-Parameter, ignoriert Unbekanntes", () => {
    expect(parseFilters("verlust,ausland")).toEqual(["verlust", "ausland"]);
    expect(parseFilters("Ausland,quatsch")).toEqual(["ausland"]);
    expect(parseFilters(undefined)).toEqual([]);
    expect(parseFilters(["verlust", "unvollstaendig"])).toEqual(["verlust", "unvollstaendig"]);
  });
  it("alle gewaehlten Filter muessen zutreffen", () => {
    expect(matchesFilters(o({ loss: true }), ["verlust"])).toBe(true);
    expect(matchesFilters(o({}), ["verlust"])).toBe(false);
    expect(matchesFilters(o({ foreign: true }), ["ausland", "verlust"])).toBe(false);
    expect(matchesFilters(o({ foreign: true, loss: true }), ["ausland", "verlust"])).toBe(true);
    expect(matchesFilters(o({ complete: false }), ["unvollstaendig"])).toBe(true);
    expect(matchesFilters(o({}), [])).toBe(true);
  });
  it("Zeitfenster: mindestens 31 Tage, hoechstens 400", () => {
    expect(parseWindowDays(undefined)).toBe(31);
    expect(parseWindowDays("5")).toBe(31);
    expect(parseWindowDays("62")).toBe(62);
    expect(parseWindowDays("9999")).toBe(400);
    expect(parseWindowDays("abc")).toBe(31);
  });
});
