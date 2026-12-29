import type { PrismaClient } from "@prisma/client";
import { abschlussHolen, bestellFingerabdruck, hash, kostenFingerabdruck } from "../cache/abschluss";
import { dayKey, startOfBerlinDay, sumOrders, type OrderSums } from "./days";
import { fixedCostForRange } from "./fixkosten";
import { ORDER_INCLUDE, bestellungFuerSpiel, viewOrder, type OrdersContext } from "./view";
import type { Spiel } from "../parsing/cardFilter";

/** Eine Monatszeile der älteren Bestellungen („Ältere laden“ ersetzt: 31 Tage einzeln, davor je Monat summiert). */
export interface MonthRow extends OrderSums {
  /** JJJJ-MM */
  month: string;
  /** Fixkosten des (angebrochenen) Monats, soweit er vor dem Fenster liegt. */
  fixed: number;
  /** Kalkulatorischer Gewinn (DB III); null ohne DB II. */
  gewinn: number | null;
  /** Erster Tag, den die Zeile abdeckt (der Monat kann am Fensteranfang angebrochen sein). */
  from: string;
  to: string;
}

/**
 * Bestellungen vor `since` (Beginn des Berliner Fensters), je Monat summiert, neueste zuerst. Dieselbe Rechnung wie die Tagesliste
 * (`viewOrder`, `sumOrders`, Fixkosten je Tag mit Netto-Abos ab 2027), nur ohne die Einzelbestellungen auszuliefern.
 */
export async function loadMonthRows(prisma: PrismaClient, ctx: OrdersContext, since: Date, now: Date = new Date(), opts: { neu?: boolean; spiel?: Spiel | null } = {}): Promise<MonthRow[]> {
  const spiel = opts.spiel ?? null;
  // Erst nur die Monate und ihre Fingerabdrücke (leichte Abfrage ohne Positionen); gerechnet wird je Monat nur, wenn der Zwischenspeicher nicht passt.
  const kopf = await prisma.shopOrder.findMany({ where: { placedAt: { lt: since } }, select: { placedAt: true }, orderBy: { placedAt: "desc" } });
  const monate = [...new Set(kopf.map((r) => dayKey(r.placedAt.toISOString()).slice(0, 7)))];
  const windowStart = dayKey(since.toISOString());
  const dayBeforeWindow = new Date(Date.parse(`${windowStart}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  let kostenFp: string | null = null;
  const rechne = async (month: string): Promise<MonthRow> => {
    const von = startOfBerlinDay(`${month}-01`);
    const bis = startOfBerlinDay(new Date(Date.parse(`${month}-01T12:00:00Z`) + 32 * 86_400_000).toISOString().slice(0, 8) + "01");
    const rows = (await prisma.shopOrder.findMany({ where: { placedAt: { gte: von, lt: bis < since ? bis : since } }, orderBy: { placedAt: "desc" }, include: ORDER_INCLUDE })).flatMap((r) => bestellungFuerSpiel(r, spiel) ?? []);
    const s = sumOrders(rows.map((r) => viewOrder(r, ctx, now)).filter((o) => !o.privat));
    const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
    const from = `${month}-01`;
    const lastKey = `${month}-${String(last).padStart(2, "0")}`;
    const to = lastKey < dayBeforeWindow ? lastKey : dayBeforeWindow;
    const fixed = fixedCostForRange(from, to, ctx.settings);
    return { ...s, month, from, to, fixed, gewinn: s.profit !== null ? s.profit - fixed : null };
  };
  const out: MonthRow[] = [];
  for (const month of monate) {
    const last = `${month}-${String(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate()).padStart(2, "0")}`;
    // Nur ein voller Monat vor dem Fenster ist abgeschlossen; der am Fensteranfang angebrochene Monat wird jedes Mal live gerechnet.
    if (last <= dayBeforeWindow) {
      kostenFp ??= await kostenFingerabdruck(prisma);
      const von = startOfBerlinDay(`${month}-01`);
      const bFp = await bestellFingerabdruck(prisma, von, new Date(startOfBerlinDay(last).getTime() + 36 * 3_600_000));
      out.push(await abschlussHolen(prisma, `bestellungen-monat:${month}${spiel ? `:${spiel}` : ""}`, hash(spiel ? [kostenFp, bFp, last, spiel] : [kostenFp, bFp, last]), () => rechne(month), opts.neu));
    } else {
      out.push(await rechne(month));
    }
  }
  return out;
}
