import type { PrismaClient } from "@prisma/client";

/**
 * Bestellungen, die Billbee nicht mehr liefert, weil Chris sie dort mit einer anderen zusammengefasst hat (oder sie geloescht hat).
 * Die Positionen stecken dann in der Zielbestellung; die alte Bestellung bliebe in LEC als zweite Bestellung stehen und zaehlte
 * Umsatz, Verkauf und Steuer doppelt (Chris, 25.12.2026, Rihan SPWA-DE006).
 *
 * Nichts geht verloren: jede entfernte Bestellung steht samt Positionen im Protokoll (AppSetting `bestellungen.zusammengefuehrt`),
 * und der eBay-Abruf legt sie nicht wieder an.
 */
export const ZUSAMMENGEFUEHRT_KEY = "bestellungen.zusammengefuehrt";
/** So lange hat Billbee Zeit, eine reine eBay-Bestellung selbst zu liefern, bevor das Fehlen als „zusammengefasst“ gilt. */
export const ZUSAMMENGEFUEHRT_KARENZ_STUNDEN = 48;
const MAX_EINTRAEGE = 2000;

export interface ZusammengefuehrtEintrag {
  ref: string;
  placedAt: string;
  entferntAm: string;
  items: { title: string; qty: number; unitPrice: number }[];
}

export interface ZusammengefuehrtBericht {
  entfernt: string[];
  /** Mehr Kandidaten als erlaubt: Billbee hat vermutlich nur einen Teil geliefert, es wurde nichts entfernt. */
  uebersprungen: boolean;
}

export async function ladeZusammengefuehrt(prisma: PrismaClient): Promise<ZusammengefuehrtEintrag[]> {
  const row = await prisma.appSetting.findUnique({ where: { key: ZUSAMMENGEFUEHRT_KEY } });
  if (!row) return [];
  try {
    const v = JSON.parse(row.value);
    return Array.isArray(v) ? (v as ZusammengefuehrtEintrag[]) : [];
  } catch {
    return [];
  }
}

export async function zusammengefuehrteRefs(prisma: PrismaClient): Promise<Set<string>> {
  return new Set((await ladeZusammengefuehrt(prisma)).map((e) => e.ref));
}

/**
 * `geliefert` = alle Bestellnummern, die Billbee im Abruf geliefert hat (auch stornierte), `ab` = Beginn des abgerufenen Zeitraums.
 * Eine Bestellung gilt als zusammengefasst, wenn sie im Zeitraum liegt, Billbee sie nicht liefert und sie entweder schon einmal von
 * Billbee kam (billbeeId) oder aelter als die Karenzzeit ist. Dann fliegt sie aus den Bestellseiten und den Einzelverkaeufen.
 */
export async function raeumeZusammengefuehrteAuf(prisma: PrismaClient, geliefert: Iterable<string>, ab: Date, now: Date = new Date()): Promise<ZusammengefuehrtBericht> {
  const da = new Set(geliefert);
  // Zu wenig geliefert: kein Beleg, dass Billbee den ganzen Zeitraum gesehen hat.
  if (da.size < 5) return { entfernt: [], uebersprungen: false };
  const karenz = new Date(now.getTime() - ZUSAMMENGEFUEHRT_KARENZ_STUNDEN * 3_600_000);
  const imZeitraum = await prisma.shopOrder.findMany({ where: { placedAt: { gte: ab } }, select: { id: true, ref: true, placedAt: true, billbeeId: true, items: { select: { title: true, qty: true, unitPrice: true } } } });
  const weg = imZeitraum.filter((o) => !da.has(o.ref) && (o.billbeeId !== null || o.placedAt < karenz));
  if (weg.length === 0) return { entfernt: [], uebersprungen: false };
  // Schutz vor einem unvollstaendigen Abruf: so viele verschwundene Bestellungen auf einmal sind kein Zusammenfassen.
  if (weg.length > Math.max(25, imZeitraum.length * 0.1)) return { entfernt: [], uebersprungen: true };

  const alt = await ladeZusammengefuehrt(prisma);
  const bekannt = new Set(alt.map((e) => e.ref));
  const neu: ZusammengefuehrtEintrag[] = weg
    .filter((o) => !bekannt.has(o.ref))
    .map((o) => ({ ref: o.ref, placedAt: o.placedAt.toISOString(), entferntAm: now.toISOString(), items: o.items.map((i) => ({ title: i.title, qty: i.qty, unitPrice: i.unitPrice })) }));
  const liste = [...alt, ...neu].slice(-MAX_EINTRAEGE);
  await prisma.appSetting.upsert({ where: { key: ZUSAMMENGEFUEHRT_KEY }, create: { key: ZUSAMMENGEFUEHRT_KEY, value: JSON.stringify(liste) }, update: { value: JSON.stringify(liste) } });

  const refs = weg.map((o) => o.ref);
  await prisma.sale.deleteMany({ where: { orderRef: { in: refs } } });
  await prisma.shopOrder.deleteMany({ where: { ref: { in: refs } } });
  return { entfernt: refs, uebersprungen: false };
}
