"use client";

/** Alle Wechsel als sortierbare Tabelle: Saison, Zeitpunkt, von, nach, Ablöse. Was nicht gespeichert ist, steht als „–“. */
import { useState } from "react";

import type { KarriereWechsel } from "@/lib/foundation/spielerprofil-karriere-typen";
import { de, Nix } from "./teile";

const SPALTEN = [
  { k: "saison", kopf: "Saison" },
  { k: "zeit", kopf: "Wann" },
  { k: "von", kopf: "Von" },
  { k: "nach", kopf: "Nach" },
  { k: "abloese", kopf: "Ablöse" },
] as const;
type SpalteId = (typeof SPALTEN)[number]["k"];

const wert = (w: KarriereWechsel, k: SpalteId): number | string | null => (k === "saison" ? w.sortierung : k === "abloese" ? w.abloese : w[k]);

export function WechselListe({ eintraege }: { eintraege: KarriereWechsel[] }) {
  const [sort, setSort] = useState<{ k: SpalteId; auf: boolean }>({ k: "saison", auf: false });
  if (eintraege.length === 0) return <div className="kr-leer">Keine Wechsel gespeichert.</div>;
  const liste = [...eintraege].sort((a, b) => {
    const x = wert(a, sort.k);
    const y = wert(b, sort.k);
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
    const r = typeof x === "string" || typeof y === "string" ? String(x).localeCompare(String(y), "de") : x - y;
    return sort.auf ? r : -r;
  });
  return (
    <div className="kr-wl" data-testid="karriere-wechsel">
      <table>
        <thead>
          <tr>
            {SPALTEN.map((s) => (
              <th key={s.k} aria-sort={sort.k === s.k ? (sort.auf ? "ascending" : "descending") : undefined}>
                <button type="button" onClick={() => setSort((v) => ({ k: s.k, auf: v.k === s.k ? !v.auf : s.k === "von" || s.k === "nach" }))}>
                  {s.kopf}
                  {sort.k === s.k ? (sort.auf ? " ▴" : " ▾") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {liste.map((w) => (
            <tr key={w.id}>
              <td>S{w.saisonNr}</td>
              <td>{w.zeit ?? <Nix />}</td>
              <td className="kr-wl__klub" title={w.von ?? undefined}>{w.von ?? <Nix />}</td>
              <td className="kr-wl__klub" title={w.nach ?? undefined}>{w.nach ?? <Nix />}</td>
              <td>{w.abloese == null ? <Nix /> : w.abloese === 0 ? "ablösefrei" : `${de(w.abloese)} C`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
