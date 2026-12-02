import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { OrdersSyncButton } from "@/components/orders/OrdersSyncButton";
import { Stars } from "@/components/orders/Stars";
import "@/components/orders/bestellungen.css";
import { prisma } from "@/lib/db/client";
import { dayLabel, groupByDay } from "@/lib/orders/days";
import { eur, loadOrderList, pct, singleItemLabel } from "@/lib/orders/view";

export const dynamic = "force-dynamic";

const timeFmt = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

export default async function Page() {
  const { orders, ctx } = await loadOrderList(prisma);
  const promo = ctx.promo;
  const days = groupByDay(orders);
  const now = new Date();
  const truncated = orders.length >= 120;
  return (
    <AppShell title="Bestellungen" subtitle="Gewinn und Sterne je Bestellung" topbarRight={<OrdersSyncButton />}>
      <div className="bst">
        {orders.length === 0 ? (
          <p className="bst-empty">Noch keine Bestellungen gespeichert. Der nächste Billbee-Abruf legt sie an („Jetzt prüfen“ oder in den Einstellungen).</p>
        ) : (
          <div className="bst-days">
            {days.map((d, i) => (
              <section key={d.key} className="bst-day" aria-label={dayLabel(d.key, now)}>
                <header className={`bst-dayhead${i === 0 ? " first" : ""}`}>
                  <div className="bst-dayname">
                    {dayLabel(d.key, now)}
                    <span className="bst-daycount">{d.count} {d.count === 1 ? "Bestellung" : "Bestellungen"}</span>
                  </div>
                  <div className="bst-daysum">
                    <div>
                      <span>Umsatz</span>
                      <b>{eur(d.revenue)}</b>
                    </div>
                    <div>
                      <span>Gewinn</span>
                      <b className={d.profit !== null && d.profit < 0 ? "neg" : undefined}>{d.profit !== null ? `${d.estimated ? "ca. " : ""}${eur(d.profit)}` : "offen"}</b>
                    </div>
                    <div>
                      <span>Marge</span>
                      <b>{d.margin !== null ? `${d.estimated ? "ca. " : ""}${pct(d.margin)}` : "–"}</b>
                    </div>
                  </div>
                  {truncated && i === days.length - 1 && <div className="bst-dayopen">Ältere Bestellungen dieses Tages sind nicht geladen, die Summen sind hier unvollständig.</div>}
                  {d.open > 0 && <div className="bst-dayopen">{d.open} Bestellung{d.open === 1 ? "" : "en"} ohne Gewinn (EK fehlt), nicht in Gewinn und Marge.</div>}
                </header>
                <div className="bst-list">
                  {d.orders.map((o) => (
                    <Link key={o.id} href={`/bestellungen/${o.id}`} className="bst-item">
                      <span className="t">{timeFmt.format(new Date(o.placedAt))} Uhr</span>
                      <span className="r">
                        <Stars count={o.rating.stars} />
                        {o.rating.loss && <span className="bst-pill crit">Verlust</span>}
                        {o.rating.foreign && <span className="bst-pill mkt">Ausland</span>}
                        {!o.rating.complete && <span className="bst-pill mkt">unvollständig</span>}
                        {o.rating.complete && o.rating.ekEstimated && <span className="bst-pill mkt" title="EK nach Marktwert geschätzt">geschätzt</span>}
                      </span>
                      <span className="bst-thumbs" aria-hidden="true">
                        {o.items.slice(0, 5).map((it, n) =>
                          it.hasImage && it.articleId ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={n} className="bst-thumb" src={`/api/article-image/${encodeURIComponent(it.articleId)}`} alt="" loading="lazy" />
                          ) : (
                            <span key={n} className="bst-thumb" />
                          )
                        )}
                        {o.items.length > 5 && <span className="bst-more">+{o.items.length - 5}</span>}
                      </span>
                      {singleItemLabel(o.items) && <span className="bst-name">{singleItemLabel(o.items)}</span>}
                      <span className="bst-sub">
                        {o.rating.units} Artikel · {eur(o.rating.revenue)}
                      </span>
                      <span className="r bst-sub bst-num">{o.rating.profit !== null ? `${o.rating.ekEstimated ? "ca. " : ""}Gewinn ${eur(o.rating.profit)}` : "Gewinn offen"}</span>
                      <span className={`bst-todo ${o.todo.kind}`}>{o.todo.text}</span>
                    </Link>
                  ))}
                </div>
              </section>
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
