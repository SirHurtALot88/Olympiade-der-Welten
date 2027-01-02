import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { eur } from "@/lib/orders/view";
import { istDatum, ladeAuszahlungen } from "@/lib/tax/sammelbelegLoad";

export const dynamic = "force-dynamic";

const tagIso = (d: Date) => d.toISOString().slice(0, 10);

/** Liste der eBay-Auszahlungen; je Auszahlung führt ein Link zum Sammelbeleg (Druckansicht, als PDF speichern). */
export default async function Page({ searchParams }: { searchParams: Promise<{ von?: string; bis?: string }> }) {
  const sp = await searchParams;
  const heute = new Date();
  const bis = sp.bis && istDatum(sp.bis) ? sp.bis : tagIso(new Date(heute.getTime() + 2 * 86_400_000));
  const von = sp.von && istDatum(sp.von) ? sp.von : "2027-01-01";
  let fehler: string | null = null;
  let liste: Awaited<ReturnType<typeof ladeAuszahlungen>> | null = null;
  try {
    liste = await ladeAuszahlungen(prisma, von, bis);
  } catch (e) {
    fehler = e instanceof Error ? e.message : String(e);
  }
  return (
    <AppShell title="Sammelbeleg je Auszahlung" subtitle="§ 25a-Verkäufe einer eBay-Auszahlung als ein Beleg für Lexoffice">
      <div className="bst tax">
        <section className="bst-card">
          <h3>eBay-Auszahlungen ab {von}</h3>
          <p className="bst-sub"><Link href="/steuer">Zurück zur Steuer</Link></p>
          {fehler && <p className="bst-sub neg">eBay nicht lesbar: {fehler}</p>}
          {liste?.hinweis && <p className="bst-sub neg">{liste.hinweis}</p>}
          {liste && liste.auszahlungen.length === 0 && <p className="bst-sub">Keine Auszahlung in diesem Zeitraum.</p>}
          {liste?.auszahlungen.map((a) => (
            <div className="bst-kv" key={a.payoutId}>
              <span>{a.datum ? new Date(a.datum).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }) : "Datum unbekannt"} · Auszahlung {a.payoutId}</span>
              <b className="bst-num">{a.betrag == null ? "–" : eur(a.betrag)} · <Link href={`/steuer/sammelbeleg/druck?payout=${encodeURIComponent(a.payoutId)}`}>Sammelbeleg</Link></b>
            </div>
          ))}
        </section>
      </div>
    </AppShell>
  );
}
