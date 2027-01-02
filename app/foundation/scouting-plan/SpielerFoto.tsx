"use client";

/** Porträt im Scout-Plan; fehlt das Bild, steht der Anfangsbuchstabe da statt des kaputten Symbols. */
import { useState } from "react";

import { spielerBild } from "./ScoutPlanSeite";

type Spieler = { id: string; name: string; portraitUrl: string | null; portraitPath: string | null };

export default function SpielerFoto({ s, className, title, onClick }: { s: Spieler; className?: string; title?: string; onClick?: () => void }) {
  const src = spielerBild(s);
  const [kaputt, setKaputt] = useState<string | null>(null);
  if (!src || kaputt === src) {
    return (
      <i className={`sp-initial${className ? ` ${className}` : ""}`} title={title} onClick={onClick} aria-hidden="true">
        {s.name.trim().charAt(0).toUpperCase()}
      </i>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" className={className} title={title} onClick={onClick} onError={() => setKaputt(src)} />;
}
