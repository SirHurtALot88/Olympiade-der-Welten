import type { ReactNode } from "react";

import "./broadcast.css";

/**
 * Plus/Minus-Baustein (Audit-Punkt 6, 05.12.): eine Stelle fuer Vorzeichen, Komma und Farbe.
 * Plus gruen (`--bc-gut`), Minus rot (`--bc-warn`), Null neutral (`--bc-stumm`).
 * Die Farbe haengt an `.bc-delta.bc-plus|bc-minus|bc-null` (zwei Klassen) und gewinnt damit gegen
 * Seitenregeln wie `.tsm-eco b` oder `.tsm-k3 em`, die ein nacktes `.bc-plus` ueberschreiben.
 */
export type DeltaTon = "plus" | "minus" | "null";

/** Standard-Schwelle: unter 0,05 (eine Nachkommastelle) gilt als Null. */
export const DELTA_SCHWELLE = 0.05;

export function deltaTon(wert: number, schwelle = DELTA_SCHWELLE, umgekehrt = false): DeltaTon {
  if (!Number.isFinite(wert) || Math.abs(wert) < schwelle) return "null";
  const gut = umgekehrt ? wert < 0 : wert > 0;
  return gut ? "plus" : "minus";
}

/** Deutsche Zahl mit Komma; Minus als echtes Minuszeichen, Plus mit "+", Null als "±0,0". */
export function formatDelta(wert: number, nk = 1, schwelle = DELTA_SCHWELLE): string {
  if (!Number.isFinite(wert)) return "—";
  const betrag = Math.abs(wert).toLocaleString("de-DE", { minimumFractionDigits: nk, maximumFractionDigits: nk });
  if (Math.abs(wert) < schwelle) return `±${betrag}`;
  return `${wert > 0 ? "+" : "−"}${betrag}`;
}

export function deltaKlasse(wert: number, schwelle = DELTA_SCHWELLE, umgekehrt = false): string {
  return `bc-delta bc-${deltaTon(wert, schwelle, umgekehrt)}`;
}

export function Delta({
  wert,
  nk = 1,
  klammer = false,
  suffix,
  schwelle = DELTA_SCHWELLE,
  umgekehrt = false,
  verbergeNull = false,
  className,
  tag: Tag = "span",
  title,
}: {
  wert: number | null | undefined;
  nk?: number;
  /** Zeigt "(+4,8)". */
  klammer?: boolean;
  suffix?: ReactNode;
  schwelle?: number;
  /** Kosten: kleiner ist besser (Minus gruen). */
  umgekehrt?: boolean;
  /** Bei |wert| < schwelle nichts zeichnen. */
  verbergeNull?: boolean;
  className?: string;
  tag?: "span" | "b" | "em" | "small" | "strong";
  title?: string;
}) {
  if (wert == null || !Number.isFinite(wert)) return null;
  if (verbergeNull && Math.abs(wert) < schwelle) return null;
  const text = formatDelta(wert, nk, schwelle);
  return (
    <Tag className={`${deltaKlasse(wert, schwelle, umgekehrt)}${className ? ` ${className}` : ""}`} title={title}>
      {klammer ? `(${text})` : text}
      {suffix != null ? <> {suffix}</> : null}
    </Tag>
  );
}
