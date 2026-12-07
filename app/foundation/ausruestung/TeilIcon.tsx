"use client";

/**
 * Teil-Symbole der Ausruestungsseiten (Linien-Glyphen je Familie im 24er-Raster, wie die Icon-Skizzen des Mockups; PixelLab-Bilder,
 * wo es sie schon gibt, `iconBildPfad`). Geteilt vom Reiter „Ausruesten“ und der Einsatzliste. Stufenfarbe ueber `--sf`.
 */
import type { CSSProperties, ReactElement } from "react";

import { iconBildPfad } from "@/lib/ausruestung/ausruestung-anzeige";
import type { Seltenheit } from "@/lib/ausruestung/ausruestung-typen";

export const SELTENHEIT_FARBE: Record<Seltenheit, string> = {
  standard: "#9aa7ba",
  selten: "#5aa2f0",
  episch: "#ac8af2",
  legendaer: "#f0c35a",
};

export const GLYPHE: Record<string, ReactElement> = {
  lederruestung: <path d="M8 4l-5 3 2 4 3-1v10h8V10l3 1 2-4-5-3c-1 2-2 3-4 3S9 6 8 4z" />,
  plattenpanzer: (
    <>
      <path d="M6 4h12l2 5-3 2v9H7v-9L4 9z" />
      <path d="M12 6v14M8 11h8" />
    </>
  ),
  robe: <path d="M9 3h6l2 6-1 12H8L7 9zM9 9h6" />,
  handschuhe: <path d="M8 21v-6L5 12V8l2 1V5l2 1V4l2 1V4l2 1v6l2-1v4l-3 5z" />,
  schuhe: <path d="M4 17c0-3 1-5 3-6l2-4h5l1 4c3 0 5 2 5 6v2H4z" />,
  helm: <path d="M4 15a8 8 0 0116 0v3H4zM4 15h16M12 7v5" />,
  umhang: <path d="M8 3h8l3 7-3 11-4-3-4 3-3-11z" />,
  amulett: (
    <>
      <path d="M6 3l6 8 6-8" />
      <circle cx="12" cy="16" r="4" />
    </>
  ),
};

/** Quadratisches Teil-Symbol (Klasse `ausr2-ico`, unter `.rr`). `mini` = kleines Symbol der Kaderzeile (`ausr2-mini`). */
export function TeilIcon({ familie, seltenheit, titel }: { familie: string; seltenheit: Seltenheit; titel?: string }) {
  const bild = iconBildPfad(familie, seltenheit);
  return (
    <span className="ausr2-ico" style={{ "--sf": SELTENHEIT_FARBE[seltenheit] } as CSSProperties} title={titel} aria-hidden={titel ? undefined : true}>
      {bild ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bild} alt="" />
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          {GLYPHE[familie]}
        </svg>
      )}
    </span>
  );
}

/** Kleines Symbol fuer Kaderzeilen und Einsatzliste (`<i>` im Raster `ausr2-mini`). */
export function MiniTeil({ teil }: { teil: { familie: string; seltenheit: Seltenheit; name: string } | null }) {
  if (!teil) return <i aria-hidden="true" />;
  const bild = iconBildPfad(teil.familie, teil.seltenheit);
  return (
    <i className="ausr2-voll" style={{ "--sf": SELTENHEIT_FARBE[teil.seltenheit] } as CSSProperties} title={teil.name}>
      {bild ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bild} alt={teil.name} />
      ) : (
        <svg viewBox="0 0 24 24" role="img" aria-label={teil.name} focusable="false">
          {GLYPHE[teil.familie]}
        </svg>
      )}
    </i>
  );
}
