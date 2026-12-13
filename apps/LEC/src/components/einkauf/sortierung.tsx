"use client";

import { useMemo, useState } from "react";

/** Sortierbare Tabellen des Einkauf-Radars (Spaltenkopf mit Pfeil); gemeinsam für Radar und „Gefragt und fehlt“. */
export type Dir = "asc" | "desc";
export interface Col<T> {
  key: string;
  label: string;
  num?: boolean;
  /** Sortierwert; fehlt = Spalte nicht sortierbar. */
  value?: (r: T) => string | number;
  /** Erste Richtung beim Klick; Standard: Zahlen absteigend, Text aufsteigend. */
  first?: Dir;
}

export function useSortierung<T>(rows: T[], cols: Col<T>[], startKey: string, startDir: Dir) {
  const [sort, setSort] = useState<{ key: string; dir: Dir }>({ key: startKey, dir: startDir });
  const sorted = useMemo(() => {
    const f = cols.find((c) => c.key === sort.key)?.value;
    if (!f) return rows;
    const m = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = f(a);
      const y = f(b);
      return (typeof x === "string" && typeof y === "string" ? x.localeCompare(y, "de") : (x as number) - (y as number)) * m;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort]);
  const kopf = (c: Col<T>) => (
    <th key={c.key} className={c.num ? "n" : undefined} aria-sort={sort.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      {c.value ? (
        <button type="button" className="eik-sort" onClick={() => setSort((s) => (s.key === c.key ? { key: c.key, dir: s.dir === "asc" ? "desc" : "asc" } : { key: c.key, dir: c.first ?? (c.num ? "desc" : "asc") }))}>
          {c.label}
          {sort.key === c.key ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}
        </button>
      ) : (
        c.label
      )}
    </th>
  );
  return { sorted, kopf };
}

