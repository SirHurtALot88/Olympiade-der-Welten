"use client";

import { useState, type ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { Bereich } from "@/lib/foundation/spielerprofil-vergleich-modell";
import { istGenau, mitteVon } from "@/lib/foundation/spielerprofil-vergleich-modell";
import type { Spanne } from "@/lib/scouting/scout-spanne";
import { zahl } from "../bausteine";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { SpanneKaestchen } from "../stufen-anzeige";
import type { StartFelder } from "../start/start-felder";

/** „72“ bzw. „66 bis 73“. */
export function bereichText(b: Bereich | null, stellen = 0, leer = "—"): string {
  if (!b) return leer;
  return istGenau(b) || zahl(b.von, stellen) === zahl(b.bis, stellen) ? zahl(b.von, stellen) : `${zahl(b.von, stellen)} bis ${zahl(b.bis, stellen)}`;
}

/** Beitragssumme: „+64“ bzw. „+61 bis +221“. */
export function summeText(b: Bereich): string {
  return istGenau(b) || zahl(b.von) === zahl(b.bis) ? `+${zahl(b.von)}` : `+${zahl(b.von)} bis +${zahl(b.bis)}`;
}

/** Geld: „6,0 C“ bzw. „24,5 bis 26,0 C“. */
export function bereichGeld(b: Bereich | null, stellen = 1, leer = "—"): string {
  if (!b) return leer;
  const z = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
  return istGenau(b) || z(b.von) === z(b.bis) ? `${z(b.von)} C` : `${z(b.von)} bis ${z(b.bis)} C`;
}

/** Unsicheres wird unterstrichen gestrichelt, damit man es vom Genauen unterscheidet. */
export function Unscharf({ b, children }: { b: Bereich | null; children: ReactNode }) {
  return b && !istGenau(b) ? <span className="vgl-unscharf">{children}</span> : <>{children}</>;
}

/** Eignung oder Stärke im Kästchen der gewählten Skala; ein Bereich steht als Spanne im gestrichelten Kästchen. */
export function EignungKaestchen({ wert, feld, felder, klasse, skala }: { wert: Bereich | null; feld: readonly number[] | undefined; felder: StartFelder; klasse?: string; skala?: "fest" }) {
  if (!wert) return <span className="vgl-frage">?</span>;
  if (!istGenau(wert)) {
    const spanne: Spanne = { von: Math.round(wert.von), bis: Math.round(wert.bis), exakt: false };
    return <SpanneKaestchen spanne={spanne} skala={skala ?? felder.skala} feld={feld} feldName={felder.feldName} className={klasse} />;
  }
  return <WertKaestchen wert={wert.von} skala={skala ?? felder.skala} feld={feld} feldName={felder.feldName} className={klasse} />;
}

/** Zeile in einer Hover-Karte: Beschriftung links, Wert rechts. */
export function HoverZeile({ links, rechts }: { links: ReactNode; rechts: ReactNode }) {
  return (
    <div className="vgl-hz">
      <span>{links}</span>
      <b>{rechts}</b>
    </div>
  );
}

export function HoverInhalt({ titel, zeilen, fuss }: { titel: ReactNode; zeilen: Array<[ReactNode, ReactNode]>; fuss?: ReactNode }) {
  return (
    <>
      <div className="bc-hk__kopf">
        <b>{titel}</b>
      </div>
      {zeilen.map(([l, r], i) => (
        <HoverZeile key={i} links={l} rechts={r} />
      ))}
      {fuss ? <div className="vgl-hfuss">{fuss}</div> : null}
    </>
  );
}

/** Tabellenzeile mit Hover-Karte (ohne `inhalt` schlicht die Zeile). */
export function HoverReihe({ inhalt, className, children, testId }: { inhalt: ReactNode | null; className: string; children: ReactNode; testId?: string }) {
  return (
    <HoverKarte<HTMLDivElement> inhalt={inhalt}>
      {(p) => (
        <div className={className} role="row" data-testid={testId} {...p}>
          {children}
        </div>
      )}
    </HoverKarte>
  );
}

export type Sortierung = { spalte: string; ab: boolean } | null;

/** Klick auf einen Spaltenkopf: absteigend, aufsteigend, wieder Ausgangsreihenfolge. */
export function useSortierung() {
  const [sort, setSort] = useState<Sortierung>(null);
  const klick = (spalte: string) => setSort((s) => (s?.spalte !== spalte ? { spalte, ab: true } : s.ab ? { spalte, ab: false } : null));
  return { sort, klick };
}

export function sortiert<T>(zeilen: readonly T[], sort: Sortierung, wert: (zeile: T, spalte: string) => number | string | Bereich | null): T[] {
  if (!sort) return [...zeilen];
  const schluessel = (z: T) => {
    const w = wert(z, sort.spalte);
    return w != null && typeof w === "object" ? mitteVon(w) : w;
  };
  return [...zeilen].sort((a, b) => {
    const x = schluessel(a);
    const y = schluessel(b);
    // Unbekanntes steht immer hinten.
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
    const d = typeof x === "string" || typeof y === "string" ? String(y).localeCompare(String(x), "de") : y - x;
    return sort.ab ? d : -d;
  });
}

export function SortKopf({ spalte, sort, klick, children, className }: { spalte: string; sort: Sortierung; klick: (s: string) => void; children: ReactNode; className?: string }) {
  const an = sort?.spalte === spalte;
  return (
    <button type="button" className={`vgl-kopfknopf${an ? " is-an" : ""}${className ? ` ${className}` : ""}`} onClick={() => klick(spalte)} data-testid={`vergleich-sort-${spalte}`}>
      {children}
      {an ? <i aria-hidden>{sort.ab ? "▼" : "▲"}</i> : null}
    </button>
  );
}

/** Der Strich vor dem Namen: A durchgezogen, B gestrichelt, C gepunktet. */
export function Linie({ seite }: { seite: "a" | "b" | "c" }) {
  return <u className={`vgl-linie is-${seite}`} aria-hidden />;
}
