"use client";

/** Kleine gemeinsame Bausteine der Teamprofil-Reiter für fremde Teams (Präfix `tue-`, Stile in `team-ueberblick.css`). */
import type { CSSProperties } from "react";

import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { de } from "@/app/foundation/transfermarkt-modern/tm-format";

export const f1 = (x: number | null | undefined) =>
  x == null || !Number.isFinite(x) ? "—" : de(Math.round(x * 10) / 10, 1);

/** Ein Wert mit Vorzeichen für Salden („+12,3“, „−4,0“). */
export const mitVorzeichen = (x: number | null | undefined) =>
  x == null || !Number.isFinite(x)
    ? "—"
    : `${x >= 0 ? "+" : "−"}${f1(Math.abs(x))}`;

export function Portrait({
  src,
  initials,
  name,
  klasse,
}: {
  src: string | null;
  initials: string;
  name: string;
  klasse?: string | null;
}) {
  const farbe = klassenKartenfarbe(klasse ?? null)?.farbe;
  return (
    <span
      className="tue-por"
      style={farbe ? ({ "--kf": farbe } as CSSProperties) : undefined}
    >
      <OptimizedMediaImage
        src={src}
        alt={name}
        className="tue-por__bild"
        width={64}
        height={64}
        loading="lazy"
        fallbackLabel={initials}
      />
    </span>
  );
}
