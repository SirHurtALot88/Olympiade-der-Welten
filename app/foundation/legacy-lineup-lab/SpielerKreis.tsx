"use client";

import { useState } from "react";

import { figurPoseUrl, getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";
import { getPlayerPortraitBrowserUrl, getPlayerPortraitInitials } from "@/lib/data/mediaAssets";

/**
 * Bild eines Spielers in der Einsatzliste (Chris 07.12.): im Kreis immer das ECHTE Porträt (dieselbe Quelle wie Spielerprofil und Draft,
 * `getPlayerPortraitBrowserUrl`), die Pixel-Figur klein unten rechts im Kreis, nur wenn eine vorhanden ist. Ohne Porträt steht die Figur groß
 * im Kreis, ohne beides die Initialen. Reine Anzeige.
 */
export function porträtUrlFuer(spielerId: string | null | undefined, url?: string | null): string | null {
  return spielerId ? getPlayerPortraitBrowserUrl(spielerId, url ?? null, null) : (url ?? null);
}

export function SpielerKreis({
  klasse,
  name,
  spielerId,
  url,
  blick = "east",
}: {
  klasse: string;
  name: string;
  spielerId?: string | null;
  url?: string | null;
  blick?: "east" | "west";
}) {
  const [bildFehler, setBildFehler] = useState(false);
  const [figurFehler, setFigurFehler] = useState(false);
  const bild = porträtUrlFuer(spielerId, url);
  const sprite = getFigurSpriteForPlayer(spielerId);
  const figur = sprite && !figurFehler ? figurPoseUrl(sprite, blick) : null;
  const zeigtPortraet = Boolean(bild) && !bildFehler;
  return (
    <span className={klasse} aria-hidden="true" data-testid="elm-kreis">
      {getPlayerPortraitInitials(name)}
      {zeigtPortraet ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bild!} alt="" loading="lazy" decoding="async" onError={() => setBildFehler(true)} data-testid="elm-kreis-portrait" />
      ) : null}
      {figur ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={zeigtPortraet ? "elm-kreis__fig is-klein" : "elm-kreis__fig is-gross"} src={figur} alt="" draggable={false} loading="lazy" decoding="async" onError={() => setFigurFehler(true)} data-testid="elm-kreis-figur" />
      ) : null}
    </span>
  );
}
