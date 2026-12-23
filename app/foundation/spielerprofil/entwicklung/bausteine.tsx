"use client";

import type { ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";

export const de = (wert: number | null | undefined, stellen = 1): string =>
  wert == null || !Number.isFinite(wert) ? "–" : wert.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

/** Mit Vorzeichen; erst runden, dann das Vorzeichen, damit nie „−0,0“ steht. */
export function vz(wert: number | null | undefined, stellen = 1): string {
  if (wert == null || !Number.isFinite(wert)) return "–";
  const f = 10 ** stellen;
  const r = Math.round(wert * f) / f;
  return r > 0 ? `+${de(r, stellen)}` : r < 0 ? `−${de(-r, stellen)}` : de(0, stellen);
}

/** Veränderung mit Pfeil; 0,0 ohne Pfeil. */
export function pfeil(wert: number | null | undefined, stellen = 1): string {
  const text = vz(wert, stellen);
  return text.startsWith("+") ? `▲ ${text}` : text.startsWith("−") ? `▼ ${text}` : text;
}

export const ton = (wert: number | null | undefined, schwelle = 0.05): string => (wert == null || Math.abs(wert) < schwelle ? "is-stumm" : wert > 0 ? "is-plus" : "is-minus");

export type TippZeile = [ReactNode, ReactNode];

/** Hover-Karte mit Titel, Zeilen „Name … Wert“ und optional einem Satz. */
export function Tipp({
  titel,
  zeilen,
  text,
  ausrichtung = "mitte",
  className,
  children,
  testId,
}: {
  titel: ReactNode;
  zeilen?: TippZeile[];
  text?: ReactNode;
  ausrichtung?: "links" | "rechts" | "mitte";
  className?: string;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <HoverKarte<HTMLSpanElement>
      ausrichtung={ausrichtung}
      klasse="ew-karte"
      inhalt={
        <div className="ew-tipp">
          <strong>{titel}</strong>
          {zeilen?.map(([name, wert], i) => (
            <div key={i} className="ew-tipp__z">
              <span>{name}</span>
              <b>{wert}</b>
            </div>
          ))}
          {text ? <p>{text}</p> : null}
        </div>
      }
    >
      {(p) => (
        <span {...p} tabIndex={0} className={["ew-ausl", className].filter(Boolean).join(" ")} data-testid={testId}>
          {children}
        </span>
      )}
    </HoverKarte>
  );
}

export function Panel({ titel, klein, rechts, children, className, testId }: { titel: ReactNode; klein?: ReactNode; rechts?: ReactNode; children: ReactNode; className?: string; testId?: string }) {
  return (
    <section className={["ew-tafel", className].filter(Boolean).join(" ")} data-testid={testId}>
      <header>
        <h2>{titel}</h2>
        {klein ? <small>{klein}</small> : null}
        {rechts ? <span className="ew-rechts">{rechts}</span> : null}
      </header>
      {children}
    </section>
  );
}
