import { AppShell } from "@/components/shell/AppShell";
import { VerkaeufePage } from "@/components/verkaeufe/VerkaeufePage";
import { dayKey } from "@/lib/orders/days";
import { loadMonthPlan } from "@/lib/orders/plan";
import { prisma } from "@/lib/db/client";
import { ladeVerkaufTabelle } from "@/lib/verkaeufe/speicher";
import { mitAutoWerten } from "@/lib/verkaeufe/auto";
import { ladeAutoDaten } from "@/lib/verkaeufe/autoLauf";
import { ladeBestellSummen, ustQuoten, type BestellSumme } from "@/lib/verkaeufe/ust";

export const dynamic = "force-dynamic";

/** Finanzen › eBay Verkäufe: die frühere Excel-Tabelle, jetzt direkt in LEC (Monat auf einen Blick, Eintragen, Verlauf, Tabelle). */
export default async function Page() {
  const roh = await ladeVerkaufTabelle(prisma);
  const mitAuto = roh ? mitAutoWerten(roh, await ladeAutoDaten(prisma).catch(() => ({}))) : null;
  const tabelle = mitAuto?.tabelle ?? null;
  const heute = dayKey(new Date().toISOString());
  const summen: Record<string, BestellSumme> = tabelle ? await ladeBestellSummen(prisma, tabelle, heute).catch(() => ({})) : {};
  const plan = await loadMonthPlan(prisma).catch(() => null);
  return (
    <AppShell title="eBay Verkäufe" subtitle="Der Monat auf einen Blick, schnell eintragen, Verlauf und die ganze Tabelle">
      <VerkaeufePage tabelle={tabelle} heute={heute} quoten={ustQuoten(summen)} bestellungen={summen} marken={mitAuto?.marken ?? {}} plan={plan ? { revenue: plan.revenue, purchase: plan.purchase, laufenderMonat: heute.slice(0, 7) } : null} />
    </AppShell>
  );
}
