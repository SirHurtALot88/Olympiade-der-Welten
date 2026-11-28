import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { collectFilterNames, getWebhookState, pickOrderCreatedFilter, publicBaseUrl, registerBillbeeWebhook, verifyWebhookToken } from "./webhook";

const CONFIG = { apiKey: "K", user: "u", password: "p", baseUrl: "https://example.test/api/v1" };
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

describe("Filter und Adresse", () => {
  it("findet den Filter fuer neue Bestellungen, sonst den Standardnamen", () => {
    expect(pickOrderCreatedFilter(collectFilterNames({ Data: ["order.created", "order.stateChanged"] }))).toBe("order.created");
    expect(pickOrderCreatedFilter(collectFilterNames({ "order.created": "Neue Bestellung" }))).toBe("order.created");
    expect(pickOrderCreatedFilter(collectFilterNames({ Events: [{ Name: "OrderCreated" }] }))).toBe("OrderCreated");
    expect(pickOrderCreatedFilter(collectFilterNames(null))).toBe("order.created");
  });
  it("nimmt die oeffentliche Adresse nur ueber https", () => {
    const h = (m: Record<string, string>) => ({ get: (k: string) => m[k] ?? null });
    expect(publicBaseUrl(h({ "x-forwarded-host": "leccards.duckdns.org", "x-forwarded-proto": "https" }), {})).toBe("https://leccards.duckdns.org");
    expect(publicBaseUrl(h({ host: "localhost:3000" }), {})).toBe("https://localhost:3000");
    expect(publicBaseUrl(h({ host: "x", "x-forwarded-proto": "http" }), {})).toBeNull();
    expect(publicBaseUrl(h({}), { LEC_PUBLIC_URL: "https://lec.example/" })).toBe("https://lec.example");
  });
});

describe("registerBillbeeWebhook", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });

  it("entfernt eigene alte Eintraege, legt einen neuen mit dem Order-Filter an und speichert das Token", async () => {
    const calls: { m: string; p: string; body?: unknown }[] = [];
    const fetchFn = (async (url: URL, init?: RequestInit) => {
      const p = new URL(String(url)).pathname.replace("/api/v1", "");
      const m = init?.method ?? "GET";
      calls.push({ m, p, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (m === "GET" && p === "/webhooks") return json([{ Id: "old1", WebHookUri: "https://x.test/api/billbee/webhook/aaa" }, { Id: "other", WebHookUri: "https://fremd.test/hook" }]);
      if (m === "GET" && p === "/webhooks/filters") return json({ Data: ["order.created", "order.stateChanged"] });
      if (m === "DELETE") return new Response("", { status: 200 });
      if (m === "POST" && p === "/webhooks") {
        // Waehrend des Anlegens ruft Billbee die Adresse zur Pruefung auf: das Token muss schon gespeichert sein.
        const st = await getWebhookState(db.prisma);
        expect(st?.token).toBeTruthy();
        return json({ Id: "new1" });
      }
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;

    const r = await registerBillbeeWebhook(db.prisma, "https://leccards.duckdns.org", { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect(r).toMatchObject({ filter: "order.created", webhookId: "new1", removedOld: 1 });
    expect(r.uri).toMatch(/^https:\/\/leccards\.duckdns\.org\/api\/billbee\/webhook\/[0-9a-f]{64}$/);
    expect(calls.filter((c) => c.m === "DELETE").map((c) => c.p)).toEqual(["/webhooks/old1"]);
    const post = calls.find((c) => c.m === "POST")!;
    expect(post.body).toMatchObject({ WebHookUri: r.uri, Filters: ["order.created"], IsPaused: false });

    const st = await getWebhookState(db.prisma);
    expect(st?.webhookId).toBe("new1");
    expect(await verifyWebhookToken(db.prisma, st!.token)).toBe(true);
    expect(await verifyWebhookToken(db.prisma, "falsch")).toBe(false);

    // erneutes Einrichten behaelt das Token (die Adresse aendert sich nicht)
    const again = await registerBillbeeWebhook(db.prisma, "https://leccards.duckdns.org", { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect(again.uri).toBe(r.uri);
  });
});
