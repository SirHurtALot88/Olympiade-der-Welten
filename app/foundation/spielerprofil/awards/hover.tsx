"use client";

import type { ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { HoverListe, type HoverZeile } from "../gemeinsam/HoverListe";

export type TipInhalt = { titel: ReactNode; zeilen?: HoverZeile[]; fuss?: ReactNode };

/** Ein Element (Zelle, Zeile, Plakette) mit Auflistung im Hover. */
export function Tip({
  inhalt,
  className,
  children,
  testId,
}: {
  inhalt: TipInhalt | null;
  className?: string;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <HoverKarte<HTMLSpanElement> inhalt={inhalt ? <HoverListe titel={inhalt.titel} zeilen={inhalt.zeilen} fuss={inhalt.fuss} /> : null}>
      {(p) => (
        <span {...p} className={className} data-testid={testId}>
          {children}
        </span>
      )}
    </HoverKarte>
  );
}

export const STUFEN_WORT = { 1: "Gold", 2: "Silber", 3: "Bronze" } as const;
