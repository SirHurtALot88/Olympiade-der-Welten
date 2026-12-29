import { afterEach, describe, expect, it, vi } from "vitest";
import { einstellKatalog, katalogFreigeben } from "./katalog";

/** Kleinster Katalog: leere Quellen genügen, es geht nur ums Zwischenspeichern und Freigeben. */
function zaehlFetch() {
  const calls: string[] = [];
  const f = (async (url: string) => {
    calls.push(String(url));
    const body = String(url).includes("priceGuide") ? { priceGuides: [] } : String(url).includes("productList") ? { products: [] } : { data: [] };
    return new Response(JSON.stringify(body));
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe("einstellKatalog", () => {
  afterEach(() => {
    katalogFreigeben();
    vi.useRealTimers();
  });

  it("lädt einmal und verwendet den Katalog bei weiteren Abfragen wieder", async () => {
    const { f, calls } = zaehlFetch();
    await einstellKatalog(f);
    await einstellKatalog(f);
    expect(calls).toHaveLength(4);
  });

  it("gibt den Katalog frei, wenn eine Weile nichts abgefragt wurde, und lädt dann neu", async () => {
    vi.useFakeTimers();
    const { f, calls } = zaehlFetch();
    await einstellKatalog(f, Date.now(), 1000);
    await vi.advanceTimersByTimeAsync(500);
    await einstellKatalog(f, Date.now(), 1000);
    expect(calls).toHaveLength(4);
    await vi.advanceTimersByTimeAsync(1001);
    await einstellKatalog(f, Date.now(), 1000);
    expect(calls).toHaveLength(8);
  });

  it("hält nur schlanke Einträge (ohne Foil-Werte, Kartentext, Kategorie) und liefert dieselben Namen", async () => {
    const f = (async (url: string) => {
      const u = String(url);
      const body = u.includes("priceGuide")
        ? { createdAt: "2026-12-28", priceGuides: [{ idProduct: 1, idCategory: 5, avg: 1, low: 0.5, trend: 1.1, avg1: 1, avg7: 1, avg30: 1, "avg-foil": 9, "trend-foil": 9 }] }
        : u.includes("productList")
          ? { products: [{ idProduct: 1, name: "Dunkler Magier", idCategory: 5, categoryName: "Yugioh Single", idExpansion: 7, idMetacard: 3, dateAdded: "2007-01-01 00:00:00" }] }
          : u.includes("language=de")
            ? { data: [{ id: 46986414, name: "Dunkler Magier", desc: "lang" }] }
            : { data: [{ id: 46986414, name: "Dark Magician", desc: "sehr langer Text", type: "Normal Monster", atk: 2500, def: 2100, level: 7, card_images: [{ id: 1 }], card_sets: [{ set_code: "LOB-EN005", set_name: "Legend of Blue Eyes", set_rarity: "Ultra Rare", set_price: "9" }] }] };
      return new Response(JSON.stringify(body));
    }) as unknown as typeof fetch;
    const k = await einstellKatalog(f);
    expect(k.index.prices.get(1)).toEqual({ idProduct: 1, avg: 1, low: 0.5, trend: 1.1, avg1: 1, avg7: 1, avg30: 1 });
    expect(k.namen.get("LOB-EN005")).toEqual({ en: "Dark Magician", de: "Dunkler Magier" });
    expect(k.details.get("LOB-EN005")).toMatchObject({ set: "Legend of Blue Eyes", atk: 2500, stufe: 7 });
    expect(k.preisStand).toBe("2026-12-28");
  });
});
