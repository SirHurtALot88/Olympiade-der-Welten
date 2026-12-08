import { describe, expect, it } from "vitest";
import { BillbeeClient } from "./client";
import { patchableFieldNames, runB1, runB2, runB3, shopsOf, TEST_SKU } from "./apiTests";

const CONFIG = { apiKey: "k", user: "u", password: "p", baseUrl: "https://app.billbee.io/api/v1" };
const NOW = new Date("2026-12-08T16:00:00Z");

/** Kleines Billbee im Speicher: ein Artikel, PATCH und updatestock wirken auf ihn. */
function fakeBillbee(opts: { sources?: unknown[]; patchable?: unknown; missing?: boolean; sku?: string; orders?: unknown[] } = {}) {
  const sku = opts.sku ?? TEST_SKU;
  const patchable = opts.patchable ?? { Data: ["Title", "VatIndex", "IsDeactivated", "Price"] };
  const art: Record<string, unknown> = { Id: 4711, SKU: sku, Title: [{ Text: "LEC-Test" }], VatIndex: 1, IsDeactivated: false, StockCurrent: 5, Sources: opts.sources ?? [] };
  const calls: string[] = [];
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = new URL(String(url));
    const m = init?.method ?? "GET";
    calls.push(`${m} ${u.pathname}`);
    if (u.pathname.endsWith("/products/PatchableFields")) return new Response(JSON.stringify(patchable), { status: 200 });
    if (u.pathname.endsWith("/orders/PatchableFields")) return new Response(JSON.stringify({ Data: ["InvoiceNumber", "VatMode"] }), { status: 200 });
    if (m === "GET" && u.pathname.endsWith("/orders")) return new Response(JSON.stringify({ Paging: { Page: 1, TotalPages: 1 }, Data: opts.orders ?? [] }), { status: 200 });
    if (m === "POST" && u.pathname.endsWith("/search")) {
      const products = opts.missing ? [] : [{ Id: 4711, ShortText: "LEC-Test", SKU: sku, Tags: "" }];
      return new Response(JSON.stringify({ Data: { Products: products, Orders: [], Customers: [] } }), { status: 200 });
    }
    if (m === "GET" && u.pathname.includes("/products/") && !u.pathname.endsWith("/PatchableFields")) {
      const key = decodeURIComponent(u.pathname.split("/").pop()!);
      const hit = u.searchParams.get("lookupBy") === "id" ? key === "4711" : key === sku && sku !== "";
      if (opts.missing || !hit) return new Response(JSON.stringify({ ErrorMessage: "not found" }), { status: 404 });
      return new Response(JSON.stringify({ Data: art }), { status: 200 });
    }
    if (m === "PATCH" && u.pathname.endsWith("/products/4711")) {
      Object.assign(art, JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ Data: art }), { status: 200 });
    }
    if (m === "POST" && u.pathname.endsWith("/products/updatestock")) {
      const b = JSON.parse(String(init?.body));
      if (b.Sku !== undefined ? b.Sku !== sku : b.BillbeeId !== 4711) return new Response(JSON.stringify({ ErrorMessage: "sku" }), { status: 400 });
      art.StockCurrent = b.NewQuantity;
      return new Response(JSON.stringify({ Data: {} }), { status: 200 });
    }
    return new Response("?", { status: 404 });
  }) as unknown as typeof fetch;
  return { client: new BillbeeClient(CONFIG, { fetchFn, minGapMs: 0, maxRetries: 0, sleep: async () => undefined }), art, calls };
}

describe("Billbee-Prüfläufe", () => {
  it("Feldliste in beiden Formen lesbar", () => {
    expect(patchableFieldNames({ Data: ["VatIndex", "IsDeactivated"] })).toEqual(["VatIndex", "IsDeactivated"]);
    expect(patchableFieldNames({ VatIndex: "VatIndex" })).toEqual(["VatIndex"]);
    expect(patchableFieldNames("quatsch")).toBeNull();
  });

  it("Shop-Verbindung erkennen, reine Billbee-Quelle zählt nicht", () => {
    expect(shopsOf({ Sources: [{ Source: "eBay", ApiAccountName: "Lord Ente", SourceId: "123" }] })).toEqual(["eBay"]);
    expect(shopsOf({ Sources: [{ Source: "Billbee" }] })).toEqual([]);
    expect(shopsOf({})).toEqual([]);
  });

  it("B1 liest Feldliste und Testartikel, schreibt nichts", async () => {
    const { client, calls } = fakeBillbee();
    const r = await runB1(client, NOW);
    expect(r.ok).toBe(true);
    expect(r.steps.map((s) => s.ok)).toEqual([true, true, true, true, null, true]);
    expect(r.steps[4].detail).toMatch(/^ja/);
    expect(calls.every((c) => c.startsWith("GET"))).toBe(true);
  });

  it("wie bei Billbee echt (08.12.): USt-Index und „deaktiviert“ nicht per API änderbar = Hinweis, B2 überspringt sie", async () => {
    const real = { Data: ["SKU", "ShortText", "ShortDescription", "EAN", "Description", "Manufacturer", "Weight", "WeightNet"] };
    const b1 = await runB1(fakeBillbee({ patchable: real }).client, NOW);
    expect(b1.ok).toBe(true);
    expect(b1.steps.map((s) => s.ok)).toEqual([true, null, null, true, null, true]);
    const f = fakeBillbee({ patchable: real });
    const b2 = await runB2(f.client, NOW);
    expect(b2.steps.map((s) => [s.name, s.ok])).toEqual([
      ["Anfangsstand", true],
      ["USt-Index umschalten", null],
      ["deaktivieren", null],
      ["Bestand auf 3 setzen", true],
      ["Anfangsstand wiederhergestellt", true],
    ]);
    expect(b2.ok).toBe(true);
    expect(f.calls.some((c) => c.startsWith("PATCH"))).toBe(false);
  });

  it("Testartikel ohne SKU wird über die Suche gefunden, Bestand per Billbee-ID", async () => {
    const f = fakeBillbee({ sku: "" });
    const b1 = await runB1(f.client, NOW);
    expect(b1.steps.at(-1)).toMatchObject({ ok: true });
    expect(b1.steps.at(-1)!.detail).toContain("über die Suche gefunden");
    const b2 = await runB2(f.client, NOW);
    expect(b2.ok).toBe(true);
    expect(f.art.StockCurrent).toBe(5);
  });

  it("B1 ohne Testartikel: Hinweis, kein Fehler", async () => {
    const { client } = fakeBillbee({ missing: true });
    const r = await runB1(client, NOW);
    expect(r.steps.at(-1)).toMatchObject({ ok: null });
    expect(r.ok).toBe(true);
  });

  it("B2 schaltet USt-Index, deaktiviert, senkt den Bestand und stellt alles zurück", async () => {
    const { client, art } = fakeBillbee();
    const r = await runB2(client, NOW);
    expect(r.steps.map((s) => [s.name, s.ok])).toEqual([
      ["Anfangsstand", true],
      ["USt-Index auf 0 setzen", true],
      ["USt-Index auf 1 setzen", true],
      ["deaktivieren", true],
      ["wieder aktivieren", true],
      ["Bestand auf 3 setzen", true],
      ["Anfangsstand wiederhergestellt", true],
    ]);
    expect(r.ok).toBe(true);
    expect(art).toMatchObject({ VatIndex: 1, IsDeactivated: false, StockCurrent: 5 });
  });

  it("Testartikel auch unter der Schreibweise LEC-Test, Bestand mit dieser SKU", async () => {
    const { client, art } = fakeBillbee({ sku: "LEC-Test" });
    const r = await runB2(client, NOW);
    expect(r.ok).toBe(true);
    expect(r.steps[0].detail).toContain("SKU LEC-Test");
    expect(art.StockCurrent).toBe(5);
  });

  it("B2 bricht ab, wenn der Testartikel mit eBay verbunden ist, und ändert nichts", async () => {
    const { client, calls } = fakeBillbee({ sources: [{ Source: "eBay", ApiAccountName: "Lord Ente" }] });
    const r = await runB2(client, NOW);
    expect(r.ok).toBe(false);
    expect(r.steps[0].name).toBe("Sicherheitsprüfung");
    expect(calls.some((c) => !c.startsWith("GET"))).toBe(false);
  });

  it("B2 meldet ein abgelehntes Feld als ❌ und läuft weiter", async () => {
    const f = fakeBillbee();
    const orig = f.client.send.bind(f.client);
    f.client.send = (async (method, path, body) => {
      if (method === "PATCH" && body && typeof body === "object" && "IsDeactivated" in (body as object) && !("VatIndex" in (body as object))) throw new Error("Billbee antwortet mit HTTP 400");
      return orig(method, path, body);
    }) as typeof f.client.send;
    const r = await runB2(f.client, NOW);
    expect(r.steps.find((s) => s.name === "deaktivieren")?.ok).toBe(false);
    expect(r.steps.find((s) => s.name === "Bestand auf 3 setzen")?.ok).toBe(true);
    expect(r.ok).toBe(false);
  });

  it("B3 liest Bestellungen und vergleicht die Steuer der Position mit dem Billbee-Artikel, schreibt nichts", async () => {
    const orders = [
      { VatMode: 0, TaxRate1: 19, TaxRate2: 7, OrderItems: [{ TaxIndex: 0, TaxAmount: 0, Product: { BillbeeId: 4711, Title: "Karte A" } }] },
      { VatMode: 0, TaxRate1: 19, TaxRate2: 7, OrderItems: [{ TaxIndex: 1, TaxAmount: 0.95, Product: { BillbeeId: 4711, Title: "Karte A" } }, { TaxIndex: 1, TaxAmount: 0.5, Product: { Title: "ohne Artikel" } }] },
    ];
    const f = fakeBillbee({ orders });
    const r = await runB3(f.client, NOW);
    expect(r.ok).toBe(true);
    const by = Object.fromEntries(r.steps.map((s) => [s.name, s.detail]));
    expect(by["Bestellungen gelesen"]).toContain("2 Bestellungen");
    expect(by["Steuer-Index je Position (0 = keine, 1 = voll, 2 = ermäßigt)"]).toBe("1: 2, 0: 1");
    expect(by["Positionen mit ausgewiesener Steuer (TaxAmount > 0)"]).toBe("2 von 3");
    expect(by["Position gegen Billbee-Artikel"]).toMatch(/^0 von 1 gleich; verschieden: Karte A \(Position 0, Artikel 1\)/);
    expect(by["Befund"]).toMatch(/nicht \(nur\) vom Billbee-Artikel/);
    expect(f.calls.every((c) => c.startsWith("GET"))).toBe(true);
  });

  it("B3 ohne Bestellungen: Hinweis, kein Fehler", async () => {
    const r = await runB3(fakeBillbee().client, NOW);
    expect(r.ok).toBe(true);
    expect(r.steps).toHaveLength(1);
  });
});
