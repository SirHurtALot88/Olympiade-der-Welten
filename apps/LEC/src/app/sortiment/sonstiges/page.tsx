import { AppShell } from "@/components/shell/AppShell";
import { SortierListe, type ListeSpalte, type ListeZeile } from "@/components/sortiment/SortierListe";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { ladeSonstiges } from "@/lib/sonstiges/load";
import { SONSTIGES } from "@/lib/sonstiges/regel";
import { ladeKampagnenStand } from "@/lib/ebay/anzeigenSetzen";
import { getAccessToken } from "@/lib/ebay/oauth";

export const dynamic = "force-dynamic";

const n = (v: number) => v.toLocaleString("de-DE");
const de2 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const datum = (d: Date | null) => (d ? d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }) : "");

/** Satz je eBay-Angebotsnummer aus den laufenden Kampagnen; bei Fehler oder fehlender Verbindung null (dann gilt nur der in LEC gespeicherte Satz). */
async function ladeLiveSaetze(): Promise<Map<string, number | null> | null> {
  try {
    const stand = await Promise.race([
      (async () => ladeKampagnenStand(await getAccessToken(prisma)))(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Zeitüberschreitung")), 20_000)),
    ]);
    const out = new Map<string, number | null>();
    for (const [id, liste] of stand.karte) out.set(id, liste.find((e) => e.satz !== null)?.satz ?? null);
    return out;
  } catch {
    return null;
  }
}

const SPALTEN: ListeSpalte[] = [
  { key: "artikel", label: "Artikel" },
  { key: "itemId", label: "eBay-Nr." },
  { key: "bestand", label: "Bestand", num: true },
  { key: "preis", label: "Preis (€)", num: true },
  { key: "ek", label: "EK (€)", num: true },
  { key: "v30", label: "Verk. 30 T", num: true },
  { key: "v90", label: "Verk. 90 T", num: true },
  { key: "v365", label: "Verk. 365 T", num: true },
  { key: "tage", label: "Tage ohne Verkauf", num: true },
  { key: "seit", label: "gezählt seit" },
  { key: "satz", label: "Anzeigensatz (%)", num: true },
  { key: "impr", label: "Impressionen", num: true },
  { key: "klicks", label: "Klicks", num: true },
  { key: "vorschlag", label: "Preisvorschlag (€)", num: true },
  { key: "preisGrund", label: "Begründung Preis" },
  { key: "satzVorschlag", label: "Satzvorschlag (%)", num: true },
  { key: "satzGrund", label: "Begründung Satz" },
];

export default async function Page() {
  const live = await ladeLiveSaetze();
  const zeilen = await ladeSonstiges(prisma, new Date(), live);
  const senken = zeilen.filter((z) => z.preisAktion === "senken").length;
  const untergrenze = zeilen.filter((z) => z.preisAktion === "untergrenze").length;
  const anheben = zeilen.filter((z) => z.satzAktion === "anheben").length;
  const liste: ListeZeile[] = zeilen.map((z) => ({
    id: z.articleId,
    cells: {
      artikel: z.name,
      itemId: z.itemId ?? "",
      bestand: z.bestand,
      preis: z.preis,
      ek: z.ek,
      v30: z.verkauft30,
      v90: z.verkauft90,
      v365: z.verkauft365,
      tage: z.tageOhneVerkauf,
      seit: z.bezug === "Verkauf" ? `letztem Verkauf (${datum(z.letzterVerkauf)})` : z.bezug === "Einstellen" ? `Einstellen (${datum(z.eingestelltAm)})` : "",
      satz: z.satz,
      impr: z.anzeigenImpressions,
      klicks: z.anzeigenKlicks,
      vorschlag: z.neuerPreis,
      preisGrund: z.preisGrund,
      satzVorschlag: z.neuerSatz,
      satzGrund: z.satzGrund,
    },
    text: {
      bestand: n(z.bestand),
      preis: z.preis === null ? "–" : de2(z.preis),
      ek: z.ek === null ? "–" : de2(z.ek),
      v30: n(z.verkauft30),
      v90: n(z.verkauft90),
      v365: n(z.verkauft365),
      tage: z.tageOhneVerkauf === null ? "–" : n(z.tageOhneVerkauf),
      satz: z.satz === null ? "–" : `${z.satz.toLocaleString("de-DE")}${z.satzQuelle === "eBay" ? " (eBay)" : ""}`,
      impr: z.anzeigenImpressions === null ? "–" : n(z.anzeigenImpressions),
      klicks: z.anzeigenKlicks === null ? "–" : n(z.anzeigenKlicks),
      vorschlag: z.neuerPreis === null ? "–" : de2(z.neuerPreis),
      satzVorschlag: z.neuerSatz === null ? "–" : z.neuerSatz.toLocaleString("de-DE"),
    },
  }));
  return (
    <AppShell title="Sonstige Artikel" subtitle="Aktive Angebote, die nicht zu Yu-Gi-Oh gehören (Charms, Münzen, Zubehör ...): Verkäufe, Anzeigen und Preisvorschlag im Blick">
      <div className="bst tax">
        <section className="bst-card">
          <h3>{n(zeilen.length)} aktive Artikel außerhalb von Yu-Gi-Oh</h3>
          <p className="bst-sub">
            Preisschritt vorgeschlagen: <b>{n(senken)}</b> · an der Untergrenze (Entscheidung nötig): <b>{n(untergrenze)}</b> · Anzeigensatz anheben: <b>{n(anheben)}</b>
          </p>
          <p className="bst-sub">
            Es gibt keinen Marktwert für diese Artikel. Der Vorschlag richtet sich nach den Tagen ohne Verkauf (seit dem letzten Verkauf, sonst seit dem Einstellen): ab {SONSTIGES.startTage} Tagen ein 1-€-Schritt nach unten (x,99), danach frühestens alle {SONSTIGES.abstandTage} Tage wieder,
            nie unter der Untergrenze (EK plus eBay-Gebühren, ohne Porto). Beim Anzeigensatz gibt es ab {SONSTIGES.satzAbTage} Tagen ohne Verkauf einen Punkt mehr (höchstens {SONSTIGES.satzMax} %), damit der Artikel überhaupt gesehen wird. LEC ändert hier nichts bei eBay: Preise setzt du selbst.
          </p>
          {live === null && <div className="bst-note">Der Anzeigensatz direkt aus eBay war gerade nicht abrufbar; gezeigt wird nur, was LEC selbst gesetzt hat.</div>}
        </section>
        <section className="bst-card">
          <SortierListe spalten={SPALTEN} zeilen={liste} csvName="sonstige-artikel.csv" leer="Keine aktiven Artikel außerhalb von Yu-Gi-Oh gefunden." />
        </section>
      </div>
    </AppShell>
  );
}
