import { prisma } from "@/lib/db/client";
import { buildDashboardViewModel } from "@/lib/dashboard/viewModel";
import { loadArticleAggregatesCached } from "@/lib/dashboard/sortimentCache";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { baueStartseite } from "@/lib/dashboard/startseite";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { aggregates, allAggregates, costSettings, promo } = await loadArticleAggregatesCached(prisma);
  const viewModel = buildDashboardViewModel(aggregates, costSettings, allAggregates, promo);
  return <DashboardShell data={baueStartseite(viewModel)} />;
}
