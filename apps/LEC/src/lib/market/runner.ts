import type { PrismaClient } from "@prisma/client";
import { laufEintragen, fehlerText } from "../protokoll/lauf";
import { syncMarketPrices, type MarketSyncReport } from "./sync";
import { notifyPriceMoves } from "./priceAlert";
import { loadMorningSettings } from "../report/store";
import { marketRunDetail, recallRun, rememberRun } from "../syncMemory";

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
  const start = new Date();
  syncMarketPrices(prisma)
    .then(async (r) => {
      s.lastReport = r;
      await rememberRun(prisma, "market", { finishedAt: r.finishedAt, error: null, detail: marketRunDetail(r) });
      await laufEintragen(prisma, "cardmarket", { startedAt: start, dauerMs: Date.now() - start.getTime(), ok: true, ergebnis: marketRunDetail(r) });
      // Meldung aufs Handy, wenn sich der Preis von Karten mit Bestand merklich bewegt hat (Chris, 30.11.).
      // Mit „Marktwert in den Morgenbericht“ (Voreinstellung) meldet sich der Morgenbericht statt dieser Einzelmeldung (Paket P3).
      await loadMorningSettings(prisma).then((m) => notifyPriceMoves(prisma, new Date(), undefined, m.marketAlertsInReport)).catch(() => undefined);
    })
    .catch(async (e: unknown) => {
      s.lastError = e instanceof Error ? e.message : String(e);
      await rememberRun(prisma, "market", { finishedAt: new Date().toISOString(), error: s.lastError, detail: null });
      await laufEintragen(prisma, "cardmarket", { startedAt: start, dauerMs: Date.now() - start.getTime(), ok: false, fehler: fehlerText(s.lastError) });
    })
    .finally(() => {
      s.running = false;
    });
  return true;
}

/**
 * Marktwerte beim Serverstart nur holen, wenn der letzte erfolgreiche Lauf älter als `maxAgeH` Stunden ist (Chris 24.12.2026, Arbeitsspeicher):
 * jeder Lauf lädt die großen Listen von Cardmarket und YGOPRODeck (zusammen gut 50 MB) und lässt den Speicher kurz stark anwachsen.
 * Nach jedem Update ist das unnötig, der tägliche Lauf um 0 Uhr hält die Werte frisch. Nach einem Fehler wird beim Start nachgeholt.
 */
export async function marketSyncStale(prisma: PrismaClient, now: Date = new Date(), maxAgeH = 20): Promise<boolean> {
  const last = await recallRun(prisma, "market");
  if (!last || last.error) return true;
  const t = Date.parse(last.finishedAt);
  return !Number.isFinite(t) || now.getTime() - t > maxAgeH * 3_600_000;
}
