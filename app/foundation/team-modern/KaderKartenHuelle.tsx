"use client";

/**
 * DIE KADERKARTE (Holo-Porträtkarte): gemeinsame Hülle und Klassenzeile für Team › Kader (eigenes Team) und das Teamprofil fremder
 * Teams (Chris, 23.12.: „wie es bei uns auch ist“). Stile: `.tsm-hk` in `team-modern.css`. Was oben und unten auf der Karte steht,
 * gibt die aufrufende Seite hinein; Bild, Rahmen, Klassenstreifen und Aufbau sind für beide gleich.
 */
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";

import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { getRaceIconSrc } from "@/app/foundation/RaceIcon";
import type { PlayerStarTier } from "@/lib/foundation/player-star-tier";

export const TIER_KLASSE: Record<PlayerStarTier, string> = { bronze: "t-bronze", silver: "t-silber", gold: "t-gold", diamond: "t-diamant" };

export function KlasseTag({ klasse, race, alter }: { klasse: string; race?: string | null; alter?: number | null }) {
  const f = klassenKartenfarbe(klasse);
  const ik = getClassIconSrc(klasse);
  const rs = getRaceIconSrc(race ?? null);
  return (
    <div className="tsm-sm">
      <span className="tsm-kt" style={f ? ({ "--kf": f.farbe } as CSSProperties) : undefined} title={f ? `${klasse} · ${f.achse}` : klasse}>
        {ik ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ik} alt="" width={16} height={16} loading="lazy" />
        ) : null}
        {klasse}
      </span>
      {race ? (
        <span className="tsm-rs" title={race}>
          {rs ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={rs} alt="" width={16} height={16} loading="lazy" />
          ) : null}
          {race}
        </span>
      ) : null}
      {alter != null ? <span className="tsm-al" title="Alter in Jahren" data-testid="team-karte-alter">{alter} J.</span> : null}
    </div>
  );
}

export function KaderKartenHuelle({
  name,
  bild,
  oben,
  children,
  ...rest
}: {
  name: string;
  bild: string | null | undefined;
  /** Kopfzeile der Karte (Rang, Marken). */
  oben: ReactNode;
  /** Unterer Block (Klasse, Name, Werte, Knöpfe). */
  children: ReactNode;
} & HTMLAttributes<HTMLElement>) {
  return (
    <article {...rest}>
      <span className="tsm-ini" aria-hidden="true">
        {name.slice(0, 1)}
      </span>
      {bild ? <OptimizedMediaImage className="tsm-art" src={bild} alt="" loading="eager" fallback={<></>} /> : null}
      <i className="tsm-kfr" />
      <div className="tsm-in">
        <div className="tsm-ob">{oben}</div>
        <div className="tsm-un">{children}</div>
      </div>
    </article>
  );
}
