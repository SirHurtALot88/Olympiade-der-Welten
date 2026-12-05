import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { OrdersSyncButton } from "@/components/orders/OrdersSyncButton";
import { Stars } from "@/components/orders/Stars";
import { Collapsible } from "@/components/orders/Collapsible";
import { MonthChart } from "@/components/orders/MonthChart";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { TaxDueBanner } from "@/components/tax/TaxDueBanner";
import { prisma } from "@/lib/db/client";
import { dayLabel, groupByDay, periodSums, type OrderSums } from "@/lib/orders/days";
import { ORDER_WINDOW_STEP, parseWindowDays } from "@/lib/orders/filter";
import { eur, loadOrderList, pct, singleItemLabel } from "@/lib/orders/view";
import { daysFromTo, loadDb2Target, loadMonthPlan, planRevenueForDays, purchasesThisMonth, purchaseTone } from "@/lib/orders/plan";
import { sheetPurchaseForMonth } from "@/lib/orders/purchaseSheet";
import { dayKey, weekStartKey } from "@/lib/orders/days";
import { monthSeries, todoEntries, topSellersThisWeek } from "@/lib/orders/overview";

export const dynamic = "force-dynamic";

const timeFmt = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const dateFmt = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "numeric", timeZone: "UTC" });

/** "Heute, Samstag, 5.12." statt nur "Heute" (Entwurf Desktop 05.12.2026); ältere Tage bleiben "Sa., 28.11.". */
function dayTitle(key: string, now: Date): string {
  const base = dayLabel(key, now);
  return base === "Heute" || base === "Gestern" ? `${base}, ${dateFmt.format(new Date(`${key}T12:00:00Z`))}` : base;
}

function href(tage: number): string {
  const q = new URLSearchParams();
  if (tage > ORDER_WINDOW_STEP) q.set("tage", String(tage));
  const t = q.toString();
  return t ? `/bestellungen?${t}` : "/bestellungen";
}

/** Begriffe der Bestellseiten (Chris, 02.12.2026): dieselben Stufen wie im Sortiment (DB I, DB II, DB III). */
const TIP = {
  umsatz: "Umsatz: Verkaufspreis der Bestellungen inklusive Versand, den der Käufer zahlt (wie bei eBay und in der EÜR).",
  roh: "Rohertrag (DB I) = Umsatz − Einkauf (EK der verkauften Karten). Nur Bestellungen mit EK.",
  db: "Deckungsbeitrag (DB II) = Rohertrag − direkte Kosten je Bestellung: eBay-Gebühr, Anzeigen, Porto und Verpackung (Kostenmodell, geschätzt).",
  gewinn: "Kalkulatorischer Gewinn (DB III) = Deckungsbeitrag − Fixkosten der Tage (Einstellungen: eBay-Shop-Abo, Billbee, Lexoffice, Verpackungslizenz, Sonstige; je Tag Jahr ÷ 365). Nicht drin: Abschreibungen, Steuern, Lagerbestand und nicht verkaufte Ware – die stehen in EÜR und Forecast.",
} as const;

function Tile({ label, tip, value, neg, sub }: { label: string; tip: string; value: string; neg?: boolean; sub?: (string | null)[] }) {
  return (
    <div title={tip}>
      <span>{label}</span>
      <b className={neg ? "neg" : undefined}>{value}</b>
      {(sub ?? []).filter(Boolean).map((t) => <small key={t} className="bst-perday">{t}</small>)}
    </div>
  );
}

/** Kennzahlen eines Zeitraums: Rohertrag, Deckungsbeitrag, kalkulatorischer Gewinn (Fixkosten je Tag × Tage). */
function figures(s: OrderSums, days: number, fixedPerDay: number) {
  const ca = s.estimated ? "ca. " : "";
  const q = (v: number | null) => (v !== null && s.revenue > 0 ? pct(v / s.revenue) : null);
  const gewinn = s.profit !== null ? s.profit - fixedPerDay * days : null;
  return { ca, q, gewinn };
}

function SumCard({ title, s, fixedPerDay, vs }: { title: string; s: OrderSums & { days: number }; fixedPerDay: number; vs?: VsPlan | null }) {
  const { ca, q, gewinn } = figures(s, s.days, fixedPerDay);
  const perDay = (v: number | null) => (v !== null ? `Ø ${eur(v / Math.max(1, s.days))} je Tag` : null);
  return (
    <div className="bst-card bst-sumcard">
      <h3>
        {title}
        <span className="bst-daycount"> · {s.count} {s.count === 1 ? "Bestellung" : "Bestellungen"} · {s.days} {s.days === 1 ? "Tag" : "Tage"}</span>
      </h3>
      <div className="bst-daysum bst-four">
        <Tile label="Umsatz" tip={TIP.umsatz} value={eur(s.revenue)} sub={[perDay(s.revenue)]} />
        <Tile label="Rohertrag" tip={TIP.roh} value={s.gross !== null ? `${ca}${eur(s.gross)}` : "offen"} sub={[q(s.gross)]} />
        <Tile label="Deckungsbeitrag" tip={TIP.db} value={s.profit !== null ? `${ca}${eur(s.profit)}` : "offen"} neg={s.profit !== null && s.profit < 0} sub={[q(s.profit), perDay(s.profit)]} />
        <Tile label="Kalk. Gewinn" tip={TIP.gewinn} value={gewinn !== null ? `${ca}${eur(gewinn)}` : "offen"} neg={gewinn !== null && gewinn < 0} sub={[q(gewinn), perDay(gewinn)]} />
      </div>
      {vs && <VsTiles s={s} vs={vs} />}
      {s.open > 0 && <div className="bst-dayopen">{s.open} ohne EK, nicht in Rohertrag, Deckungsbeitrag und Gewinn.</div>}
    </div>
  );
}

/** Ist gegen Plan je Zeitraum (Chris, 03.12.2026): kleine Kacheln unter Woche und Monat, aus dem gespeicherten Forecast bzw. Budget. */
interface VsPlan {
  revenuePlan: number | null;
  db2Target: number;
  source: string;
  /** Nur im Monat: Einkauf (Tabelle oder erkannte Zugänge) gegen den geplanten Wareneinkauf anteilig. */
  purchase?: { spent: number; budget: number; planQuote: number; fromSheet: boolean };
}

function VsTiles({ s, vs }: { s: OrderSums; vs: VsPlan }) {
  const pp = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(1).replace(".", ",")} Pkt`;
  const dRev = vs.revenuePlan && vs.revenuePlan > 0 ? (s.revenue - vs.revenuePlan) / vs.revenuePlan : null;
  const p = vs.purchase;
  const tone = p ? purchaseTone(p.spent, p.budget) : null;
  return (
    <div className="bst-vs" aria-label="Ist gegen Plan">
      <span className="bst-vs-h">Ist vs. Plan</span>
      {dRev !== null && (
        <span className={`bst-vs-t ${dRev < -0.05 ? "crit" : Math.round(dRev * 100) < 0 ? "warn" : "good"}`} title={`Umsatz gegen den Plan bis heute (${vs.source}: ${eur(vs.revenuePlan!)}).`}>
          Umsatz <b>{Math.round(dRev * 100) >= 0 ? "+" : "−"}{Math.abs(Math.round(dRev * 100))} %</b>
        </span>
      )}
      {s.margin !== null && (
        <span className={`bst-vs-t ${s.margin >= vs.db2Target ? "good" : s.margin >= vs.db2Target - 0.05 ? "warn" : "crit"}`} title={`DB-II-Quote gegen das Ziel ${pct(vs.db2Target)} (deckt Fixkosten, Umsatzsteuer und rund 600 € Gewinn im Monat bei etwa 2.230 € Umsatz).`}>
          DB II <b>{pp(s.margin - vs.db2Target)}</b>
        </span>
      )}
      {p && s.revenue > 0 && (
        <span className={`bst-vs-t ${p.spent / s.revenue <= p.planQuote ? "good" : "crit"}`} title={`Einkauf ${p.fromSheet ? "laut deiner Tabelle (EK Cardmarket)" : "laut LEC (erkannte Bestandszugänge)"} ÷ Umsatz gegen die Waren-Quote des Plans (${pct(p.planQuote)}). Umsatz nötig für die bisherigen Einkäufe: ${eur(p.spent / p.planQuote)}.`}>
          Material <b>{pct(p.spent / s.revenue)}</b> / {pct(p.planQuote)}
        </span>
      )}
      {p && tone && (
        <span className={`bst-vs-t ${tone}`} title={`Einkauf ${eur(p.spent)} gegen geplanten Wareneinkauf bis heute ${eur(p.budget)}. Grün: Nachkaufen ok, gelb: fast aufgebraucht, rot: sparsam sein und lieber auslisten.`}>
          Einkauf <b>{p.budget - p.spent >= 0 ? `${eur(p.budget - p.spent)} frei` : `${eur(p.spent - p.budget)} drüber`}</b>
        </span>
      )}
    </div>
  );
}

function Legend({ fixedPerDay }: { fixedPerDay: number }) {
  return (
    <details className="bst-legend">
      <summary>Was steckt in Rohertrag, Deckungsbeitrag und Gewinn?</summary>
      <ul>
        <li><b>Rohertrag (DB I)</b> = Umsatz − Einkauf.</li>
        <li><b>Deckungsbeitrag (DB II)</b> = Rohertrag − eBay-Gebühr − Anzeigen − Porto und Verpackung (direkte Kosten je Bestellung, geschätzt).</li>
        <li><b>Kalkulatorischer Gewinn (DB III)</b> = Deckungsbeitrag − Fixkosten ({eur(fixedPerDay * 30)} im Monat laut Einstellungen: eBay-Shop-Abo, Billbee, Lexoffice, Verpackungslizenz, Sonstige).</li>
        <li>Nicht drin: Abschreibungen, Steuern, Ware, die gekauft, aber noch nicht verkauft ist. Deshalb liegt die EÜR darunter; der Abgleich kommt mit der EÜR-Sicht im Forecast.</li>
      </ul>
    </details>
  );
}

function FootText({ fixedPerDay, promo }: { fixedPerDay: number; promo: { rate: number; fixedPerOrder: number; until?: string | null } | null }) {
  return (
    <>
      Rohertrag (DB I) = Verkauf − Einkauf. Deckungsbeitrag (DB II) = Rohertrag − eBay-Gebühr − Anzeigen − Porto und Verpackung (Kostenmodell, geschätzt). Kalkulatorischer Gewinn (DB III) = Deckungsbeitrag − Fixkosten ({eur(fixedPerDay * 30)} im Monat laut Einstellungen).
      {promo ? ` eBay-Gebührenaktion ${(promo.rate * 100).toFixed(1).replace(".", ",")} % + ${eur(promo.fixedPerOrder)}${promo.until ? ` bis ${promo.until}` : ""}.` : " Normale eBay-Gebühren."}
    </>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const tage = parseWindowDays(sp.tage);
  const { orders: all, ctx, older } = await loadOrderList(prisma, tage);
  const promo = ctx.promo;
  const now = new Date();
  const sums = periodSums(all, now);
  const [plan, lecSpent, sheetSpent, db2Target] = await Promise.all([
    loadMonthPlan(prisma, now).catch(() => null),
    purchasesThisMonth(prisma, now),
    sheetPurchaseForMonth(prisma, dayKey(now.toISOString()).slice(0, 7)),
    loadDb2Target(prisma),
  ]);
  // Echter Einkauf aus Chris' Tabelle (Spalte EK Cardmarket), sonst die von LEC erkannten Bestandszugänge.
  const spent = sheetSpent ?? lecSpent;
  const today = dayKey(now.toISOString());
  const src = plan ? (plan.source === "budget" ? "festgeschriebenes Budget" : "gespeicherter Forecast") : "";
  const weekPlan = plan ? await planRevenueForDays(prisma, daysFromTo(weekStartKey(today), today), now).catch(() => null) : null;
  const monthVs: VsPlan | null = plan
    ? { revenuePlan: plan.revenue * plan.share, db2Target, source: src, purchase: { spent, budget: plan.purchase * plan.share, planQuote: plan.purchase / plan.revenue, fromSheet: sheetSpent !== null } }
    : null;
  const weekVs: VsPlan | null = plan ? { revenuePlan: weekPlan, db2Target, source: src } : null;
  const cs = ctx.settings;
  const fixedPerDay = (cs.fixedYearlyEbayShop + cs.fixedYearlyBillbee + cs.fixedYearlyLexoffice + cs.fixedYearlyPackagingLicense + cs.fixedYearlyOther) / 365;
  const orders = all;
  const days = groupByDay(orders);
  // Desktop-Blöcke (ab 1280 px sichtbar): Monatsverlauf, offene Aufgaben, Meistverkauft.
  const series = monthSeries(days, today, fixedPerDay);
  const planPerDay = plan ? plan.revenue / plan.daysInMonth : null;
  const todos = todoEntries(orders, today);
  const top = topSellersThisWeek(orders, today);
  return (
    <AppShell title="Bestellungen" subtitle="Rohertrag, Deckungsbeitrag und Gewinn je Bestellung" topbarRight={<OrdersSyncButton />}>
      <div className="bst bst-orders">
        <TaxDueBanner />
        {all.length > 0 && (
          <>
            <Collapsible storageKey="lec.bestellungen.summen" title={<>Woche und Monat <span className="bst-daycount">· kalk. Gewinn im Monat {sums.month.profit !== null ? eur(sums.month.profit - fixedPerDay * sums.month.days) : "offen"}</span></>}>
              <div className="bst-sums">
                <SumCard title="Diese Woche" s={sums.week} fixedPerDay={fixedPerDay} vs={weekVs} />
                <SumCard title="Dieser Monat" s={sums.month} fixedPerDay={fixedPerDay} vs={monthVs} />
                <div className="bst-card bst-chartcard bst-desk">
                  <h3>Monatsverlauf <span className="bst-daycount">· Umsatz und kalk. Gewinn je Tag</span></h3>
                  <MonthChart days={series} planPerDay={planPerDay} />
                  <div className="bst-chartlegend">
                    <span><i className="bc-bar" />Umsatz</span>
                    <span><i className="bc-gew" />kalk. Gewinn</span>
                    {planPerDay !== null && <span><i className="bc-plan" />Plan je Tag {eur(planPerDay)}</span>}
                  </div>
                </div>
              </div>
            <Legend fixedPerDay={fixedPerDay} />
            </Collapsible>
          </>
        )}
        {all.length === 0 && older === 0 ? (
          <p className="bst-empty">Noch keine Bestellungen gespeichert. Der nächste Billbee-Abruf legt sie an („Jetzt prüfen“ oder in den Einstellungen).</p>
        ) : orders.length === 0 ? (
          <p className="bst-empty">Keine Bestellung in diesem Zeitraum.</p>
        ) : (
          <div className="bst-body">
          <div className="bst-days">
            {days.map((d, i) => (
              <section key={d.key} className="bst-day" aria-label={dayLabel(d.key, now)}>
                <header className={`bst-dayhead${i === 0 ? " first" : ""}`}>
                  <div className="bst-dayname">
                    {dayTitle(d.key, now)}
                    <span className="bst-daycount">{d.count} {d.count === 1 ? "Bestellung" : "Bestellungen"}</span>
                  </div>
                  {(() => {
                    const { ca, q, gewinn } = figures(d, 1, fixedPerDay);
                    return (
                      <div className="bst-daysum">
                        <Tile label="Umsatz" tip={TIP.umsatz} value={eur(d.revenue)} />
                        <Tile label="DB II" tip={TIP.db} value={d.profit !== null ? `${ca}${eur(d.profit)}` : "offen"} neg={d.profit !== null && d.profit < 0} sub={[q(d.profit)]} />
                        <Tile label="Gewinn" tip={TIP.gewinn} value={gewinn !== null ? `${ca}${eur(gewinn)}` : "offen"} neg={gewinn !== null && gewinn < 0} sub={[q(gewinn)]} />
                      </div>
                    );
                  })()}
                  {d.open > 0 && <div className="bst-dayopen">{d.open} Bestellung{d.open === 1 ? "" : "en"} ohne EK, nicht in Deckungsbeitrag und Gewinn.</div>}
                </header>
                <div className="bst-list">
                  <div className="bst-thead bst-desk" aria-hidden="true">
                    <span>Zeit</span><span>Karten</span><span>Artikel</span><span className="r">Umsatz</span><span className="r">DB II</span><span>Bewertung</span><span>Hinweis</span>
                  </div>
                  {d.orders.map((o) => (
                    <Link key={o.id} href={`/bestellungen/${o.id}`} className="bst-item">
                      <span className="t">{timeFmt.format(new Date(o.placedAt))}<span className="bst-m"> Uhr</span></span>
                      <span className="r bst-c-rate">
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
                      {singleItemLabel(o.items) ? (
                        <span className="bst-name" title={singleItemLabel(o.items)!}>{singleItemLabel(o.items)}</span>
                      ) : (
                        <span className="bst-name bst-name-multi" title={o.items.map((it) => `${it.qty}× ${it.shortTitle}`).join("\n")}>
                          {o.items.length} Artikel · {o.items.map((it) => it.shortTitle).join(", ")}
                        </span>
                      )}
                      <span className="bst-sub bst-c-rev" title={o.rating.shippingIncome > 0 ? `inkl. ${eur(o.rating.shippingIncome)} Versand` : undefined}>
                        <span className="bst-m">{o.rating.units} Artikel · </span>{eur(o.rating.revenue + o.rating.shippingIncome)}<span className="bst-m">{o.rating.shippingIncome > 0 ? ` (inkl. ${eur(o.rating.shippingIncome)} Versand)` : ""}</span>
                      </span>
                      <span className={`r bst-sub bst-num bst-c-db${o.rating.profit !== null && o.rating.profit < 0 ? " neg" : ""}`}>
                        {o.rating.profit !== null && o.rating.ekEstimated ? "ca. " : ""}<span className="bst-m">DB II </span>{o.rating.profit !== null ? eur(o.rating.profit) : "offen"}
                      </span>
                      <span className={`bst-todo ${o.todo.kind}`} title={o.todo.text}>{o.todo.text}</span>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
          <aside className="bst-side bst-desk" aria-label="Überblick">
            <div className="bst-card">
              <h3>Zu tun aus den Bestellungen</h3>
              {todos.length === 0 ? <p className="bst-sub">Nichts offen.</p> : (
                <>
                  {todos.slice(0, 10).map((t) => (
                    <Link key={`${t.kind}-${t.href}-${t.label}`} href={t.href} className={`bst-li ${t.kind}`} title={`${t.label}: ${t.note}`}><span>{t.label}</span><em>{t.note}</em></Link>
                  ))}
                  {todos.length > 10 && <p className="bst-sub">und {todos.length - 10} weitere in der Liste</p>}
                </>
              )}
            </div>
            <div className="bst-card">
              <h3>Meistverkauft diese Woche</h3>
              {top.length === 0 ? <p className="bst-sub">Diese Woche noch nichts verkauft.</p> : top.map((t) => (
                <div key={t.key} className="bst-li"><span>{t.label}</span><em>{t.qty} Stück · {eur(t.revenue)}</em></div>
              ))}
            </div>
            <div className="bst-card">
              <h3>Erklärung</h3>
              <p className="bst-sub bst-explain"><FootText fixedPerDay={fixedPerDay} promo={promo} /></p>
            </div>
          </aside>
          </div>
        )}
        {older > 0 && (
          <Link className="bst-btn bst-more-btn" href={href(Math.min(tage + ORDER_WINDOW_STEP, 400))}>
            Ältere laden ({older} weitere)
          </Link>
        )}
        <p className="bst-foot bst-mob">
          <FootText fixedPerDay={fixedPerDay} promo={promo} />
        </p>
      </div>
    </AppShell>
  );
}
