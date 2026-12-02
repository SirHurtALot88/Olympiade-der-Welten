import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { OrdersSyncButton } from "@/components/orders/OrdersSyncButton";
import { Stars } from "@/components/orders/Stars";
import "@/components/orders/bestellungen.css";
import { prisma } from "@/lib/db/client";
import { dayLabel, groupByDay, periodSums, type OrderSums } from "@/lib/orders/days";
import { matchesFilters, ORDER_FILTER_LABEL, ORDER_FILTERS, ORDER_WINDOW_STEP, parseFilters, parseWindowDays, type OrderFilter } from "@/lib/orders/filter";
import { eur, loadOrderList, pct, singleItemLabel } from "@/lib/orders/view";

export const dynamic = "force-dynamic";

const timeFmt = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

function href(filters: OrderFilter[], tage: number): string {
  const q = new URLSearchParams();
  if (filters.length > 0) q.set("f", filters.join(","));
  if (tage > ORDER_WINDOW_STEP) q.set("tage", String(tage));
  const t = q.toString();
  return t ? `/bestellungen?${t}` : "/bestellungen";
}

function SumCard({ title, s }: { title: string; s: OrderSums }) {
  return (
    <div className="bst-card bst-sumcard">
      <h3>
        {title}
        <span className="bst-daycount"> · {s.count} {s.count === 1 ? "Bestellung" : "Bestellungen"}</span>
      </h3>
      <div className="bst-daysum">
        <div>
          <span>Umsatz</span>
          <b>{eur(s.revenue)}</b>
        </div>
        <div>
          <span>Gewinn</span>
          <b className={s.profit !== null && s.profit < 0 ? "neg" : undefined}>{s.profit !== null ? `${s.estimated ? "ca. " : ""}${eur(s.profit)}` : "offen"}</b>
        </div>
        <div>
          <span>Marge</span>
          <b>{s.margin !== null ? `${s.estimated ? "ca. " : ""}${pct(s.margin)}` : "–"}</b>
        </div>
      </div>
      {s.open > 0 && <div className="bst-dayopen">{s.open} ohne EK, nicht in Gewinn und Marge.</div>}
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const filters = parseFilters(sp.f);
  const tage = parseWindowDays(sp.tage);
  const { orders: all, ctx, older } = await loadOrderList(prisma, tage);
  const promo = ctx.promo;
  const now = new Date();
  // Die Summenleiste zaehlt immer alle Bestellungen, der Filter betrifft nur die Liste darunter.
  const sums = periodSums(all, now);
  const orders = all.filter((o) => matchesFilters(o, filters));
  const days = groupByDay(orders);
  return (
    <AppShell title="Bestellungen" subtitle="Gewinn und Sterne je Bestellung" topbarRight={<OrdersSyncButton />}>
      <div className="bst">
        {all.length > 0 && (
          <>
            <div className="bst-sums">
              <SumCard title="Diese Woche" s={sums.week} />
              <SumCard title="Dieser Monat" s={sums.month} />
            </div>
            <nav className="bst-chips" aria-label="Filter">
              <Link className={`bst-chip${filters.length === 0 ? " on" : ""}`} href={href([], tage)}>Alle</Link>
              {ORDER_FILTERS.map((f) => {
                const on = filters.includes(f);
                return (
                  <Link key={f} className={`bst-chip${on ? " on" : ""}`} href={href(on ? filters.filter((x) => x !== f) : [...filters, f], tage)} aria-pressed={on}>
                    {ORDER_FILTER_LABEL[f]}
                  </Link>
                );
              })}
            </nav>
            {filters.length > 0 && <p className="bst-foot">Filter aktiv: {orders.length} von {all.length} Bestellungen, die Tagessummen zählen nur diese.</p>}
          </>
        )}
        {all.length === 0 && older === 0 ? (
          <p className="bst-empty">Noch keine Bestellungen gespeichert. Der nächste Billbee-Abruf legt sie an („Jetzt prüfen“ oder in den Einstellungen).</p>
        ) : orders.length === 0 ? (
          <p className="bst-empty">Keine Bestellung in diesem Zeitraum{filters.length > 0 ? " mit diesem Filter" : ""}.</p>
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
                            <img key={n} className="bst-thumb" src={`/api/article-image/${encodeURIComponent(it.articleId)}?v=${encodeURIComponent(it.imageVersion)}`} alt="" loading="lazy" />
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
        {older > 0 && (
          <Link className="bst-btn bst-more-btn" href={href(filters, Math.min(tage + ORDER_WINDOW_STEP, 400))}>
            Ältere laden ({older} weitere)
          </Link>
        )}
        <p className="bst-foot">
          Gewinn = Verkauf − Einkauf − eBay-Gebühr − Porto und Verpackung (Kostenmodell, geschätzt).
          {promo ? ` eBay-Gebührenaktion ${(promo.rate * 100).toFixed(1).replace(".", ",")} % + ${eur(promo.fixedPerOrder)}${promo.until ? ` bis ${promo.until}` : ""}.` : " Normale eBay-Gebühren."}
        </p>
      </div>
    </AppShell>
  );
}
