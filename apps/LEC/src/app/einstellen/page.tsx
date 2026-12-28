import { AppShell } from "@/components/shell/AppShell";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { entwurfAnzeige, vorlageItemId } from "@/lib/einstellen/entwuerfe";
import { EinstellenListe, type EntwurfAnsicht } from "@/components/ebay/EinstellenListe";

export const dynamic = "force-dynamic";

export default async function Page() {
  // Hängengebliebene Sendungen (Neustart mitten im Einstellen): nach 10 Minuten als Fehler zeigen; ein zweiter Versuch ist durch die UUID gegen Doppelanlage geschützt.
  await prisma.einstellEntwurf.updateMany({ where: { status: "sendet", updatedAt: { lt: new Date(Date.now() - 10 * 60_000) } }, data: { status: "fehler", fehler: "Unterbrochen: bitte bei eBay nachsehen, ob das Angebot online ist, dann erneut prüfen." } });
  const [liste, vorlage] = await Promise.all([
    prisma.einstellEntwurf.findMany({ where: { status: { in: ["entwurf", "geprueft", "sendet", "fehler", "gesendet"] } }, orderBy: { createdAt: "asc" }, take: 200 }),
    vorlageItemId(prisma),
  ]);
  const offen = liste.filter((e) => e.status !== "gesendet");
  const gesendet = liste.filter((e) => e.status === "gesendet").slice(-20).reverse();
  return (
    <AppShell title="Karten einstellen" subtitle="Entwürfe aus Kartenfotos prüfen, ändern und freigeben. Erst nach deiner Freigabe geht ein Angebot zu eBay.">
      <div className="bst tax">
        <EinstellenListe
          offen={offen.map((e) => entwurfAnzeige(e) as unknown as EntwurfAnsicht)}
          gesendet={gesendet.map((e) => entwurfAnzeige(e) as unknown as EntwurfAnsicht)}
          vorlage={vorlage}
        />
      </div>
    </AppShell>
  );
}
