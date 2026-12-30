import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { SortierListe, type ListeSpalte, type ListeZeile } from "@/components/sortiment/SortierListe";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { SpielLinks } from "@/components/shell/SpielLinks";
import { parseSpielParam, SPIEL_NAMEN } from "@/lib/parsing/cardFilter";
import { BeendenKnopf } from "./BeendenKnopf";
import { DruckLink } from "./DruckLink";
import { KARTENART_FARBE, kartenartOf, ordnerOf } from "@/lib/market/kartenart";
import { ladeLadenhueterTage } from "@/lib/dashboard/ladenhueterTageLoad";
import { berechneLadenhueter, LADENHUETER_TAGE, abschnittVon, sortiereFuerOrdner, waehleAus, zaehle, type LadenhueterGruppe } from "@/lib/dashboard/ladenhueterTage";

export const dynamic = "force-dynamic";

const n = (v: number) => v.toLocaleString("de-DE");
const de2 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const GRUPPEN: { key: LadenhueterGruppe | "alle"; label: string; hinweis: string }[] = [
  { key: "alle", label: "Alle", hinweis: "" },
  { key: "mindest", label: "Mindest-VK (unter 5 €)", hinweis: "Einstieg am Boden: kaum tiefer möglich. Kandidaten für Aktion oder 3er-Sets." },
  { key: "teurer", label: "Teurer (ab 5 €)", hinweis: "Hier ist noch Luft: Kandidaten für eine Preissenkung." },
  { key: "ohnePreis", label: "Ohne Preis", hinweis: "Kein eBay-Preis und kein Billbee-VK bekannt." },
];

const SPALTEN: ListeSpalte[] = [
  { key: "ordner", label: "Ordner" },
  { key: "seltenheit", label: "Seltenheit" },
  { key: "kartenart", label: "Kartenart (Farbe)" },
  { key: "artikel", label: "Artikel" },
  { key: "itemId", label: "eBay-Nr." },
  { key: "bestand", label: "Bestand", num: true },
  { key: "preis", label: "Preis (€)", num: true },
  { key: "tage", label: "Tage nicht verkauft", num: true },
  { key: "seit", label: "gezählt seit" },
  { key: "markiert", label: "Markierung" },
  { key: "gruppe", label: "Gruppe" },
  { key: "status", label: "Status" },
];

const BEZUG = { verkauf: "letztem Verkauf", einstellen: "Einstellen", einstellenGeschaetzt: "Einstellen (geschätzt)" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ tage?: string; gruppe?: string; markiert?: string; spiel?: string }> }) {
  const sp = await searchParams;
  const tage = Number(sp.tage) > 0 ? Math.min(3650, Math.floor(Number(sp.tage))) : 365;
  const gruppe = GRUPPEN.find((g) => g.key === sp.gruppe)?.key ?? "alle";
  // Standard: nur Artikel, die mehr als X Tage nicht verkauft sind UND von Chris zum Auslisten markiert wurden (Chris, 15.12.). "markiert=0" zeigt alle Ladenhüter.
  const nurMarkiert = sp.markiert !== "0";
  const spiel = parseSpielParam(sp.spiel);
  const erg = await ladeLadenhueterTage(prisma, new Date(), spiel);
  const treffer = sortiereFuerOrdner(waehleAus(erg.zeilen, tage, gruppe, nurMarkiert));
  const zuBeenden = waehleAus(erg.zeilen, tage, "alle", true).filter((r) => !r.beendet && r.ebayItemId).length;
  const markiertGesamt = erg.zeilen.filter((r) => r.tage > tage && r.markiert).length;
  const zeilen: ListeZeile[] = treffer.map((r) => ({
    id: r.id,
    cells: {
      ordner: abschnittVon(r),
      seltenheit: r.seltenheit ?? "",
      kartenart: r.kartenart ? `${r.kartenart}${KARTENART_FARBE[r.kartenart as keyof typeof KARTENART_FARBE] ? ` (${KARTENART_FARBE[r.kartenart as keyof typeof KARTENART_FARBE]})` : ""}` : "",
      artikel: r.name,
      itemId: r.ebayItemId ?? "",
      bestand: r.stock,
      preis: r.preis,
      tage: r.tage,
      seit: BEZUG[r.bezug],
      gruppe: GRUPPEN.find((g) => g.key === r.gruppe)!.label,
      markiert: r.markiert ? "zum Auslisten markiert" : "",
      status: [r.hidden ? "ausgeblendet" : "", r.beendet ? "bei eBay beendet" : ""].filter(Boolean).join(", "),
    },
    text: { preis: r.preis === null ? "–" : de2(r.preis) },
  }));
  const proOrdner = new Map<string, { mindest: number; teurer: number; gesamt: number }>();
  for (const r of treffer) {
    const k = abschnittVon(r);
    const e = proOrdner.get(k) ?? proOrdner.set(k, { mindest: 0, teurer: 0, gesamt: 0 }).get(k)!;
    e.gesamt++;
    if (r.gruppe === "mindest") e.mindest++;
    if (r.gruppe === "teurer") e.teurer++;
  }
  const href = (t: number, g: string, m = nurMarkiert) => `/sortiment/ladenhueter?tage=${t}&gruppe=${g}${m ? "" : "&markiert=0"}${spiel ? `&spiel=${spiel}` : ""}`;
  return (
    <AppShell title={spiel ? `Ladenhüter nach Tagen: ${SPIEL_NAMEN[spiel]}` : "Ladenhüter nach Tagen"} topbarRight={<SpielLinks pfad="/sortiment/ladenhueter" spiel={spiel} basis={{ tage: String(tage), gruppe, ...(nurMarkiert ? {} : { markiert: "0" }) }} />} subtitle="Artikel mit Bestand, die sich seit mehr als X Tagen nicht verkauft haben, getrennt nach Mindest-VK und teureren">
      <div className="bst tax bst-breit">
        <section className="bst-card">
          <h3>Anzahl je Grenze</h3>
          <p>
            <DruckLink href="/sortiment/ladenhueter/druck?tage=365&gruppe=alle">Drucken: Ladenhüter auslisten (PDF, über 365 Tage, markiert)</DruckLink>{" "}
            <Link className="bst-btn" href="/sortiment/ladenhueter?tage=365&gruppe=alle">
              Dieselbe Auswahl als Liste mit CSV
            </Link>
          </p>
          <p className="bst-sub">
            Gezählt ab dem letzten Verkauf, bei nie verkauften Artikeln ab dem Einstellen (exakt aus dem Kampagnenbericht, sonst aus der eBay-Artikelnummer geschätzt). Nur AKTIVE Artikel
            mit Bestand zählen (bei eBay beendete nicht). Mit dem Filter „zum Auslisten markiert“ erscheinen auch schon beendete Artikel mit Bestand, damit sie aus den Ordnern geholt werden (Ramonas Liste). {n(erg.ohneDatum)} Artikel ohne Verkauf und ohne Datum fehlen.
          </p>
          <div className="tax-scroll">
            <table className="tax-table">
              <thead>
                <tr>
                  <th>länger nicht verkauft als</th>
                  {GRUPPEN.map((g) => (
                    <th key={g.key} className="num" title={g.hinweis}>
                      {g.label}
                    </th>
                  ))}
                  <th className="num" title="Mehr als X Tage nicht verkauft UND von dir zum Auslisten markiert (aktive Angebote)">Davon zum Auslisten markiert</th>
                </tr>
              </thead>
              <tbody>
                {LADENHUETER_TAGE.map((t) => {
                  const c = zaehle(erg.zeilen, t);
                  return (
                    <tr key={t}>
                      <td>
                        <Link href={href(t, "alle", false)}>{t} Tage</Link>
                      </td>
                      {GRUPPEN.map((g) => (
                        <td key={g.key} className="num">
                          <Link href={href(t, g.key, false)}>{n(c[g.key])}</Link>
                        </td>
                      ))}
                      <td className="num">
                        <b>
                          <Link href={href(t, "alle", true)}>{n(c.markiert)}</Link>
                        </b>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="bst-card">
          <h3>
            Mehr als {n(tage)} Tage nicht verkauft{nurMarkiert ? " UND zum Auslisten markiert" : ""}: {n(treffer.length)} Artikel
          </h3>
          <p className="bst-sub">
            Mindest-VK: <b>{n(treffer.filter((r) => r.gruppe === "mindest").length)}</b> (Aktion oder 3er-Sets) · Teurer: <b>{n(treffer.filter((r) => r.gruppe === "teurer").length)}</b> (Preis senken) · Ohne Preis: <b>{n(treffer.filter((r) => r.gruppe === "ohnePreis").length)}</b>
          </p>
          <div className="bst-sub" style={{ margin: "6px 0" }}>
            Grenze:{" "}
            {[...new Set<number>([...LADENHUETER_TAGE, tage])].map((t) => (
              <span key={t} style={{ marginRight: 10 }}>
                {t === tage ? <b>{t} Tage</b> : <Link href={href(t, gruppe)}>{t} Tage</Link>}
              </span>
            ))}
            {" | Markierung: "}
            {nurMarkiert ? <Link href={href(tage, gruppe, false)}>alle</Link> : <b>alle</b>} / {nurMarkiert ? <b>nur zum Auslisten markiert ({n(markiertGesamt)})</b> : <Link href={href(tage, gruppe, true)}>nur zum Auslisten markiert ({n(markiertGesamt)})</Link>}
            {" | Gruppe: "}
            {GRUPPEN.map((g) => (
              <span key={g.key} style={{ marginRight: 10 }} title={g.hinweis}>
                {g.key === gruppe ? <b>{g.label}</b> : <Link href={href(tage, g.key)}>{g.label}</Link>}
              </span>
            ))}
          </div>
          <div className="tax-scroll" style={{ marginBottom: 10 }}>
            <table className="tax-table">
              <thead>
                <tr>
                  <th>Ordner (für Ramona: pro Ordner eine Liste)</th>
                  <th className="num">Mindest-VK</th>
                  <th className="num">Teurer</th>
                  <th className="num">Gesamt</th>
                </tr>
              </thead>
              <tbody>
                {[...proOrdner.entries()].sort(([a], [b]) => a.localeCompare(b, "de")).map(([k, e]) => (
                  <tr key={k}>
                    <td>{k}</td>
                    <td className="num">{n(e.mindest)}</td>
                    <td className="num">{n(e.teurer)}</td>
                    <td className="num">{n(e.gesamt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DruckLink href={`/sortiment/ladenhueter/druck?tage=${tage}&gruppe=${gruppe}${nurMarkiert ? "" : "&markiert=0"}`}>Drucken (diese Auswahl)</DruckLink>
          {nurMarkiert && <BeendenKnopf tage={tage} anzahl={zuBeenden} />}
          {nurMarkiert && <div className="bst-note" style={{ marginTop: 8 }}>Wichtig: Alle Artikel dieser Liste bitte bei eBay beenden (Spalte eBay-Nr.). Beendete bleiben in der Liste, bis sie aus den Ordnern geholt sind.</div>}
          <SortierListe spalten={SPALTEN} zeilen={zeilen} csvName={`ladenhueter-${tage}-tage.csv`} leer="Keine Artikel in dieser Auswahl." />
        </section>
      </div>
    </AppShell>
  );
}
