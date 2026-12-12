"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ArtikelVergleich, VergleichSeite } from "@/lib/ads/vergleichLoad";
import type { BandAuswertung } from "@/lib/ads/vergleich";

const nf = (n: number, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = (n: number) => `${nf(n, 2)} €`;
/** Mehrkosten/Ersparnis mit Vorzeichen: positiv = Mehrkosten (rot), negativ = Ersparnis (grün). */
export function EuroDelta({ v }: { v: number | null | undefined }) {
  if (v === null || v === undefined) return <>–</>;
  const t = `${v > 0 ? "+" : v < 0 ? "−" : "±"}${nf(Math.abs(v), 2)} €`;
  return <span className={v > 0 ? "wo-bad" : v < 0 ? "wo-good" : undefined}>{t}</span>;
}

type Sort<K extends string> = { key: K; asc: boolean };
function useSort<K extends string>(key: K, asc: boolean) {
  const [s, setS] = useState<Sort<K>>({ key, asc });
  const th = (k: K, label: string, num = true) => (
    <th className={num ? "num" : undefined} aria-sort={s.key === k ? (s.asc ? "ascending" : "descending") : undefined}>
      <button type="button" className="ads-sort" onClick={() => setS(s.key === k ? { key: k, asc: !s.asc } : { key: k, asc: k === "name" })}>
        {label}
        {s.key === k ? (s.asc ? " ▲" : " ▼") : ""}
      </button>
    </th>
  );
  return { s, th };
}
const cmp = (x: number | string | null, y: number | string | null, asc: boolean) => {
  const a = x ?? -Infinity;
  const b = y ?? -Infinity;
  const c = typeof a === "string" && typeof b === "string" ? a.localeCompare(b, "de") : (a as number) - (b as number);
  return asc ? c : -c;
};

/** Kopfzeile: Mehrkosten/Ersparnis seit Start gegen den Kalk-Satz und gegen den Satz vorher. */
export function VergleichKopf({ v }: { v: VergleichSeite }) {
  return (
    <p className="bst-sub" data-testid="vergleich-kopf">
      Seit Start: Mehrkosten/Ersparnis gegen Kalk-Satz {nf(v.kalkSatz, 1)} %: <b><EuroDelta v={v.gesamt.kalk} /></b>; gegen Satz vorher: <b><EuroDelta v={v.gesamt.vorher} /></b>{" "}
      <small>(positiv = Mehrkosten, negativ = Ersparnis)</small>
    </p>
  );
}

type ArtKey = "name" | "wochen" | "vorherSatz" | "kalk" | "vorher";

/** Artikel mit LEC-Satzänderung: Summe gegen Kalk-Satz und gegen den Satz vorher, verlinkt auf den Artikel-Drawer (dort steht der Anzeigen-Verlauf). */
export function ArtikelVergleichTabelle({ artikel }: { artikel: ArtikelVergleich[] }) {
  const { s, th } = useSort<ArtKey>("kalk", false);
  const list = useMemo(() => artikel.filter((a) => a.geaendert), [artikel]);
  const sorted = useMemo(() => [...list].sort((a, b) => cmp(a[s.key], b[s.key], s.asc)), [list, s]);
  if (list.length === 0) return <p className="bst-sub">Noch kein Artikel mit Satzänderung.</p>;
  return (
    <div className="tax-scroll">
      <table className="tax-table">
        <thead>
          <tr>
            {th("name", "Artikel", false)}
            {th("wochen", "Wochen")}
            {th("vorherSatz", "Satz vorher")}
            {th("kalk", "Δ € gg. Kalk")}
            {th("vorher", "Δ € gg. Satz vorher")}
          </tr>
        </thead>
        <tbody>
          {sorted.slice(0, 100).map((a) => (
            <tr key={a.articleId}>
              <td><Link href={`/sortiment?artikel=${encodeURIComponent(a.articleId)}`} title="Artikel öffnen: dort steht der Anzeigen-Verlauf">{a.name}</Link></td>
              <td className="num">{a.wochen}</td>
              <td className="num">{a.vorherSatz === null ? "–" : `${nf(a.vorherSatz, 1)} %`}</td>
              <td className="num"><EuroDelta v={a.kalk} /></td>
              <td className="num"><EuroDelta v={a.vorher} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {list.length > 100 && <p className="bst-foot">Die ersten 100 von {list.length} Artikeln.</p>}
    </div>
  );
}

type BandKey = "band" | "n" | "imp" | "clk" | "ctr" | "sold" | "conv" | "satz" | "je";
const bandValue = (b: BandAuswertung, k: BandKey): number | null => {
  switch (k) {
    case "band": return b.band.from;
    case "n": return b.angebotWochen;
    case "imp": return b.avgImpressions;
    case "clk": return b.avgClicks;
    case "ctr": return b.klickrate;
    case "sold": return b.avgSold;
    case "conv": return b.conversion;
    case "satz": return b.tatsaechlich;
    case "je": return b.gebuehrJeStueck;
  }
};

/** „Welcher Satz bringt was“: Satzband gegen Sichtbarkeit, Klicks und Verkäufe, filterbar nach Preisklasse. */
export function SatzAuswertung({ baender, klassen }: { baender: VergleichSeite["baender"]; klassen: VergleichSeite["klassen"] }) {
  const [klasse, setKlasse] = useState("alle");
  const { s, th } = useSort<BandKey>("band", true);
  const rows = useMemo(() => [...(baender[klasse] ?? baender.alle)].sort((a, b) => cmp(bandValue(a, s.key), bandValue(b, s.key), s.asc)), [baender, klasse, s]);
  const pc = (n: number | null, d = 2) => (n === null ? "–" : `${nf(n, d)} %`);
  const n1 = (n: number | null) => (n === null ? "–" : nf(n, 1));
  return (
    <>
      <div className="wo-filter" role="group" aria-label="Preisklasse">
        {[{ id: "alle", label: "Alle Preise" }, ...klassen].map((k) => (
          <button key={k.id} type="button" className={`chip${klasse === k.id ? " on" : ""}`} aria-pressed={klasse === k.id} onClick={() => setKlasse(k.id)}>
            {k.label}
          </button>
        ))}
      </div>
      <div className="tax-scroll">
        <table className="tax-table" data-testid="satz-auswertung">
          <thead>
            <tr>
              {th("band", "Satzband", false)}
              {th("n", "Angebot-Wochen")}
              {th("imp", "Ø Impressions")}
              {th("clk", "Ø Klicks")}
              {th("ctr", "Klickrate")}
              {th("sold", "Ø verkauft")}
              {th("conv", "Conversion")}
              {th("satz", "Ø Satz tatsächlich")}
              {th("je", "Gebühr je verkauftem Stück")}
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.band.id}>
                <td>{b.band.label}</td>
                <td className="num">{nf(b.angebotWochen)}</td>
                <td className="num">{n1(b.avgImpressions)}</td>
                <td className="num">{b.avgClicks === null ? "–" : nf(b.avgClicks, 2)}</td>
                <td className="num">{pc(b.klickrate)}</td>
                <td className="num">{b.avgSold === null ? "–" : nf(b.avgSold, 2)}</td>
                <td className="num">{pc(b.conversion, 1)}</td>
                <td className="num">{pc(b.tatsaechlich, 1)}</td>
                <td className="num">{b.gebuehrJeStueck === null ? "–" : eur(b.gebuehrJeStueck)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
