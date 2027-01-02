import type { PrismaClient } from "@prisma/client";
import { loadTaxOrders } from "../tax/load";
import { umsatzsteuerNachToepfen } from "../tax/quarter";
import { UST_AB_MONAT, tageImMonat, type UstQuoten, type VerkaufTabelle } from "./tabelle";

/**
 * Anteil Umsatzsteuer am Bruttoumsatz je Monat ab 2027, aus den echten Bestellungen (19 % und § 25a getrennt, wie auf der Steuerseite).
 * Als Anteil, damit ein älterer Stand des eingetragenen eBay-Umsatzes nicht verzerrt. Monate ohne Bestellungen fehlen (dann gilt der volle Satz).
 */
export async function ladeUstQuoten(prisma: PrismaClient, t: VerkaufTabelle, heute: string): Promise<UstQuoten> {
  const quoten: UstQuoten = {};
  for (const { monat } of t.zeilen) {
    if (monat < UST_AB_MONAT || monat > heute.slice(0, 7)) continue;
    const orders = await loadTaxOrders(prisma, `${monat}-01`, `${monat}-${tageImMonat(monat)}`);
    const brutto = orders.reduce((s, o) => s + o.revenue + o.shipping, 0);
    if (brutto > 0) quoten[monat] = umsatzsteuerNachToepfen(orders).ust / brutto;
  }
  return quoten;
}
