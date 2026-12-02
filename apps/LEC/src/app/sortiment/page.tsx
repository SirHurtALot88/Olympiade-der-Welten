import { prisma } from "@/lib/db/client";
import { loadSortimentCached } from "@/lib/dashboard/sortimentCache";
import { splitSortimentForClient } from "@/lib/dashboard/sortimentSplit";
import { SortimentPage } from "@/components/sortiment/SortimentPage";

export const dynamic = "force-dynamic";

export default async function Page() {
  // Die Rechnung steht im Zwischenspeicher (sortimentCache.ts), bis sich die Datenbank ändert.
  const { rows, imageVersions, band } = await loadSortimentCached(prisma);

  // Ausgeblendete Zeilen gehen nicht an den Browser (U2); alle Zähler entstehen hier aus der vollen Liste und bleiben dadurch gleich.
  // „Aktiv“ = Billbee führt ihn und eBay meldet ihn nicht als beendet (eBay ist die Wahrheit, Chris 02.12.2026).
  const { visible, counts } = splitSortimentForClient(rows);

  return (
    <SortimentPage
      rows={visible}
      totalCount={counts.total}
      activeCount={counts.active}
      discontinuedCount={counts.discontinued}
      ladenhueterCount={counts.ladenhueter}
      serverCounts={counts}
      imageVersions={imageVersions}
      band={band}
    />
  );
}
