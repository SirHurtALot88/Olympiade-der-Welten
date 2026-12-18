import type { PrismaClient } from "@prisma/client";
import { syncArticleImages, type SyncReport } from "./sync";
import { laufEintragen, fehlerText } from "../protokoll/lauf";
import { imageRunDetail, rememberRun } from "../syncMemory";

/**
 * Hoechstens ein Bilderlauf gleichzeitig je Server-Prozess. Ein Lauf dauert gut
 * anderthalb Minuten (35 Shopseiten mit Pause), deshalb laeuft er im
 * Hintergrund; die Einstellungen-Seite fragt den Stand ab.
 */

/**
 * eBay sperrt den Shop-Abruf mit HTTP 403 (18.12.2026): er scheitert jeden Lauf und füllte das Protokoll mit Fehlern. Aus, solange nicht
 * `LEC_EBAY_SHOP_ABRUF=an` gesetzt ist; Preise, Nummern und „beendet“ kommen aus dem direkten eBay-Abgleich, Bilder von YGOPRODeck.
 */
export function shopAbrufAn(): boolean {
  return process.env.LEC_EBAY_SHOP_ABRUF === "an";
}

export interface ImageSyncState {
  running: boolean;
  startedAt: string | null;
  lastReport: SyncReport | null;
  lastError: string | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __lecImageSync: { state: ImageSyncState; promise: Promise<void> | null } | undefined;
}

function holder() {
  globalThis.__lecImageSync ??= {
    state: { running: false, startedAt: null, lastReport: null, lastError: null },
    promise: null,
  };
  return globalThis.__lecImageSync;
}

export function getImageSyncState(): ImageSyncState {
  return { ...holder().state };
}

/** Startet einen Lauf, falls keiner laeuft. Gibt true zurueck, wenn neu gestartet. */
export function startImageSync(prisma: PrismaClient, imageDir: string, opts: { force?: boolean } = {}): boolean {
  const h = holder();
  if (h.state.running) return false;
  const start = new Date();
  h.state = { ...h.state, running: true, startedAt: start.toISOString(), lastError: null };
  h.promise = syncArticleImages(prisma, { imageDir, force: opts.force, ohneShop: !shopAbrufAn() })
    .then(async (report) => {
      const error = report.storeError ? `${report.storeError} Kartenbilder für neue Artikel kamen trotzdem von YGOPRODeck; eBay-Fotos und Angebotspreise blieben auf dem alten Stand.` : null;
      h.state = { ...h.state, running: false, lastReport: report, lastError: error };
      await rememberRun(prisma, "ebay", { finishedAt: report.finishedAt, error, detail: imageRunDetail(report) });
      await laufEintragen(prisma, "bilder-shop", { startedAt: start, dauerMs: Date.now() - start.getTime(), ok: !error, ergebnis: shopAbrufAn() ? imageRunDetail(report) : "Shop-Abruf aus (eBay sperrt mit HTTP 403); nur YGOPRODeck-Bilder", fehler: error });
    })
    .catch(async (e: unknown) => {
      const error = e instanceof Error ? e.message : String(e);
      h.state = { ...h.state, running: false, lastError: error };
      await rememberRun(prisma, "ebay", { finishedAt: new Date().toISOString(), error, detail: null });
      await laufEintragen(prisma, "bilder-shop", { startedAt: start, dauerMs: Date.now() - start.getTime(), ok: false, fehler: fehlerText(error) });
    })
    .finally(() => {
      h.promise = null;
    });
  return true;
}
