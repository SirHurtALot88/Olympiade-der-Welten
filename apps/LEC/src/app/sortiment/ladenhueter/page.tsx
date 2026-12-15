import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { SortierListe, type ListeSpalte, type ListeZeile } from "@/components/sortiment/SortierListe";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { DruckKnopf } from "./DruckKnopf";
import { KARTENART_FARBE, kartenartOf, ordnerOf } from "@/lib/market/kartenart";
import { rarityFromTitle } from "@/lib/market/rarity";
import { ladeQuoteBasis } from "@/lib/dashboard/verkaufsquoteLoad";
import { berechneLadenhueter, LADENHUETER_TAGE, sortiereFuerOrdner, zaehle, type LadenhueterGruppe } from "@/lib/dashboard/ladenhueterTage";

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
  { key: "bestand", label: "Bestand", num: true },
  { key: "preis", label: "Preis (€)", num: true },
  { key: "tage", label: "Tage nicht verkauft", num: true },
  { key: "seit", label: "gezählt seit" },
  { key: "gruppe", label: "Gruppe" },
  { key: "markiert", label: "Markierung" },
  { key: "status", label: "Status" },
];

const BEZUG = { verkauf: "letztem Verkauf", einstellen: "Einstellen", einstellenGeschaetzt: "Einstellen (geschätzt)" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ tage?: string; gruppe?: string; markiert?: string }> }) {
  const sp = await searchParams;
  const tage = Number(sp.tage) > 0 ? Math.min(3650, Math.floor(Number(sp.tage))) : 365;
  const gruppe = GRUPPEN.find((g) => g.key === sp.gruppe)?.key ?? "alle";
  const nurMarkiert = sp.markiert === "1";
  const { articles, eingabe, kurve } = await ladeQuoteBasis(prisma);
  const info = new Map(articles.map((a) => [a.id, a]));
  const erg = berechneLadenhueter(
    eingabe.map((e) => {
      const a = info.get(e.id)!;
      return { ...e, name: a.nameRaw, stock: a.stock, hidden: a.hidden, ausgelistet: a.ebayEndedAt !== null || a.delistMarkedAt !== null, ordner: ordnerOf(rarityFromTitle(a.nameRaw), kartenartOf(a.cardType)), seltenheit: rarityFromTitle(a.nameRaw), kartenart: kartenartOf(a.cardType), markiert: a.delistMarkedAt !== null };
    }),
    kurve,
    new Date(),
  );
  const z = zaehle(erg.zeilen, tage);
  const treffer = sortiereFuerOrdner(erg.zeilen.filter((r) => r.tage > tage && (gruppe === "alle" || r.gruppe === gruppe) && (!nurMarkiert || r.markiert)));
  const markiertGesamt = erg.zeilen.filter((r) => r.tage > tage && r.markiert).length;
  const zeilen: ListeZeile[] = treffer.map((r) => ({
    id: r.id,
    cells: {
      ordner: r.ordner ?? "Ordner unbekannt",
      seltenheit: r.seltenheit ?? "",
      kartenart: r.kartenart ? `${r.kartenart}${KARTENART_FARBE[r.kartenart as keyof typeof KARTENART_FARBE] ? ` (${KARTENART_FARBE[r.kartenart as keyof typeof KARTENART_FARBE]})` : ""}` : "",
      artikel: r.name,
      bestand: r.stock,
      preis: r.preis,
      tage: r.tage,
      seit: BEZUG[r.bezug],
      gruppe: GRUPPEN.find((g) => g.key === r.gruppe)!.label,
      markiert: r.markiert ? "zum Auslisten markiert" : "",
      status: [r.hidden ? "ausgeblendet" : "", r.ausgelistet ? "ausgelistet" : ""].filter(Boolean).join(", "),
    },
    text: { preis: r.preis === null ? "–" : de2(r.preis) },
  }));
  const proOrdner = new Map<string, { mindest: number; teurer: number; gesamt: number }>();
  for (const r of erg.zeilen) {
    if (r.tage <= tage) continue;
    const k = r.ordner ?? "Ordner unbekannt";
    const e = proOrdner.get(k) ?? proOrdner.set(k, { mindest: 0, teurer: 0, gesamt: 0 }).get(k)!;
    e.gesamt++;
    if (r.gruppe === "mindest") e.mindest++;
    if (r.gruppe === "teurer") e.teurer++;
  }
  const href = (t: number, g: string, m = nurMarkiert) => `/sortiment/ladenhueter?tage=${t}&gruppe=${g}${m ? "&markiert=1" : ""}`;
  return (
    <AppShell title="Ladenhüter nach Tagen" subtitle="Artikel mit Bestand, die sich seit mehr als X Tagen nicht verkauft haben, getrennt nach Mindest-VK und teureren">
      <div className="bst tax">
        <section className="bst-card">
          <h3>Anzahl je Grenze</h3>
          <p className="bst-sub">
            Gezählt ab dem letzten Verkauf, bei nie verkauften Artikeln ab dem Einstellen (exakt aus dem Kampagnenbericht, sonst aus der eBay-Artikelnummer geschätzt). Nur Artikel mit
            Bestand ({n(erg.mitBestand)}); ausgeblendete und ausgelistete zählen mit und sind in der Liste gekennzeichnet. {n(erg.ohneDatum)} Artikel ohne Verkauf und ohne Datum fehlen.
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
                </tr>
              </thead>
              <tbody>
                {LADENHUETER_TAGE.map((t) => {
                  const c = zaehle(erg.zeilen, t);
                  return (
                    <tr key={t}>
                      <td>
                        <Link href={href(t, "alle")}>{t} Tage</Link>
                      </td>
                      {GRUPPEN.map((g) => (
                        <td key={g.key} className="num">
                          <Link href={href(t, g.key)}>{n(c[g.key])}</Link>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="bst-card">
          <h3>
            Mehr als {n(tage)} Tage nicht verkauft: {n(z.alle)} Artikel
          </h3>
          <p className="bst-sub">
            Mindest-VK: <b>{n(z.mindest)}</b> (Aktion oder 3er-Sets) · Teurer: <b>{n(z.teurer)}</b> (Preis senken) · Ohne Preis: <b>{n(z.ohnePreis)}</b>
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
          <DruckKnopf />
          <SortierListe spalten={SPALTEN} zeilen={zeilen} csvName={`ladenhueter-${tage}-tage.csv`} leer="Keine Artikel in dieser Auswahl." />
        </section>
      </div>
    </AppShell>
  );
}
