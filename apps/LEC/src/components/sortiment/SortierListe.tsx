"use client";

import { useMemo, useState } from "react";

/** Eine Spalte der Liste: Wert zum Sortieren und Exportieren, Text zur Anzeige. */
export interface ListeSpalte {
  key: string;
  label: string;
  /** Zahl rechtsbündig, sortiert numerisch. */
  num?: boolean;
  /** Spalte kommt in den CSV-Export (Standard: ja). */
  csv?: boolean;
}

export type ListeZeile = { id: string; cells: Record<string, string | number | null>; text?: Record<string, string> };

const csvCell = (v: string | number | null): string => {
  const t = v === null ? "" : typeof v === "number" ? String(v).replace(".", ",") : v;
  return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/**
 * Sortierbare Liste zum Abarbeiten mit CSV-Export (Excel-Deutsch: Semikolon, mit BOM). Die Zeilen kommen fertig vom Server;
 * `text` überschreibt nur die Anzeige, sortiert und exportiert wird der Rohwert aus `cells`.
 */
export function SortierListe({ spalten, zeilen, csvName, leer }: { spalten: ListeSpalte[]; zeilen: ListeZeile[]; csvName: string; leer: string }) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const sorted = useMemo(() => {
    if (!sort) return zeilen;
    const k = sort.key;
    return [...zeilen].sort((a, b) => {
      const x = a.cells[k] ?? null;
      const y = b.cells[k] ?? null;
      if (x === y) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "de");
      return c * sort.dir;
    });
  }, [zeilen, sort]);

  function exportCsv() {
    const cols = spalten.filter((s) => s.csv !== false);
    const lines = [cols.map((c) => csvCell(c.label)).join(";"), ...sorted.map((z) => cols.map((c) => csvCell(z.cells[c.key] ?? null)).join(";"))];
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = csvName;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (zeilen.length === 0) return <p className="bst-sub">{leer}</p>;
  return (
    <div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", margin: "6px 0" }}>
        <button type="button" className="bst-btn" onClick={exportCsv}>
          Als CSV speichern
        </button>
        <span className="bst-sub">{zeilen.length.toLocaleString("de-DE")} Zeilen</span>
      </div>
      <div className="tax-scroll">
        <table className="tax-table">
          <thead>
            <tr>
              {spalten.map((s) => (
                <th key={s.key} className={s.num ? "num" : undefined} aria-sort={sort?.key === s.key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                  <button type="button" className="bst-btn" style={{ all: "unset", cursor: "pointer" }} onClick={() => setSort((p) => (p?.key === s.key ? { key: s.key, dir: p.dir === 1 ? -1 : 1 } : { key: s.key, dir: 1 }))}>
                    {s.label}
                    {sort?.key === s.key ? (sort.dir === 1 ? " ▲" : " ▼") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((z) => (
              <tr key={z.id}>
                {spalten.map((s) => (
                  <td key={s.key} className={s.num ? "num" : undefined}>
                    {z.text?.[s.key] ?? (typeof z.cells[s.key] === "number" ? (z.cells[s.key] as number).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : (z.cells[s.key] ?? ""))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
