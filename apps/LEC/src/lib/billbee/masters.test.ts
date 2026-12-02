import { describe, expect, it } from "vitest";
import { pickBestMasters } from "./masters";
import type { MasterProduct } from "./map";

const m = (name: string, o: { stock?: number; vk?: number | null; ebay?: string | null; id?: string } = {}): MasterProduct =>
  ({ row: { nameRaw: name, nameNormalized: name.replace(/^3x /, "").toLowerCase(), packQty: 1, setCode: null, isCard: true, stock: o.stock ?? 0, currentVk: o.vk ?? null, currentEk: null, statusRaw: null }, sku: null, id: o.id ?? null, cost: null, ebayItemId: o.ebay ?? null, minStock: null, desiredStock: null }) as unknown as MasterProduct;

describe("pickBestMasters", () => {
  it("nimmt bei gleichem Namen die Zeile mit eBay-Nummer, nicht die erste (Harpyien Kanalisiererin)", () => {
    const einzel = m("Harpyien Kanalisiererin", { stock: 2, vk: 3.19, id: "einzel" });
    const pack = m("3x Harpyien Kanalisiererin", { stock: 2, vk: 14.99, ebay: "227000000001", id: "pack" });
    const out = pickBestMasters([einzel, pack]);
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe("pack");
    expect(out[0].row.currentVk).toBe(14.99);
  });
  it("ohne eBay-Nummer zählt der Bestand, dann der Preis, bei Gleichstand die erste", () => {
    expect(pickBestMasters([m("Karte A", { stock: 0, vk: 1, id: "a1" }), m("3x Karte A", { stock: 4, vk: 2, id: "a2" })])[0].id).toBe("a2");
    expect(pickBestMasters([m("Karte B", { id: "b1" }), m("3x Karte B", { vk: 5, id: "b2" })])[0].id).toBe("b2");
    expect(pickBestMasters([m("Karte C", { stock: 1, vk: 1, id: "c1" }), m("3x Karte C", { stock: 1, vk: 1, id: "c2" })])[0].id).toBe("c1");
  });
  it("verschiedene Namen bleiben, Reihenfolge der ersten Fundstelle bleibt", () => {
    const out = pickBestMasters([m("Karte D", { id: "d" }), m("Karte E", { id: "e" }), m("3x Karte D", { ebay: "1", id: "d2" })]);
    expect(out.map((x) => x.id)).toEqual(["d2", "e"]);
  });
});
