import { AppShell } from "@/components/shell/AppShell";
import { EinkaufPage } from "@/components/einkauf/EinkaufPage";
import { prisma } from "@/lib/db/client";
import { loadRadarCached } from "@/lib/reorder/load";
import { loadGefragt } from "@/lib/reorder/gefragtLoad";
import { radarRegelTexte } from "@/lib/reorder/radar";

export const dynamic = "force-dynamic";

/** Einkauf-Radar: welche Renner leer sind, welche bald leer werden, welche ausgelaufen sind; dazu die Top-Renner mit Lagerstatus. */
export default async function Page() {
  // Beide Ladevorgänge laufen gleichzeitig; der Gefragt-Teil ist nur eine Zahl und darf die Seite nie blockieren oder kippen.
  const [radar, gefragt] = await Promise.all([
    loadRadarCached(prisma),
    loadGefragt(prisma).then((g) => ({ anzahl: g.zeilen.length, geladen: g.stand !== null })).catch(() => null),
  ]);
  const k = radar.kennzahlen;
  const subtitle = k.leer === 0 && k.baldLeer === 0 ? "Alle Renner vorrätig" : `${k.leer} Renner leer · ${k.baldLeer} bald leer`;
  return (
    <AppShell title="Einkauf" subtitle={subtitle}>
      <EinkaufPage radar={radar} regeln={radarRegelTexte()} gefragt={gefragt} />
    </AppShell>
  );
}
