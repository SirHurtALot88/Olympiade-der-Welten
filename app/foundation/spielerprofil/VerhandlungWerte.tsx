"use client";

import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { achsenWert } from "@/lib/foundation/achsen-schnitt";
import { ACHSEN, ATTRIBUT_LABEL, grobBereich } from "@/lib/foundation/spielerprofil-modell";
import { achseKlasse } from "./bausteine";
import { AttributWert, untergrenzeAusBereich } from "./stufen-anzeige";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";

/**
 * ATTRIBUTE UND BEREICHS-SCHNITTE im Verhandlungsfenster (Chris 22.12.): je Achse (POW, SPE, MEN, SOC) der Schnitt und die drei Attribute.
 * Nicht voll gescoutet: die Schnitte nur als Bereich (wie im Transfermarkt), die Attribute so wie im Profil („?“ oder Bereich), nie genau.
 */
export function VerhandlungWerte({ data, modell }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell }) {
  const zeilen = new Map((data.attributeStats ?? []).map((zeile) => [zeile.key, zeile] as const));
  const spieler = modell.gameState?.players.find((eintrag) => eintrag.id === data.playerId) ?? null;
  return (
    <div className="vf-attr" data-testid="verhandlung-attribute">
      {ACHSEN.map((achse) => {
        const karte = (data.axisCards ?? []).find((eintrag) => eintrag.id === achse.id);
        // Bereichs-Schnitt im selben Farbschema wie die Attribute (Chris 22.12.); im Nebel Bereich mit gestricheltem Rahmen.
        const bereich = modell.nebel ? (grobBereich(achsenWert(spieler, achse.id), modell.nebelBreite) ?? "?") : null;
        return (
          <div key={achse.id} className={`vf-ax ${achseKlasse(achse.id)}`}>
            <h4>
              {achse.label}
              <span className="vf-schnitt" data-testid={`verhandlung-schnitt-${achse.id}`}>
                <AttributWert wert={modell.nebel ? null : (karte?.value ?? achsenWert(spieler, achse.id))} unten={untergrenzeAusBereich(bereich)} text={bereich ?? "?"} />
              </span>
            </h4>
            {achse.attribute.map((attribut) => {
              const zeile = zeilen.get(attribut);
              return (
                <div key={attribut} className="vf-at" data-attribut={attribut}>
                  <span>{ATTRIBUT_LABEL[attribut]}</span>
                  <AttributWert wert={zeile?.value ?? null} unten={untergrenzeAusBereich(zeile?.rangeLabel)} text={zeile?.rangeLabel ?? zeile?.ratingLabel ?? "?"} />
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
