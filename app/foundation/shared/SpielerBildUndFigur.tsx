"use client";

import PlayerPixelSprite from "@/app/foundation/PlayerPixelSprite";
import { getPlayerPortraitInitials } from "@/lib/data/mediaAssets";

import "./spieler-bild-figur.css";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

/**
 * Porträt-Bild UND PixelLab-Figur eines Spielers nebeneinander (Chris 29.11.: „bei den Verhandlungen der Spieler immer das BILD UND
 * den Sprite zeigen … Kauf, Verkauf, Verlängerung“). Der Baustein für den Kopf JEDES Verhandlungsfensters: Verhandlungstisch
 * (Kauf/Verlängerung), Verkaufsfenster, Verkaufs-Einschätzung, Verkauf im Kader.
 *
 * Beides sind keine verdeckten Werte, also auch im Scouting-Nebel immer sichtbar. Fehlt das Bild oder die Figur, steht ein
 * ruhiger Platzhalter (Initialen bzw. gestrichelter Rahmen) — nie ein Fehlertext. Die Figur ist das Standbild Süd; Größe über
 * `hoehe` (jede CSS-Länge, z. B. `calc(10 * var(--u))`).
 */
export default function SpielerBildUndFigur({
  playerId,
  name,
  portraitUrl,
  hoehe = "6rem",
  className,
}: {
  playerId: string | null | undefined;
  name: string;
  portraitUrl: string | null | undefined;
  hoehe?: string;
  className?: string;
}) {
  return (
    <span
      className={["sbf", className].filter(Boolean).join(" ")}
      data-testid="spieler-bild-figur"
      style={{ ["--sbf-h" as string]: hoehe }}
    >
      <SpielerBildLink id={playerId}>
      {portraitUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="sbf-bild" src={portraitUrl} alt={name} data-testid="spieler-bild" />
      ) : (
        <span className="sbf-bild sbf-bild-leer" data-testid="spieler-bild-leer" aria-label={`${name} Platzhalter`}>
          {getPlayerPortraitInitials(name)}
        </span>
      )}
      <PlayerPixelSprite
        playerId={playerId}
        size={96}
        dir="south"
        anim="pose"
        title={`${name} — Pixel-Figur`}
        fallback={
          <span className="sbf-figur-leer" data-testid="spieler-figur-leer" role="img" aria-label="Noch keine Pixel-Figur" title="Noch keine Pixel-Figur" />
        }
      />
      </SpielerBildLink>
    </span>
  );
}
