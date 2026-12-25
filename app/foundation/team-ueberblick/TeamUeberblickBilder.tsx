"use client";

/**
 * BILDERANSICHT DES KADERS IM TEAMPROFIL FREMDER TEAMS (Chris, 23.12.: „dass da die Profilbilder von den Spielern stehen … wie es
 * bei uns auch ist“). Dieselbe Porträtkarte wie Team › Kader (`KaderKartenHuelle`), schlanker: Bild, Name, Klasse, Stärke, stärkste
 * Disziplin, PP, Vertragsende. Fremde Werte kommen wie in der Tabelle aus dem Modell (Spannen bleiben Spannen), nichts wird hier
 * gerechnet. Alle Karten passen ohne Scrollen in die Fläche (`ueberblickKartenRaster`). Klick öffnet das Spielerprofil.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { KaderKartenHuelle, KlasseTag, TIER_KLASSE } from "@/app/foundation/team-modern/KaderKartenHuelle";
import { NamenLink } from "@/components/foundation/broadcast";
import { getPlayerStarTier, isHoloPlayerStarTier } from "@/lib/foundation/player-star-tier";
import { formatPpKarte } from "@/lib/foundation/team-seite-karten";
import type { TeamUeberblickModell, UeberblickKaderZeile } from "@/lib/foundation/team-ueberblick-modell";
import { ueberblickKartenRaster } from "@/lib/foundation/ueberblick-kartenraster";

import { useZeilenWahl } from "@/components/foundation/broadcast";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { OvrWert } from "./tue-bausteine";

const ACHSEN_NR: Record<string, number> = { POW: 0, SPE: 1, MEN: 2, SOC: 3 };

export default function TeamUeberblickBilder({
  modell,
  kader,
  onOpenPlayer,
}: {
  modell: TeamUeberblickModell;
  /** Kader in der gewählten Sortierung. */
  kader: readonly UeberblickKaderZeile[];
  onOpenPlayer: (playerId: string, activePlayerId: string) => void;
}) {
  const flaeche = useRef<HTMLDivElement | null>(null);
  const [mass, setMass] = useState({ b: 0, h: 0 });
  useEffect(() => {
    const el = flaeche.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const beobachter = new ResizeObserver(([eintrag]) => {
      const r = eintrag.contentRect;
      setMass({ b: r.width, h: r.height });
    });
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, []);
  // Klickregel (Chris, 21./24.12.): die Karte wählt nur, das Profil öffnet der Name.
  const kartenWahl = useZeilenWahl();
  const raster = ueberblickKartenRaster(kader.length, mass.b, mass.h);
  // „#“ ist der Platz im Kader nach Stärke (Reihenfolge des Modells), unabhängig von der gewählten Sortierung.
  const platz = new Map(modell.kader.map((z, i) => [z.playerId, i + 1] as const));

  return (
    <div className="tue-bilder" ref={flaeche} data-testid="ue-bilder">
      <div className="tue-bilder__raster" style={{ "--sp": raster.spalten, "--ze": raster.zeilen } as CSSProperties}>
        {kader.map((z) => {
          const farbe = klassenKartenfarbe(z.className);
          const tier = z.ovrRang != null ? getPlayerStarTier(z.ovrRang) : null;
          const holo = isHoloPlayerStarTier(tier);
          const oeffnen = () => onOpenPlayer(z.playerId, z.activePlayerId);
          const dz = z.staerkste;
          return (
            <KaderKartenHuelle
              key={z.playerId}
              {...kartenWahl.zeile(z.playerId, `tsm-hk tue-karte k${farbe ? (ACHSEN_NR[farbe.achse] ?? 0) : 0}${tier ? ` ${TIER_KLASSE[tier]}` : ""}${holo ? " holo" : ""}`)}
              data-testid="ue-karte"
              data-player-id={z.playerId}
              title={`${z.name} · Karte wählen, auf den Namen klicken öffnet das Spielerprofil`}
              name={z.name}
              bild={z.portraitUrl}
              oben={
                <>
                  <span className={`tsm-rk${z.beste6 ? " b6" : ""}`} title={z.beste6 ? "Gehört zu den sechs Besten des Kaders (zählt für die Kaderstärke)" : "Platz im Kader nach Stärke"}>
                    #{platz.get(z.playerId)}
                  </span>
                </>
              }
            >
              <KlasseTag klasse={z.className ?? "—"} race={z.race} />
              <h3>
                <NamenLink onOpen={oeffnen} titel={`${z.name} · Spielerprofil öffnen`} testId="ue-karte-name">
                  {z.name}
                </NamenLink>
              </h3>
              <div className="tsm-k3">
                <span>
                  <small>{z.ovrText != null ? "Stärke" : z.ovrLiga != null ? "OVR Liga" : "OVR"}</small>
                  <OvrWert ovr={z.ovr} ovrLiga={z.ovrLiga} sicht={modell.ovrSicht} text={z.ovrText} feld={modell.staerkeFeld} />
                </span>
                <span title="Player Points der Saison">
                  <small>PP</small>
                  <b className="bc-t">{formatPpKarte(z.pps)}</b>
                </span>
              </div>
              <div className="tue-karte__dz" title={dz ? `Stärkste Disziplin: ${dz.name} ${dz.text}` : "Stärkste Disziplin"}>
                {dz ? <DisziplinIkon disciplineId={dz.id} label={dz.name} size="1.35em" rand="0" /> : null}
                <span>{dz?.name ?? "—"}</span>
                {dz ? <WertKaestchen ohneHover wert={dz.sortWert} skala="liga" grenzen={dz.grenzen} nebel={dz.nebel} text={dz.text} /> : null}
              </div>
              <div className={`tue-karte__vt${z.laeuftAus ? " aus" : ""}`} title={z.laeuftAus ? "Vertrag läuft aus" : "Letzte Vertragssaison"}>
                <small>Vertrag</small>
                <b className="bc-t">
                  <VertragsEnde saison={z.vertragBisSaison} />
                </b>
              </div>
            </KaderKartenHuelle>
          );
        })}
      </div>
    </div>
  );
}
