import { Erklaerung } from "@/components/shell/Erklaerung";
import { SortierListe, type ListeSpalte, type ListeZeile } from "@/components/sortiment/SortierListe";
import type { NeueKarte } from "@/lib/ads/neueKarten";
import { NEU_ANZEIGENSATZ, NEU_ANZEIGENSATZ_TEUER, NEU_TEUER_AB } from "@/lib/ads/neueKarten";

const de2 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dm = (d: Date) => `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.`;

const SPALTEN: ListeSpalte[] = [
  { key: "karte", label: "Karte" },
  { key: "itemId", label: "eBay-Nr." },
  { key: "seit", label: "Eingestellt" },
  { key: "tage", label: "Tage", num: true },
  { key: "satz", label: "Satz (%)", num: true },
  { key: "preis", label: "Preis (€)", num: true },
  { key: "verkauft", label: "Verkauft", num: true },
  { key: "schritt", label: "Nächster Schritt" },
];

/** Neue Karten der letzten Monate mit dem nächsten Schritt nach 30, 60 und 90 Tagen (nur Vorschläge; Preis und Auslisten bleiben bei Chris). */
export function NeueKartenKarte({ karten }: { karten: NeueKarte[] }) {
  const faellig = karten.filter((k) => k.schritt.faellig).length;
  const zeilen: ListeZeile[] = karten.map((k) => ({
    id: k.itemId,
    cells: {
      karte: k.name,
      itemId: k.itemId,
      seit: k.gesendetAt.toISOString().slice(0, 10),
      tage: k.tage,
      satz: k.satz,
      preis: k.preis,
      verkauft: k.ohneArtikel ? null : k.verkauft,
      schritt: k.ohneArtikel ? `Billbee kennt die Karte noch nicht. ${k.schritt.text}` : k.schritt.text,
    },
    text: { seit: dm(k.gesendetAt), preis: k.preis === null ? "–" : de2(k.preis), verkauft: k.ohneArtikel ? "–" : String(k.verkauft) },
  }));
  return (
    <section className="bst-card">
      <h3>Neue Karten: nächster Schritt{faellig > 0 ? ` (${faellig} fällig)` : ""}</h3>
      <p className="bst-sub">
        Jede über LEC eingestellte Karte startet mit {NEU_ANZEIGENSATZ} % (ab {NEU_TEUER_AB} € mit {NEU_ANZEIGENSATZ_TEUER} %) in der Kampagne „LEC Satz je Angebot“ und wird 120 Tage begleitet. Ohne Verkauf schlägt LEC nach 30, 60 und 90 Tagen den nächsten Schritt vor.
      </p>
      <SortierListe spalten={SPALTEN} zeilen={zeilen} csvName="neue-karten.csv" leer="Noch keine über LEC eingestellte Karte im Begleitfenster." />
      <Erklaerung>
        30 Tage: Anzeigensatz anheben (kostet nur beim Verkauf) und Preis gegen den Markt prüfen. 60 Tage: Preis senken oder, unter 5 €, ein 3er-Pack bilden. 90 Tage: zum Auslisten vormerken.
        Das sind nur Vorschläge; LEC ändert nie Preis oder Angebot. Den Satz hebt die Montags-Runde in ihren Schritten von selbst an.
      </Erklaerung>
    </section>
  );
}
