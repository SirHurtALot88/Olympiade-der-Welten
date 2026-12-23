"use client";

import { Tafel, achseKlasse, zahl } from "../bausteine";
import { ATTRIBUT_LABEL, achseVonAttribut } from "@/lib/foundation/spielerprofil-modell";
import type { EntwicklungStart } from "@/lib/foundation/spielerprofil-start-modell";
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { DeltaPfeil } from "./StartAttribute";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { leidenAnsichtFuer } from "@/lib/leiden/leiden-ansicht";


/**
 * Entwicklung (Chris, 19.12.: „eher zeigen, wie sehr sich jemand verbessert, nicht was er trainiert“): Veränderung der Attribute seit
 * Saisonstart, Luft bis zum Potenzial, Aufteilung Training, Leistung in den Spielen, Abbau und die drei am meisten bewegten Attribute.
 * Kein Trainingsinhalt, kein Trainingsziel. Ungescoutete Spieler zeigen nichts (Nebel).
 */
export function StartEntwicklung({
  modell,
  entwicklung,
  onTab,
  playerId,
}: {
  modell: SpielerprofilModell;
  entwicklung: EntwicklungStart | null;
  onTab: (tab: "development") => void;
  playerId: string;
}) {
  const betrachterTeamId = useFoundationStateOptional()?.activeManagerTeamId ?? null;
  const leiden = leidenAnsichtFuer(modell.gameState, playerId, betrachterTeamId);
  const leidenPunkte = leiden.art === "bekannt" ? leiden.eintraege.flatMap((e) => e.abzug).reduce((summe, a) => summe + a.punkte, 0) : 0;
  const luft = !modell.nebel && modell.staerkePotenzial.luft != null && modell.staerkePotenzial.luft >= 0.05 ? modell.staerkePotenzial.luft : null;
  return (
    <Tafel
      titel="Entwicklung"
      testId="spielerprofil-entwicklung"
      className="sps-entwicklung"
      rechts={
        <button type="button" className="sps-mehr" onClick={() => onTab("development")}>
          Entwicklung ›
        </button>
      }
    >
      {modell.nebel ? (
        <div className="sps-leer">Die Entwicklung ist ohne Scouting nicht sichtbar.</div>
      ) : (
        <>
          <div className="sps-zweik">
            <HoverKarte<HTMLDivElement>
              inhalt={
                entwicklung ? (
                  <>
                    <div className="bc-hk__kopf">
                      <b>Attribute seit Saisonstart</b>
                    </div>
                    <div className="bc-hk__klein">Summe aller zwölf Attribute · {entwicklung.tage} Spieltage gebucht</div>
                    <div className="bc-hk__klein">Nach jedem Spieltag wird gebucht: Training plus Leistung minus Abbau.</div>
                  </>
                ) : null
              }
              ausrichtung="mitte"
            >
              {(p) => (
                <div {...p}>
                  <small>Attribute · seit Saisonstart</small>
                  <b>{entwicklung ? <DeltaPfeil wert={entwicklung.summe} /> : <span className="is-stumm">–</span>}</b>
                </div>
              )}
            </HoverKarte>
            <div title="Stärke heute bis Potenzial (Mittel der zwölf Attribute und der zwölf Obergrenzen)">
              <small>Luft bis Potenzial</small>
              <b>{luft != null ? `+${zahl(luft, 1)}` : "–"}</b>
            </div>
          </div>
          {entwicklung ? (
            <>
              <div className="sps-zl">
                <span>Training</span>
                <b>
                  <DeltaPfeil wert={entwicklung.training} />
                </b>
              </div>
              <div className="sps-zl">
                <span>Leistung in den Spielen</span>
                <b>
                  <DeltaPfeil wert={entwicklung.leistung} />
                </b>
              </div>
              <div className="sps-zl">
                <span>Abbau</span>
                <b>
                  <DeltaPfeil wert={-entwicklung.abbau} />
                </b>
              </div>
              {leidenPunkte > 0 ? (
                <div className="sps-zl" data-testid="spielerprofil-entwicklung-leiden" title="Heutiger Abzug durch Leiden. Kommt zurück, wenn das Leiden ausheilt.">
                  <span>Leiden (heute)</span>
                  <b>
                    <DeltaPfeil wert={-leidenPunkte} />
                  </b>
                </div>
              ) : null}
              <h3>Am meisten bewegt</h3>
              {entwicklung.bewegt.length > 0 ? (
                entwicklung.bewegt.map((a) => (
                  <div key={a.attribut} className={`sps-zl ${achseKlasse(achseVonAttribut(a.attribut as PlayerGeneratorAttributeKey))}`} title={`Zu Saisonbeginn ${a.start != null ? zahl(a.start, 1) : "–"} · heute ${zahl(a.jetzt, 1)}`}>
                    <span className="sps-mv">{ATTRIBUT_LABEL[a.attribut as PlayerGeneratorAttributeKey]}</span>
                    <b>
                      <DeltaPfeil wert={a.delta} />
                    </b>
                  </div>
                ))
              ) : (
                <div className="sps-leer">Noch keine Veränderung gebucht.</div>
              )}
            </>
          ) : (
            <div className="sps-leer">Noch keine Veränderung gebucht.</div>
          )}
        </>
      )}
    </Tafel>
  );
}
