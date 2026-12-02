import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { OrdersSyncButton } from "@/components/orders/OrdersSyncButton";
import { Stars } from "@/components/orders/Stars";
import "@/components/orders/bestellungen.css";
import { prisma } from "@/lib/db/client";
import { dayLabel, groupByDay, periodSums, type OrderSums } from "@/lib/orders/days";
import { ORDER_WINDOW_STEP, parseWindowDays } from "@/lib/orders/filter";
import { eur, loadOrderList, pct, singleItemLabel } from "@/lib/orders/view";

export const dynamic = "force-dynamic";

const timeFmt = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

function href(tage: number): string {
  const q = new URLSearchParams();
  if (tage > ORDER_WINDOW_STEP) q.set("tage", String(tage));
  const t = q.toString();
  return t ? `/bestellungen?${t}` : "/bestellungen";
}

/**
 * Marge nach Fixkosten: Deckungsbeitrag minus Fixkosten der Tage (Fixkosten aus den Einstellungen, Jahr ÷ 365), geteilt durch den Umsatz.
 * Der Deckungsbeitrag zieht nur die direkten Kosten je Bestellung ab (Einkauf, eBay-Gebühr, Anzeigen, Porto, Verpackung).
 */
function netMargin(revenue: number, db: number | null, days: number, fixedPerDay: number): number | null {
  return db !== null && revenue > 0 ? (db - fixedPerDay * days) / revenue : null;
}

function SumCard({ title, s, fixedPerDay }: { title: string; s: OrderSums & { days: number }; fixedPerDay: number }) {
  const nm = netMargin(s.revenue, s.profit, s.days, fixedPerDay);
  const perDay = (v: number) => <small className="bst-perday">Ø {eur(v / Math.max(1, s.days))} je Tag</small>;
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
          {perDay(s.revenue)}
        </div>
        <div>
          <span>Deckungsbeitrag</span>
          <b className={s.profit !== null && s.profit < 0 ? "neg" : undefined}>{s.profit !== null ? `${s.estimated ? "ca. " : ""}${eur(s.profit)}` : "offen"}</b>
          {s.profit !== null && perDay(s.profit)}
        </div>
        <div>
          <span>DB-Quote</span>
          <b>{s.margin !== null ? `${s.estimated ? "ca. " : ""}${pct(s.margin)}` : "–"}</b>
          {nm !== null && <small className="bst-perday" title="Deckungsbeitrag minus anteilige Fixkosten (Einstellungen: eBay-Shop, Billbee, Lexoffice, Lizenz, Sonstige), geteilt durch den Umsatz">Marge nach Fixkosten {pct(nm)}</small>}
        </div>
      </div>
      {s.open > 0 && <div className="bst-dayopen">{s.open} ohne EK, nicht im Deckungsbeitrag.</div>}
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const tage = parseWindowDays(sp.tage);
  const { orders: all, ctx, older } = await loadOrderList(prisma, tage);
  const promo = ctx.promo;
  const now = new Date();
  const sums = periodSums(all, now);
  const cs = ctx.settings;
  const fixedPerDay = (cs.fixedYearlyEbayShop + cs.fixedYearlyBillbee + cs.fixedYearlyLexoffice + cs.fixedYearlyPackagingLicense + cs.fixedYearlyOther) / 365;
  const orders = all;
  const days = groupByDay(orders);
  return (
    <AppShell title="Bestellungen" subtitle="Deckungsbeitrag und Sterne je Bestellung" topbarRight={<OrdersSyncButton />}>
      <div className="bst">
        {all.length > 0 && (
          <>
            <div className="bst-sums">
              <SumCard title="Diese Woche" s={sums.week} fixedPerDay={fixedPerDay} />
              <SumCard title="Dieser Monat" s={sums.month} fixedPerDay={fixedPerDay} />
            </div>
          </>
        )}
        {all.length === 0 && older === 0 ? (
          <p className="bst-empty">Noch keine Bestellungen gespeichert. Der nächste Billbee-Abruf legt sie an („Jetzt prüfen“ oder in den Einstellungen).</p>
        ) : orders.length === 0 ? (
          <p className="bst-empty">Keine Bestellung in diesem Zeitraum.</p>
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
                      <span>Deckungsbeitrag</span>
                      <b className={d.profit !== null && d.profit < 0 ? "neg" : undefined}>{d.profit !== null ? `${d.estimated ? "ca. " : ""}${eur(d.profit)}` : "offen"}</b>
                    </div>
                    <div>
                      <span>DB-Quote</span>
                      <b>{d.margin !== null ? `${d.estimated ? "ca. " : ""}${pct(d.margin)}` : "–"}</b>
                      {(() => {
                        const nm = netMargin(d.revenue, d.profit, 1, fixedPerDay);
                        return nm !== null ? <small className="bst-perday">Marge nach Fixkosten {pct(nm)}</small> : null;
                      })()}
                    </div>
                  </div>
                  {d.open > 0 && <div className="bst-dayopen">{d.open} Bestellung{d.open === 1 ? "" : "en"} ohne Deckungsbeitrag (EK fehlt), nicht in den Summen.</div>}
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
                      <span className="r bst-sub bst-num">{o.rating.profit !== null ? `${o.rating.ekEstimated ? "ca. " : ""}DB ${eur(o.rating.profit)}` : "DB offen"}</span>
                      <span className={`bst-todo ${o.todo.kind}`}>{o.todo.text}</span>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
        {older > 0 && (
          <Link className="bst-btn bst-more-btn" href={href(Math.min(tage + ORDER_WINDOW_STEP, 400))}>
            Ältere laden ({older} weitere)
          </Link>
        )}
        <p className="bst-foot">
          Deckungsbeitrag (DB) = Verkauf − Einkauf − eBay-Gebühr − Anzeigen − Porto und Verpackung (direkte Kosten, Kostenmodell, geschätzt). DB-Quote = DB ÷ Umsatz. Marge nach Fixkosten zieht zusätzlich die Fixkosten aus den Einstellungen ab ({eur(fixedPerDay * 30)} im Monat); Steuern und Abschreibungen stecken erst im Forecast.
          {promo ? ` eBay-Gebührenaktion ${(promo.rate * 100).toFixed(1).replace(".", ",")} % + ${eur(promo.fixedPerOrder)}${promo.until ? ` bis ${promo.until}` : ""}.` : " Normale eBay-Gebühren."}
        </p>
      </div>
    </AppShell>
  );
}
