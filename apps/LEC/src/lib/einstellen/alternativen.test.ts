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

describe("alternativenFuer: RA-Sets mit 14 Versionen", () => {
  it("kürzt nicht bei 12 und nennt Prismatic Ultimate Rare „Ultimate Rare“", () => {
    const raritaeten = ["super rare", "ultra rare", "secret rare", "platinum secret rare", "quarter century secret rare", "prismatic collectors rare", "prismatic ultimate rare"];
    const ids = raritaeten.flatMap((_, i) => [100 + i * 2, 101 + i * 2]);
    const idx = {
      nameByCode: new Map([["RA03-EN056", "Karte"]]),
      raritiesByCode: new Map(),
      setNameByPrefix: new Map(),
      expansionsByPrefix: new Map([["RA03", [1]]]),
      reprint25ByPrefix: new Map(),
      productsByName: new Map([["karte", ids.map(prod)]]),
      prices: new Map(ids.map((i) => [i, preis(i, 1 + i / 100)])),
    } as unknown as CatalogIndex;
    const m: RarityMap = { RA03: { "056": Object.fromEntries(raritaeten.map((r, i) => [r, [100 + i * 2, 101 + i * 2]])) } };
    const a = alternativenFuer(idx, m, "RA03-DE056", 104, undefined, 1, false);
    expect(a).toHaveLength(14);
    expect(a.filter((x) => x.seltenheit === "Ultimate Rare")).toHaveLength(2);
  });
});

describe("alternativenFuer: zwei Expansionen", () => {
  it("zeigt nur die Expansion der Zuordnung (RA01: 5266 und 5404), nicht beide gemischt", () => {
    const mkp = (idProduct: number, idExpansion: number): CmProduct => ({ idProduct, name: "Karte", idExpansion });
    const falsch = [1, 2, 3, 4, 5, 6].map((i) => mkp(i, 5266));
    const richtig = [10, 11, 12, 13, 14, 15, 16].map((i) => mkp(i, 5404));
    const idx = {
      nameByCode: new Map([["RA01-EN049", "Karte"]]),
      raritiesByCode: new Map(),
      setNameByPrefix: new Map(),
      expansionsByPrefix: new Map([["RA01", [5266, 5404]]]),
      reprint25ByPrefix: new Map(),
      productsByName: new Map([["karte", [...falsch, ...richtig]]]),
      prices: new Map(),
    } as unknown as CatalogIndex;
    const raritaeten = ["super rare", "ultra rare", "secret rare", "platinum secret rare", "quarter century secret rare", "prismatic collectors rare", "prismatic ultimate rare"];
    const m: RarityMap = { RA01: { "049": Object.fromEntries(raritaeten.map((r, i) => [r, 10 + i])) } };
    const a = alternativenFuer(idx, m, "RA01-DE049", null, undefined, 1, false);
    expect(a).toHaveLength(7);
    expect(a.map((x) => x.seltenheit)).toContain("Ultimate Rare");
    expect(a.every((x) => x.seltenheit !== null)).toBe(true);
  });
});
