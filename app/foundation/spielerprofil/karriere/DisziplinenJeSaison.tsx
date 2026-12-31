"use client";

/** Jede Disziplin mit allen Saisons: PP und Starts. Kein Start steht als „·“, nicht gespeicherte Saisons als „–“. */
import { useEffect, useRef, useState } from "react";

import { PassendText } from "@/components/foundation/PassendText";
import type { KarriereDaten } from "@/lib/foundation/spielerprofil-karriere-typen";
import type { SichtZeile } from "./sicht";
import { de, DiszZeichen, Nix } from "./teile";

type Zelle = { pp: number | null; starts: number | null; bester: number | null };

export function DisziplinenJeSaison({ daten, zeilen }: { daten: KarriereDaten; zeilen: SichtZeile[] }) {
  const [sort, setSort] = useState<{ k: number | "label" | "summe"; auf: boolean }>({ k: "summe", auf: false });
  const rollen = useRef<HTMLDivElement>(null);
  // Die neueste Saison steht rechts und ist beim Öffnen sichtbar; Disziplin und Summe bleiben stehen.
  useEffect(() => {
    if (rollen.current) rollen.current.scrollLeft = rollen.current.scrollWidth;
  }, []);
  const saisons = [...new Set(zeilen.map((z) => z.saisonNr))].sort((a, b) => a - b);
  // Saisons, für die je Disziplin nichts gespeichert ist, obwohl er gespielt hat.
  const leer = new Set(saisons.filter((nr) => zeilen.filter((z) => z.saisonNr === nr).every((z) => z.disziplinen.length === 0 && (z.einsaetze ?? 0) > 0)));
  const je = Object.entries(daten.disziplinen).map(([id, d]) => {
    const zellen = new Map<number, Zelle>();
    for (const z of zeilen) {
      const x = z.disziplinen.find((e) => e.id === id);
      if (!x) continue;
      const alt = zellen.get(z.saisonNr);
      const summe = (a: number | null | undefined, b: number | null | undefined) => (a == null && b == null ? null : (a ?? 0) + (b ?? 0));
      const beste = [alt?.bester, x.bestRang].filter((n): n is number => n != null);
      zellen.set(z.saisonNr, { pp: summe(alt?.pp, x.pp), starts: summe(alt?.starts, x.starts), bester: beste.length ? Math.min(...beste) : null });
    }
    const pps = [...zellen.values()].map((c) => c.pp).filter((n): n is number => n != null);
    return { id, label: d.label, zellen, summe: pps.length ? pps.reduce((s, n) => s + n, 0) : null };
  });
  const bestritten = je.filter((d) => d.zellen.size > 0);
  bestritten.sort((a, b) => {
    if (sort.k === "label") return (sort.auf ? 1 : -1) * a.label.localeCompare(b.label, "de");
    const x = sort.k === "summe" ? a.summe : (a.zellen.get(sort.k)?.pp ?? null);
    const y = sort.k === "summe" ? b.summe : (b.zellen.get(sort.k)?.pp ?? null);
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
    return sort.auf ? x - y : y - x;
  });
  const kopf = (k: number | "label" | "summe", text: string) => (
    <th key={k} aria-sort={sort.k === k ? (sort.auf ? "ascending" : "descending") : undefined}>
      <button type="button" onClick={() => setSort((v) => ({ k, auf: v.k === k ? !v.auf : k === "label" }))}>
        {text}
        {sort.k === k ? (sort.auf ? " ▴" : " ▾") : ""}
      </button>
    </th>
  );
  return (
    <div className="kr-dj" ref={rollen} data-testid="karriere-disz-je-saison">
      <table>
        <thead>
          <tr>
            {kopf("label", "Disziplin")}
            {saisons.map((nr) => kopf(nr, `S${nr}`))}
            {kopf("summe", "PP")}
          </tr>
        </thead>
        <tbody>
          {bestritten.map((d) => (
            <tr key={d.id}>
              <td>
                <span className="kr-dname">
                  <DiszZeichen id={d.id} label={d.label} />
                  <PassendText as="span" mindest={0.75} className="kr-passt">
                    {d.label}
                  </PassendText>
                </span>
              </td>
              {saisons.map((nr) => {
                const c = d.zellen.get(nr);
                return (
                  <td key={nr} title={c ? `S${nr}: ${c.starts ?? "?"} Starts${c.bester != null ? `, bester Platz ${c.bester}` : ""}` : leer.has(nr) ? "Für diese Saison nicht je Disziplin gespeichert" : `S${nr}: kein Start`}>
                    {c ? (
                      <>
                        <b>{c.pp == null ? "–" : de(c.pp)}</b>
                        <small>{c.starts ?? "?"}×</small>
                      </>
                    ) : leer.has(nr) ? (
                      <Nix />
                    ) : (
                      <span className="kr-nix">·</span>
                    )}
                  </td>
                );
              })}
              <td>
                <b>{d.summe == null ? <Nix /> : de(d.summe)}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="kr-dj__hinweis">Je Saison: Player Points und Zahl der Starts.</p>
    </div>
  );
}
