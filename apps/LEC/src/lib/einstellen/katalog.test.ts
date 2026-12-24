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
});
