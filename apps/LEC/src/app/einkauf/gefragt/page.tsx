import { AppShell } from "@/components/shell/AppShell";
import { GefragtPage } from "@/components/einkauf/GefragtPage";
import { prisma } from "@/lib/db/client";
import { loadGefragt } from "@/lib/reorder/gefragtLoad";
import { gefragtRegelText } from "@/lib/reorder/gefragt";

export const dynamic = "force-dynamic";

/**
 * Einkauf: „Gefragt und fehlt“ (Trend 1 bis 10 €). Die Karten und Trendpreise liegen dauerhaft in der Datenbank und werden nachts erneuert;
 * der Bestand wird bei jedem Aufruf frisch dagegengerechnet, damit gekaufte Karten sofort verschwinden.
 */
export default async function Page() {
  const block = await loadGefragt(prisma);
  return (
    <AppShell title="Gefragt und fehlt" subtitle="Beliebte Karten, Trend 1 bis 10 €, nicht auf Lager">
      <GefragtPage block={block} regel={gefragtRegelText()} />
    </AppShell>
  );
}
