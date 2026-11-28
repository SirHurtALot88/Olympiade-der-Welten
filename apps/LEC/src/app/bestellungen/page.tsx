import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { OrdersSyncButton } from "@/components/orders/OrdersSyncButton";
import { Stars } from "@/components/orders/Stars";
import "@/components/orders/bestellungen.css";
import { prisma } from "@/lib/db/client";
import { eur, loadOrderList } from "@/lib/orders/view";

export const dynamic = "force-dynamic";

const dayFmt = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

export default async function Page() {
  const { orders, ctx } = await loadOrderList(prisma);
  const promo = ctx.promo;
  return (
    <AppShell title="Bestellungen" subtitle="Gewinn und Sterne je Bestellung" topbarRight={<OrdersSyncButton />}>
      <div className="bst">
        {orders.length === 0 ? (
          <p className="bst-empty">Noch keine Bestellungen gespeichert. Der nächste Billbee-Abruf legt sie an („Jetzt prüfen“ oder in den Einstellungen).</p>
        ) : (
          <div className="bst-list">
            {orders.map((o) => (
              <Link key={o.id} href={`/bestellungen/${o.id}`} className="bst-item">
                <span className="t">{dayFmt.format(new Date(o.placedAt))}</span>
                <span className="r">
                  <Stars count={o.rating.stars} />
                  {o.rating.loss && <span className="bst-pill crit">Verlust</span>}
                  {o.rating.foreign && <span className="bst-pill mkt">Ausland</span>}
                  {!o.rating.complete && <span className="bst-pill mkt">unvollständig</span>}
                  {o.rating.complete && o.rating.ekEstimated && <span className="bst-pill mkt" title="EK nach Marktwert geschätzt">geschätzt</span>}
                </span>
                <span className="bst-sub">
                  {o.rating.units} {o.rating.units === 1 ? "Artikel" : "Artikel"} · {eur(o.rating.revenue)}
                </span>
                <span className="r bst-sub bst-num">{o.rating.profit !== null ? `${o.rating.ekEstimated ? "ca. " : ""}Gewinn ${eur(o.rating.profit)}` : "Gewinn offen"}</span>
                <span className={`bst-todo ${o.todo.kind}`}>{o.todo.text}</span>
              </Link>
            ))}
          </div>
        )}
        <p className="bst-foot">
          Gewinn = Verkauf − Einkauf − eBay-Gebühr − Porto und Verpackung (Kostenmodell, geschätzt).
          {promo ? ` eBay-Gebührenaktion ${(promo.rate * 100).toFixed(1).replace(".", ",")} % + ${eur(promo.fixedPerOrder)}${promo.until ? ` bis ${promo.until}` : ""}.` : " Normale eBay-Gebühren."}
        </p>
      </div>
    </AppShell>
  );
}
