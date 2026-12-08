import { describe, expect, it } from "vitest";
import { BillbeeClient } from "./client";
import { patchableFieldNames, runB1, runB2, shopsOf, TEST_SKU } from "./apiTests";

const CONFIG = { apiKey: "k", user: "u", password: "p", baseUrl: "https://app.billbee.io/api/v1" };
const NOW = new Date("2026-12-08T16:00:00Z");

/** Kleines Billbee im Speicher: ein Artikel, PATCH und updatestock wirken auf ihn. */
function fakeBillbee(opts: { sources?: unknown[]; patchable?: unknown; missing?: boolean; sku?: string } = {}) {
  const sku = opts.sku ?? TEST_SKU;
  const art: Record<string, unknown> = { Id: 4711, SKU: sku, Title: [{ Text: "LEC-Test" }], VatIndex: 1, IsDeactivated: false, StockCurrent: 5, Sources: opts.sources ?? [] };
  const calls: string[] = [];
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = new URL(String(url));
    const m = init?.method ?? "GET";
    calls.push(`${m} ${u.pathname}`);
    if (u.pathname.endsWith("/products/PatchableFields")) return new Response(JSON.stringify(opts.patchable ?? { Data: ["Title", "VatIndex", "IsDeactivated", "Price"] }), { status: 200 });
    if (m === "GET" && u.pathname.includes("/products/") && !u.pathname.endsWith("/PatchableFields")) {
      if (opts.missing || decodeURIComponent(u.pathname.split("/").pop()!) !== sku) return new Response(JSON.stringify({ ErrorMessage: "not found" }), { status: 404 });
      return new Response(JSON.stringify({ Data: art }), { status: 200 });
    }
    if (m === "PATCH" && u.pathname.endsWith("/products/4711")) {
      Object.assign(art, JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ Data: art }), { status: 200 });
    }
    if (m === "POST" && u.pathname.endsWith("/products/updatestock")) {
      const b = JSON.parse(String(init?.body));
      if (b.Sku !== sku) return new Response(JSON.stringify({ ErrorMessage: "sku" }), { status: 400 });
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
    expect(r.steps.map((s) => s.ok)).toEqual([true, true, true, true]);
    expect(calls.every((c) => c.startsWith("GET"))).toBe(true);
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
});
