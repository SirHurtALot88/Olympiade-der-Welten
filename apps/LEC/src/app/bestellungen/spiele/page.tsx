import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { dayKey, sumOrders } from "@/lib/orders/days";
import { ORDER_WINDOW_MAX } from "@/lib/orders/filter";
import { eur, loadOrderList, type OrderView } from "@/lib/orders/view";
import { SPIELE, SPIEL_NAMEN, type Spiel } from "@/lib/parsing/cardFilter";

export const dynamic = "force-dynamic";

const MONATE = 12;

/** Monatsvergleich der Spiele (Chris, 29.12.2026): Umsatz, Bestellungen und DB II je Monat nebeneinander. Fixkosten sind nicht aufgeteilt, deshalb kein Gewinn. */
export default async function Page() {
  const now = new Date();
  const je = await Promise.all(SPIELE.map((s) => loadOrderList(prisma, ORDER_WINDOW_MAX, now, s).then((r) => [s, r.orders] as const)));
  const nachMonat = new Map<string, Record<Spiel, OrderView[]>>();
  for (const [s, orders] of je) {
    for (const o of orders) {
      const m = dayKey(o.placedAt).slice(0, 7);
      const e = nachMonat.get(m) ?? nachMonat.set(m, { yugioh: [], pokemon: [], magic: [] }).get(m)!;
      e[s].push(o);
    }
  }
  const monate = [...nachMonat.keys()].sort().reverse().slice(0, MONATE);
  return (
    <AppShell title="Spiele im Monatsvergleich" subtitle={<Link href="/bestellungen">← Bestellungen</Link>}>
      <div className="bst tax bst-breit">
        <section className="bst-card">
          <p className="bst-sub">
            Umsatz inklusive gezahltem Versand, DB II vor Fixkosten. Fixkosten (Abos, Verpackung) gelten für den ganzen Shop und sind nicht auf die Spiele aufgeteilt, deshalb steht hier kein Gewinn.
            Eine gemischte Bestellung zählt mit den Positionen jedes Spiels; die Spalte „Bestellungen“ zählt sie bei jedem Spiel mit.
          </p>
          <div className="tax-scroll">
            <table className="tax-table">
              <thead>
                <tr>
                  <th rowSpan={2}>Monat</th>
                  {SPIELE.map((s) => (
                    <th key={s} colSpan={3}>{SPIEL_NAMEN[s]}</th>
                  ))}
                </tr>
                <tr>
                  {SPIELE.flatMap((s) => [<th key={`${s}b`} className="num">Bestellungen</th>, <th key={`${s}u`} className="num">Umsatz</th>, <th key={`${s}d`} className="num">DB II</th>])}
                </tr>
              </thead>
              <tbody>
                {monate.map((m) => {
                  const e = nachMonat.get(m)!;
                  return (
                    <tr key={m}>
                      <td><Link href={`/bestellungen?monat=${m}`}>{m.slice(5, 7)}/{m.slice(0, 4)}</Link></td>
                      {SPIELE.flatMap((s) => {
                        const x = sumOrders(e[s]);
                        return [
                          <td key={`${s}b`} className="num">{x.count}</td>,
                          <td key={`${s}u`} className="num">{x.count ? eur(x.revenue) : "–"}</td>,
                          <td key={`${s}d`} className="num">{x.profit !== null ? eur(x.profit) : "–"}</td>,
                        ];
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
