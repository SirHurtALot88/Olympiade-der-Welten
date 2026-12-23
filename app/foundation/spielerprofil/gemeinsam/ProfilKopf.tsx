import type { ReactNode } from "react";

import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import "./gemeinsam.css";

export type KopfKachel = {
  id: string;
  titel: string;
  wert: ReactNode;
  klein?: ReactNode;
  /** Inhalt der Hover-Karte (meist `HoverListe`); ohne Inhalt keine Karte. */
  hover?: ReactNode | null;
};

/**
 * Kopf der Profilseiten (Vorlage `public/mockups/profilseiten-22-12/`): links wer, rechts eine Reihe Kacheln mit Auflistung im Hover.
 * Der Reiter gehört in `TABS_MIT_SEITENKOPF`, damit das Regieband Name und Porträt nicht doppelt zeigt.
 */
export function ProfilKopf({ data, modell, kacheln }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell; kacheln: ReadonlyArray<KopfKachel> }) {
  return (
    <section className="spg-kopf" data-testid="spielerprofil-seitenkopf">
      <div className="spg-wer">
        <OptimizedMediaImage className="spg-wer__bild" src={data.portraitUrl} alt="" fallbackLabel={data.name} loading="eager" fallback={<span className="spg-wer__bild" aria-hidden="true" />} />
        <div className="spg-wer__text">
          <h3>{data.name}</h3>
          <p>
            {data.className ? <KlassenFarbTag className={data.className} mitAchse={false} /> : null}
            <span>
              {[data.race, data.teamName ?? "Vertragslos", modell.alter != null ? `${modell.alter} J.` : null].filter(Boolean).join(" · ")}
            </span>
          </p>
        </div>
      </div>
      <div className="spg-kacheln" style={{ gridTemplateColumns: `repeat(${kacheln.length}, minmax(0, 1fr))` }}>
        {kacheln.map((kachel) => (
          <HoverKarte<HTMLDivElement> key={kachel.id} inhalt={kachel.hover ?? null}>
            {(p) => (
              <div {...p} className="spg-gk" data-testid={`spielerprofil-kachel-${kachel.id}`}>
                <span className="spg-gk__titel">{kachel.titel}</span>
                <div className="spg-gk__wert">
                  {kachel.wert}
                  {kachel.klein ? <small>{kachel.klein}</small> : null}
                </div>
              </div>
            )}
          </HoverKarte>
        ))}
      </div>
    </section>
  );
}
