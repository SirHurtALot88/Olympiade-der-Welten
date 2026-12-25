"use client";

/**
 * KOPF der Einsatzliste (Umbau 22.12., Mockup `public/mockups/einsatzliste-neu-21-12.html`, `.tag`): eine flache Zeile aus
 * Team, den zwei Disziplin-Kacheln und den Knöpfen. Ränge und Gegner-Ränge stehen kurz als Marke, die Sätze dazu im Hover.
 * Reine Anzeige: alle Zahlen und Texte kommen fertig herein.
 */
import type { ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { BcHeroKulisse } from "@/components/foundation/broadcast/BcHeroKulisse";
import { PassendText } from "@/components/foundation/PassendText";

/** Ein Team der Vierergruppe in der Kachel (25.12.). */
export type KopfTeamFeld = {
  teamId: string;
  kuerzel: string;
  logo: string | null;
  rang: string;
  staerke: string;
  eigen: boolean;
  titel: string;
};

export type KopfKachel = {
  seite: "d1" | "d2";
  aktiv: boolean;
  onClick: () => void;
  name: string;
  ikonSrc: string | null;
  farbe: string | undefined;
  /** Voller Text zur Kachel (Format, Besetzung). */
  titel: string;
  format: ReactNode;
  marken: ReactNode;
  wert: ReactNode;
  wertNote: ReactNode;
  /** Nur Vierergruppe: alle vier Teams, bester Rang zuerst. */
  feld?: KopfTeamFeld[] | null;
};

/** Eigener Baustein: die vier Teams der Vierergruppe in einer Zeile. */
function Vierergruppe({ feld }: { feld: KopfTeamFeld[] }) {
  return (
    <span className="elm-feld4" data-testid="elm-gegner-rang">
      {feld.map((t) => (
        <span key={t.teamId} className={`elm-feld4__t${t.eigen ? " is-eigen" : ""}`} data-team={t.teamId} data-bc-tip={t.titel}>
          {t.logo ? <OptimizedMediaImage src={t.logo} alt="" className="elm-feld4__logo" loading="eager" /> : null}
          <b>{t.kuerzel}</b>
          <span className="elm-feld4__r">{t.rang}</span>
          <span className="elm-feld4__s">Ø {t.staerke}</span>
        </span>
      ))}
    </span>
  );
}

export function EinsatzlisteKopf({
  kulisseUrl,
  wappen,
  teamName,
  unterzeile,
  formKopf,
  kacheln,
  tun,
}: {
  kulisseUrl: string | null | undefined;
  wappen: string | null | undefined;
  teamName: string;
  unterzeile: ReactNode;
  formKopf: ReactNode;
  kacheln: KopfKachel[];
  tun: ReactNode;
}) {
  return (
    <header className="elm-kopf">
      <BcHeroKulisse url={kulisseUrl} />
      <div className="elm-kopf__wer">
        <OptimizedMediaImage src={wappen} alt={`${teamName} Logo`} className="elm-kopf__wappen" loading="eager" />
        <div>
          <PassendText as="b" mindest={0.6}>{teamName}</PassendText>
          <span className="elm-kopf__unter">{unterzeile}</span>
          {formKopf}
        </div>
      </div>
      <div className="elm-kopf__dz" role="tablist">
        {kacheln.map((k) => (
          <button
            key={k.seite}
            type="button"
            role="tab"
            aria-selected={k.aktiv}
            className={`elm-dz${k.aktiv ? " is-an" : ""}${k.feld ? " has-feld" : ""}`}
            style={{ "--dk": k.farbe ?? "var(--bc-gold)" } as React.CSSProperties}
            title={k.titel}
            data-testid={`elm-dz-${k.seite}`}
            onClick={k.onClick}
          >
            {k.aktiv ? <span className="elm-dz__an">Wird gerade aufgestellt</span> : null}
            <span className="elm-dz__ic">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {k.ikonSrc ? <img src={k.ikonSrc} alt="" /> : k.name.slice(0, 2)}
            </span>
            <span className="elm-dz__mitte">
              <span className="elm-dz__titel">
                <PassendText as="b" mindest={0.55}>{k.name}</PassendText>
                {k.format}
              </span>
              <span className="elm-dz__zeile">{k.marken}</span>
            </span>
            <span className="elm-dz__wert">
              <strong className="bc-t">{k.wert}</strong>
              <small>{k.wertNote}</small>
            </span>
            {k.feld ? <Vierergruppe feld={k.feld} /> : null}
          </button>
        ))}
      </div>
      <div className="elm-kopf__tun">{tun}</div>
    </header>
  );
}
