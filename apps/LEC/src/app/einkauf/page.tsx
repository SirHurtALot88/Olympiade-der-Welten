import { AppShell } from "@/components/shell/AppShell";
import { EinkaufPage } from "@/components/einkauf/EinkaufPage";
import { prisma } from "@/lib/db/client";
import { loadRadar } from "@/lib/reorder/load";
import { loadGefragt } from "@/lib/reorder/gefragtLoad";
import { radarRegelTexte } from "@/lib/reorder/radar";

export const dynamic = "force-dynamic";

/** Einkauf-Radar: welche Renner leer sind, welche bald leer werden, welche ausgelaufen sind; dazu die Top-Renner mit Lagerstatus. */
export default async function Page() {
  const radar = await loadRadar(prisma);
  const gefragt = await loadGefragt(prisma).then((g) => ({ anzahl: g.zeilen.length, geladen: g.stand !== null })).catch(() => null);
  const k = radar.kennzahlen;
  const subtitle = k.leer === 0 && k.baldLeer === 0 ? "Alle Renner vorrätig" : `${k.leer} Renner leer · ${k.baldLeer} bald leer`;
  return (
    <AppShell title="Einkauf" subtitle={subtitle}>
      <EinkaufPage radar={radar} regeln={radarRegelTexte()} gefragt={gefragt} />
    </AppShell>
  );
}
