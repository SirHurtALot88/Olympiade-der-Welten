import { prisma } from "@/lib/db/client";
import { loadSortimentCached } from "@/lib/dashboard/sortimentCache";
import { splitSortimentForClient, zeileFuerListe } from "@/lib/dashboard/sortimentSplit";
import { SortimentPage } from "@/components/sortiment/SortimentPage";
import { reportAgeHint } from "@/lib/dashboard/tasks";

export const dynamic = "force-dynamic";

export default async function Page() {
  // Die Rechnung steht im Zwischenspeicher (sortimentCache.ts), bis sich die Datenbank ändert.
  const { rows, imageVersions, band } = await loadSortimentCached(prisma);

  // Ausgeblendete Zeilen gehen nicht an den Browser (U2); alle Zähler entstehen hier aus der vollen Liste und bleiben dadurch gleich.
  // „Aktiv“ = Billbee führt ihn und eBay meldet ihn nicht als beendet (eBay ist die Wahrheit, Chris 02.12.2026).
  const { visible, counts, dupGroups, tasks, ruhend } = splitSortimentForClient(rows);

  // Hinweis in der Aufgabenleiste, wenn der Kampagnenbericht älter als 35 Tage ist (Review 02.12., U3)
  const reportAt = (await prisma.article.aggregate({ _max: { trafficAt: true } }))._max.trafficAt;
  const reportHint = reportAgeHint(reportAt ? reportAt.toISOString().slice(0, 10) : null, new Date());

  return (
    <SortimentPage
      rows={visible.map(zeileFuerListe)}
      totalCount={counts.total}
      activeCount={counts.active}
      discontinuedCount={counts.discontinued}
      ladenhueterCount={counts.ladenhueter}
      serverCounts={counts}
      serverDupGroups={dupGroups}
      serverTasks={tasks}
      ruhendCount={ruhend}
      imageVersions={imageVersions}
      band={band}
      reportHint={reportHint}
    />
  );
}
