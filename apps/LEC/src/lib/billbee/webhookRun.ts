import type { PrismaClient } from "@prisma/client";
import { syncBillbeeOrdersCompact } from "./ordersSync";
import { notifyNewOrders } from "../orders/notify";
import { protokolliere } from "../protokoll/lauf";
import { runTracked } from "../syncStatus";
import { steuerTakt } from "../tax/steuerTakt";
import { syncEbayOrders } from "../ebay/orders";
import { reconcileStockFromBillbee } from "./stockReconcile";
import { BESTAETIGTE_FEHLBUCHUNGEN, neutralisiereFehlbuchung } from "./purchases";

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
/** Billbee bucht den Bestand eBay-Bestellungen manchmal erst nach Minuten ab: nach neuen Bestellungen ein Voll-Abgleich der Bestände. */
export const STOCK_RECONCILE_MS = 6 * 60_000;

/** Bestandsabgleich aller Artikel mit Billbee (Billbee ist die Wahrheit); ein Fehler wird nur protokolliert. */
export async function runStockReconcile(prisma: PrismaClient): Promise<void> {
  for (const id of BESTAETIGTE_FEHLBUCHUNGEN) await neutralisiereFehlbuchung(prisma, id).catch((e: unknown) => console.error("[fehlbuchung]", e));
  await protokolliere(
    prisma,
    "bestandsabgleich",
    () => runTracked("bestand-abgleich", () => reconcileStockFromBillbee(prisma), (r) => `${r.corrected} von ${r.checked} Beständen korrigiert`),
    { nichtsGetan: (r) => r === null, ergebnis: (r) => (r ? `${r.corrected} von ${r.checked} Beständen korrigiert` : null) }
  );
}

let reconcileTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleStockReconcile(prisma: PrismaClient): void {
  if (reconcileTimer) return;
  reconcileTimer = setTimeout(() => {
    reconcileTimer = null;
    void runStockReconcile(prisma);
  }, STOCK_RECONCILE_MS);
  reconcileTimer.unref?.();
}

async function once(prisma: PrismaClient): Promise<void> {
  // Zuerst direkt aus eBay (Chris 09.12.: nicht auf Billbee warten); ein Fehler (z. B. eBay nicht verbunden) kippt den Billbee-Abruf nicht.
  await protokolliere(
    prisma,
    "ebay-bestellungen",
    () =>
      runTracked(
        "ebay-orders",
        () => syncEbayOrders(prisma),
        (r) => `${r.geholt} von eBay geholt${r.neu.length ? `, ${r.neu.length} neu` : ""}${r.ohneArtikel ? `, ${r.ohneArtikel} Position${r.ohneArtikel === 1 ? "" : "en"} ohne Artikel` : ""}`
      ),
    { nichtsGetan: (r) => r === null, ergebnis: (r) => (r ? `${r.geholt} geholt${r.neu.length ? `, ${r.neu.length} neu` : ""}` : null) }
  );
  await protokolliere(
    prisma,
    "billbee-bestellungen",
    () =>
      runTracked(
      "orders",
      async () => {
        const r = await syncBillbeeOrdersCompact(prisma);
        await notifyNewOrders(prisma);
        // Ab 01.01.2027: Steuerart der neuen Bestellungen in Billbee setzen (vorher ohne Wirkung); ein Fehler kippt den Abruf nicht.
        await steuerTakt(prisma).catch((e: unknown) => console.error("[steuer] Steuerart fehlgeschlagen:", e));
        if (r.newRefs.length > 0) scheduleStockReconcile(prisma);
        return r;
      },
      (r) => (r.newRefs.length > 0 ? `${r.newRefs.length} neue Bestellung${r.newRefs.length === 1 ? "" : "en"}` : "keine neue Bestellung")
      ),
    { nichtsGetan: (r) => r === null, ergebnis: (r) => (r && r.newRefs.length > 0 ? `${r.newRefs.length} neue Bestellung${r.newRefs.length === 1 ? "" : "en"}` : "keine neue Bestellung") }
  );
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
