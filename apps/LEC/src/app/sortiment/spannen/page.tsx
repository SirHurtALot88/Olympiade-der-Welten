import { AppShell } from "@/components/shell/AppShell";
import { SortierListe, type ListeSpalte, type ListeZeile } from "@/components/sortiment/SortierListe";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { MARKET_SOURCE } from "@/lib/market/sync";
import { rarityFromTitle } from "@/lib/market/rarity";

export const dynamic = "force-dynamic";

const n = (v: number) => v.toLocaleString("de-DE");
const de2 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const GRUND: Record<string, string> = {
  nicht_in_zuordnung: "Seltenheit nicht zuzuordnen (Set fehlt in der Tabelle)",
  keine_seltenheit_im_titel: "Keine Seltenheit im Titel",
  preise_weichen_ab: "Kandidaten mit abweichenden Preisen",
  rang_mehrdeutig: "Gleiche Seltenheitsstufe (z. B. Starlight / Grand Master)",
};

const SPALTEN: ListeSpalte[] = [
  { key: "set", label: "Set" },
  { key: "code", label: "Set-Code" },
  { key: "artikel", label: "Artikel" },
  { key: "seltenheit", label: "Seltenheit im Titel" },
  { key: "grund", label: "Grund" },
  { key: "varianten", label: "Varianten", num: true },
  { key: "von", label: "Spanne von (€)", num: true },
  { key: "bis", label: "Spanne bis (€)", num: true },
  { key: "bestand", label: "Bestand", num: true },
];

/** Zählt aktive Kartenartikel, deren Marktwert nach dem Marktabgleich noch eine Spanne statt eines Einzelwerts ist (nur lesen). */
export default async function Page() {
  const [rows, eindeutig, ohne] = await Promise.all([
    prisma.marketPrice.findMany({
      where: { source: MARKET_SOURCE, matchQuality: "mehrdeutig", article: { isCard: true, stock: { gt: 0 }, ebayEndedAt: null, hidden: false } },
      select: { raw: true, variants: true, priceMin: true, priceMax: true, article: { select: { id: true, nameRaw: true, setCode: true, stock: true } } },
    }),
    prisma.marketPrice.count({ where: { source: MARKET_SOURCE, matchQuality: "eindeutig", article: { isCard: true, stock: { gt: 0 }, ebayEndedAt: null, hidden: false } } }),
    prisma.article.count({ where: { isCard: true, stock: { gt: 0 }, ebayEndedAt: null, hidden: false, marketPrices: { none: { source: MARKET_SOURCE } } } }),
  ]);
  const zeilen: ListeZeile[] = [];
  const proSet = new Map<string, { gesamt: number; gruende: Record<string, number> }>();
  const proGrund: Record<string, number> = {};
  for (const r of rows) {
    let why = "unbekannt";
    try {
      why = (JSON.parse(r.raw ?? "{}") as { why?: string }).why ?? why;
    } catch {}
    const set = (r.article.setCode ?? "ohne Code").split("-")[0];
    const e = proSet.get(set) ?? proSet.set(set, { gesamt: 0, gruende: {} }).get(set)!;
    e.gesamt++;
    e.gruende[why] = (e.gruende[why] ?? 0) + 1;
    proGrund[why] = (proGrund[why] ?? 0) + 1;
    zeilen.push({
      id: r.article.id,
      cells: {
        set,
        code: r.article.setCode ?? "",
        artikel: r.article.nameRaw,
        seltenheit: rarityFromTitle(r.article.nameRaw) ?? "",
        grund: GRUND[why] ?? why,
        varianten: r.variants ?? 0,
        von: r.priceMin ?? null,
        bis: r.priceMax ?? null,
        bestand: r.article.stock,
      },
      text: { von: r.priceMin === null ? "–" : de2(r.priceMin), bis: r.priceMax === null ? "–" : de2(r.priceMax) },
    });
  }
  const sets = [...proSet.entries()].sort((a, b) => b[1].gesamt - a[1].gesamt);
  return (
    <AppShell title="Marktwert-Spannen" subtitle="Aktive Artikel, deren Marktwert noch eine Spanne statt eines Einzelwerts ist">
      <div className="bst tax bst-breit">
        <section className="bst-card">
          <h3>
            {n(rows.length)} Artikel mit Spanne · {n(eindeutig)} mit Einzelwert · {n(ohne)} ohne Marktwert
          </h3>
          <p className="bst-sub">Stand des letzten Marktabgleichs (stündlich). Aktiv heißt: Karte mit Bestand, nicht ausgeblendet, bei eBay nicht beendet.</p>
          <ul className="bst-sub">
            {Object.entries(proGrund).map(([g, c]) => (
              <li key={g}>
                {GRUND[g] ?? g}: <b>{n(c)}</b>
              </li>
            ))}
          </ul>
          <div className="tax-scroll" style={{ marginBottom: 10 }}>
            <table className="tax-table">
              <thead>
                <tr>
                  <th>Set</th>
                  <th className="num">Artikel mit Spanne</th>
                  <th>Gründe</th>
                </tr>
              </thead>
              <tbody>
                {sets.map(([s, e]) => (
                  <tr key={s}>
                    <td>{s}</td>
                    <td className="num">{n(e.gesamt)}</td>
                    <td>{Object.entries(e.gruende).map(([g, c]) => `${GRUND[g] ?? g}: ${c}`).join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SortierListe spalten={SPALTEN} zeilen={zeilen} csvName="marktwert-spannen.csv" leer="Keine Artikel mit Spanne." />
        </section>
      </div>
    </AppShell>
  );
}
