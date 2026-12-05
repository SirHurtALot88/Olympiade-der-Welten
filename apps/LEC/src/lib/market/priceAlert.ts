import type { PrismaClient } from "@prisma/client";
import { sendPushToAll } from "../push/send";
import { priceMove } from "./marketCheck";
import type { LatestQuote } from "../dashboard/marketComparison";

/** Pro Artikel höchstens eine Meldung in dieser Zeit (Chris, 30.11.: nur melden, wenn sich etwas bewegt). */
export const ALERT_COOLDOWN_DAYS = 7;
const MAX_NAMES = 3;

const cleanName = (raw: string) => raw.replace(/^Yu-Gi-Oh!\s*/i, "").replace(/\s+/g, " ").trim().slice(0, 48);

export interface PriceMoveRow {
  articleId: string;
  priceFrom: number | null;
  priceTrend: number | null;
  priceAvg30: number | null;
  priceAvg7: number | null;
  priceAvg1: number | null;
  available: number | null;
  fetchedAt: Date;
  matchQuality: string | null;
  article: { id: string; nameRaw: string; packQty: number; priceAlertAt?: Date | null };
}

export interface PriceMoveHit {
  id: string;
  name: string;
  pct: number;
}

/**
 * Reine Erkennung (gleiche Schwelle wie die Meldung aufs Handy und der Morgenbericht): je Artikel das neueste Angebot,
 * Trend gegen Ø 30 Tage mindestens 25 %, Artikel mit Sperre (`priceAlertAt` jünger als 7 Tage) fallen heraus. Stärkste Bewegung zuerst.
 */
export function pickPriceMoves(rows: PriceMoveRow[], now: Date, ignoreCooldown = false): PriceMoveHit[] {
  const cooldown = now.getTime() - ALERT_COOLDOWN_DAYS * 86_400_000;
  const seen = new Set<string>();
  const hits: PriceMoveHit[] = [];
  for (const r of rows) {
    if (seen.has(r.articleId)) continue;
    seen.add(r.articleId);
    const at = r.article.priceAlertAt;
    if (!ignoreCooldown && at && at.getTime() >= cooldown) continue;
    const q: LatestQuote = { priceFrom: r.priceFrom, priceTrend: r.priceTrend, priceAvg30: r.priceAvg30, priceAvg7: r.priceAvg7, priceAvg1: r.priceAvg1, available: r.available, fetchedAt: r.fetchedAt, matchQuality: r.matchQuality };
    const m = priceMove(q, r.article.packQty);
    if (m) hits.push({ id: r.article.id, name: cleanName(r.article.nameRaw), pct: m.pct });
  }
  return hits.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
}

/** Angebote der letzten `sinceHours` Stunden für Karten mit Bestand, die nicht gesperrt sind, als Bewegungen. `ignoreCooldown`: auch gesperrte (Ansicht „Heute zu tun“). */
export async function loadPriceMoves(prisma: PrismaClient, now: Date, sinceHours = 6, ignoreCooldown = false): Promise<PriceMoveHit[]> {
  const since = new Date(now.getTime() - sinceHours * 3_600_000);
  const cooldown = new Date(now.getTime() - ALERT_COOLDOWN_DAYS * 86_400_000);
  const rows = await prisma.marketPrice.findMany({
    where: { source: "cardmarket-priceguide", fetchedAt: { gte: since }, article: { active: true, hidden: false, stock: { gt: 0 }, ...(ignoreCooldown ? {} : { OR: [{ priceAlertAt: null }, { priceAlertAt: { lt: cooldown } }] }) } },
    orderBy: { fetchedAt: "desc" },
    include: { article: { select: { id: true, nameRaw: true, packQty: true, priceAlertAt: true } } },
  });
  return pickPriceMoves(rows as PriceMoveRow[], now, ignoreCooldown);
}

/**
 * Nach dem täglichen Marktlauf: Karten mit Bestand, deren Trend sich um mindestens 25 % von Ø 30 Tage entfernt hat,
 * kommen in EINE Meldung aufs Handy. Ein Artikel meldet sich höchstens einmal je Woche.
 * `inReport` (Einstellung „Marktwert in den Morgenbericht“): keine eigene Meldung, die Bewegungen stehen im Morgenbericht (`src/lib/report/`).
 */
export async function notifyPriceMoves(prisma: PrismaClient, now: Date = new Date(), send?: Parameters<typeof sendPushToAll>[2], inReport = false, sinceHours = 6): Promise<{ moved: number; notified: number }> {
  if (inReport) return { moved: 0, notified: 0 };
  const hits = await loadPriceMoves(prisma, now, sinceHours);
  if (hits.length === 0) return { moved: 0, notified: 0 };
  const pct = (p: number) => `${p > 0 ? "+" : "−"}${Math.round(Math.abs(p) * 100)} %`;
  const names = hits.slice(0, MAX_NAMES).map((h) => `${h.name} ${pct(h.pct)}`).join(", ");
  const more = hits.length > MAX_NAMES ? ` und ${hits.length - MAX_NAMES} weitere` : "";
  const res = await sendPushToAll(prisma, { title: `Preis bewegt: ${hits.length} ${hits.length === 1 ? "Karte" : "Karten"}`, body: `${names}${more}`, url: "/sortiment?aufgabe=markt", tag: "preis-bewegt" }, send);
  if (res.sent > 0) await prisma.article.updateMany({ where: { id: { in: hits.map((h) => h.id) } }, data: { priceAlertAt: now } });
  return { moved: hits.length, notified: res.sent };
}
