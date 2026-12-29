import type { PrismaClient } from "@prisma/client";
import { berlinDayAndHour } from "../dailyRun";
import type { EbayListing } from "./trading";

/**
 * Wert der aktiven eBay-Angebote, wöchentlich festgehalten (Chris, 29.12.2026: „jede Woche mal festschreiben, wie der Wert ist“).
 *
 * Die drei Zahlen entsprechen dem Kopf der eBay-Angebotsliste im Verkäufer-Cockpit: Zahl der Angebote, „Gesamt“ und „Stückz.“.
 * Gerechnet wird aus denselben Daten, die der stündliche Abgleich ohnehin holt (GetMyeBaySelling), also ohne Browser und ohne zusätzlichen Abruf.
 * `gesamt` = Summe aus Preis × Menge je Angebot (aktueller Verkaufspreis, eine laufende Aktion zählt mit ihrem Aktionspreis);
 * `gesamtOhneMenge` = reine Summe der Einzelpreise, damit sich beide Lesarten gegen eBays Anzeige prüfen lassen.
 * Gespeichert wird in AppSetting (kein eigenes Schema), nichts wird je gelöscht.
 */

export const LAGERWERT_KEY = "ebay.lagerwertVerlauf";

export interface LagerwertPunkt {
  /** ISO-Zeit der Messung. */
  at: string;
  /** auto = aus dem Abgleich, manuell = von Hand nachgetragen (z. B. Ablesung aus dem eBay-Cockpit). */
  quelle: "auto" | "manuell";
  angebote: number;
  gesamt: number;
  gesamtOhneMenge: number;
  stueck: number;
  notiz?: string;
}

const runde = (n: number) => Math.round(n * 100) / 100;

/** Reine Rechnung über die aktiven Angebote. */
export function berechneLagerwert(listings: readonly EbayListing[], now: Date = new Date()): LagerwertPunkt {
  let gesamt = 0;
  let ohne = 0;
  let stueck = 0;
  for (const l of listings) {
    const p = l.price ?? 0;
    const q = l.quantity ?? 1;
    gesamt += p * q;
    ohne += p;
    stueck += q;
  }
  return { at: now.toISOString(), quelle: "auto", angebote: listings.length, gesamt: runde(gesamt), gesamtOhneMenge: runde(ohne), stueck };
}

/** Montag der Berliner Woche als Datum („2026-12-28“); der Wochenwechsel liegt Montag 0 Uhr Berliner Zeit. */
export function wochenStart(d: Date): string {
  const { day } = berlinDayAndHour(d);
  const [y, m, t] = day.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, t));
  const wt = (utc.getUTCDay() + 6) % 7; // Montag = 0
  utc.setUTCDate(utc.getUTCDate() - wt);
  return utc.toISOString().slice(0, 10);
}

export async function ladeLagerwertVerlauf(prisma: PrismaClient): Promise<LagerwertPunkt[]> {
  const row = await prisma.appSetting.findUnique({ where: { key: LAGERWERT_KEY } });
  if (!row) return [];
  try {
    const v = JSON.parse(row.value) as unknown;
    return Array.isArray(v) ? (v as LagerwertPunkt[]) : [];
  } catch {
    return [];
  }
}

async function speichere(prisma: PrismaClient, liste: LagerwertPunkt[]): Promise<void> {
  const value = JSON.stringify(liste);
  await prisma.appSetting.upsert({ where: { key: LAGERWERT_KEY }, create: { key: LAGERWERT_KEY, value }, update: { value } });
}

/** Schreibt höchstens einen automatischen Punkt je Berliner Woche fest. Gibt den neuen Punkt zurück oder null. Handpunkte zählen nicht als Wochenpunkt. */
export async function haltLagerwertWoechentlichFest(prisma: PrismaClient, listings: readonly EbayListing[], now: Date = new Date(), minAngebote = 100): Promise<LagerwertPunkt | null> {
  // Ein unvollständiger Abruf würde einen viel zu kleinen Wert festschreiben.
  if (listings.length < minAngebote) return null;
  const liste = await ladeLagerwertVerlauf(prisma);
  const woche = wochenStart(now);
  if (liste.some((p) => p.quelle === "auto" && wochenStart(new Date(p.at)) === woche)) return null;
  const punkt = berechneLagerwert(listings, now);
  await speichere(prisma, [...liste, punkt]);
  return punkt;
}

/** Trägt einen Messpunkt von Hand nach (z. B. aus dem eBay-Cockpit abgelesen). */
export async function trageLagerwertNach(prisma: PrismaClient, p: Omit<LagerwertPunkt, "quelle" | "gesamtOhneMenge"> & { gesamtOhneMenge?: number }): Promise<LagerwertPunkt> {
  const punkt: LagerwertPunkt = { ...p, quelle: "manuell", gesamtOhneMenge: p.gesamtOhneMenge ?? 0 };
  const liste = await ladeLagerwertVerlauf(prisma);
  await speichere(prisma, [...liste, punkt].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)));
  return punkt;
}
