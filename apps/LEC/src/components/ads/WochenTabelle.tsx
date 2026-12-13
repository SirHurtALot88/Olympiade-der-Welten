"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import type { WeekChangeView, WeekView } from "@/lib/ads/weeksLoad";
import type { Delta } from "@/lib/ads/vergleich";
import { EuroDelta } from "./VergleichKarten";

const nf = (n: number, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = (n: number) => `${nf(n, 2)} €`;
const pct = (n: number | null, d = 1) => (n === null ? "–" : `${nf(n, d)} %`);
const rate = (n: number | null) => (n === null ? "–" : `${nf(n, 1)} %`);

/** Veränderung gegen die Vorwoche als kleiner Zusatz unter der Zahl (Prozent oder Punkte). */
function Delta({ v, unit = "%", good = "up" }: { v: number | null | undefined; unit?: "%" | "Pkt."; good?: "up" | "down" | "none" }) {
  if (v === null || v === undefined || !Number.isFinite(v)) return null;
  const r = Math.round(v * 10) / 10;
  if (r === 0) return <small className="wo-delta">±0 {unit}</small>;
  const up = r > 0;
  const cls = good === "none" ? "" : (up ? good === "up" : good === "down") ? "wo-good" : "wo-bad";
  return (
    <small className={`wo-delta ${cls}`}>
      {up ? "+" : "−"}
      {nf(Math.abs(r), unit === "%" ? 0 : 1)} {unit}
    </small>
  );
}

type WeekKey = "key" | "actualRate" | "rateMin" | "rateMax" | "impressions" | "clicks" | "ctr" | "adSold" | "organicSold" | "revenue" | "fees" | "dkalk" | "roas";

function weekValue(w: WeekView, k: WeekKey, vg: Record<string, Delta>): number | string {
  switch (k) {
    case "key": return w.key;
    case "actualRate": return w.actualRate ?? -Infinity;
    case "rateMin": return w.rateMin ?? -Infinity;
    case "rateMax": return w.rateMax ?? -Infinity;
    case "impressions": return w.stats.adImpressions;
    case "clicks": return w.stats.adClicks;
    case "ctr": return w.clickRate ?? -Infinity;
    case "adSold": return w.stats.adSold;
    case "organicSold": return w.stats.organicSold;
    case "revenue": return w.stats.adRevenue;
    case "fees": return w.stats.adFees;
    case "dkalk": return vg[w.key]?.kalk ?? -Infinity;
    case "roas": return w.roas ?? -Infinity;
  }
}

type ChangeKey = "name" | "step" | "impBefore" | "impAfter" | "impDelta" | "soldBefore" | "soldAfter" | "feeBefore" | "feeAfter";

function changeValue(c: WeekChangeView, k: ChangeKey): number | string {
  const imp = (s: WeekChangeView["before"]) => (s ? s.adImpressions : -1);
  const sold = (s: WeekChangeView["before"]) => (s ? s.adSold + s.organicSold : -1);
  switch (k) {
    case "name": return c.name.toLowerCase();
    case "step": return c.to - c.from;
    case "impBefore": return imp(c.before);
    case "impAfter": return imp(c.after);
    case "impDelta": return c.before && c.after && c.before.adImpressions > 0 ? c.after.adImpressions / c.before.adImpressions : -Infinity;
    case "soldBefore": return sold(c.before);
    case "soldAfter": return sold(c.after);
    case "feeBefore": return c.before ? c.before.adFees : -1;
    case "feeAfter": return c.after ? c.after.adFees : -1;
  }
}

function useSort<K extends string>(first: K, firstAsc: boolean) {
  const [key, setKey] = useState<K>(first);
  const [asc, setAsc] = useState(firstAsc);
  const th = (k: K, label: string, num = false) => (
    <th className={num ? "num" : undefined} aria-sort={key === k ? (asc ? "ascending" : "descending") : undefined}>
      <button type="button" className="ads-sort" onClick={() => (key === k ? setAsc(!asc) : (setKey(k), setAsc(k === "name")))}>
        {label}
        {key === k ? (asc ? " ▲" : " ▼") : ""}
      </button>
    </th>
  );
  return { key, asc, th };
}

const order = <T,>(list: T[], value: (t: T) => number | string, asc: boolean) =>
  [...list].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    const c = typeof x === "string" && typeof y === "string" ? x.localeCompare(y, "de") : (x as number) - (y as number);
    return asc ? c : -c;
  });

function Aenderungen({ changes }: { changes: WeekChangeView[] }) {
  const { key, asc, th } = useSort<ChangeKey>("step", true);
  const sorted = useMemo(() => order(changes, (c) => changeValue(c, key), asc), [changes, key, asc]);
  if (changes.length === 0) return <p className="bst-sub">In dieser Woche wurde kein Satz geändert.</p>;
  const soldOf = (s: WeekChangeView["before"]) => (s ? nf(s.adSold + s.organicSold) : "–");
  return (
    <div className="tax-scroll">
      <table className="tax-table wo-inner">
        <thead>
          <tr>
            {th("name", "Artikel")}
            {th("step", "Satz alt → neu", true)}
            <th>Grund</th>
            {th("impBefore", "Impr. Vorwoche", true)}
            {th("impAfter", "Impr. diese Woche", true)}
            {th("impDelta", "Veränderung", true)}
            {th("soldBefore", "Verkauft Vorwoche", true)}
            {th("soldAfter", "Verkauft diese Woche", true)}
            {th("feeBefore", "Gebühr Vorwoche", true)}
            {th("feeAfter", "Gebühr diese Woche", true)}
          </tr>
        </thead>
        <tbody>
          {sorted.map((c) => {
            const p = c.before && c.after && c.before.adImpressions > 0 ? (c.after.adImpressions / c.before.adImpressions - 1) * 100 : null;
            return (
              <tr key={c.articleId}>
                <td><Link href={`/sortiment?artikel=${encodeURIComponent(c.articleId)}`} title="Artikel öffnen: dort steht der Anzeigen-Verlauf">{c.name}</Link></td>
                <td className="num">
                  <span className={`bst-pill ${c.to < c.from ? "good" : "warn"}`}>
                    {nf(c.from, 1)} → {nf(c.to, 1)} %
                  </span>
                </td>
                <td className="ads-reason">{c.reason ?? "–"}</td>
                <td className="num">{c.before ? nf(c.before.adImpressions) : "–"}</td>
                <td className="num">{c.after ? nf(c.after.adImpressions) : "–"}</td>
                <td className="num"><Delta v={p} good="none" /></td>
                <td className="num">{soldOf(c.before)}</td>
                <td className="num">{soldOf(c.after)}</td>
                <td className="num">{c.before ? eur(c.before.adFees) : "–"}</td>
                <td className="num">{c.after ? eur(c.after.adFees) : "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Wochentabelle (neueste oben, sortierbar) mit aufklappbarer Auswertung und den in der Woche geänderten Artikeln. */
export function WochenTabelle({ weeks, vergleich = {} }: { weeks: WeekView[]; /** Mehrkosten/Ersparnis je Woche (Schlüssel: Montag). */ vergleich?: Record<string, Delta> }) {
  const { key, asc, th } = useSort<WeekKey>("key", false);
  const [open, setOpen] = useState<string | null>(weeks[0]?.key ?? null);
  const sorted = useMemo(() => order(weeks, (w) => weekValue(w, key, vergleich), asc), [weeks, key, asc, vergleich]);
  return (
    <div className="tax-scroll">
      <table className="tax-table wo-table">
        <thead>
          <tr>
            {th("key", "Woche")}
            {th("actualRate", "Ø Satz tatsächlich", true)}
            {th("rateMin", "Satz niedrigster", true)}
            {th("rateMax", "Satz höchster", true)}
            {th("impressions", "Impressions", true)}
            {th("clicks", "Klicks", true)}
            {th("ctr", "Klickrate", true)}
            {th("adSold", "Verkauft Anzeige", true)}
            {th("organicSold", "Verkauft organisch", true)}
            {th("revenue", "Anzeigenumsatz", true)}
            {th("fees", "Gebühr", true)}
            {th("dkalk", "Δ € gg. Kalk", true)}
            {th("roas", "ROAS", true)}
          </tr>
        </thead>
        <tbody>
          {sorted.map((w) => {
            const isOpen = open === w.key;
            const d = w.delta;
            return (
              <Fragment key={w.key}>
                <tr className={`wo-row ${isOpen ? "open" : ""}`}>
                  <td>
                    <button type="button" className="ads-sort wo-toggle" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : w.key)}>
                      {isOpen ? "▾" : "▸"} {w.label}
                    </button>
                    {w.changes.length > 0 && <span className="bst-pill warn wo-chg" title="Artikel mit Satzänderung in dieser Woche">{w.changes.length} geändert</span>}
                  </td>
                  <td className="num">{rate(w.actualRate)}<Delta v={d?.actualRate} unit="Pkt." good="none" /></td>
                  <td className="num" title="Eingestellter Satz (Stand Wochenende) der Angebote mit Anzeigen-Impressions">{rate(w.rateMin)}</td>
                  <td className="num" title="Eingestellter Satz (Stand Wochenende) der Angebote mit Anzeigen-Impressions">{rate(w.rateMax)}{w.rateAvg !== null && <small className="wo-delta">Ø {nf(w.rateAvg, 1)} %</small>}</td>
                  <td className="num">{nf(w.stats.adImpressions)}<Delta v={d?.impressions} /></td>
                  <td className="num">{nf(w.stats.adClicks)}<Delta v={d?.clicks} /></td>
                  <td className="num">{pct(w.clickRate, 2)}</td>
                  <td className="num">{nf(w.stats.adSold)}</td>
                  <td className="num">{nf(w.stats.organicSold)}<Delta v={d?.sold} /></td>
                  <td className="num">{eur(w.stats.adRevenue)}<Delta v={d?.revenue} /></td>
                  <td className="num">{eur(w.stats.adFees)}<Delta v={d?.fees} good="none" /></td>
                  <td className="num" title="Mehrkosten (+) oder Ersparnis (−) gegen den Kalk-Satz: (tatsächlicher Satz − Kalk-Satz) × Anzeigenumsatz"><EuroDelta v={vergleich[w.key]?.kalk} /></td>
                  <td className="num">{w.roas === null ? "–" : nf(w.roas, 1)}</td>
                </tr>
                {isOpen && (
                  <tr className="wo-detail">
                    <td colSpan={13}>
                      <h4>Auswertung {w.label}</h4>
                      <ul className="wo-list">
                        {w.review.map((b, i) => <li key={i}>{b}</li>)}
                      </ul>
                      <h4>Diese Woche geändert</h4>
                      <Aenderungen changes={w.changes} />
                      <p className="bst-foot">
                        {nf(w.offers)} Angebote mit Zahlen. Satz niedrigster/höchster: eingestellter Satz zum Wochenende (Verlauf der Sätze), tatsächlicher Satz: Gebühr ÷ Anzeigenumsatz. „Verkauft organisch“ zählt die eigenen Verkäufe
                        der Woche ohne die über Anzeigen. Prozentzahlen unter den Zahlen: Veränderung gegen die Vorwoche.
                      </p>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
