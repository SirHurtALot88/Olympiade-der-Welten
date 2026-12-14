import type { PrismaClient } from "@prisma/client";
import { BillbeeClient, type BillbeeConfig } from "./client";
import { loadBillbeeConfig } from "./credentials";
import { mapProduct, type MasterProduct } from "./map";
import { pickBestMasters } from "./masters";
import { BillbeeNotConfigured } from "./sync";
import { applyStockChange } from "../orders/persist";

export interface StockCorrection {
  name: string;
  before: number;
  after: number;
}

export interface StockReconcileReport {
  /** Artikel in LEC, die mit dem Billbee-Stamm verglichen wurden. */
  checked: number;
  /** Artikel, deren Bestand von Billbee abwich (bei dryRun: abweichen würde). */
  corrected: number;
  /** Davon: LEC zeigte mehr als Billbee (Verkauf nicht abgezogen). */
  tooHigh: number;
  tooLow: number;
  /** Aktive LEC-Artikel ohne Billbee-Zeile: bleiben unverändert (nichts wird gelöscht oder ausgelistet). */
  notInBillbee: number;
  dryRun: boolean;
  items: StockCorrection[];
  startedAt: string;
  finishedAt: string;
}

/**
 * Bestandsabgleich: Billbee ist die Wahrheit. Liest den ganzen Artikelstamm (wenige Abrufe) und setzt den Bestand JEDES Artikels in LEC auf den
 * Billbee-Stand, nicht nur den der zuletzt bestellten (Chris 14.12.2026: nach Verkäufen stand in LEC noch 1 oder 2, in Billbee/eBay 0).
 * Nur der Bestand wird angefasst: nichts wird gelöscht, deaktiviert oder ausgelistet; Preise, Stamm und Steuer bleiben unberührt.
 * Zuwächse laufen wie beim kompakten Abruf über `applyStockChange` (Einkaufserkennung, Bewegungsprotokoll).
 */
export async function reconcileStockFromBillbee(
  prisma: PrismaClient,
  opts: { config?: BillbeeConfig | null; fetchFn?: typeof fetch; minGapMs?: number; sleep?: (ms: number) => Promise<void>; now?: Date; dryRun?: boolean } = {}
): Promise<StockReconcileReport> {
  const config = opts.config === undefined ? (await loadBillbeeConfig(prisma)).config : opts.config;
  if (!config) throw new BillbeeNotConfigured();
  const startedAt = new Date().toISOString();
  const now = opts.now ?? new Date();
  const client = new BillbeeClient(config, { fetchFn: opts.fetchFn, minGapMs: opts.minGapMs, sleep: opts.sleep });
  const raw = await client.getAll<Record<string, unknown>>("/products", {}, 250, 400);
  const masters = pickBestMasters(raw.map(mapProduct).filter((m): m is MasterProduct => m !== null));
  // Ein leerer oder fast leerer Stamm darf nie den ganzen Bestand auf 0 setzen.
  if (masters.length === 0) throw new Error("Billbee lieferte keinen Artikel: der Bestand bleibt unveraendert.");
  const byName = new Map(masters.map((m) => [m.row.nameNormalized, m]));
  const articles = await prisma.article.findMany({ where: { active: true }, select: { id: true, nameNormalized: true, nameRaw: true, stock: true, currentEk: true } });
  const items: StockCorrection[] = [];
  let checked = 0;
  let tooHigh = 0;
  let tooLow = 0;
  let notInBillbee = 0;
  for (const a of articles) {
    const m = byName.get(a.nameNormalized);
    if (!m) {
      notInBillbee++;
      continue;
    }
    checked++;
    const after = m.row.stock;
    if (after === a.stock) continue;
    if (after < a.stock) tooHigh++;
    else tooLow++;
    items.push({ name: a.nameRaw, before: a.stock, after });
    if (!opts.dryRun) await applyStockChange(prisma, a.id, a.stock, after, true, { ek: m.row.currentEk ?? a.currentEk, now });
  }
  return { checked, corrected: items.length, tooHigh, tooLow, notInBillbee, dryRun: !!opts.dryRun, items, startedAt, finishedAt: new Date().toISOString() };
}
