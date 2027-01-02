import type { PrismaClient } from "@prisma/client";
import { loadTaxOrders } from "../tax/load";
import { umsatzsteuerNachToepfen } from "../tax/quarter";
import { UST_AB_MONAT, tageImMonat, type UstQuoten, type VerkaufTabelle } from "./tabelle";

export interface BestellSumme {
  /** Bruttoumsatz der Bestellungen (Ware + Versand) */
  brutto: number;
  ust: number;
  anzahl: number;
}

/** Bestellungen je Monat ab 2027 (19 % und § 25a getrennt, wie auf der Steuerseite). Monate ohne Bestellungen fehlen. */
export async function ladeBestellSummen(prisma: PrismaClient, t: VerkaufTabelle, heute: string): Promise<Record<string, BestellSumme>> {
  const out: Record<string, BestellSumme> = {};
  for (const { monat } of t.zeilen) {
    if (monat < UST_AB_MONAT || monat > heute.slice(0, 7)) continue;
    const orders = await loadTaxOrders(prisma, `${monat}-01`, `${monat}-${tageImMonat(monat)}`);
    const brutto = orders.reduce((s, o) => s + o.revenue + o.shipping, 0);
    if (brutto > 0) out[monat] = { brutto, ust: umsatzsteuerNachToepfen(orders).ust, anzahl: orders.length };
  }
  return out;
}

/**
 * Anteil Umsatzsteuer am Bruttoumsatz je Monat ab 2027, aus den echten Bestellungen.
 * Als Anteil, damit ein älterer Stand des eingetragenen eBay-Umsatzes nicht verzerrt. Monate ohne Bestellungen fehlen (dann gilt der volle Satz).
 */
export function ustQuoten(summen: Record<string, BestellSumme>): UstQuoten {
  return Object.fromEntries(Object.entries(summen).map(([m, s]) => [m, s.ust / s.brutto]));
}

export async function ladeUstQuoten(prisma: PrismaClient, t: VerkaufTabelle, heute: string): Promise<UstQuoten> {
  return ustQuoten(await ladeBestellSummen(prisma, t, heute));
}
