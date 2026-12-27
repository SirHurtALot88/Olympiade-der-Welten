"use client";

/**
 * KADERKARTE „Bild zuerst“ (Chris, 27.12.; Mockup D1, public-Fassung der Masse in `kader-karte.css`). In Ruhe zeigt die Karte das
 * Portraet, die Marken, Name, Klasse, Rasse, Alter und unten Overall, PP und die vier Bereiche. Mit der Maus, als gewaehlte Karte (Klick,
 * Antippen, Pfeiltasten), per Tastaturfokus oder ueber den Schalter „Werte zeigen“ oeffnet sie sich: Werte-Spalte rechts, Geld und Knoepfe unten.
 * Beides liegt immer im DOM und wird nur ein- und ausgeblendet; die Karte behaelt ihre Groesse, es springt nichts.
 * Reine Aufteilung: alle Inhalte kommen fertig aus `TeamModern.tsx` (gezeigt = gebucht).
 */
import { useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

import { getGrossePortraetUrl } from "@/lib/data/mediaAssets";

import "./kader-karte.css";

function Portraet({ url, name, sizes }: { url: string | null | undefined; name: string; sizes: string }) {
  const gross = getGrossePortraetUrl(url);
  const [ohneGross, setOhneGross] = useState(false);
  const [kaputt, setKaputt] = useState(false);
  if (!url || kaputt) {
    return (
      <span className="kk-ini" aria-hidden="true">
        {name.slice(0, 1)}
      </span>
    );
  }
  // 1024er nur, wo die Karte sie braucht (grosse Schirme, hohe Pixeldichte); fehlt sie, bleibt es beim normalen Portraet.
  const mitGross = gross && !ohneGross;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={mitGross ? "srcset" : "src"}
      className="kk-art"
      src={url}
      srcSet={mitGross ? `${url} 400w, ${gross} 1024w` : undefined}
      sizes={mitGross ? sizes : undefined}
      alt=""
      decoding="async"
      onError={() => (mitGross ? setOhneGross(true) : setKaputt(true))}
    />
  );
}

export type KaderKarteProps = {
  name: string;
  bild: string | null | undefined;
  /** Angezeigte Breite der Karte als `sizes`-Angabe. */
  sizes: string;
  klassenFarbe: string | null;
  verletzt: boolean;
  /** „S1 läuft aus“ oben rechts. */
  ecke: ReactNode;
  /** Merkstern (nur in der offenen Karte). */
  stern: ReactNode;
  /** Kapitän, Zu verkaufen, Forderung, Leiden, Verletzt: über dem Namen, nie auf dem Gesicht. */
  marken: ReactNode;
  titel: ReactNode;
  klasse: ReactNode;
  /** In Ruhe: Overall, PP, vier Bereiche. */
  ruhe: ReactNode;
  /** Offen: Spalte rechts. */
  spalte: ReactNode;
  /** Offen: Geldzeile und Knöpfe. */
  unten: ReactNode;
} & HTMLAttributes<HTMLElement>;

export default function KaderKarte({ name, bild, sizes, klassenFarbe, verletzt, ecke, stern, marken, titel, klasse, ruhe, spalte, unten, className, style, ...rest }: KaderKarteProps) {
  return (
    <article
      {...rest}
      className={`kkarte${verletzt ? " is-verletzt" : ""}${className ? ` ${className}` : ""}`}
      style={{ ...style, ...(klassenFarbe ? ({ "--kf": klassenFarbe } as CSSProperties) : null) }}
      tabIndex={0}
      aria-label={name}
    >
      <Portraet url={bild} name={name} sizes={sizes} />
      {ecke}
      {stern}
      <div className="kk-un">
        {marken}
        {titel}
        {klasse}
        <div className="kk-ruhe">{ruhe}</div>
        <div className="kk-auf">{unten}</div>
      </div>
      <div className="kk-sp">{spalte}</div>
    </article>
  );
}
