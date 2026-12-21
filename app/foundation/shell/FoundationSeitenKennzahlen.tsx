"use client";

import type { ReactNode } from "react";

import { FoundationBandSlot } from "@/app/foundation/shell/foundation-band-slot";
import { KennzahlKachel } from "@/app/foundation/shell/FoundationKopfKennzahlen";
import type { KennzahlKarte } from "@/app/foundation/team-modern/TeamKennzahlen";

/**
 * KENNZAHLEN DER SEITE in der zweiten Kopfzeile (Chris 21.12. abends): auf allen Teamseiten dieselbe Form, höchstens 5 Kacheln,
 * nur Zahlen, die es im Spiel schon gibt. Die Kacheln stehen genau unter denen der ersten Zeile (gleiche linke Kante, Breite und
 * Abstand, `foundation-kopf-kennzahlen.css`). Zeile 1 wird hier nicht wiederholt.
 */
export type SeitenKachel = {
  id: string;
  label: string;
  gross: ReactNode;
  klein: ReactNode;
  titel: string;
  karte?: KennzahlKarte | null;
  hover?: ReactNode;
  tipp?: string;
  onKlick?: () => void;
  warnt?: boolean;
  testId: string;
};

/** Eine Seite, die ihre Kacheln selbst rechnet (Depth Chart, Transfers …), bekommt von der Team-Seite diese Funktion. */
export type SeitenKopfZeile = (kacheln: ReadonlyArray<SeitenKachel>) => ReactNode;

export default function FoundationSeitenKennzahlen({
  kacheln,
  vorne,
  hinten,
  testId,
}: {
  kacheln: ReadonlyArray<SeitenKachel>;
  /** Linke Spalte unter dem Seitennamen (Team, Merken). */
  vorne?: ReactNode;
  /** Rechts neben den Kacheln (Reiter der Seite). */
  hinten?: ReactNode;
  testId: string;
}) {
  return (
    <FoundationBandSlot>
      <div className="bc fb-kz fb-kz--seite" data-testid={testId}>
        <div className="fb-sk-vorne">{vorne}</div>
        <div className="fb-sk-kacheln">
          {kacheln.slice(0, 5).map(({ id, karte, ...rest }) => (
            <KennzahlKachel key={id} karte={karte ?? null} {...rest} />
          ))}
        </div>
        {hinten ? <div className="fb-sk-hinten">{hinten}</div> : null}
      </div>
    </FoundationBandSlot>
  );
}
