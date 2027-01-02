import type { PrismaClient } from "@prisma/client";
import { BillbeeClient, type BillbeeConfig } from "./client";
import { loadBillbeeConfig } from "./credentials";
import { dedupeOrders, extractOrderMeta, extractSales, makeCanonicalizer, type MasterProduct } from "./map";
import { BillbeeNotConfigured } from "./sync";
import { rarityFromTitle } from "../market/rarity";
import { raeumeZusammengefuehrteAuf } from "../orders/zusammengefuehrt";
import { artikelMitOffenerEbayBestellung, ziehBestandWennBillbeeNochNichtGebucht } from "../orders/ebayOffen";
import { applyStockChange, persistShopOrders, resolveSalesToArticles } from "../orders/persist";

type Json = Record<string, unknown>;

export interface OrdersSyncReport {
  /** Von Billbee gelieferte Bestellungen des Zeitraums. */
  fetched: number;
  /** Bestellungen, die es in LEC noch nicht gab (Bestellnummer): Grundlage der Meldung aufs Handy. */
  newRefs: string[];
  updated: number;
  /** Nachtraeglich stornierte Bestellungen, die entfernt wurden. */
  removed: number;
  /** Artikel, deren Bestand neu gelesen wurde. */
  stockChecked: number;
  stockChanged: number;
  since: string;
  startedAt: string;
  finishedAt: string;
}

export interface OrdersSyncOptions {
  config?: BillbeeConfig | null;
  fetchFn?: typeof fetch;
  minGapMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: Date;
  excludeStates?: number[];
}

function excludeStatesFromEnv(): number[] {
  const raw = process.env.BILLBEE_EXCLUDE_STATES;
  if (raw === undefined) return [8];
  return raw.split(",").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n));
}

const refOf = (o: Json): string | null => {
  const k = o.OrderNumber ?? o.BillBeeOrderId;
  return k !== undefined && k !== null ? String(k) : null;
};

/**
 * Kompakter Bestellabruf: laedt NUR die juengsten Bestellungen (ab drei Tage vor der letzten bekannten), schreibt deren Einzelverkaeufe und
 * Bestellseiten neu und liest den Bestand der betroffenen Artikel einzeln nach. Kein Artikelstamm, keine gesamte Historie, keine
 * Fenster-Neuberechnung (die macht der volle Abruf alle drei Stunden). Billbee-Webhook und Notbehelf-Intervall rufen genau das auf.
 */
export async function syncBillbeeOrdersCompact(prisma: PrismaClient, opts: OrdersSyncOptions = {}): Promise<OrdersSyncReport> {
  const config = opts.config === undefined ? (await loadBillbeeConfig(prisma)).config : opts.config;
  if (!config) throw new BillbeeNotConfigured();
  const startedAt = new Date().toISOString();
  const now = opts.now ?? new Date();
  const client = new BillbeeClient(config, { fetchFn: opts.fetchFn, minGapMs: opts.minGapMs, sleep: opts.sleep });
  const excludeStates = opts.excludeStates ?? excludeStatesFromEnv();

  const latest = await prisma.shopOrder.findFirst({ orderBy: { placedAt: "desc" }, select: { placedAt: true } });
  // Ohne bekannte Bestellung (oder bei langer Pause) 14 Tage zurueck, sonst drei Tage vor der juengsten.
  const sinceDate = latest ? new Date(Math.max(latest.placedAt.getTime() - 3 * 86_400_000, now.getTime() - 30 * 86_400_000)) : new Date(now.getTime() - 14 * 86_400_000);
  // Bestellungen ohne Billbee-Bezug (nur von eBay gemeldet, Billbee hat sie noch nicht geliefert oder sie wurden früher fälschlich aussortiert) holen
  // den Bezug nach, auch wenn sie älter als das Fenster sind: sonst wartet LEC bis zum nächtlichen vollen Abruf (höchstens 45 Tage zurück).
  const unverknuepft = await prisma.shopOrder.findFirst({ where: { billbeeId: null, excluded: false, placedAt: { gte: new Date(now.getTime() - 45 * 86_400_000) } }, orderBy: { placedAt: "asc" }, select: { placedAt: true } });
  const fensterStart = unverknuepft && unverknuepft.placedAt < sinceDate ? new Date(unverknuepft.placedAt.getTime() - 86_400_000) : sinceDate;
  const since = fensterStart.toISOString().slice(0, 10);

  const fetched = await client.getAll<Json>("/orders", {
    minOrderDate: since,
    // Billbee liest ein reines Datum als 00:00 Uhr: bis einschliesslich morgen, sonst fehlen die Bestellungen von heute.
    maxOrderDate: new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10),
  }, 250, 40);
  const { orders } = dedupeOrders(fetched);

  // Namen aus dem Artikelbestand (kein Artikelstamm-Abruf): reicht fuer die Zuordnung ueber den Set-Code.
  const articles = await prisma.article.findMany({ where: { active: true }, select: { nameNormalized: true, nameRaw: true, setCode: true } });
  const masters = articles.map((a) => ({ row: { nameNormalized: a.nameNormalized, nameRaw: a.nameRaw, setCode: a.setCode } })) as unknown as MasterProduct[];
  const canonical = makeCanonicalizer(masters, rarityFromTitle);

  const sales = extractSales(orders, { excludeStates, canonical });
  const { rows: resolved } = await resolveSalesToArticles(prisma, sales);
  const counted = new Set(sales.map((s) => s.orderRef).filter((r): r is string => !!r));
  const allRefs = orders.map(refOf).filter((r): r is string => !!r);
  const cancelledRefs = allRefs.filter((r) => !counted.has(r));

  // Einzelverkaeufe dieser Bestellungen ersetzen (die uebrigen bleiben unangetastet).
  // Auch die vorläufigen Einzelverkäufe aus eBay (`ebay-api`): Billbee liefert die Bestellung jetzt selbst (keine Doppelzählung).
  await prisma.sale.deleteMany({ where: { source: { in: ["billbee-api", "ebay-api"] }, orderRef: { in: allRefs } } });
  // Verkaeufe ohne Bestellnummer lassen sich nicht ersetzen (deleteMany greift nur ueber die Nummer): sie kaemen alle 10 Minuten doppelt dazu.
  // Der volle Abruf schreibt sie neu.
  const saleRows = resolved.flatMap((r) => (r.articleId && r.orderRef ? [{ articleId: r.articleId, soldAt: r.soldAt, qty: r.qty, unitPrice: r.unitPrice, orderRef: r.orderRef, source: "billbee-api" }] : []));
  for (let i = 0; i < saleRows.length; i += 500) await prisma.sale.createMany({ data: saleRows.slice(i, i + 500) });

  const persisted = await persistShopOrders(prisma, resolved, { markNotified: false, cancelledRefs, now, meta: extractOrderMeta(orders) });
  // Dazwischen zusammengefasste Bestellungen (Billbee liefert sie nicht mehr) aus LEC nehmen, ab dem ersten vollen Tag des Abrufs.
  await raeumeZusammengefuehrteAuf(prisma, allRefs, new Date(`${since}T00:00:00Z`), now);

  // Bestand der betroffenen Artikel einzeln nachlesen (Billbee bucht ihn beim Eingang der Bestellung ab).
  const touchedIds = [...new Set(resolved.map((r) => r.articleId).filter((id): id is string => !!id))];
  const touched = touchedIds.length > 0 ? await prisma.article.findMany({ where: { id: { in: touchedIds }, billbeeId: { not: null } }, select: { id: true, billbeeId: true, stock: true, currentEk: true } }) : [];
  let stockChanged = 0;
  // Mengen der NEUEN Bestellungen je Artikel: zeigt Billbee den Bestand noch unverändert, wird er sofort in LEC abgezogen.
  const neueMenge = new Map<string, number>();
  for (const r of resolved) if (r.articleId && r.orderRef && persisted.newRefs.includes(r.orderRef)) neueMenge.set(r.articleId, (neueMenge.get(r.articleId) ?? 0) + r.qty);
  // Schon in LEC abgezogen, von Billbee noch nicht gebucht: sein alter Stand darf den Bestand nicht anheben (sonst bucht LEC einen Scheinzugang als Einkauf).
  const gehalten = touched.length > 0 ? await artikelMitOffenerEbayBestellung(prisma, now) : new Set<string>();
  for (const a of touched) {
    try {
      const body = await client.get<{ Data?: Json }>(`/products/${encodeURIComponent(a.billbeeId!)}`);
      const raw = body.Data?.StockCurrent ?? body.Data?.Stock;
      const stock = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw.replace(",", ".")) : NaN;
      if (!Number.isFinite(stock)) continue;
      const after = Math.round(stock);
      if (after > a.stock && gehalten.has(a.id)) continue;
      if (after !== a.stock) {
        // EK des Einkaufs: Billbee-Einkaufspreis aus derselben Antwort, sonst der gespeicherte.
        const cost = typeof body.Data?.CostPrice === "number" ? body.Data.CostPrice : a.currentEk;
        await applyStockChange(prisma, a.id, a.stock, after, true, { ek: cost, now });
        stockChanged++;
      } else if (neueMenge.has(a.id) && (await ziehBestandWennBillbeeNochNichtGebucht(prisma, a.id, a.stock, neueMenge.get(a.id)!, now))) {
        stockChanged++;
      }
    } catch {
      // Ein einzelner Artikel darf den Lauf nicht kippen: der volle Abruf holt den Bestand spaetestens in der Nacht.
    }
  }

  return { fetched: orders.length, newRefs: persisted.newRefs, updated: persisted.updated, removed: persisted.removed, stockChecked: touched.length, stockChanged, since, startedAt, finishedAt: new Date().toISOString() };
}
