"use client";

/**
 * DISZIPLINEN DER ZUSAGE (Chris 22.12.): steht in jeder Brief-Antwort, die Einsaetze verspricht. Eine Zeile je Spieltag der
 * Zusage, je Disziplin Plaetze und heutiger Kaderrang; gruen mit Haken = nach Eignung in den Plaetzen. Kein Kreuz: welche
 * Disziplin er bekommt, entscheidet der Manager, jeder Einsatz zaehlt.
 */
import { Fragment } from "react";

import { BcIcon } from "@/components/foundation/broadcast";
import type { GameState } from "@/lib/data/olyDataTypes";
import { zusageSpieltage, type ZusageDisziplin } from "@/lib/ereignisse/zusage-disziplinen";

const satz = (d: ZusageDisziplin, name: string) =>
  `Spieltag ${d.spieltag}, ${d.name}: ${d.plaetze} Plätze. ${name} hat hier Eignung ${d.eignung}, Rang ${d.rang} von ${d.kaderGroesse} im Kader und käme ${d.drin ? "in die Plätze" : "nicht in die Plätze"}.`;

export default function ZusageDisziplinen({ gameState, teamId, playerId, einsaetze, abSpieltag, bisSpieltag, disziplinId }: { gameState: GameState; teamId: string; playerId: string; einsaetze: number; abSpieltag: number; bisSpieltag: number; disziplinId?: string }) {
  const tage = zusageSpieltage(gameState, { teamId, playerId, abSpieltag, bisSpieltag, disziplinId });
  if (!tage.length) return null;
  const name = gameState.players.find((p) => p.id === playerId)?.name ?? "Er";
  return (
    <div className="ibx-zd" data-testid="ereignis-zusage-disziplinen">
      <span className="ibx-zd-kopf">
        <strong>
          {einsaetze === 1 ? "1 Einsatz" : `${einsaetze} Einsätze`} an {tage.length === 1 ? "1 Spieltag" : `${tage.length} Spieltagen`}.
        </strong>{" "}
        {disziplinId ? "Es zählt nur die gewünschte Disziplin." : "Welche Disziplin, entscheidest du: jede zählt."}
      </span>
      {tage.map((tag) => (
        <span key={tag.spieltag} className="ibx-zd-tag" data-testid="ereignis-zusage-spieltag">
          <span className="ibx-zd-st">Spieltag {tag.spieltag}</span>
          {tag.offen.length ? (
            tag.offen.map((d, i) => (
              <Fragment key={d.disziplinId}>
                {i ? <span className="ibx-zd-oder">oder</span> : null}
                <span className={`ibx-zd-d${d.drin ? " ibx-drin" : ""}`} data-bc-tip={satz(d, name)} data-testid="ereignis-zusage-disziplin" data-drin={d.drin ? "1" : "0"}>
                  {d.drin ? <BcIcon name="check" /> : null}
                  <span>
                    <strong>{d.name}</strong>
                    <em>
                      {d.plaetze} Plätze · Rang {d.rang}
                    </em>
                  </span>
                </span>
              </Fragment>
            ))
          ) : (
            <span className="ibx-zd-vorbei">{tag.dabei ? `Gespielt, er war in ${tag.dabei} dabei` : "Schon gespielt, ohne ihn"}</span>
          )}
        </span>
      ))}
      <span className="ibx-zd-legende">Rang: sein Platz in deinem Kader. Grün: nach Eignung käme er dort in die Plätze.</span>
    </div>
  );
}
