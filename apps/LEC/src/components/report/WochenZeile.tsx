import type { WochenZahlen } from "@/lib/orders/overview";

const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;
const zahl = (n: number, stellen = 1) => n.toFixed(stellen).replace(".", ",");

interface Kachel {
  label: string;
  wert: string;
  /** Veränderung gegen die Vorwoche in Prozent, null = nicht vergleichbar. */
  delta: number | null;
  vorher: string;
  /** Mehr ist besser (Nettoumsatz, Umsatz, Bestellungen) oder weniger (Kosten, nur zur Einordnung). */
  mehrIstGut: boolean;
  hinweis?: string;
  /** Kleine Nebenzahl unter dem Wert (z. B. brutto, ROAS). */
  zusatz?: string;
  /** Veränderung ohne Wertung (Anzeigenkosten: steigen sie mit dem Nettoumsatz, ist das gewollt). */
  neutral?: boolean;
  /** Die Steuergröße (Nettoumsatz) wird hervorgehoben. */
  haupt?: boolean;
}

const dp = (neu: number | null, alt: number | null): number | null => (neu === null || alt === null || alt === 0 ? null : ((neu - alt) / alt) * 100);

/**
 * Wochenzeile auf „Heute“: letzte 7 Tage gegen die 7 Tage davor (Review 18.12.2026, Nr. 6).
 * Seit der Regelbesteuerung steuert LEC auf den Nettoumsatz (Chris, 27.12.2026: „je mehr, desto besser“), nicht mehr auf den ROAS.
 */
export function WochenZeile({ woche, vorwoche }: { woche: WochenZahlen; vorwoche: WochenZahlen }) {
  const kacheln: Kachel[] = [
    { label: "Nettoumsatz", haupt: true, wert: eur(woche.nettoUmsatz), delta: dp(woche.nettoUmsatz, vorwoche.nettoUmsatz), vorher: eur(vorwoche.nettoUmsatz), mehrIstGut: true, zusatz: woche.ohneRechnung > 0 ? `${woche.ohneRechnung} ohne Rechnung fehlen` : "je mehr, desto besser", hinweis: "Steuergröße (Chris, 27.12.2026): was nach Umsatzsteuer, eBay-Gebühr, Anzeigen, Porto, Verpackung und Einkauf übrig bleibt (Summe der Bestellrechnungen)" },
    { label: "Umsatz", wert: eur(woche.revenue), delta: dp(woche.revenue, vorwoche.revenue), vorher: eur(vorwoche.revenue), mehrIstGut: true, zusatz: `ohne USt ${eur(woche.umsatzOhneUst)}`, hinweis: "Artikelumsatz brutto ohne Käuferversand; darunter ohne Umsatzsteuer (bis 31.12.2026 Kleinunternehmer: gleich)" },
    { label: "Bestellungen", wert: String(woche.orders), delta: dp(woche.orders, vorwoche.orders), vorher: String(vorwoche.orders), mehrIstGut: true },
    { label: "Anzeigenkosten", wert: eur(woche.adFees), delta: dp(woche.adFees, vorwoche.adFees), vorher: eur(vorwoche.adFees), mehrIstGut: false, neutral: true, zusatz: woche.roas !== null ? `ROAS ${zahl(woche.roas)}` : undefined, hinweis: "Satz zum Verkaufszeitpunkt auf den Umsatz der Bestellungen (nicht die eBay-Abrechnung). ROAS nur als Nebenzahl. Mehr Anzeigenkosten sind in Ordnung, solange der Nettoumsatz mitwächst." },
  ];
  return (
    <section className="hx-woche" aria-label="Letzte 7 Tage gegen die Vorwoche">
      {kacheln.map((k) => {
        const richtung = k.delta === null ? "gleich" : Math.abs(k.delta) < 0.5 ? "gleich" : k.delta > 0 ? "hoch" : "runter";
        const ton = richtung === "gleich" || k.neutral ? "neutral" : (richtung === "hoch") === k.mehrIstGut ? "gut" : "schlecht";
        return (
          <div key={k.label} className={`hx-woche-k${k.haupt ? " haupt" : ""}`} title={k.hinweis}>
            <span className="hx-woche-l">{k.label} · 7 Tage</span>
            <b className="hx-woche-w">{k.wert}</b>
            {k.zusatz && <span className="hx-woche-z">{k.zusatz}</span>}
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
