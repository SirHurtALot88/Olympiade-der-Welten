import { AppShell } from "@/components/shell/AppShell";
import { EinkaufskorbPage } from "@/components/einkauf/EinkaufskorbPage";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { loadKorb } from "@/lib/reorder/load";

export const dynamic = "force-dynamic";

/** Einkaufskorb: fällige Nachkäufe sammeln und gebündelt bestellen (Hebel 1). */
export default async function Page() {
  const korb = await loadKorb(prisma);
  const n = korb.kennzahlen.positionen;
  return (
    <AppShell title="Einkaufskorb" subtitle={n === 0 ? "Nichts fällig" : `${n} ${n === 1 ? "Position" : "Positionen"} fällig`}>
      <EinkaufskorbPage korb={korb} />
    </AppShell>
  );
}
