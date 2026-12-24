import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { marketSyncStale } from "./runner";

/** Nur das, was recallRun liest: der gemerkte letzte Lauf in appSetting. */
const mitLauf = (run: object | null) =>
  ({ appSetting: { findUnique: async () => (run ? { key: "syncLast:market", value: JSON.stringify(run) } : null) } }) as unknown as PrismaClient;

const jetzt = new Date("2026-12-24T10:00:00Z");

describe("marketSyncStale", () => {
  it("holt beim Start nach, wenn noch nie gelaufen", async () => {
    expect(await marketSyncStale(mitLauf(null), jetzt)).toBe(true);
  });
  it("überspringt den Start, wenn der letzte Lauf frisch und ohne Fehler war", async () => {
    expect(await marketSyncStale(mitLauf({ finishedAt: "2026-12-24T00:05:00Z", error: null, detail: null }), jetzt)).toBe(false);
  });
  it("holt nach, wenn der letzte Lauf älter als 20 Stunden ist", async () => {
    expect(await marketSyncStale(mitLauf({ finishedAt: "2026-12-23T13:00:00Z", error: null, detail: null }), jetzt)).toBe(true);
  });
  it("holt nach, wenn der letzte Lauf scheiterte", async () => {
    expect(await marketSyncStale(mitLauf({ finishedAt: "2026-12-24T09:00:00Z", error: "HTTP 500", detail: null }), jetzt)).toBe(true);
  });
});
