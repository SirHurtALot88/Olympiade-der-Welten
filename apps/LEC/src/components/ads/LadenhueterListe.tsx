"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { LadenhueterArtikel } from "@/lib/ads/ladenhueterWerbungLoad";

type Key = "name" | "arm" | "satz" | "preis" | "impressions" | "klicks" | "verkaeufe";
const SPALTEN: { key: Key; label: string; num?: boolean }[] = [
  { key: "name", label: "Artikel" },
  { key: "arm", label: "Arm", num: true },
  { key: "satz", label: "Satz jetzt", num: true },
  { key: "preis", label: "Preis", num: true },
  { key: "impressions", label: "Impr. seit Start", num: true },
  { key: "klicks", label: "Klicks seit Start", num: true },
  { key: "verkaeufe", label: "Verk. seit Start", num: true },
];
const nf = (n: number, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });

/** Sortierbare Artikelliste des Ladenhüter-Tests, nur Anzeige; Klick auf den Namen öffnet das Artikel-Detail im Sortiment. */
export function LadenhueterListe({ artikel }: { artikel: LadenhueterArtikel[] }) {
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: "impressions", dir: -1 });
  const sorted = useMemo(
    () =>
      [...artikel].sort((a, b) => {
        const x = a[sort.key];
        const y = b[sort.key];
        if (x === y) return 0;
        if (x === null) return 1;
        if (y === null) return -1;
        const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "de");
        return c * sort.dir;
      }),
    [artikel, sort],
  );
  return (
    <div className="tax-scroll">
      <table className="tax-table">
        <thead>
          <tr>
            {SPALTEN.map((s) => (
              <th key={s.key} className={s.num ? "num" : undefined} aria-sort={sort.key === s.key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                <button type="button" style={{ all: "unset", cursor: "pointer" }} onClick={() => setSort((p) => (p.key === s.key ? { key: s.key, dir: p.dir === 1 ? -1 : 1 } : { key: s.key, dir: s.key === "name" ? 1 : -1 }))}>
                  {s.label}
                  {sort.key === s.key ? (sort.dir === 1 ? " ▲" : " ▼") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((a) => (
            <tr key={a.articleId}>
              <td>
                <Link href={`/sortiment?artikel=${encodeURIComponent(a.articleId)}`}>{a.name}</Link>
              </td>
              <td className="num">{a.arm} %</td>
              <td className="num">{nf(a.satz, 1)} %</td>
              <td className="num">{a.preis === null ? "–" : `${nf(a.preis, 2)} €`}</td>
              <td className="num">{nf(a.impressions)}</td>
              <td className="num">{nf(a.klicks)}</td>
              <td className="num">{nf(a.verkaeufe)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
