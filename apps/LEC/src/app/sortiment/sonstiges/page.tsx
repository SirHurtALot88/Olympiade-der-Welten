import { AppShell } from "@/components/shell/AppShell";
import { SonstigesSatz } from "@/components/sortiment/SonstigesSatz";
import { SonstigesPreis } from "@/components/sortiment/SonstigesPreis";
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
  { key: "artikel", label: "Angebot" },
  { key: "itemId", label: "eBay-Nr." },
  { key: "bestand", label: "Stück", num: true },
  { key: "preis", label: "Preis (€)", num: true },
  { key: "verkauft", label: "Verkauft (Wochen)", num: true },
  { key: "tage", label: "Tage ohne Verkauf", num: true },
  { key: "seit", label: "gezählt seit" },
  { key: "satz", label: "Anzeigensatz (%)", num: true },
  { key: "impr", label: "Impressionen", num: true },
  { key: "klicks", label: "Klicks", num: true },
  { key: "umsatz", label: "Anzeigenumsatz (€)", num: true },
  { key: "gebuehr", label: "Anzeigengebühr (€)", num: true },
  { key: "vorschlag", label: "Preisvorschlag (€)", num: true },
  { key: "preisGrund", label: "Begründung Preis" },
  { key: "satzVorschlag", label: "Satzvorschlag (%)", num: true },
  { key: "satzGrund", label: "Begründung Satz" },
];

const kurz = (w: string) => `${w.slice(8, 10)}.${w.slice(5, 7)}.`;

export default async function Page() {
  const live = await ladeLiveSaetze();
  const zeilen = await ladeSonstiges(prisma, new Date(), live);
  const senken = zeilen.filter((z) => z.preisAktion === "senken").length;
  const untergrenze = zeilen.filter((z) => z.preisAktion === "untergrenze").length;
  const anheben = zeilen.filter((z) => z.satzAktion === "anheben").length;
  const liste: ListeZeile[] = zeilen.map((z) => ({
    id: z.itemId,
    cells: {
      artikel: z.name,
      itemId: z.itemId,
      bestand: z.bestand,
      preis: z.preis,
      verkauft: z.verkauft,
      tage: z.tageOhneVerkauf,
      seit: z.bezug === "Verkauf" ? `letztem Verkauf (${datum(z.letzterVerkauf)})` : z.bezug === "Einstellen" ? `Einstellen (${datum(z.eingestelltAm)})` : "",
      satz: z.satz,
      impr: z.summe.impressions,
      klicks: z.summe.clicks,
      umsatz: z.summe.umsatz,
      gebuehr: z.summe.gebuehr,
      vorschlag: z.neuerPreis,
      preisGrund: z.preisGrund,
      satzVorschlag: z.neuerSatz,
      satzGrund: z.satzGrund,
    },
    text: {
      bestand: n(z.bestand),
      preis: z.preis === null ? "–" : de2(z.preis),
      verkauft: n(z.verkauft),
      tage: z.tageOhneVerkauf === null ? "–" : n(z.tageOhneVerkauf),
      satz: z.satz === null ? "–" : `${z.satz.toLocaleString("de-DE")}${z.satzQuelle === "eBay" ? " (eBay)" : ""}`,
      impr: n(z.summe.impressions),
      klicks: n(z.summe.clicks),
      vorschlag: z.neuerPreis === null ? "–" : de2(z.neuerPreis),
      satzVorschlag: z.neuerSatz === null ? "–" : z.neuerSatz.toLocaleString("de-DE"),
    },
  }));
  // Wochenverlauf aller sonstigen Artikel zusammen.
  const proWoche = new Map<string, { impr: number; klicks: number; adSold: number; orgSold: number; umsatz: number; gebuehr: number; angebote: number }>();
  for (const z of zeilen)
    for (const w of z.wochen) {
      const e = proWoche.get(w.weekStart) ?? proWoche.set(w.weekStart, { impr: 0, klicks: 0, adSold: 0, orgSold: 0, umsatz: 0, gebuehr: 0, angebote: 0 }).get(w.weekStart)!;
      e.impr += w.impressions;
      e.klicks += w.clicks;
      e.adSold += w.adSold;
      e.orgSold += w.organicSold;
      e.umsatz += w.revenue;
      e.gebuehr += w.fees;
      e.angebote++;
    }
  const wochen = [...proWoche.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 12);
  return (
    <AppShell title="Sonstige Artikel" subtitle="Privatverkäufe: aktive eBay-Angebote außerhalb von Sammelkarten, mit Anzeigen-Auswertung, Preisvorschlag und eigener Satzsteuerung">
      <div className="bst tax bst-breit">
        <section className="bst-card">
          <h3>{n(zeilen.length)} aktive Angebote außerhalb von Sammelkarten</h3>
          <p className="bst-sub">
            Maßgeblich ist eBay: nur Angebote, die eBay als aktiv meldet, egal ob es dazu einen Artikel in Billbee gibt. Das sind Privatverkäufe ohne Rechnung; sie zählen nicht zum Gewerbe-Umsatz und nicht in die Steuerzahlen.
            Erkannt wird am Titel (kein Yu-Gi-Oh, Pokémon oder anderes Kartenspiel), weil der eBay-Abruf die Kategorie nicht liefert.
          </p>
          <p className="bst-sub">
            Preisschritt vorgeschlagen: <b>{n(senken)}</b> · an der Untergrenze (Entscheidung nötig): <b>{n(untergrenze)}</b> · Anzeigensatz anheben: <b>{n(anheben)}</b>
          </p>
          <p className="bst-sub">
            Der Vorschlag richtet sich nach den Tagen ohne Verkauf (seit der letzten Woche mit Verkauf, sonst seit dem Einstellen): ab {SONSTIGES.startTage} Tagen ein 1-€-Schritt nach unten (x,99), danach frühestens alle {SONSTIGES.abstandTage} Tage wieder,
            bei bekanntem EK nie unter EK plus Gebühren. Beim Anzeigensatz gibt es ab {SONSTIGES.satzAbTage} Tagen ohne Verkauf einen Punkt mehr (höchstens {SONSTIGES.satzMax} %). Den Preis kannst du in der Tabelle „Anzeigensatz und Preis setzen“ je Angebot direkt bei eBay ändern (Endung ,99). Die Anzeigen-Automatik für Karten rührt diese Angebote nicht an,
            sie bleiben in der LEC-Kampagne und ihren Satz setzt du hier.
          </p>
          {live === null && <div className="bst-note">Der Anzeigensatz direkt aus eBay war gerade nicht abrufbar; gezeigt wird nur, was LEC selbst gesetzt hat.</div>}
        </section>
        <section className="bst-card">
          <h3>Angebote</h3>
          <SortierListe spalten={SPALTEN} zeilen={liste} csvName="sonstige-artikel.csv" leer="Keine aktiven Angebote außerhalb von Sammelkarten gefunden." />
        </section>
        <section className="bst-card">
          <h3>Anzeigensatz und Preis setzen</h3>
          <p className="bst-sub">Setzt nur dieses eine Angebot bei eBay (2 bis 20 %). Die Felder sind mit dem Vorschlag oder dem aktuellen Wert vorbelegt. Der Preis ändert bei eBay nur den Preis, nicht Bestand oder Titel.</p>
          <div className="tax-scroll">
            <table className="tax-table">
              <thead>
                <tr><th>Angebot</th><th className="num">Satz jetzt</th><th>Neuer Satz</th><th className="num">Preis jetzt</th><th>Neuer Preis</th></tr>
              </thead>
              <tbody>
                {zeilen.map((z) => (
                  <tr key={z.itemId}>
                    <td>{z.name}</td>
                    <td className="num">{z.satz === null ? "–" : `${z.satz.toLocaleString("de-DE")} %`}</td>
                    <td><SonstigesSatz itemId={z.itemId} aktuell={z.satz} vorschlag={z.neuerSatz} /></td>
                    <td className="num">{z.preis === null ? "–" : `${de2(z.preis)} €`}</td>
                    <td><SonstigesPreis itemId={z.itemId} aktuell={z.preis} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="bst-card">
          <h3>Verlauf je Woche (alle sonstigen Angebote zusammen)</h3>
          {wochen.length === 0 ? (
            <p className="bst-sub">Das Wochen-Tracking der Anzeigen hat für diese Angebote noch keine Zahlen.</p>
          ) : (
            <div className="tax-scroll">
              <table className="tax-table">
                <thead>
                  <tr><th>Woche ab</th><th className="num">Angebote mit Aktivität</th><th className="num">Impressionen</th><th className="num">Klicks</th><th className="num">Verkauft mit Anzeige</th><th className="num">Verkauft organisch</th><th className="num">Anzeigenumsatz (€)</th><th className="num">Anzeigengebühr (€)</th></tr>
                </thead>
                <tbody>
                  {wochen.map(([w, e]) => (
                    <tr key={w}>
                      <td>{kurz(w)}</td>
                      <td className="num">{n(e.angebote)}</td>
                      <td className="num">{n(e.impr)}</td>
                      <td className="num">{n(e.klicks)}</td>
                      <td className="num">{n(e.adSold)}</td>
                      <td className="num">{n(e.orgSold)}</td>
                      <td className="num">{de2(e.umsatz)}</td>
                      <td className="num">{de2(e.gebuehr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
