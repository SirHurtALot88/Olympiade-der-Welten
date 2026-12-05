import type { PrismaClient } from "@prisma/client";
import type { BandPoint } from "@/components/sortiment/PreisUeberblick";
import { dbSignature } from "../db/signature";
import { computeMarketTargetRange } from "../pricing/costEngine";
import type { CostSettingsValues } from "../pricing/costSettings";
import { loadArticleAggregates } from "./queries";
import { buildFullSortiment, classifyArticles, shopVolumeFromAggregates, type ArticleAggregate, type SortimentRow } from "./viewModel";

/**
 * Die Rechnung hinter Sortiment und Bestellungen (alle Artikel laden, einordnen, Zeilen bauen) dauert je Aufruf mehrere hundert Millisekunden
 * und ist auf beiden Seiten dieselbe. Sie wird deshalb einmal gerechnet und wiederverwendet, solange sich die Datenbank nicht ändert
 * (Kennzeichen aus `dbSignature`), höchstens `MAX_AGE_MS`, weil Zeilen auch von der Uhrzeit abhängen („vor 3 Tagen“). Die Zeilen sind gemeinsam
 * genutzt: nicht verändern.
 */
export interface SortimentData {
  aggregates: ArticleAggregate[];
  costSettings: CostSettingsValues;
  rows: SortimentRow[];
  /** Bildkennung je Artikel (steckt in der Bild-URL, damit der Browser geänderte Bilder neu lädt). */
  imageVersions: Record<string, string>;
  /** Zielband für das Streudiagramm. */
  band: BandPoint[];
}

export const MAX_AGE_MS = 5 * 60_000;

export async function computeSortimentData(prisma: PrismaClient): Promise<SortimentData> {
  const { aggregates, costSettings, promo } = await loadArticleAggregates(prisma, { includeHidden: true });
  const rows = buildFullSortiment(aggregates, classifyArticles(aggregates), costSettings, undefined, promo);

  // Zielband für das Streudiagramm: dieselbe Rechnung wie in jeder Zeile, an log-verteilten Marktwerten.
  const shop = shopVolumeFromAggregates(aggregates, costSettings);
  const band: BandPoint[] = [];
  for (let i = 0; i <= 40; i++) {
    const m = 0.3 * Math.pow(700 / 0.3, i / 40);
    const t = computeMarketTargetRange(m, { kind: "single", shop }, costSettings);
    band.push({ m, min: t.min, opt: t.opt });
  }

  const withImage = await prisma.article.findMany({ where: { imageFile: { not: null } }, select: { id: true, imageGuid: true } });
  const imageVersions: Record<string, string> = {};
  for (const a of withImage) imageVersions[a.id] = a.imageGuid ?? "1";
  return { aggregates, costSettings, rows, imageVersions, band };
}

/** Zwischenspeicher mit austauschbarer Rechnung, Kennzeichen und Uhr (für Tests). */
export function createSortimentCache(compute: () => Promise<SortimentData>, signature: () => string, now: () => number = Date.now, maxAgeMs = MAX_AGE_MS) {
  let entry: { sig: string; at: number; promise: Promise<SortimentData> } | null = null;
  return {
    get(): Promise<SortimentData> {
      // Das Kennzeichen wird VOR dem Laden genommen: wird währenddessen geschrieben, passt es beim nächsten Aufruf nicht mehr.
      const sig = signature();
      const t = now();
      if (entry && entry.sig === sig && t - entry.at < maxAgeMs) return entry.promise;
      const promise = compute();
      const mine = { sig, at: t, promise };
      entry = mine;
      // Ein Fehler wird nicht aufgehoben, sonst bliebe die Seite bis zum Ablauf kaputt.
      promise.catch(() => {
        if (entry === mine) entry = null;
      });
      return promise;
    },
    clear() {
      entry = null;
    },
  };
}

declare global {
  var __lecSortimentCache: ReturnType<typeof createSortimentCache> | undefined;
}

/** Sortiment-Daten für Sortiment und Bestellungen, gemeinsam zwischengespeichert. */
export function loadSortimentCached(prisma: PrismaClient): Promise<SortimentData> {
  globalThis.__lecSortimentCache ??= createSortimentCache(() => computeSortimentData(prisma), () => dbSignature());
  return globalThis.__lecSortimentCache.get();
}
