import type { PrismaClient } from "@prisma/client";
import { cardmarketKaufLink } from "./link";
import { hoechstEk } from "../pricing/hoechstEk";
import { shopVolumeFromAggregates } from "../dashboard/viewModel";
import { loadSortimentCached } from "../dashboard/sortimentCache";
import { dbSignature } from "../db/signature";
import { baueRadar, bestandTage, leerSeitTagen, RADAR_REGELN, type Radar, type RadarArtikel, type RadarVerkauf } from "./radar";

const TAG = 86_400_000;

/**
 * Das Einkauf-Radar aus den Sortimentszeilen (Gewinn je Stück, EK, Bestand, Marker), den Einzelverkäufen der letzten 16 Monate
 * (365 Tage plus das Vorfenster der Regel „Ausgelaufen“) und den Bestandsbewegungen des letzten Jahres.
 */
export async function loadRadar(prisma: PrismaClient, now: Date = new Date()): Promise<Radar> {
  const { rows, aggregates, costSettings } = await loadSortimentCached(prisma);
  const shop = shopVolumeFromAggregates(aggregates, costSettings);
  const packVon = new Map(aggregates.map((a) => [a.articleId, Math.max(1, a.packQty)]));
  const vonVerkauf = new Date(now.getTime() - (RADAR_REGELN.jahrTage + RADAR_REGELN.ausgelaufenFruehTage + 10) * TAG);
  const vonBewegung = new Date(now.getTime() - (RADAR_REGELN.jahrTage + 5) * TAG);
  const [verkaeufe, bewegungen, abgehakt] = await Promise.all([
    prisma.sale.findMany({ where: { soldAt: { gte: vonVerkauf } }, select: { articleId: true, soldAt: true, qty: true } }),
    prisma.stockMovement.findMany({ where: { at: { gte: vonBewegung } }, select: { articleId: true, at: true, before: true, after: true } }),
    prisma.article.findMany({ where: { discontinuedAt: { not: null } }, select: { id: true, discontinuedAt: true } }),
  ]);
  const verkaufBy = new Map<string, RadarVerkauf[]>();
  for (const s of verkaeufe) {
    const l = verkaufBy.get(s.articleId);
    if (l) l.push({ soldAt: s.soldAt, qty: s.qty });
    else verkaufBy.set(s.articleId, [{ soldAt: s.soldAt, qty: s.qty }]);
  }
  const moveBy = new Map<string, { at: Date; before: number; after: number }[]>();
  for (const m of bewegungen) {
    const l = moveBy.get(m.articleId);
    if (l) l.push(m);
    else moveBy.set(m.articleId, [m]);
  }
  const abgehaktBy = new Map(abgehakt.map((a) => [a.id, a.discontinuedAt as Date]));

  const artikel: RadarArtikel[] = rows
    .filter((r) => r.active && r.hidden !== true)
    .map((r) => {
      const vk = verkaufBy.get(r.articleId) ?? [];
      const moves = moveBy.get(r.articleId) ?? [];
      const letzter = vk.length ? new Date(Math.max(...vk.map((v) => v.soldAt.getTime()))) : r.lastSoldAt ? new Date(r.lastSoldAt) : null;
      const ref = r.windows["365"] ?? r.windows.all;
      return {
        id: r.articleId,
        nameRaw: r.nameRaw,
        setCode: r.setCode,
        stock: r.stock,
        active: r.active,
        hidden: r.hidden === true,
        unitProfit: r.today?.profitPerUnit ?? (ref && ref.qty > 0 ? r.dbIIPerUnit : null),
        ek: r.currentEk !== null && r.currentEk > 0 ? r.currentEk : null,
        verkaeufe: vk,
        bestandTage365: bestandTage(r.stock, moves, letzter, now, RADAR_REGELN.jahrTage, vk),
        bestandTage120: bestandTage(r.stock, moves, letzter, now, RADAR_REGELN.ausgelaufenTage, vk),
        leerSeitTage: leerSeitTagen(r.stock, moves, letzter, now),
        reorderedAt: r.reorderedAt ? new Date(r.reorderedAt) : null,
        reorderedQty: r.reorderedQty ?? null,
        snoozeUntil: r.reorderSnoozedUntil ? new Date(r.reorderSnoozedUntil) : null,
        discontinuedAt: abgehaktBy.get(r.articleId) ?? null,
        desiredStock: r.desiredStock ?? null,
        minStock: r.minStock ?? null,
        cardmarketUrl: cardmarketKaufLink(r),
        hoechst: r.market?.value ? hoechstEk({ markt: r.market.value, kind: (packVon.get(r.articleId) ?? 1) > 1 ? "pack" : "single", packSize: packVon.get(r.articleId) ?? 1, shop }, costSettings) : null,
      };
    });
  return baueRadar(artikel, now);
}

/**
 * Wie `loadRadar`, aber ohne erneutes Rechnen, solange sich die Datenbank nicht geändert hat (Kennzeichen aus `dbSignature`, jede
 * Schreibaktion macht den Eintrag ungültig, z. B. „bestellt“, „später“, „abgehakt“) und der Stand höchstens eine Minute alt ist
 * (das Radar hängt über „Tage“ von der Uhr ab). Das Ergebnis ist gemeinsam genutzt: nicht verändern.
 */
let radarCache: { sig: string; at: number; promise: Promise<Radar> } | null = null;
export function loadRadarCached(prisma: PrismaClient): Promise<Radar> {
  const sig = dbSignature();
  const jetzt = Date.now();
  if (radarCache && radarCache.sig === sig && jetzt - radarCache.at < 60_000) return radarCache.promise;
  const promise = loadRadar(prisma);
  const eintrag = { sig, at: jetzt, promise };
  radarCache = eintrag;
  // Ein Fehler wird nicht aufgehoben, sonst bliebe die Seite bis zum Ablauf kaputt.
  promise.catch(() => { if (radarCache === eintrag) radarCache = null; });
  return promise;
}
