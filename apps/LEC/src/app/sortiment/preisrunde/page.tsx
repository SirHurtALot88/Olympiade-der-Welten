import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { SortierListe, type ListeSpalte, type ListeZeile } from "@/components/sortiment/SortierListe";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { loadSortimentCached } from "@/lib/dashboard/sortimentCache";
import { buildPreisrunde } from "@/lib/dashboard/preisrunde";
import { pickSmallPriceGroups, SMALL_PRICE_TEST } from "@/lib/pricing/smallPriceTest";

export const dynamic = "force-dynamic";

const SPALTEN: ListeSpalte[] = [
  { key: "artikel", label: "Artikel" },
  { key: "billbee", label: "Billbee-ID" },
  { key: "ebay", label: "eBay-Nr." },
  { key: "alt", label: "Alt (€)", num: true },
  { key: "neu", label: "Neu (€)", num: true },
  { key: "schritt", label: "Schritt" },
  { key: "bestand", label: "Bestand", num: true, csv: false },
  { key: "grund", label: "Grund", csv: false },
];

const TEST_SPALTEN: ListeSpalte[] = [
  { key: "artikel", label: "Artikel" },
  { key: "billbee", label: "Billbee-ID" },
  { key: "ebay", label: "eBay-Nr." },
  { key: "gruppe", label: "Gruppe" },
  { key: "neu", label: "Preis (€)", num: true },
];

const de2 = (v: number) => v.toFixed(2).replace(".", ",");

export default async function Page() {
  const { rows } = await loadSortimentCached(prisma);
  const ids = await prisma.article.findMany({ select: { id: true, billbeeId: true } });
  const billbee = new Map(ids.map((a) => [a.id, a.billbeeId]));
  const runde = buildPreisrunde(rows, billbee);
  const zeilen: ListeZeile[] = runde.map((z) => ({
    id: z.articleId,
    cells: { artikel: z.name, billbee: z.billbeeId ?? "", ebay: z.ebayItemId ?? "", alt: z.alt, neu: z.neu, schritt: z.action === "+1" ? "+1 €" : "−1 €", bestand: z.stock, grund: z.reason },
    text: { bestand: String(z.stock) },
  }));
  const hoch = runde.filter((z) => z.action === "+1").length;

  // Kleinpreis-Test: nur die Gruppenauswahl; ob der Test läuft, entscheidet Chris.
  const byId = new Map(rows.map((r) => [r.articleId, r]));
  const groups = pickSmallPriceGroups(rows.map((r) => ({ articleId: r.articleId, active: r.active, hidden: !!r.hidden, stock: r.stock, price: r.listingVk ?? 0, units365: r.windows["365"]?.qty ?? 0 })));
  const testZeilen: ListeZeile[] = [
    ...groups.test.map((id) => ({ id, g: `Test (${de2(SMALL_PRICE_TEST.testPrice)} €)`, p: SMALL_PRICE_TEST.testPrice })),
    ...groups.control.map((id) => ({ id, g: "Vergleich (bleibt 4,99 €)", p: 4.99 })),
  ].map(({ id, g, p }) => ({ id, cells: { artikel: byId.get(id)?.nameRaw ?? id, billbee: billbee.get(id) ?? "", ebay: byId.get(id)?.ebayItemId ?? "", gruppe: g, neu: p } }));

  return (
    <AppShell title="Preisrunde" subtitle="Preise in 1-€-Schritten: je Artikel genau ein Schritt, Billbee bleibt der Ort der Änderung">
      <div className="bst tax">
        <nav className="tax-nav">
          <Link className="bst-btn" href="/sortiment">‹ Sortiment</Link>
          <Link className="bst-btn" href="/sortiment/abverkauf">Abverkauf Ladenhüter</Link>
        </nav>
        <section className="bst-card">
          <h3>{runde.length.toLocaleString("de-DE")} Preisschritte ({hoch} hoch, {runde.length - hoch} runter)</h3>
          <p className="bst-sub">Der Schritt richtet sich nach dem empfohlenen Preis (dynamischer VK, sonst Mitte der Zielspanne, nach Umsatzsteuer). Ab 1 € Abstand ein Schritt, bei Rennern schon ab 0,50 € nach oben. Ladenhüter werden nicht angehoben (eBay: 30 Tage nach einer Preisänderung keine Rabattaktion). Nie unter 4,99 €.</p>
          <SortierListe spalten={SPALTEN} zeilen={zeilen} csvName="preisrunde.csv" leer="Kein Artikel braucht gerade einen Preisschritt." />
        </section>
        <section className="bst-card">
          <h3>Kleinpreis-Test: 4,99 € gegen 5,99 €</h3>
          <p className="bst-sub">
            {groups.test.length} Karten gehen per Los auf {de2(SMALL_PRICE_TEST.testPrice)} €, {groups.control.length} gleich viele bleiben bei 4,99 € (aus {groups.eligible} infrage kommenden, Saatwert {SMALL_PRICE_TEST.seed}, bei jedem Aufruf dieselben Gruppen).
            Nach etwa {SMALL_PRICE_TEST.weeks} Wochen den Deckungsbeitrag je Tag beider Gruppen vergleichen. Das ist nur die Auswahl; ob der Test läuft, entscheidest du.
            Anlegen, „umgestellt am …“ eintragen und auswerten: <Link href="/tests">Seite „Tests“</Link>.
          </p>
          <SortierListe spalten={TEST_SPALTEN} zeilen={testZeilen} csvName="kleinpreis-test.csv" leer="Zu wenige Karten zu 4,99 € mit Verkäufen für einen Test." />
        </section>
      </div>
    </AppShell>
  );
}
