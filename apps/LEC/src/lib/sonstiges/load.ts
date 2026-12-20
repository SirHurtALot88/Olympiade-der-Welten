import type { PrismaClient } from "@prisma/client";
import { ladeAbgleichStand } from "../ebay/angeboteAbgleich";
import { dayKey } from "../orders/days";
import { istPrivatTitel, schlageVor, type SonstigesVorschlag } from "./regel";
import { ladeZustand, speichereZustand } from "./zustand";

const TAG = 86_400_000;

export interface WocheZahlen {
  weekStart: string;
  impressions: number;
  clicks: number;
  adSold: number;
  organicSold: number;
  revenue: number;
  fees: number;
  rate: number | null;
}

export interface SonstigesZeile extends SonstigesVorschlag {
  /** eBay-Angebotsnummer: der Schlüssel dieser Seite (nicht jedes Angebot hat einen Artikel in Billbee/LEC). */
  itemId: string;
  articleId: string | null;
  name: string;
  bestand: number;
  preis: number | null;
  ek: number | null;
  verkauft: number;
  verkauft30: number;
  letzterVerkauf: Date | null;
  eingestelltAm: Date | null;
  tageOhneVerkauf: number | null;
  bezug: "Verkauf" | "Einstellen" | null;
  tageSeitPreisaenderung: number | null;
  satz: number | null;
  satzQuelle: "LEC" | "eBay" | null;
  wochen: WocheZahlen[];
  summe: { impressions: number; clicks: number; verkauft: number; umsatz: number; gebuehr: number };
}

/**
 * Aktive Angebote außerhalb von Sammelkarten (Privatverkäufe, Chris 20.12.2026). Maßgeblich ist eBay: nur Angebote, die eBay als aktiv meldet
 * (Artikel mit `ebayActive` oder Angebote ohne Artikel aus dem eBay-Abgleich), nicht Billbee-Bestand. Verkäufe und Anzeigen je Woche kommen aus dem
 * Wochen-Tracking (je Angebotsnummer), nicht aus Billbee-Rechnungen. Nur lesen, außer dass der zuletzt gesehene Preis je Angebot gemerkt wird.
 */
export async function ladeSonstiges(prisma: PrismaClient, now: Date = new Date(), liveSaetze: Map<string, number | null> | null = null): Promise<SonstigesZeile[]> {
  const [artikel, stand, zustand, wochenZeilen] = await Promise.all([
    prisma.article.findMany({
      where: { isCard: false, ebayActive: true, ebayItemId: { not: null } },
      select: { id: true, nameRaw: true, stock: true, ebayItemId: true, ebayPrice: true, currentVk: true, currentEk: true, ebayListedAt: true },
    }),
    ladeAbgleichStand(prisma),
    ladeZustand(prisma),
    prisma.adWeekRow.findMany({ select: { itemId: true, adImpressions: true, adClicks: true, adSold: true, organicSold: true, adRevenue: true, adFees: true, rate: true, week: { select: { weekStart: true } } } }),
  ]);

  interface Basis { itemId: string; articleId: string | null; name: string; bestand: number; preis: number | null; ek: number | null; start: Date | null }
  const basis = new Map<string, Basis>();
  for (const a of artikel) {
    if (!a.ebayItemId || !istPrivatTitel(a.nameRaw)) continue;
    basis.set(a.ebayItemId, {
      itemId: a.ebayItemId,
      articleId: a.id,
      name: a.nameRaw,
      bestand: a.stock,
      preis: a.ebayPrice ?? (a.currentVk && a.currentVk > 0 ? a.currentVk : null),
      ek: a.currentEk && a.currentEk > 0 ? a.currentEk : null,
      start: a.ebayListedAt,
    });
  }
  for (const l of stand.ohneArtikel) {
    if (basis.has(l.itemId) || !istPrivatTitel(l.title)) continue;
    const start = l.startTime ? new Date(l.startTime) : null;
    basis.set(l.itemId, { itemId: l.itemId, articleId: null, name: l.title, bestand: l.quantity ?? 0, preis: l.price, ek: null, start: start && Number.isFinite(start.getTime()) ? start : null });
  }

  const wochenJe = new Map<string, WocheZahlen[]>();
  for (const w of wochenZeilen) {
    if (!basis.has(w.itemId)) continue;
    (wochenJe.get(w.itemId) ?? wochenJe.set(w.itemId, []).get(w.itemId)!).push({
      weekStart: dayKey(w.week.weekStart.toISOString()),
      impressions: w.adImpressions,
      clicks: w.adClicks,
      adSold: w.adSold,
      organicSold: w.organicSold,
      revenue: w.adRevenue,
      fees: w.adFees,
      rate: w.rate,
    });
  }

  // Zuletzt gesehenen Preis merken, damit „Tage seit Preisänderung“ auch ohne Artikel in LEC stimmt (Preise setzt Chris bei eBay selbst).
  let geaendert = false;
  const heute = dayKey(now.toISOString());
  for (const b of basis.values()) {
    if (b.preis === null) continue;
    const alt = zustand.preise[b.itemId];
    if (!alt) {
      zustand.preise[b.itemId] = { preis: b.preis, seit: "" };
      geaendert = true;
    } else if (Math.abs(alt.preis - b.preis) > 0.004) {
      zustand.preise[b.itemId] = { preis: b.preis, seit: heute };
      geaendert = true;
    }
  }
  if (geaendert) await speichereZustand(prisma, zustand);

  const zeilen: SonstigesZeile[] = [];
  for (const b of basis.values()) {
    const wochen = (wochenJe.get(b.itemId) ?? []).sort((x, y) => (x.weekStart < y.weekStart ? -1 : 1));
    const verkauft = wochen.reduce((s, w) => s + w.adSold + w.organicSold, 0);
    const letzteWoche = [...wochen].reverse().find((w) => w.adSold + w.organicSold > 0);
    // Ende der letzten Woche mit Verkauf (Montag + 7 Tage), sonst Einstelldatum.
    const letzter = letzteWoche ? new Date(`${letzteWoche.weekStart}T12:00:00Z`) : null;
    const letzterVerkauf = letzter ? new Date(letzter.getTime() + 6 * TAG) : null;
    const bezugsTag = letzterVerkauf ?? b.start;
    const tageOhne = bezugsTag ? Math.max(0, Math.floor((now.getTime() - bezugsTag.getTime()) / TAG)) : null;
    const seit = zustand.preise[b.itemId]?.seit;
    const tageAenderung = seit ? Math.floor((now.getTime() - new Date(`${seit}T12:00:00Z`).getTime()) / TAG) : null;
    const gesetzt = zustand.saetze[b.itemId];
    const live = liveSaetze ? (liveSaetze.get(b.itemId) ?? null) : null;
    const satz = gesetzt?.satz ?? live;
    const verkauft30 = wochen.filter((w) => now.getTime() - new Date(`${w.weekStart}T12:00:00Z`).getTime() <= 30 * TAG).reduce((s, w) => s + w.adSold + w.organicSold, 0);
    zeilen.push({
      itemId: b.itemId,
      articleId: b.articleId,
      name: b.name,
      bestand: b.bestand,
      preis: b.preis,
      ek: b.ek,
      verkauft,
      verkauft30,
      letzterVerkauf,
      eingestelltAm: b.start,
      tageOhneVerkauf: tageOhne,
      bezug: letzterVerkauf ? "Verkauf" : b.start ? "Einstellen" : null,
      tageSeitPreisaenderung: tageAenderung,
      satz,
      satzQuelle: gesetzt ? "LEC" : live !== null ? "eBay" : null,
      wochen,
      summe: {
        impressions: wochen.reduce((s, w) => s + w.impressions, 0),
        clicks: wochen.reduce((s, w) => s + w.clicks, 0),
        verkauft,
        umsatz: wochen.reduce((s, w) => s + w.revenue, 0),
        gebuehr: wochen.reduce((s, w) => s + w.fees, 0),
      },
      ...schlageVor({ preis: b.preis, ek: b.ek, bestand: b.bestand, tageOhneVerkauf: tageOhne, tageSeitPreisaenderung: tageAenderung, satz }),
    });
  }
  return zeilen.sort((x, y) => (y.tageOhneVerkauf ?? -1) - (x.tageOhneVerkauf ?? -1));
}
