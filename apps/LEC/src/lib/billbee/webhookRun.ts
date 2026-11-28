import type { PrismaClient } from "@prisma/client";
import { syncBillbeeOrdersCompact } from "./ordersSync";
import { notifyNewOrders } from "../orders/notify";
import { runTracked } from "../syncStatus";

/**
 * Loest den kompakten Bestellabruf samt Meldung aus. Hoechstens ein Lauf gleichzeitig je Prozess; kommt waehrend eines Laufs eine
 * weitere Meldung an, folgt genau ein Anschlusslauf. Ein zweiter Lauf nach kurzer Pause holt den Bestand, den Billbee erst kurz nach
 * Eingang der Bestellung abbucht.
 */
declare global {
  // eslint-disable-next-line no-var
  var __lecOrderRun: { running: boolean; again: boolean } | undefined;
}

export const FOLLOW_UP_MS = 90_000;

async function once(prisma: PrismaClient): Promise<void> {
  try {
    await runTracked(
      "orders",
      async () => {
        const r = await syncBillbeeOrdersCompact(prisma);
        await notifyNewOrders(prisma);
        return r;
      },
      (r) => (r.newRefs.length > 0 ? `${r.newRefs.length} neue Bestellung${r.newRefs.length === 1 ? "" : "en"}` : "keine neue Bestellung")
    );
  } catch (e) {
    console.error("[orders-sync] Abruf fehlgeschlagen:", e);
  }
}

export function triggerOrderSync(prisma: PrismaClient, opts: { followUpMs?: number | null } = {}): void {
  const s = (globalThis.__lecOrderRun ??= { running: false, again: false });
  if (s.running) {
    s.again = true;
    return;
  }
  s.running = true;
  void (async () => {
    try {
      do {
        s.again = false;
        await once(prisma);
      } while (s.again);
    } finally {
      s.running = false;
    }
  })();
  const followUp = opts.followUpMs === undefined ? FOLLOW_UP_MS : opts.followUpMs;
  if (followUp !== null) setTimeout(() => triggerOrderSync(prisma, { followUpMs: null }), followUp).unref?.();
}
