/**
 * Daten für den Kasten „Hochrechnung und Was-wäre-wenn“: Monatsumsätze aus der Tabelle „eBay Verkäufe“ und der Stand des laufenden Monats.
 * Nur lesen. Fehlt etwas, kommt null zurück und der Kasten bleibt weg; die Seite darf daran nie scheitern.
 */
import type { PrismaClient } from "@prisma/client";
import { startOfBerlinDay } from "../orders/days";
import { loadOrdersContext, viewOrder, ORDER_INCLUDE } from "../orders/view";
import { monatsWerte } from "../verkaeufe/auswertung";
import { mitAutoWerten } from "../verkaeufe/auto";
import { ladeAutoDaten } from "../verkaeufe/autoLauf";
import { ladeVerkaufTabelle } from "../verkaeufe/speicher";
import { rechne, tageImMonat } from "../verkaeufe/tabelle";
import { berlinYmd } from "./model";

export interface HochrechnungDaten {
  /** "YYYY-MM" */
  heuteMonat: string;
  /** Letzter Tag, der im Ist steckt. */
  tag: number;
  tageImMonat: number;
  istBisHeute: number;
  istQuelle: "ebay-auto" | "tabelle" | "bestellungen";
  /** "YYYY-MM-DD", nur beim automatischen eBay-Wert. */
  standBis: string | null;
  /** Wareneinkauf im laufenden Monat laut Tabelle (Spalten P und Q). */
  einkaufIst: number;
  /** Abgeschlossene Monate, ältester zuerst. */
  monate: { monat: string; u: number }[];
}

/** Bis zu diesem Tag ist ein Monat ohne jede Bestellung glaubhaft. */
const OHNE_BESTELLUNG_BIS = 3;

export async function ladeHochrechnung(prisma: PrismaClient, now: Date = new Date()): Promise<HochrechnungDaten | null> {
  try {
    const roh = await ladeVerkaufTabelle(prisma);
    if (!roh) return null;
    const { y, m, d } = berlinYmd(now);
    const heuteMonat = `${y}-${String(m + 1).padStart(2, "0")}`;
    const heute = `${heuteMonat}-${String(d).padStart(2, "0")}`;
    const { tabelle, marken } = mitAutoWerten(roh, await ladeAutoDaten(prisma));
    const monate = monatsWerte(tabelle, heute).map((w) => ({ monat: w.monat, u: w.umsatz }));
    if (!monate.length) return null;

    const zeile = tabelle.zeilen.find((z) => z.monat === heuteMonat);
    const einkaufIst = (rechne(zeile?.p) ?? 0) + (rechne(zeile?.q) ?? 0);
    const basis = { heuteMonat, tageImMonat: tageImMonat(heuteMonat), monate, einkaufIst };
    const gestern = Math.max(1, d - 1);
    const wert = rechne(zeile?.b);
    if (wert !== null) {
      const marke = marken[heuteMonat];
      const standBis = marke?.b ? marke.standBis : null;
      return { ...basis, tag: standBis ? Number(standBis.slice(8, 10)) : gestern, istBisHeute: wert, istQuelle: standBis ? "ebay-auto" : "tabelle", standBis };
    }

    // Ohne Tabellenwert: Bestellungen bis gestern (am 1. bis jetzt), ohne Privatverkäufe.
    const ctx = await loadOrdersContext(prisma);
    const ende = d > 1 ? startOfBerlinDay(heute) : now;
    const rows = await prisma.shopOrder.findMany({ where: { placedAt: { gte: startOfBerlinDay(`${heuteMonat}-01`), lt: ende } }, include: ORDER_INCLUDE });
    const orders = rows.map((r) => viewOrder(r, ctx, now)).filter((o) => !o.privat);
    if (!orders.length && d > OHNE_BESTELLUNG_BIS) return null;
    const summe = orders.reduce((a, o) => a + o.rating.revenue + (o.rating.shippingIncome ?? 0), 0);
    return { ...basis, tag: gestern, istBisHeute: Math.round(summe * 100) / 100, istQuelle: "bestellungen", standBis: null };
  } catch (e) {
    console.error("Hochrechnung nicht geladen", e);
    return null;
  }
}
