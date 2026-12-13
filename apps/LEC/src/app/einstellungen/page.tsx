import { prisma } from "@/lib/db/client";
import { loadActiveCostSettings } from "@/lib/dashboard/queries";
import { loadArticleAggregatesCached } from "@/lib/dashboard/sortimentCache";
import { shopVolumeFromAggregates } from "@/lib/dashboard/viewModel";
import { EinstellungenPage } from "@/components/einstellungen/EinstellungenPage";

export const dynamic = "force-dynamic";

/** Einstellungen › Kostensätze. Die übrigen Themen liegen auf eigenen Unterseiten (/einstellungen/zugaenge usw.). */
export default async function Page() {
  const costSettings = await loadActiveCostSettings(prisma);
  // Shopweite 365-Tage-Menge (N, N_T) aus dem letzten Import -- gleiche Quelle wie Heute/Sortiment.
  const { allAggregates: aggregates } = await loadArticleAggregatesCached(prisma);
  const shopVolume = shopVolumeFromAggregates(aggregates, costSettings);
  return <EinstellungenPage costSettings={costSettings} shopVolume={shopVolume} />;
}
