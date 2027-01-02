import type { PrismaClient } from "@prisma/client";
import type { SaleWindowKey } from "../parsing/date";
import { spielVonName, type Spiel } from "../parsing/cardFilter";
import { listRecentImportBatches } from "../dashboard/queries";
import { loadArticleAggregatesCached } from "../dashboard/sortimentCache";
import { euerEinkaufSchnitt, euerQuoten } from "../forecast/ampel";
import { loadForecast } from "../forecast/store";
import { loadMonthPlan, purchasesThisMonth } from "../orders/plan";
import { purchaseFacts, type PurchaseFacts } from "./capital";
import type { ControllingFacts } from "./guardrails";
import { buildCockpitViewModel, type CockpitViewModel, type ImportStatus } from "./viewModel";
import { NUR_BESTAETIGT } from "../billbee/einkaufStatus";

/** Einkaufsfakten aus der Purchase-Tabelle (Billbee-Abgleich, seit dem 21.11.2026 gefuellt); das Tempo teilt nur durch den erfassten Zeitraum (F5). */
export async function loadPurchaseFacts(prisma: PrismaClient, now = new Date()): Promise<PurchaseFacts> {
  const rows = await prisma.purchase.findMany({ where: NUR_BESTAETIGT, select: { date: true, qty: true, unitEk: true, buyShipping: true } });
  return purchaseFacts(rows, now);
}

const IMPORT_KIND_LABELS: Record<string, string> = {
  billbee: "Billbee-Verkäufe",
  ebay: "eBay-Report",
  billbee_artikel: "Billbee-Artikelstamm",
};

/** Juengster Import-Lauf je Art (Billbee-Fenster zusaetzlich je Fenster-Key). */
export async function loadImportStatus(prisma: PrismaClient): Promise<ImportStatus[]> {
  const batches = await listRecentImportBatches(prisma, 60);
  const seen = new Set<string>();
  const out: ImportStatus[] = [];
  for (const b of batches) {
    const key = b.kind === "billbee" && b.window ? `billbee:${b.window}` : b.kind;
    if (seen.has(key)) continue;
    seen.add(key);
    const base = IMPORT_KIND_LABELS[b.kind] ?? b.kind;
    out.push({
      kind: key,
      label: b.kind === "billbee" && b.window ? `${base} ${b.window === "all" ? "Lebenszeit" : `${b.window} T`}` : base,
      createdAt: b.createdAt,
      windowFrom: b.windowFrom,
      windowTo: b.windowTo,
      fileName: b.fileName,
    });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label, "de"));
}

/** Controlling-Ampel aus der EÜR und dem Forecast-Monatsplan (nicht mehr aus festen Planwerten im Code). */
export async function loadControlling(prisma: PrismaClient, purchases: PurchaseFacts, now = new Date()) {
  const [forecast, plan, spent] = await Promise.all([loadForecast(prisma), loadMonthPlan(prisma, now).catch(() => null), purchasesThisMonth(prisma, now)]);
  const controlling: ControllingFacts = {
    quoten: euerQuoten(forecast.euer, now),
    einkaufMonat: { spent, plan, recordCount: purchases.recordCount },
  };
  return { controlling, euerEinkauf: euerEinkaufSchnitt(forecast.euer, now) };
}

/** Chris 29.12.2026: Standard = alle Spiele, per Filter nur Yu-Gi-Oh!, Pokémon oder Magic (Zahlen zum Vergleichen). */
export async function loadCockpitViewModel(prisma: PrismaClient, window: SaleWindowKey, spiel: Spiel | null = null): Promise<CockpitViewModel> {
  const now = new Date();
  const [geladen, purchases, imports] = await Promise.all([loadArticleAggregatesCached(prisma), loadPurchaseFacts(prisma, now), loadImportStatus(prisma)]);
  const { costSettings } = geladen;
  const aggregates = spiel ? geladen.aggregates.filter((a) => spielVonName(a.nameRaw) === spiel) : geladen.aggregates;
  const allAggregates = spiel ? geladen.allAggregates.filter((a) => spielVonName(a.nameRaw) === spiel) : geladen.allAggregates;
  const { controlling, euerEinkauf } = await loadControlling(prisma, purchases, now);
  return { ...buildCockpitViewModel({ aggregates, sumAggregates: allAggregates, costSettings, window, purchases, imports, controlling, euerEinkauf }), spiel };
}
