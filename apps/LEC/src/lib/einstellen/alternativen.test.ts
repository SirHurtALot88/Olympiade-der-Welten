import { describe, expect, it } from "vitest";
import type { CatalogIndex, CmPrice, CmProduct, RarityMap } from "../market/catalog";
import { alternativenFuer } from "./alternativen";

const prod = (idProduct: number): CmProduct => ({ idProduct, name: "Testkarte", idExpansion: 1 });
const preis = (idProduct: number, avg7: number): CmPrice => ({ idProduct, avg: null, low: null, trend: avg7, avg1: avg7, avg7, avg30: avg7 });

const index = {
  nameByCode: new Map([["ABCD-EN001", "Testkarte"]]),
  raritiesByCode: new Map(),
  setNameByPrefix: new Map(),
  expansionsByPrefix: new Map([["ABCD", [1]]]),
  reprint25ByPrefix: new Map(),
  productsByName: new Map([["testkarte", [prod(11), prod(10)]]]),
  prices: new Map([
    [10, preis(10, 1.5)],
    [11, preis(11, 12)],
  ]),
} as unknown as CatalogIndex;
const map: RarityMap = { ABCD: { "001": { "super rare": 10, "secret rare": 11 } } };

describe("alternativenFuer", () => {
  it("listet alle Versionen mit Werten, Seltenheit und Markierung der gewählten", () => {
    const a = alternativenFuer(index, map, "ABCD-DE001", 11, undefined, 1, false);
    expect(a.map((x) => [x.idProduct, x.version, x.seltenheit, x.gewaehlt])).toEqual([
      [10, 1, "Super Rare", false],
      [11, 2, "Secret Rare", true],
    ]);
    expect(a[1].wert).toBe(12);
    expect(a[0].link).toContain("cardmarket.com");
  });
  it("liefert nichts bei unbekanntem Code", () => {
    expect(alternativenFuer(index, map, "ZZZZ-DE001", null, undefined, 1, false)).toEqual([]);
  });
});
