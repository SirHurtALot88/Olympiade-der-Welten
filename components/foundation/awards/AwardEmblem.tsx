"use client";

import { awardEmblemSrc, STUFEN_NAME } from "@/lib/awards/awards-katalog";
import type { AwardsStufe } from "@/lib/awards/awards-typen";

import "./awards-modern.css";

/** Ein Emblem in Gold, Silber oder Bronze (PixelLab, lokal unter /sprites/awards). `aus` blendet es ab (noch nicht gewonnen). */
export function AwardEmblem({
  emblem,
  stufe,
  label,
  groesse = 3,
  aus = false,
  liga2 = false,
  ohneTitel = false,
}: {
  emblem: string;
  stufe: AwardsStufe;
  label: string;
  /** Kantenlaenge in em. */
  groesse?: number;
  aus?: boolean;
  /** Liga-2-Marke: kleines „II" unten rechts (CSS, keine neue Generation). */
  liga2?: boolean;
  /** Ohne Browser-Tooltip: dort, wo eine eigene Hover-Karte alles sagt (und „Gold“ an einem offenen Zeichen falsch klänge). */
  ohneTitel?: boolean;
}) {
  return (
    <span className={`awd-em${aus ? " is-aus" : ""}${liga2 ? " is-l2" : ""}`} style={{ width: `${groesse}em`, height: `${groesse}em` }} title={ohneTitel ? undefined : `${label} · ${STUFEN_NAME[stufe]}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={awardEmblemSrc(emblem, stufe)} alt={aus ? label : `${label} ${STUFEN_NAME[stufe]}`} loading="lazy" decoding="async" draggable={false} />
    </span>
  );
}

/** Gold · Silber · Bronze als drei kleine Zaehler. */
export function StufenZaehler({ gold, silber, bronze, klein = false }: { gold: number; silber: number; bronze: number; klein?: boolean }) {
  return (
    <span className={`awd-zaehler${klein ? " is-klein" : ""}`}>
      <b className="g" title="Gold">{gold}</b>
      <b className="s" title="Silber">{silber}</b>
      <b className="b" title="Bronze">{bronze}</b>
    </span>
  );
}
