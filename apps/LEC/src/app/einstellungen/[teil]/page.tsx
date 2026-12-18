import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/client";
import { listRecentImportBatches } from "@/lib/dashboard/queries";
import { getAuthConfig } from "@/lib/auth/config";
import { EinstellungenTeil } from "@/components/einstellungen/EinstellungenTeil";
import { ladeProtokoll } from "@/lib/protokoll/lesen";
import { istEinstellungsTeil } from "@/lib/einstellungsTeile";

export const dynamic = "force-dynamic";

/** Einstellungen-Unterseiten (Zugänge, Porto und Einkauf, Meldungen, Datenstand); die Kostensätze liegen auf /einstellungen. */
export default async function Page({ params }: { params: Promise<{ teil: string }> }) {
  const { teil } = await params;
  if (!istEinstellungsTeil(teil)) notFound();
  // Nur die Seite „Datenstand“ braucht die Import-Läufe; die übrigen laden nichts aus der Datenbank.
  const importBatches =
    teil === "daten"
      ? (await listRecentImportBatches(prisma, 20)).map((b) => ({
          ...b,
          createdAt: b.createdAt.toISOString(),
          windowFrom: b.windowFrom ? b.windowFrom.toISOString() : null,
          windowTo: b.windowTo ? b.windowTo.toISOString() : null,
        }))
      : [];
  const protokoll = teil === "protokoll" ? await ladeProtokoll(prisma) : { uebersicht: [], zeilen: [] };
  return <EinstellungenTeil teil={teil} authEnabled={getAuthConfig().enabled} importBatches={importBatches} protokoll={protokoll} />;
}
