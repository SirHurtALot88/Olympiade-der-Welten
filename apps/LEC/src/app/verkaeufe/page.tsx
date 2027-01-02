import { AppShell } from "@/components/shell/AppShell";
import { VerkaeufePage } from "@/components/verkaeufe/VerkaeufePage";
import { dayKey } from "@/lib/orders/days";
import { prisma } from "@/lib/db/client";
import { ladeVerkaufTabelle } from "@/lib/verkaeufe/speicher";
import { ladeUstQuoten } from "@/lib/verkaeufe/ust";

export const dynamic = "force-dynamic";

/** Finanzen › eBay Verkäufe: die frühere Excel-Tabelle, jetzt direkt in LEC (Umsatz, Kosten, Einkauf je Monat). */
export default async function Page() {
  const tabelle = await ladeVerkaufTabelle(prisma);
  const heute = dayKey(new Date().toISOString());
  const quoten = tabelle ? await ladeUstQuoten(prisma, tabelle, heute).catch(() => ({})) : {};
  return (
    <AppShell title="eBay Verkäufe" subtitle="Monatstabelle wie bisher in der Excel: Eingaben gelb, alles andere rechnet LEC">
      <VerkaeufePage tabelle={tabelle} heute={heute} quoten={quoten} />
    </AppShell>
  );
}
