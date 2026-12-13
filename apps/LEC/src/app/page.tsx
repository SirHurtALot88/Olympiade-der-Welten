import { prisma } from "@/lib/db/client";
import { buildDashboardViewModel } from "@/lib/dashboard/viewModel";
import { loadArticleAggregatesCached, loadSortimentCached } from "@/lib/dashboard/sortimentCache";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { baueStartseite } from "@/lib/dashboard/startseite";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  // Die Sortiment-Zeilen kommen fertig aus dem Zwischenspeicher, wie auf /sortiment (Chris 12.12.2026: schneller, und beide Seiten zählen gleich).
  const [{ aggregates, allAggregates, costSettings, promo }, sortiment] = await Promise.all([loadArticleAggregatesCached(prisma), loadSortimentCached(prisma)]);
  const viewModel = buildDashboardViewModel(aggregates, costSettings, allAggregates, promo, sortiment.rows.filter((r) => r.hidden !== true));
  return <DashboardShell data={baueStartseite(viewModel)} />;
}
