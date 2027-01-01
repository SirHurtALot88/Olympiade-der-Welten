import type { PrismaClient } from "@prisma/client";
import { dayKey, groupByDay, periodSums, sumOrders } from "../orders/days";
import { topSellersThisMonthByRevenue } from "../orders/overview";
import { loadOrderList } from "../orders/view";
import { loadMonthPlan } from "../orders/plan";
import { loadRadar } from "../reorder/load";
import { baueWidget, type WidgetAntwort, type WidgetInput, type WidgetPeriodInput, type WidgetVersandInput } from "./widget";

async function teil<T>(name: string, fehler: string[], f: () => Promise<T>): Promise<T | null> {
  try {
    return await f();
  } catch {
    fehler.push(name);
    return null;
  }
}

const periode = (s: ReturnType<typeof sumOrders>): WidgetPeriodInput => ({ revenue: s.revenue, profit: s.profit, margin: s.margin, count: s.count, estimated: s.estimated });

/** Billbee-Status (OrderState), bei denen nichts mehr zu verschicken ist: 4 versendet, 5 Reklamation, 6 gelöscht, 7 abgeschlossen, 8 storniert, 9 archiviert. */
const STATUS_ERLEDIGT = [4, 5, 6, 7, 8, 9];
/** Offene Bestellungen älter als das gelten als Datenlücke (Versanddatum nie nachgetragen), nicht als „zu verschicken“. */
const VERSAND_FENSTER_TAGE = 30;

/**
 * „Zu verschicken“: gespeicherte Bestellung (nicht storniert), `shippedAt` leer (Billbee `ShippedAt`) und Status nicht versendet/archiviert,
 * bestellt in den letzten 30 Tagen; ohne Billbee-Bezug nur in den letzten 2 Tagen (sonst bliebe jede eBay-Bestellung ohne Statusmeldung für immer „offen“; Chris, 01.01.2027). Die Bestellseite hat dafür keine eigene Liste; das ist die Definition des Widgets.
 */
export async function ladeVersandOffen(prisma: PrismaClient, now: Date): Promise<WidgetVersandInput> {
  const seit = new Date(now.getTime() - VERSAND_FENSTER_TAGE * 86_400_000);
  const rows = await prisma.shopOrder.findMany({
    where: {
      excluded: false,
      shippedAt: null,
      placedAt: { gte: seit },
      OR: [
        // Von Billbee bekannt: der Status dort entscheidet.
        { billbeeId: { not: null }, OR: [{ state: null }, { state: { notIn: STATUS_ERLEDIGT } }] },
        // Nur von eBay gemeldet und noch nicht in Billbee: nur ganz frisch zählen. Ältere ohne Billbee-Bezug (Privatverkauf, in Billbee zusammengeführt) haben nie einen Versandstatus und sind keine offene Bestellung.
        { billbeeId: null, placedAt: { gte: new Date(now.getTime() - 2 * 86_400_000) } },
      ],
    },
    select: { placedAt: true },
    orderBy: { placedAt: "asc" },
  });
  return { offen: rows.length, aeltestePlacedAt: rows[0] ? rows[0].placedAt.toISOString() : null };
}

/**
 * Lädt die Widget-Zahlen mit denselben Funktionen wie die Seiten:
 * - Umsatz, DB II, DB-II-Quote: `loadOrderList` + `sumOrders`/`periodSums` (Bestellseite /bestellungen; Woche = letzte 7 Tage inklusive heute, Monat ab dem 1.).
 *   „Heute“ = Bestellungen des Berliner Kalendertags, gleiche Summenfunktion wie die Tageszeile der Bestellseite.
 * - Plan: `loadMonthPlan` (gespeicherter Forecast bzw. festgeschriebenes Budget), anteilig Tag ÷ Tage im Monat, wie „Ist vs. Plan“ der Bestellseite.
 * - Renner: `loadRadar` (Einkauf): `kennzahlen.leer`, `kennzahlen.entgehtWoche`, `kennzahlen.baldLeer`, Zeilen aus `jetzt` (nach Entgang sortiert).
 * - Tagesreihe: `groupByDay` über dieselben Bestellungen (Umsatz inkl. Käufer-Versand wie `monat`); Top-Seller: `topSellersThisMonthByRevenue` (Umsatz im laufenden Monat); Versand: `ladeVersandOffen`.
 * Ein fehlgeschlagener Teil wird null (und steht in `fehlerTeile`); die Antwort scheitert nie als Ganzes.
 */
export async function loadWidget(prisma: PrismaClient, now: Date = new Date()): Promise<WidgetAntwort> {
  const fehler: string[] = [];
  const [liste, plan, radar, versand] = await Promise.all([
    teil("bestellungen", fehler, () => loadOrderList(prisma, 31, now)),
    teil("plan", fehler, () => loadMonthPlan(prisma, now)),
    teil("renner", fehler, () => loadRadar(prisma, now)),
    teil("versand", fehler, () => ladeVersandOffen(prisma, now)),
  ]);
  const input: WidgetInput = { now, heute: null, woche: null, monat: null, plan, renner: null, tageUmsatz: null, versand, topSeller: null, fehler };
  if (liste) {
    const today = dayKey(now.toISOString());
    const sums = periodSums(liste.orders, now);
    input.heute = periode(sumOrders(liste.orders.filter((o) => dayKey(o.placedAt) === today)));
    input.woche = periode(sums.week);
    input.monat = periode(sums.month);
    const tageUmsatz = await teil("tage", fehler, async () => Object.fromEntries(groupByDay(liste.orders).filter((d) => d.key.startsWith(today.slice(0, 7))).map((d) => [d.key, d.revenue])));
    input.tageUmsatz = tageUmsatz;
    input.topSeller = await teil("topSeller", fehler, async () => topSellersThisMonthByRevenue(liste.orders, today, 3).map((z) => ({ name: z.name, stueck: z.qty, umsatz: z.revenue, id: z.articleId })));
  } else {
    fehler.push("tage", "topSeller");
  }
  if (radar) {
    input.renner = {
      leer: radar.kennzahlen.leer,
      entgehtWoche: radar.kennzahlen.entgehtWoche,
      baldLeer: radar.kennzahlen.baldLeer,
      top: radar.jetzt.map((z) => ({ name: z.name, entgehtWoche: z.entgehtWoche, id: z.id, cardmarketUrl: z.cardmarketUrl })),
    };
  }
  return baueWidget(input);
}
