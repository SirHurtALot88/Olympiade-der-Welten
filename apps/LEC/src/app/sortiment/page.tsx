import { prisma } from "@/lib/db/client";
import { loadSortimentCached } from "@/lib/dashboard/sortimentCache";
import { SortimentPage } from "@/components/sortiment/SortimentPage";

export const dynamic = "force-dynamic";

export default async function Page() {
  // Die Rechnung steht im Zwischenspeicher (sortimentCache.ts), bis sich die Datenbank ändert.
  const { rows, imageVersions, band } = await loadSortimentCached(prisma);

  // "Aktiv" = im Billbee-Artikelstamm-Katalog vorhanden (Chris' Ergaenzung:
  // die reine Verkaufshistorie enthaelt auch laengst ausgelaufene Artikel).
  const shown = rows.filter((r) => !r.hidden); // Ausgeblendete zaehlen in keiner Anzeige-Zahl
  // „aktiv“ = Billbee führt ihn und eBay meldet ihn nicht als beendet (eBay ist die Wahrheit, Chris 02.12.2026).
  const activeCount = shown.filter((r) => r.active && r.ebayActive !== false).length;
  const discontinuedCount = shown.filter((r) => !r.active).length;
  const ladenhueterCount = shown.filter((r) => r.articleClass === "ladenhueter").length;

  return (
    <SortimentPage
      rows={rows}
      totalCount={shown.length}
      activeCount={activeCount}
      discontinuedCount={discontinuedCount}
      ladenhueterCount={ladenhueterCount}
      imageVersions={imageVersions}
      band={band}
    />
  );
}
