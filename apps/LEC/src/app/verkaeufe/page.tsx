import { AppShell } from "@/components/shell/AppShell";
import { VerkaeufePage } from "@/components/verkaeufe/VerkaeufePage";
import { dayKey } from "@/lib/orders/days";
import { loadMonthPlan } from "@/lib/orders/plan";
import { prisma } from "@/lib/db/client";
import { ladeVerkaufTabelle } from "@/lib/verkaeufe/speicher";
import { ladeBestellSummen, ustQuoten, type BestellSumme } from "@/lib/verkaeufe/ust";

export const dynamic = "force-dynamic";

/** Finanzen › eBay Verkäufe: die frühere Excel-Tabelle, jetzt direkt in LEC (Monat auf einen Blick, Eintragen, Verlauf, Tabelle). */
export default async function Page() {
  const tabelle = await ladeVerkaufTabelle(prisma);
  const heute = dayKey(new Date().toISOString());
  const summen: Record<string, BestellSumme> = tabelle ? await ladeBestellSummen(prisma, tabelle, heute).catch(() => ({})) : {};
  const plan = await loadMonthPlan(prisma).catch(() => null);
  return (
    <AppShell title="eBay Verkäufe" subtitle="Der Monat auf einen Blick, schnell eintragen, Verlauf und die ganze Tabelle">
      <VerkaeufePage tabelle={tabelle} heute={heute} quoten={ustQuoten(summen)} bestellungen={summen} plan={plan ? { revenue: plan.revenue, purchase: plan.purchase, laufenderMonat: heute.slice(0, 7) } : null} />
    </AppShell>
  );
}
