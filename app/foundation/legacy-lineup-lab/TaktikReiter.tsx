"use client";

/**
 * REITER-ZEILE der Taktikseite (Skizze 02.01.): die beiden Disziplinen des Spieltags und die Form-Bilanz in einer Zeile,
 * rechts die Aktionen (Lücken füllen, Beste Aufstellung, Leeren, Rückgängig, Mehr). Reine Anzeige und Bedienung.
 */
import type { ReactNode } from "react";

import { BcReiter, BcReiterZeile } from "@/components/foundation/broadcast";

export type TaktikReiterDisziplin = {
  seite: "d1" | "d2";
  name: string;
  ikonSrc: string | null;
  farbe: string | undefined;
  wert: ReactNode;
  wertNote: ReactNode;
  titel: string;
  aktiv: boolean;
  onClick: () => void;
};

export function TaktikReiter({
  wappen,
  teamName,
  disziplinen,
  formBilanz,
  aktionen,
}: {
  wappen: string | null;
  teamName: string;
  disziplinen: TaktikReiterDisziplin[];
  /** `moral` ist der Schnitt des Kaders; `null` ohne Moralwerte. */
  formBilanz: { aktiv: boolean; moral: number | null; onClick: () => void } | null;
  aktionen: ReactNode;
}) {
  return (
    <div className="tk-reiter">
      <BcReiterZeile wappen={wappen} wappenAlt={teamName}>
        {disziplinen.map((d) => (
          <BcReiter
            key={d.seite}
            testId={`elm-dz-${d.seite}`}
            aktiv={d.aktiv}
            onClick={d.onClick}
            titel={d.name}
            titelAttr={d.titel}
            farbe={d.farbe}
            symbol={
              d.ikonSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="tk-reiter__ic" src={d.ikonSrc} alt="" />
              ) : (
                d.name.slice(0, 2)
              )
            }
            wert={d.wert}
            wertNote={d.wertNote}
          />
        ))}
        {formBilanz ? (
          <BcReiter
            testId="elm-formbilanz"
            aktiv={formBilanz.aktiv}
            onClick={formBilanz.onClick}
            titel="Form-Bilanz"
            symbol="▥"
            wert={formBilanz.moral != null ? Math.round(formBilanz.moral) : null}
            wertNote="Moral Ø"
          />
        ) : null}
      </BcReiterZeile>
      <div className="tk-reiter__tun">{aktionen}</div>
    </div>
  );
}
