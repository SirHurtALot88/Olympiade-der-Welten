import Link from "next/link";
import { Erklaerung } from "@/components/shell/Erklaerung";
import { AppShell } from "@/components/shell/AppShell";
import { WochenTabelle } from "@/components/ads/WochenTabelle";
import { ArtikelVergleichTabelle, SatzAuswertung, VergleichKopf } from "@/components/ads/VergleichKarten";
import { loadVergleichSeite } from "@/lib/ads/vergleichLoad";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import "@/components/ads/ads.css";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { isEbayConnected } from "@/lib/ebay/adsSync";
import { loadWeekSync } from "@/lib/ads/weekSync";
import { loadWeeksPage } from "@/lib/ads/weeksLoad";
import { loadRegelwerk } from "@/lib/ads/regelwerkLoad";
import { NeueKartenKarte } from "@/components/ads/NeueKartenKarte";
import { ladeNeueKarten } from "@/lib/ads/neueKarten";
import { RegelwerkKarte } from "@/components/ads/RegelwerkKarte";
import { EbaySetzenKarte } from "@/components/ads/EbaySetzenKarte";
import { ladeAnzeigenSetzenStand } from "@/lib/ads/anzeigenAutomatik";
import { TrashRegelKarte } from "@/components/ads/TrashRegelKarte";
import { ladeTrashState } from "@/lib/ads/trashRegel";

export const dynamic = "force-dynamic";

const dmy = (iso: string) => {
  const k = dayKey(iso);
  return `${k.slice(8, 10)}.${k.slice(5, 7)}.${k.slice(2, 4)}`;
};

/** Wochen-Tracking der Anzeigen: nur Datenbank, nie eBay (der Abruf läuft nachts im Hintergrund). */
export default async function Page() {
  const now = new Date();
  const [data, sync, connected, regelwerk, setzen, vergleich, neueKarten, trash] = await Promise.all([loadWeeksPage(prisma), loadWeekSync(prisma), isEbayConnected(prisma, now), loadRegelwerk(prisma, now), ladeAnzeigenSetzenStand(prisma), loadVergleichSeite(prisma), ladeNeueKarten(prisma, now), ladeTrashState(prisma)]);
  const latest = data.weeks[0] ?? null;
  return (
    <AppShell title="Anzeigen nach Wochen" subtitle="Was wurde geändert, welcher Satz lief, was kam an Impressions und Verkäufen heraus: immer Montag bis Sonntag">
      <div className="bst ads bst-voll">
        <p className="bst-sub">
          <Link href="/anzeigen">← Zurück zu den Anzeigen</Link>
        </p>
        <RegelwerkKarte stand={regelwerk} />
        <NeueKartenKarte karten={neueKarten} />
        <EbaySetzenKarte stand={setzen} verbunden={connected} />
        <TrashRegelKarte stand={trash} />
        <section className="bst-card">
          <h3>{latest ? `Auswertung ${latest.label}` : "Auswertung"}</h3>
          {latest ? (
            <ul className="wo-list">
              {latest.review.map((b, i) => <li key={i}>{b}</li>)}
            </ul>
          ) : (
            <p className="bst-sub">
              {connected
                ? "Noch keine Woche gespeichert. LEC holt die abgeschlossene Vorwoche jeden Montag nachts (bis zu vier verpasste Wochen werden nachgeholt); die erste Auswertung steht danach hier."
                : "Noch nicht mit eBay verbunden (Einstellungen, eBay-Schnittstelle): ohne Verbindung gibt es kein Wochen-Tracking."}
            </p>
          )}
          <Erklaerung>
            Automatisch aus den Zahlen und dem Verlauf der Sätze, ohne KI. Wochenabruf: jeden Montag nachts für die Vorwoche (Mo bis So, Berliner Zeit).
            {sync.lastOkAt ? ` Letzter Abruf: ${dmy(sync.lastOkAt)}.` : ""}
          </Erklaerung>
          {sync.lastError && <div className="bst-note">Letzter Wochenabruf fehlgeschlagen: {sync.lastError} Die gespeicherten Wochen bleiben stehen; LEC versucht es in der nächsten Nacht wieder.</div>}
        </section>
        <section className="bst-card">
          <h3>Wochen im Verlauf</h3>
          {data.weeks.length === 0 ? (
            <p className="bst-sub">Noch nichts gespeichert.</p>
          ) : (
            <>
              <p className="bst-sub">
                Neueste Woche oben, Spaltenköpfe sortieren. Eine Woche aufklappen zeigt ihre Auswertung und die Artikel, deren Satz in der Woche geändert wurde, mit den Zahlen der Vorwoche und dieser Woche.
              </p>
              <VergleichKopf v={vergleich} />
              <WochenTabelle weeks={data.weeks} vergleich={vergleich.wochen} />
            </>
          )}
        </section>
        <section className="bst-card">
          <h3>Welcher Satz bringt was</h3>
          <p className="bst-sub">
            Alle gespeicherten Angebot-Wochen mit Anzeigen-Impressions, gruppiert nach dem eingestellten Satz (Stand Wochenende). Conversion: Anzeigenverkäufe ÷ Anzeigenklicks. Ø verkauft: Anzeige plus organisch je Angebot und Woche.
            Teure und billige Karten getrennt über die Preisklasse.
          </p>
          <SatzAuswertung baender={vergleich.baender} klassen={vergleich.klassen} />
        </section>
        <section className="bst-card">
          <h3>Artikel mit Satzänderung: Mehrkosten und Ersparnis</h3>
          <p className="bst-sub">
            Je Artikel seit Start, gegen den Kalk-Satz {vergleich.kalkSatz.toLocaleString("de-DE", { maximumFractionDigits: 1 })} % und gegen den Satz vor der LEC-Steuerung. Positiv = Mehrkosten, negativ = Ersparnis.
            Ein Klick auf den Artikel öffnet ihn im Sortiment, dort steht der „Anzeigen-Verlauf“ Woche für Woche.
          </p>
          <ArtikelVergleichTabelle artikel={vergleich.artikel} />
        </section>
      </div>
    </AppShell>
  );
}
