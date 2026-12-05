import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { SortierListe, type ListeSpalte, type ListeZeile } from "@/components/sortiment/SortierListe";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { loadSortimentCached } from "@/lib/dashboard/sortimentCache";
import { buildAbverkauf } from "@/lib/dashboard/clearanceRows";
import { CLEARANCE_LABEL, clearanceTotals, type ClearanceAction } from "@/lib/dashboard/clearance";
import { eur } from "@/lib/orders/view";
import { loadEbayPromo } from "@/lib/orders/ebayPromo";

export const dynamic = "force-dynamic";

const SPALTEN: ListeSpalte[] = [
  { key: "artikel", label: "Artikel" },
  { key: "bestand", label: "Bestand", num: true },
  { key: "ek", label: "EK (€)", num: true },
  { key: "gebunden", label: "Gebunden (€)", num: true },
  { key: "preis", label: "Preis (€)", num: true },
  { key: "markt", label: "Marktwert (€)", num: true },
  { key: "tage", label: "Tage seit Verkauf", num: true },
  { key: "vorschlag", label: "Vorschlag" },
  { key: "grund", label: "Grund", csv: false },
];

const de2 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default async function Page() {
  const { rows } = await loadSortimentCached(prisma);
  const items = buildAbverkauf(rows, new Date());
  const tot = clearanceTotals(items);
  const geschaetzt = items.filter((x) => x.ekGeschaetzt).reduce((n, x) => n + x.bound, 0);
  const zeilen: ListeZeile[] = items.map((z) => ({
    id: z.articleId,
    cells: { artikel: z.name, bestand: z.stock, ek: z.ek, gebunden: z.bound, preis: z.price, markt: z.marketValue, tage: z.daysSinceSale, vorschlag: CLEARANCE_LABEL[z.action].label, grund: z.reason },
    text: { bestand: String(z.stock), tage: z.daysSinceSale === null ? "nie verkauft" : String(z.daysSinceSale), markt: z.marketValue === null ? "–" : de2(z.marketValue), ek: z.ekGeschaetzt ? `${de2(z.ek)} *` : de2(z.ek) },
  }));
  // Aktionssaetze und Ende kommen aus den Einstellungen (EbayPromo), nicht aus einer Konstante.
  const promo = await loadEbayPromo(prisma);
  const feeEnd = promo?.until ? promo.until.split("-").reverse().join(".") : null;
  const pct = (v: number) => (v * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 });

  return (
    <AppShell title="Abverkauf Ladenhüter" subtitle="Karten mit Bestand, die seit über einem Jahr nicht verkauft wurden oder nie verkauft und seit einem Jahr gelistet sind">
      <div className="bst tax">
        <nav className="tax-nav">
          <Link className="bst-btn" href="/sortiment">‹ Sortiment</Link>
          <Link className="bst-btn" href="/sortiment/preisrunde">Preisrunde</Link>
        </nav>
        <section className="bst-card">
          <h3>Gebundenes Geld zum Einkaufspreis: {eur(tot.bound)}</h3>
          <p className="bst-sub">{tot.cards.toLocaleString("de-DE")} Karten, {tot.pieces.toLocaleString("de-DE")} Stück. Das Geld, das frei wird, fließt in die Nachbestell-Liste der Artikel, die sich gut verkaufen. Ladenhüter: nie verkauft und seit mindestens 365 Tagen gelistet, oder letzter Verkauf vor über 365 Tagen. Ohne EK gilt der Cardmarket-Marktwert als EK (* = geschätzt{geschaetzt > 0 ? `, ${eur(geschaetzt)} davon` : ""}), wie im Kapital-Panel.</p>
          {promo && feeEnd && (
            <div className="bst-note">Gebührenaktion bei eBay bis {feeEnd} ({pct(promo.rate)} % + {de2(promo.fixedPerOrder)} € je Bestellung): jetzt abverkaufen. Rabatt über eine Aktion geben, nicht über den Preis; der Preis bleibt stehen.</div>
          )}
          <div className="bst-sub" style={{ marginTop: 8 }}>
            {(Object.keys(CLEARANCE_LABEL) as ClearanceAction[]).map((k) => (
              <span key={k} title={CLEARANCE_LABEL[k].hint} style={{ marginRight: 14 }}>
                <b>{CLEARANCE_LABEL[k].label}</b>: {items.filter((x) => x.action === k).length}
              </span>
            ))}
          </div>
          <SortierListe spalten={SPALTEN} zeilen={zeilen} csvName="abverkauf-ladenhueter.csv" leer="Keine Ladenhüter mit Bestand." />
        </section>
      </div>
    </AppShell>
  );
}
