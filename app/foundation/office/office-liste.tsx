"use client";

/**
 * Gemeinsame Bausteine der Office-Ansichten Prämien, Bilanz und Kabine: Spielerzelle (Bild und Name in Klassenfarbe),
 * sortierbarer Tabellenkopf und die Sortierung selbst. Stil: `office-liste.css` (Namensraum `ol-`), Tafeln aus `office-vorstand.css`.
 */

import { useState, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { SpielerLink } from "@/components/foundation/broadcast";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

import "./office-vorstand.css";
import "./office-liste.css";

export type Sortierung<S extends string> = { spalte: S; abwaerts: boolean };

/** Sortierzustand einer Tabelle. Zahlenspalten starten absteigend, Textspalten (`aufsteigend`) von A nach Z. */
export function useSortierung<S extends string>(start: Sortierung<S>, aufsteigend: readonly S[] = []) {
  const [sort, setSort] = useState<Sortierung<S>>(start);
  const waehle = (spalte: S) => setSort((s) => (s.spalte === spalte ? { spalte, abwaerts: !s.abwaerts } : { spalte, abwaerts: !aufsteigend.includes(spalte) }));
  return { sort, waehle };
}

/** Sortiert nach Zahl oder Text; leere Werte stehen immer unten, bei Gleichstand nach Name. */
export function sortiereZeilen<T>(zeilen: readonly T[], wert: (z: T) => number | string | null, abwaerts: boolean, name: (z: T) => string): T[] {
  const richtung = abwaerts ? -1 : 1;
  return [...zeilen].sort((a, b) => {
    const x = wert(a);
    const y = wert(b);
    if (x == null || y == null) {
      if (x == null && y == null) return name(a).localeCompare(name(b), "de");
      return x == null ? 1 : -1;
    }
    const c = typeof x === "string" ? x.localeCompare(String(y), "de") : x - (y as number);
    return c * richtung || name(a).localeCompare(name(b), "de");
  });
}

export function SortKopf<S extends string>({
  spalte,
  sort,
  waehle,
  children,
  klasse = "",
  hinweis,
}: {
  spalte: S;
  sort: Sortierung<S>;
  waehle: (spalte: S) => void;
  children: ReactNode;
  klasse?: string;
  hinweis?: string;
}) {
  const an = sort.spalte === spalte;
  return (
    <th className={klasse} aria-sort={an ? (sort.abwaerts ? "descending" : "ascending") : "none"}>
      <button type="button" onClick={() => waehle(spalte)} data-bc-tip={hinweis}>
        {children}
        {an ? <span aria-hidden="true">{sort.abwaerts ? " ▼" : " ▲"}</span> : null}
      </button>
    </th>
  );
}

/** Bild, Name in Klassenfarbe und was dahinter stehen soll (Klasse, Marke). */
export function SpielerZelle({ playerId, name, portrait, className, children }: { playerId?: string | null; name: string; portrait: string | null; className: string; children?: ReactNode }) {
  const farbe = klassenKartenfarbe(className)?.farbe;
  return (
    <span className="ol-spieler">
      <SpielerBildLink id={playerId}>
        <OptimizedMediaImage src={portrait} alt="" className="ol-spieler__bild" fallback={<span className="ol-spieler__ohne" aria-hidden="true" />} />
      </SpielerBildLink>
      <b style={farbe ? { color: farbe } : undefined}>
        <SpielerLink id={playerId} als="span">{name}</SpielerLink>
      </b>
      {children}
    </span>
  );
}
