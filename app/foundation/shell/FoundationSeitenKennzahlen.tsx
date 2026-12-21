"use client";

import type { ReactNode } from "react";

import { FoundationBandSlot } from "@/app/foundation/shell/foundation-band-slot";
import { KennzahlKachel } from "@/app/foundation/shell/FoundationKopfKennzahlen";
import type { KennzahlKarte } from "@/app/foundation/team-modern/TeamKennzahlen";

/**
 * KENNZAHLEN DER SEITE in der zweiten Kopfzeile (Chris 21.12. abends): auf allen Teamseiten dieselbe Form, höchstens 4 bis 5
 * Kacheln, nur Zahlen, die es im Spiel schon gibt. Zeile 1 (Kaderstärke, Kaderwert, Gehälter, Cash) wird hier nicht wiederholt.
 */
export type SeitenKachel = {
  id: string;
  label: string;
  gross: ReactNode;
  klein: ReactNode;
  titel: string;
  karte?: KennzahlKarte | null;
  onKlick?: () => void;
  warnt?: boolean;
  testId: string;
};

export default function FoundationSeitenKennzahlen({ kacheln, vorne, testId }: { kacheln: ReadonlyArray<SeitenKachel>; vorne?: ReactNode; testId: string }) {
  return (
    <FoundationBandSlot>
      <div className="bc fb-kz fb-kz--seite" data-testid={testId}>
        <div className="fb-sk-vorne">{vorne}</div>
        {kacheln.map(({ id, karte, ...rest }) => (
          <KennzahlKachel key={id} karte={karte ?? null} {...rest} />
        ))}
        <div className="fb-sk-hinten" aria-hidden="true" />
      </div>
    </FoundationBandSlot>
  );
}
