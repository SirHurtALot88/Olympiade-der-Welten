import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { loadActiveCostSettings } from "../dashboard/queries";
import { loadEbayPromo } from "../orders/ebayPromo";

/**
 * Abgeschlossene Monate und Quartale einfrieren (Review 13.12.2026, Ladezeit): Was vorbei ist, ändert sich nur noch, wenn sich die Bestellungen
 * des Zeitraums oder die Kostenannahmen ändern. Das Ergebnis liegt als JSON in `AppSetting` (Schlüssel `abschluss:…`) zusammen mit einem
 * Fingerabdruck dieser Eingaben; passt er beim Lesen nicht mehr, wird neu gerechnet und überschrieben. Der Nachtlauf (`abschlussNachtlauf`)
 * rechnet alles einmal neu, damit nichts länger als einen Tag alt ist (z. B. Marktwerte als EK-Näherung).
 */
const PREFIX = "abschluss:";
/** Bei jeder Änderung an der Rechnung hochzählen, damit alte Stände nicht weiterleben. */
export const ABSCHLUSS_VERSION = 2;

export const hash = (v: unknown): string => createHash("sha1").update(JSON.stringify(v)).digest("hex").slice(0, 16);

/** Fingerabdruck der Kostenannahmen (Einstellungen, eBay-Aktion, EK von Hand), die in jede Bestellrechnung eingehen. */
export async function kostenFingerabdruck(prisma: PrismaClient): Promise<string> {
  const [settings, promo, ek] = await Promise.all([loadActiveCostSettings(prisma), loadEbayPromo(prisma), prisma.orderEk.findMany({ select: { orderRef: true, title: true, ek: true }, orderBy: [{ orderRef: "asc" }, { title: "asc" }] })]);
  return hash({ v: ABSCHLUSS_VERSION, settings, promo, ek });
}

/**
 * Fingerabdruck der Bestellungen, die einen Zeitraum berühren (Bestell- oder Versanddatum im Bereich, mit Puffer): Anzahl, Zeitstempel,
 * Ausschluss, Land, Versandgeld. Leichte Abfrage ohne Positionen.
 */
export async function bestellFingerabdruck(prisma: PrismaClient, von: Date, bis: Date): Promise<string> {
  const rows = await prisma.shopOrder.findMany({
    where: { OR: [{ placedAt: { gte: von, lt: bis } }, { shippedAt: { gte: von, lt: bis } }] },
    select: { ref: true, placedAt: true, shippedAt: true, excluded: true, country: true, shippingPaid: true, _count: { select: { items: true } } },
    orderBy: { ref: "asc" },
  });
  // Erstattungen (29.12.2026) ändern die Rechnung eines abgeschlossenen Monats: Betrag und Grund gehören in den Fingerabdruck.
  const erst = await prisma.erstattung.findMany({ where: { ref: { in: rows.map((r) => r.ref) } }, select: { ref: true, brutto: true, netto: true, grund: true, vorschlag: true }, orderBy: { ref: "asc" } });
  const basis = rows.map((r) => [r.ref, r.placedAt.getTime(), r.shippedAt?.getTime() ?? null, r.excluded, r.country, r.shippingPaid, r._count.items]);
  return hash(erst.length > 0 ? { basis, erst: erst.map((e) => [e.ref, e.brutto, e.netto, e.grund ?? e.vorschlag]) } : basis);
}

interface Stand<T> {
  fp: string;
  at: string;
  v: T;
}

/** Gespeicherten Wert lesen; nur wenn der Fingerabdruck stimmt, sonst `compute` und speichern. `neu` erzwingt die Neurechnung (Nachtlauf). */
export async function abschlussHolen<T>(prisma: PrismaClient, key: string, fp: string, compute: () => Promise<T>, neu = false): Promise<T> {
  const k = PREFIX + key;
  if (!neu) {
    const row = await prisma.appSetting.findUnique({ where: { key: k } });
    if (row) {
      try {
        const s = JSON.parse(row.value) as Stand<T>;
        if (s.fp === fp) return s.v;
      } catch {
        /* kaputter Eintrag: neu rechnen */
      }
    }
  }
  const v = await compute();
  const value = JSON.stringify({ fp, at: new Date().toISOString(), v } satisfies Stand<T>);
  await prisma.appSetting.upsert({ where: { key: k }, update: { value }, create: { key: k, value } }).catch(() => undefined);
  return v;
}
