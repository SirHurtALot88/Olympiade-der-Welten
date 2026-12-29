import { Suspense } from "react";
import Link from "next/link";
import { BereichFehlerRand, BereichLaden } from "@/components/shell/Bereich";
import { neueMessung } from "@/lib/messung";
import { AppShell } from "@/components/shell/AppShell";
import { OrdersSyncButton } from "@/components/orders/OrdersSyncButton";
import { Stars } from "@/components/orders/Stars";
import { Collapsible } from "@/components/orders/Collapsible";
import { MonthChart } from "@/components/orders/MonthChart";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { TaxDueBanner } from "@/components/tax/TaxDueBanner";
import { prisma } from "@/lib/db/client";
import { dayLabel, groupByDay, periodSums, startOfBerlinDay, sumOrders, type OrderSums } from "@/lib/orders/days";
import { ORDER_DAYS_SHOWN, parseMonat, parseWindowDays, parseZeige } from "@/lib/orders/filter";
import { eur, loadOrderList, loadOrderRange, pct, singleItemLabel } from "@/lib/orders/view";
import { daysFromTo, einkaufGegenPlan, loadDb2Target, loadMonthPlan, loadMonthPurchase, planRevenueForDays, type EinkaufGegenPlan } from "@/lib/orders/plan";
import { dayKey, last7StartKey } from "@/lib/orders/days";
import { basketStats, monthSeries, todoEntries, topSellersThisWeek } from "@/lib/orders/overview";
import { loadBasketYears } from "@/lib/orders/basketYears";
import type { BasketStats } from "@/lib/orders/overview";
import { fixedCostForDay, fixedCostForRange } from "@/lib/orders/fixkosten";
import { loadMonthRows } from "@/lib/orders/archive";
import { parseSpielParam, SPIELE, SPIEL_NAMEN, type Spiel } from "@/lib/parsing/cardFilter";
import { loadRadarCached } from "@/lib/reorder/load";

export const dynamic = "force-dynamic";

const timeFmt = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const dateFmt = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "numeric", timeZone: "UTC" });

/** "Heute, Samstag, 5.12." statt nur "Heute" (Entwurf Desktop 05.12.2026); ältere Tage bleiben "Sa., 28.11.". */
function dayTitle(key: string, now: Date): string {
  const base = dayLabel(key, now);
  return base === "Heute" || base === "Gestern" ? `${base}, ${dateFmt.format(new Date(`${key}T12:00:00Z`))}` : base;
}

/** Begriffe der Bestellseiten (Chris, 02.12.2026): dieselben Stufen wie im Sortiment (DB I, DB II, DB III). */
const TIP = {
  umsatz: "Umsatz: Verkaufspreis der Bestellungen inklusive Versand, den der Käufer zahlt (wie bei eBay und in der EÜR).",
  roh: "Rohertrag (DB I) = Umsatz − Umsatzsteuer (ab 2027) − Einkauf (EK der verkauften Karten). Nur Bestellungen mit EK.",
  db: "Deckungsbeitrag (DB II) = Rohertrag − direkte Kosten je Bestellung: eBay-Gebühr, Anzeigen, Porto und Verpackung (Kostenmodell, geschätzt).",
  gewinn: "Kalkulatorischer Gewinn (DB III) = Deckungsbeitrag − Fixkosten der Tage (Einstellungen: eBay-Shop-Abo, Billbee, Lexoffice, Verpackungslizenz, Sonstige; je Tag Jahr ÷ 365). Ab 2027 sind die Abos netto (Vorsteuer). Nicht drin: Steuern, Lagerbestand und nicht verkaufte Ware – die stehen in EÜR und Forecast.",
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

/** Kennzahlen eines Zeitraums: Rohertrag, Deckungsbeitrag, kalkulatorischer Gewinn (Fixkosten des Zeitraums, ab 2027 mit Netto-Abos). */
function figures(s: OrderSums, fixed: number) {
  const ca = s.estimated ? "ca. " : "";
  // Ein Nenner für alle Quoten: Umsatz nach Umsatzsteuer der Bestellungen mit Gewinn (R6/R7).
  const q = (v: number | null) => (v !== null && s.profitRevenue > 0 ? pct(v / s.profitRevenue) : null);
  const gewinn = s.profit !== null ? s.profit - fixed : null;
  return { ca, q, gewinn };
}

function SumCard({ title, s, fixed, vs, ek }: { title: string; s: OrderSums & { days: number }; fixed: number; vs?: VsPlan | null; ek?: EinkaufGegenPlan | null }) {
  const { ca, q, gewinn } = figures(s, fixed);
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
      {ek && <EinkaufTiles ek={ek} />}
      {s.open > 0 && <div className="bst-dayopen">{s.open} ohne EK, nicht in Rohertrag, Deckungsbeitrag und Gewinn.</div>}
    </div>
  );
}

/** Ist gegen Plan je Zeitraum (Chris, 03.12.2026): kleine Kacheln unter Woche und Monat, aus dem gespeicherten Forecast bzw. Budget. Die Einkaufsampel (Material, Einkauf frei) steht unter /einkauf. */
interface VsPlan {
  revenuePlan: number | null;
  db2Target: number;
  source: string;
}

function VsTiles({ s, vs }: { s: OrderSums; vs: VsPlan }) {
  const pp = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(1).replace(".", ",")} Pkt`;
  const dRev = vs.revenuePlan && vs.revenuePlan > 0 ? (s.revenue - vs.revenuePlan) / vs.revenuePlan : null;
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
    </div>
  );
}

const sgnEur = (v: number) => `${v >= 0 ? "+" : "−"}${eur(Math.abs(v))}`;

/** Einkauf gegen Plan im Monat (Chris, 06.12.2026): Einkauf aus der Tabelle, Quote gegen Plan, Gewinn zum Plan und was bis Monatsende noch frei ist. */
function EinkaufTiles({ ek }: { ek: EinkaufGegenPlan }) {
  const quell = ek.fromSheet ? "aus der Tabelle (EK Cardmarket)" : "von LEC erkannt (Tabelle ohne Zeile für diesen Monat)";
  const qTone = ek.quote === null || ek.planQuote === null ? "" : ek.quote <= ek.planQuote ? "good" : ek.quote <= ek.planQuote + 0.03 ? "warn" : "crit";
  return (
    <div className="bst-ekplan" aria-label="Einkauf gegen Plan">
      <span className="bst-vs-h">Einkauf im Monat</span>
      <div className="bst-daysum bst-four">
        <Tile label="Einkauf" tip={`Wareneinkauf des Monats ${quell}.`} value={eur(ek.spent)} sub={[ek.fromSheet ? "aus der Tabelle" : "von LEC erkannt"]} />
        <div title="Einkauf ÷ Umsatz des Monats, beide brutto wie in der EÜR, gegen die Wareneinkauf-Quote des Plans.">
          <span>Einkaufsquote</span>
          <b className={qTone}>{ek.quote !== null ? pct(ek.quote) : "offen"}</b>
          {ek.planQuote !== null && <small className="bst-perday">Plan {pct(ek.planQuote)}</small>}
        </div>
        <div title={`Ergebnis bis heute in EÜR-Sicht (Umsatz nach Umsatzsteuer − eBay-Gebühr, Anzeigen, Porto, Verpackung − Fixkosten − Einkauf) gegen das Plan-Ergebnis bis heute (${eur(ek.planProfit)}).`}>
          <span>Gewinn zum Plan</span>
          <b className={ek.gap === null ? undefined : ek.gap >= 0 ? "good" : "neg"}>{ek.gap !== null ? `ca. ${sgnEur(ek.gap)}` : "offen"}</b>
          {ek.profit !== null && <small className="bst-perday">Ist {eur(ek.profit)} · Plan {eur(ek.planProfit)}</small>}
        </div>
        <div title={`Plan-Einkauf des Monats ${eur(ek.planPurchase)} − schon eingekauft ${eur(ek.spent)}. Anteilig bis heute wären ${eur(ek.planPurchaseToDate)} geplant (${ek.freiHeute >= 0 ? "noch " + eur(ek.freiHeute) + " Luft" : eur(-ek.freiHeute) + " vor dem Plantempo"}).`}>
          <span>Einkauf frei im Monat</span>
          <b className={ek.frei >= 0 ? undefined : "neg"}>{eur(ek.frei)}</b>
          <small className="bst-perday">Plan-Einkauf {eur(ek.planPurchase)} · bis heute anteilig {eur(ek.planPurchaseToDate)}</small>
        </div>
      </div>
    </div>
  );
}

/** Vergleich im Warenkorb: „ · 2026: x · 2025: y“ (Jahr bis heute und Vorjahr), leer ohne Daten. */
function jahre(y: { year: number; current: BasketStats | null; previous: BasketStats | null } | null, f: (b: BasketStats) => string): string {
  if (!y) return "";
  const parts = [y.current ? `${y.year}: ${f(y.current)}` : null, y.previous ? `${y.year - 1}: ${f(y.previous)}` : null].filter(Boolean);
  return parts.length ? ` (${parts.join(" · ")})` : "";
}

function Legend({ fixedPerDay, promo }: { fixedPerDay: number; promo: { rate: number; fixedPerOrder: number; until?: string | null } | null }) {
  return (
    <details className="bst-legend">
      <summary>Was steckt in Rohertrag, Deckungsbeitrag und Gewinn?</summary>
      <ul>
        <li><b>Rohertrag (DB I)</b> = Umsatz − Umsatzsteuer (ab 2027) − Einkauf.</li>
        <li><b>Deckungsbeitrag (DB II)</b> = Rohertrag − eBay-Gebühr − Anzeigen − Porto und Verpackung (direkte Kosten je Bestellung, geschätzt).</li>
        <li><b>Kalkulatorischer Gewinn (DB III)</b> = Deckungsbeitrag − Fixkosten ({eur(fixedPerDay * 30)} im Monat laut Einstellungen: eBay-Shop-Abo, Billbee, Lexoffice, Verpackungslizenz, Sonstige).</li>
        <li>Nicht drin: Steuern, Ware, die gekauft, aber noch nicht verkauft ist. Deshalb liegt die EÜR darunter; der Abgleich kommt mit der EÜR-Sicht im Forecast.</li>
        <li>{promo ? `eBay-Gebührenaktion ${(promo.rate * 100).toFixed(1).replace(".", ",")} % + ${eur(promo.fixedPerOrder)}${promo.until ? ` bis ${promo.until}` : ""}.` : "Normale eBay-Gebühren."}</li>
      </ul>
    </details>
  );
}

async function SummenBereich({ orders, sums, cs, promo, today, now, planP, db2P, purchaseP }: {
  orders: Awaited<ReturnType<typeof loadOrderList>>["orders"];
  sums: ReturnType<typeof periodSums>;
  cs: Awaited<ReturnType<typeof loadOrderList>>["ctx"]["settings"];
  promo: Awaited<ReturnType<typeof loadOrderList>>["ctx"]["promo"];
  today: string;
  now: Date;
  planP: Promise<Awaited<ReturnType<typeof loadMonthPlan>> | null>;
  db2P: ReturnType<typeof loadDb2Target>;
  purchaseP: Promise<Awaited<ReturnType<typeof loadMonthPurchase>> | null>;
}) {
  const [plan, db2Target, monthPurchase] = await Promise.all([planP, db2P, purchaseP]);
  const src = plan ? (plan.source === "budget" ? "festgeschriebenes Budget" : "gespeicherter Forecast") : "";
  const weekPlan = plan ? await planRevenueForDays(prisma, daysFromTo(last7StartKey(today), today), now).catch(() => null) : null;
  const monthVs: VsPlan | null = plan ? { revenuePlan: plan.revenue * plan.share, db2Target, source: src } : null;
  const weekVs: VsPlan | null = plan ? { revenuePlan: weekPlan, db2Target, source: src } : null;
  const fixedPerDay = fixedCostForDay(today, cs);
  const fixedWeek = fixedCostForRange(sums.week.from, today, cs);
  const fixedMonth = fixedCostForRange(sums.month.from, today, cs);
  const monthEk = plan && monthPurchase ? einkaufGegenPlan(sums.month, fixedMonth, monthPurchase.spent, monthPurchase.fromSheet, plan) : null;
  // Desktop-Blöcke (ab 1280 px sichtbar): Monatsverlauf.
  const series = monthSeries(groupByDay(orders), today, (k) => fixedCostForDay(k, cs));
  const planPerDay = plan ? plan.revenue / plan.daysInMonth : null;
  return (
    <>
            <Collapsible storageKey="lec.bestellungen.summen" zuAmHandy title={<>Letzte 7 Tage und Monat <span className="bst-daycount">· kalk. Gewinn im Monat {sums.month.profit !== null ? eur(sums.month.profit - fixedMonth) : "offen"}</span></>}>
              <div className="bst-sums">
                <SumCard title="Letzte 7 Tage" s={sums.week} fixed={fixedWeek} vs={weekVs} />
                <SumCard title="Dieser Monat" s={sums.month} fixed={fixedMonth} vs={monthVs} ek={monthEk} />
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
            <Legend fixedPerDay={fixedPerDay} promo={promo} />
            </Collapsible>
    </>
  );
}

async function TodoKarte({ orders, today, radarP }: { orders: Awaited<ReturnType<typeof loadOrderList>>["orders"]; today: string; radarP: Promise<Awaited<ReturnType<typeof loadRadarCached>> | null> }) {
  const radar = await radarP;
  const todos = todoEntries(orders, today, radar ? radar.jetzt.length + radar.bald.length : 0);
  return (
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
  );
}

async function WarenkorbKarte({ basket, yearsP }: { basket: BasketStats; yearsP: Promise<Awaited<ReturnType<typeof loadBasketYears>> | null> }) {
  const basketYears = await yearsP;
  return (
    <div className="bst-card">
                <h3>Warenkorb <span className="bst-daycount">· {basket.orders} Bestellungen im Fenster</span></h3>
                <div className="bst-li"><span>Ø Warenwert</span><em>{eur(basket.avgBasket)}{jahre(basketYears, (b) => eur(b.avgBasket))}</em></div>
                <div className="bst-li"><span>Ø Artikel je Bestellung</span><em>{basket.avgItems.toFixed(2).replace(".", ",")}{jahre(basketYears, (b) => b.avgItems.toFixed(2).replace(".", ","))}</em></div>
                <div className="bst-li" title="Bei unter 5 € Warenwert frisst das Porto den Gewinn."><span>Unter 5 € Warenwert</span><em>{pct(basket.shareUnder5)}{jahre(basketYears, (b) => pct(b.shareUnder5))}</em></div>
                {basketYears && <p className="bst-sub" style={{ marginTop: 4 }}>{basketYears.year} bis heute ({basketYears.current?.orders ?? 0} Bestellungen) · {basketYears.year - 1} ganzes Jahr ({basketYears.previous?.orders ?? 0})</p>}
              </div>
  );
}

async function AelterMonate({ rowsP, older, since, spiel }: { rowsP: ReturnType<typeof loadMonthRows>; older: number; since: Date; spiel: Spiel | null }) {
  const monthRows = await rowsP;
  if (monthRows.length === 0) return null;
  return (
<div className="bst-card bst-months">
            <h3>Ältere Monate <span className="bst-daycount">· {older} Bestellungen vor dem {dayKey(since.toISOString()).split("-").reverse().join(".")}</span></h3>
            <div className="bst-monthrow bst-monthhead" aria-hidden="true"><span>Monat</span><span>Bestellungen</span><span className="r">Umsatz</span><span className="r">DB II</span><span className="r">Gewinn</span></div>
            {monthRows.map((m) => {
              const { ca, q, gewinn } = figures(m, m.fixed);
              return (
                <Link key={m.month} href={`/bestellungen?monat=${m.month}${spiel ? `&spiel=${spiel}` : ""}`} className="bst-monthrow" title={`${m.from} bis ${m.to}: Tage einzeln ansehen`}>
                  <span>{m.month.slice(5, 7)}/{m.month.slice(0, 4)}</span>
                  <span>{m.count}</span>
                  <span className="r">{eur(m.revenue)}</span>
                  <span className="r">{m.profit !== null ? `${ca}${eur(m.profit)}` : "offen"} {q(m.profit) && <small>{q(m.profit)}</small>}</span>
                  <span className={`r${gewinn !== null && gewinn < 0 ? " neg" : ""}`}>{gewinn !== null ? `${ca}${eur(gewinn)}` : "offen"}</span>
                </Link>
              );
            })}
          </div>
  );
}

/** Spielfilter (Chris, 29.12.2026): Standard alle Spiele, zum Vergleichen einzeln; Fixkosten gelten immer für den ganzen Shop. */
function SpielSchalter({ spiel, basis }: { spiel: Spiel | null; basis: Record<string, string> }) {
  const href = (s: Spiel | null) => {
    const q = new URLSearchParams({ ...basis, ...(s ? { spiel: s } : {}) }).toString();
    return q ? `/bestellungen?${q}` : "/bestellungen";
  };
  return (
    <nav className="seg" aria-label="Spiel" title="Alle Spiele oder nur eines. Gefiltert zählen nur die Positionen des Spiels. Gewinn = DB II minus die vollen Fixkosten des ganzen Shops (nicht aufgeteilt), daher nur zum Vergleichen von Umsatz und DB II sinnvoll.">
      <Link prefetch={false} className={spiel === null ? "on" : undefined} href={href(null)}>Alle Spiele</Link>
      {SPIELE.map((s) => (
        <Link key={s} prefetch={false} className={spiel === s ? "on" : undefined} href={href(s)}>{SPIEL_NAMEN[s]}</Link>
      ))}
      <Link prefetch={false} href="/bestellungen/spiele">Monatsvergleich</Link>
    </nav>
  );
}

/** Ladezeiten je Teil, sobald die nachladenden Karten fertig sind. */
async function Fusszeile({ m, teile }: { m: ReturnType<typeof neueMessung>; teile: Promise<unknown>[] }) {
  await Promise.allSettled(teile);
  return <p className="bst-foot" style={{ textAlign: "right", opacity: 0.6 }}>{m.text()}</p>;
}

type TageProps = { days: ReturnType<typeof groupByDay>; now: Date; cs: Awaited<ReturnType<typeof loadOrderList>>["ctx"]["settings"] };

/** Die Tagesblöcke mit ihren Bestellzeilen (Liste und Monatsansicht). */
function Tage({ days, now, cs }: TageProps) {
  return (
          <div className="bst-days">
            {days.map((d, i) => (
              <section key={d.key} className="bst-day" aria-label={dayLabel(d.key, now)}>
                <header className={`bst-dayhead${i === 0 ? " first" : ""}`}>
                  <div className="bst-dayname">
                    {dayTitle(d.key, now)}
                    <span className="bst-daycount">{d.count} {d.count === 1 ? "Bestellung" : "Bestellungen"}</span>
                    <Link className="bst-btn" style={{ marginLeft: 10, padding: "2px 10px", fontSize: "0.78rem" }} href={`/bestellungen/pickliste?von=${d.key}&bis=${d.key}`} title="Alle Karten dieses Tages in Ordner-Reihenfolge, gleiche Karten zusammengezählt">Pickliste</Link>
                  </div>
                  {(() => {
                    const { ca, q, gewinn } = figures(d, fixedCostForDay(d.key, cs));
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
                        {o.erstattung && <span className={`bst-pill ${o.erstattung.offen ? "warn" : "mkt"}`} title={o.erstattung.offen ? "Erstattet, Grund noch wählen (Bestellung öffnen)" : "Erstattet"}>{o.erstattung.offen ? "Erstattet: Grund?" : "Erstattet"}</span>}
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
  );
}

/** Ein einzelner Monat („?monat=2026-03“): nur dessen Bestellungen werden gelesen und gerechnet (statt bis zu 400 Tage am Stück). */
async function MonatsAnsicht({ monat, spiel }: { monat: string; spiel: Spiel | null }) {
  const now = new Date();
  const m = neueMessung("bestellungen-monat");
  const von = startOfBerlinDay(`${monat}-01`);
  const bis = startOfBerlinDay(new Date(Date.parse(`${monat}-01T12:00:00Z`) + 32 * 86_400_000).toISOString().slice(0, 8) + "01");
  const { orders, ctx } = await m.mess("Monat", loadOrderRange(prisma, von, bis, now, spiel));
  const cs = ctx.settings;
  const lastKey = dayKey(new Date(bis.getTime() - 1).toISOString());
  const heute = dayKey(now.toISOString());
  const to = lastKey < heute ? lastKey : heute;
  const s = sumOrders(orders);
  const tageImMonat = Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${monat}-01T12:00:00Z`)) / 86_400_000) + 1;
  const titel = `${monat.slice(5, 7)}/${monat.slice(0, 4)}`;
  return (
    <AppShell title={`Bestellungen ${titel}`} subtitle={<Link href={spiel ? `/bestellungen?spiel=${spiel}` : "/bestellungen"}>← aktuelle Bestellungen</Link>} topbarRight={<><SpielSchalter spiel={spiel} basis={{ monat }} /> <Link className="bst-btn" href={`/bestellungen/pickliste?von=${monat}-01&bis=${to}`}>Pickliste</Link></>}>
      <div className="bst bst-orders">
        {spiel && <p className="bst-dayopen" role="note">Gefiltert auf {SPIEL_NAMEN[spiel]}: Umsatz und DB II zählen nur die Positionen dieses Spiels. Die Fixkosten sind nicht aufgeteilt, sondern gelten voll für den ganzen Shop, deshalb ist der kalkulatorische Gewinn hier nur ein Vergleichswert.</p>}
        {orders.length === 0 ? (
          <p className="bst-empty">Keine Bestellung in diesem Monat.</p>
        ) : (
          <>
            <div className="bst-sums" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}><SumCard title={`Monat ${titel}`} s={{ ...s, days: tageImMonat }} fixed={fixedCostForRange(`${monat}-01`, to, cs)} /></div>
            <div className="bst-body" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}><Tage days={groupByDay(orders)} now={now} cs={cs} /></div>
          </>
        )}
      </div>
      <p className="bst-foot" style={{ textAlign: "right", opacity: 0.6 }}>{m.text()}</p>
    </AppShell>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const monat = parseMonat(sp.monat);
  const spiel = parseSpielParam(sp.spiel);
  if (monat) return <MonatsAnsicht monat={monat} spiel={spiel} />;
  const tage = parseWindowDays(sp.tage);
  const zeige = parseZeige(sp.zeige);
  const m = neueMessung("bestellungen");
  const { orders: all, privat, ctx, older, since } = await m.mess("Bestellungen", loadOrderList(prisma, tage, new Date(), spiel));
  const promo = ctx.promo;
  const now = new Date();
  const sums = periodSums(all, now);
  const today = dayKey(now.toISOString());
  // Schwere Teile (Monatsplan, Monate, Radar, Einkauf, Warenkorb) laden einzeln nach (Review 18.12.2026): sie starten sofort, halten aber die Liste nicht auf.
  const planP = m.mess("Monatsplan", loadMonthPlan(prisma, now).catch(() => null));
  const db2P = loadDb2Target(prisma);
  const radarP = m.mess("Radar", loadRadarCached(prisma).catch(() => null));
  const monthRowsP = m.mess("Monate", older > 0 ? loadMonthRows(prisma, ctx, since, now, { spiel }) : Promise.resolve([]));
  const purchaseP = m.mess("Einkauf", loadMonthPurchase(prisma, now).catch(() => null));
  const basketP = m.mess("Warenkorb", loadBasketYears(prisma, now).catch(() => null));
  for (const p of [planP, db2P, radarP, monthRowsP, purchaseP, basketP]) p.catch(() => {});
  const cs = ctx.settings;
  const orders = all;
  const days = groupByDay(orders);
  const basket = basketStats(orders);
  const top = topSellersThisWeek(orders, today);
  return (
    <AppShell title="Bestellungen" subtitle="Rohertrag, Deckungsbeitrag und Gewinn je Bestellung" topbarRight={<><SpielSchalter spiel={spiel} basis={tage > 31 ? { tage: String(tage) } : {}} /> <Link className="bst-btn" href="/bestellungen/pickliste" title="Karten eines oder mehrerer Tage in einem Rutsch aus den Ordnern holen">Pickliste</Link> <OrdersSyncButton /></>}>
      <div className="bst bst-orders">
        <TaxDueBanner />
        {spiel && <p className="bst-dayopen" role="note">Gefiltert auf {SPIEL_NAMEN[spiel]}: Umsatz und DB II zählen nur die Positionen dieses Spiels. Die Fixkosten sind nicht aufgeteilt, sondern gelten voll für den ganzen Shop, deshalb ist der kalkulatorische Gewinn hier nur ein Vergleichswert.</p>}
        {all.length > 0 && (
          <BereichFehlerRand titel="Letzte 7 Tage und Monat">
            <Suspense fallback={<BereichLaden titel="Letzte 7 Tage und Monat" zeilen={3} />}>
              <SummenBereich orders={all} sums={sums} cs={cs} promo={promo} today={today} now={now} planP={planP} db2P={db2P} purchaseP={purchaseP} />
            </Suspense>
          </BereichFehlerRand>
        )}
        {all.length === 0 && older === 0 ? (
          <p className="bst-empty">Noch keine Bestellungen gespeichert. Der nächste Billbee-Abruf legt sie an („Jetzt prüfen“ oder in den Einstellungen).</p>
        ) : orders.length === 0 ? (
          <p className="bst-empty">Keine Bestellung in diesem Zeitraum.</p>
        ) : (
          <div className="bst-body">
          <div>
            <Tage days={days.slice(0, zeige)} now={now} cs={cs} />
            {days.length > zeige && (
              <p className="bst-more-days">
                <Link className="bst-btn" prefetch={false} scroll={false} href={`/bestellungen?${new URLSearchParams({ ...(tage > 31 ? { tage: String(tage) } : {}), ...(spiel ? { spiel } : {}), zeige: String(zeige + ORDER_DAYS_SHOWN) })}`}>Weitere {Math.min(ORDER_DAYS_SHOWN, days.length - zeige)} Tage anzeigen</Link>
                <span className="bst-sub"> · {days.length - zeige} weitere Tage im Fenster, Summen oben zählen alle</span>
              </p>
            )}
          </div>
          <aside className="bst-side bst-desk" aria-label="Überblick">
            <BereichFehlerRand titel="Zu tun aus den Bestellungen">
              <Suspense fallback={<BereichLaden titel="Zu tun aus den Bestellungen" zeilen={2} />}>
                <TodoKarte orders={orders} today={today} radarP={radarP} />
              </Suspense>
            </BereichFehlerRand>
            <div className="bst-card">
              <h3>Meistverkauft letzte 7 Tage</h3>
              {top.length === 0 ? <p className="bst-sub">In den letzten 7 Tagen noch nichts verkauft.</p> : top.map((t) => (
                <div key={t.key} className="bst-li"><span>{t.label}</span><em>{t.qty} Stück · {eur(t.revenue)}</em></div>
              ))}
            </div>
            {basket && (
              <BereichFehlerRand titel="Warenkorb">
                <Suspense fallback={<BereichLaden titel="Warenkorb" zeilen={3} />}>
                  <WarenkorbKarte basket={basket} yearsP={basketP} />
                </Suspense>
              </BereichFehlerRand>
            )}
          </aside>
          </div>
        )}
        {privat.length > 0 && (
          <section className="bst-card" aria-label="Privatverkäufe">
            <h3>Privatverkäufe ({privat.length})</h3>
            <p className="bst-sub">Kein Sammelkartenartikel, keine Rechnung: diese Bestellungen stehen nur hier. Sie zählen in keine Summe, Statistik, Prognose oder Steuer. Gesamt in diesem Zeitraum: {eur(privat.reduce((sum, o) => sum + o.rating.revenue + o.rating.shippingIncome, 0))} Umsatz.</p>
            <div className="bst-list">
              {privat.map((o) => (
                <Link key={o.id} href={`/bestellungen/${o.id}`} className="bst-item">
                  <span className="t">{dayKey(o.placedAt).slice(8, 10)}.{dayKey(o.placedAt).slice(5, 7)}. {timeFmt.format(new Date(o.placedAt))}<span className="bst-m"> Uhr</span></span>
                  <span className="bst-name" title={o.items.map((it) => `${it.qty}× ${it.title}`).join("\n")}>{o.items.map((it) => `${it.qty > 1 ? `${it.qty}× ` : ""}${it.title}`).join(", ")}</span>
                  <span className="bst-sub bst-c-rev">{eur(o.rating.revenue + o.rating.shippingIncome)}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
        {older > 0 && (
          <BereichFehlerRand titel="Ältere Monate">
            <Suspense fallback={<BereichLaden titel="Ältere Monate" zeilen={3} />}>
              <AelterMonate rowsP={monthRowsP} older={older} since={since} spiel={spiel} />
            </Suspense>
          </BereichFehlerRand>
        )}
      </div>
      <Suspense fallback={null}>
        <Fusszeile m={m} teile={[planP, radarP, monthRowsP, purchaseP, basketP]} />
      </Suspense>
    </AppShell>
  );
}
