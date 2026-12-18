import type { PrismaClient } from "@prisma/client";
import { laufEintragen, fehlerText } from "../protokoll/lauf";
import { loadBillbeeConfig } from "./credentials";
import { syncBillbee, type BillbeeSyncReport } from "./sync";
import { notifyNewOrders } from "../orders/notify";

/** Hoechstens ein Billbee-Lauf gleichzeitig je Server-Prozess (Muster wie market/runner.ts). */

export interface BillbeeSyncState {
  running: boolean;
  lastReport: BillbeeSyncReport | null;
  lastError: string | null;
  /** ISO-Zeit des letzten fehlgeschlagenen Abrufs (fuer die Anzeige in der Seitenleiste). */
  lastErrorAt?: string | null;
  /** Fortschritt des laufenden Abrufs (null, wenn keiner laeuft). */
  progress?: { percent: number; label: string } | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __lecBillbeeSync: BillbeeSyncState | undefined;
}

function state(): BillbeeSyncState {
  globalThis.__lecBillbeeSync ??= { running: false, lastReport: null, lastError: null };
  return globalThis.__lecBillbeeSync;
}

export async function getBillbeeSyncState(prisma: PrismaClient): Promise<BillbeeSyncState & { configured: boolean; source: string | null }> {
  const { config, source } = await loadBillbeeConfig(prisma);
  return { ...state(), configured: config !== null, source };
}

/** false = laeuft schon oder nicht eingerichtet. */
export async function startBillbeeSync(prisma: PrismaClient): Promise<boolean> {
  const s = state();
  if (s.running || !(await loadBillbeeConfig(prisma)).config) return false;
  s.running = true;
  s.lastError = null;
  s.lastErrorAt = null;
  s.progress = { percent: 0, label: "Starte …" };
  const start = new Date();
  syncBillbee(prisma, { onProgress: (percent, label) => (s.progress = { percent, label }) })
    .then((r) => {
      s.lastReport = r;
      void laufEintragen(prisma, "billbee-voll", { startedAt: start, dauerMs: Date.now() - start.getTime(), ok: true, ergebnis: "Vollabruf abgeschlossen" });
      // Eine beim vollen Abruf entdeckte neue Bestellung kommt trotzdem aufs Handy.
      void notifyNewOrders(prisma).catch((e: unknown) => console.error("[billbee-sync] Meldung fehlgeschlagen:", e));
    })
    .catch((e: unknown) => {
      s.lastError = e instanceof Error ? e.message : String(e);
      s.lastErrorAt = new Date().toISOString();
      // Auch ins Server-Log (docker logs), damit der Grund nicht nur im Speicher steht.
      console.error("[billbee-sync] Abruf fehlgeschlagen:", e);
      void laufEintragen(prisma, "billbee-voll", { startedAt: start, dauerMs: Date.now() - start.getTime(), ok: false, fehler: fehlerText(e) });
    })
    .finally(() => {
      s.running = false;
      s.progress = null;
    });
  return true;
}

/**
 * Voller Abruf (ganzer Artikelstamm zweimal plus die ganze Bestellhistorie) nur einmal am Tag (Chris 08.12.2026: „lädt immer sehr lange
 * Artikel-Updates, unsinniger Traffic“). Bestellungen und die Bestände der bestellten Artikel holt der kompakte Abruf alle 10 Minuten.
 * Fällig, wenn der letzte volle Lauf älter als `maxAgeH` Stunden ist (oder es keinen gibt).
 */
export const FULL_SYNC_HOUR = 4;
export async function fullSyncStale(prisma: PrismaClient, now: Date = new Date(), maxAgeH = 20): Promise<boolean> {
  const last = await prisma.importBatch.findFirst({ where: { kind: "billbee_artikel", fileName: "Billbee-API" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  return !last || now.getTime() - last.createdAt.getTime() > maxAgeH * 3_600_000;
}

