import type { WochenZahlen } from "@/lib/orders/overview";

const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;
const zahl = (n: number, stellen = 1) => n.toFixed(stellen).replace(".", ",");

interface Kachel {
  label: string;
  wert: string;
  /** Veränderung gegen die Vorwoche in Prozent, null = nicht vergleichbar. */
  delta: number | null;
  vorher: string;
  /** Mehr ist besser (Umsatz, Bestellungen, ROAS) oder weniger (Kosten, nur zur Einordnung). */
  mehrIstGut: boolean;
  hinweis?: string;
}

const dp = (neu: number | null, alt: number | null): number | null => (neu === null || alt === null || alt === 0 ? null : ((neu - alt) / alt) * 100);

/** Wochenzeile auf „Heute“: letzte 7 Tage gegen die 7 Tage davor (Review 18.12.2026, Nr. 6). */
export function WochenZeile({ woche, vorwoche }: { woche: WochenZahlen; vorwoche: WochenZahlen }) {
  const kacheln: Kachel[] = [
    { label: "Umsatz", wert: eur(woche.revenue), delta: dp(woche.revenue, vorwoche.revenue), vorher: eur(vorwoche.revenue), mehrIstGut: true },
    { label: "Bestellungen", wert: String(woche.orders), delta: dp(woche.orders, vorwoche.orders), vorher: String(vorwoche.orders), mehrIstGut: true },
    { label: "Anzeigenkosten", wert: eur(woche.adFees), delta: dp(woche.adFees, vorwoche.adFees), vorher: eur(vorwoche.adFees), mehrIstGut: false, hinweis: "Satz zum Verkaufszeitpunkt auf den Umsatz der Bestellungen (nicht die eBay-Abrechnung)" },
    { label: "ROAS", wert: woche.roas !== null ? zahl(woche.roas) : "–", delta: dp(woche.roas, vorwoche.roas), vorher: vorwoche.roas !== null ? zahl(vorwoche.roas) : "–", mehrIstGut: true, hinweis: "Umsatz ÷ Anzeigenkosten der Bestellungen" },
  ];
  return (
    <section className="hx-woche" aria-label="Letzte 7 Tage gegen die Vorwoche">
      {kacheln.map((k) => {
        const richtung = k.delta === null ? "gleich" : Math.abs(k.delta) < 0.5 ? "gleich" : k.delta > 0 ? "hoch" : "runter";
        const ton = richtung === "gleich" ? "neutral" : (richtung === "hoch") === k.mehrIstGut ? "gut" : "schlecht";
        return (
          <div key={k.label} className="hx-woche-k" title={k.hinweis}>
            <span className="hx-woche-l">{k.label} · 7 Tage</span>
            <b className="hx-woche-w">{k.wert}</b>
            <span className={`hx-woche-d ${ton}`}>
              {k.delta === null ? "kein Vergleich" : richtung === "gleich" ? "▬ unverändert" : `${richtung === "hoch" ? "▲ +" : "▼ −"}${Math.abs(k.delta).toFixed(0)} %`}
              <i> Vorwoche {k.vorher}</i>
            </span>
          </div>
        );
      })}
    </section>
  );
}
