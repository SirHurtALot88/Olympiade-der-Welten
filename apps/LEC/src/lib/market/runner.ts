import type { PrismaClient } from "@prisma/client";
import { syncMarketPrices, type MarketSyncReport } from "./sync";
import { notifyPriceMoves } from "./priceAlert";
import { marketRunDetail, rememberRun } from "../syncMemory";

/** Hoechstens ein Marktwert-Lauf gleichzeitig je Server-Prozess (Muster wie images/runner.ts). */

export interface MarketSyncState {
  running: boolean;
  lastReport: MarketSyncReport | null;
  lastError: string | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __lecMarketSync: MarketSyncState | undefined;
}

function state(): MarketSyncState {
  globalThis.__lecMarketSync ??= { running: false, lastReport: null, lastError: null };
  return globalThis.__lecMarketSync;
}

export function getMarketSyncState(): MarketSyncState {
  return { ...state() };
}

export function startMarketSync(prisma: PrismaClient): boolean {
  const s = state();
  if (s.running) return false;
  s.running = true;
  s.lastError = null;
  syncMarketPrices(prisma)
    .then(async (r) => {
      s.lastReport = r;
      await rememberRun(prisma, "market", { finishedAt: r.finishedAt, error: null, detail: marketRunDetail(r) });
      // Meldung aufs Handy, wenn sich der Preis von Karten mit Bestand merklich bewegt hat (Chris, 30.11.).
      await notifyPriceMoves(prisma).catch(() => undefined);
    })
    .catch(async (e: unknown) => {
      s.lastError = e instanceof Error ? e.message : String(e);
      await rememberRun(prisma, "market", { finishedAt: new Date().toISOString(), error: s.lastError, detail: null });
    })
    .finally(() => {
      s.running = false;
    });
  return true;
}
