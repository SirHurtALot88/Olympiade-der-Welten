import type { PrismaClient } from "@prisma/client";
import { buildDashboardViewModel } from "./viewModel";
import { loadArticleAggregatesCached, loadSortimentCached } from "./sortimentCache";
import { baueStartseite, type Startseite } from "./startseite";

/**
 * Daten des Blocks „Läuft gut / Läuft schlecht / Muss weg“ (früher eigene Startseite „Dashboard“, seit 13.12.2026 ein Block auf Heute).
 * Die Sortiment-Zeilen kommen fertig aus dem Zwischenspeicher, wie auf /sortiment (Chris 12.12.2026: schneller, und beide Seiten zählen gleich).
 */
export async function ladeStartseite(prisma: PrismaClient): Promise<Startseite> {
  const [{ aggregates, allAggregates, costSettings, promo }, sortiment] = await Promise.all([loadArticleAggregatesCached(prisma), loadSortimentCached(prisma)]);
  const viewModel = buildDashboardViewModel(aggregates, costSettings, allAggregates, promo, sortiment.rows.filter((r) => r.hidden !== true));
  return baueStartseite(viewModel);
}
