"use client";

/**
 * DISZIPLINEN DER ZUSAGE (Chris 22.12.): steht in jeder Brief-Antwort, die Einsaetze verspricht. Eine Zeile je Spieltag,
 * je Disziplin Plaetze und heutiger Kaderrang; gruen mit Haken = nach Eignung in den Plaetzen.
 */
import { BcIcon } from "@/components/foundation/broadcast";
import type { GameState } from "@/lib/data/olyDataTypes";
import { zusageDisziplinen, type ZusageDisziplin } from "@/lib/ereignisse/zusage-disziplinen";

/** Mehr Spieltage als diese stehen nur im Hover der letzten Zeile. */
const MAX_ZEILEN = 4;

const satz = (d: ZusageDisziplin, name: string) =>
  `Spieltag ${d.spieltag}, ${d.name}: ${d.plaetze} Plätze. ${name} hat hier Eignung ${d.eignung}, Rang ${d.rang} von ${d.kaderGroesse} im Kader und käme ${d.drin ? "in die Plätze" : "nicht in die Plätze"}.`;

export default function ZusageDisziplinen({ gameState, teamId, playerId, abSpieltag, bisSpieltag }: { gameState: GameState; teamId: string; playerId: string; abSpieltag: number; bisSpieltag: number }) {
  const liste = zusageDisziplinen(gameState, { teamId, playerId, abSpieltag, bisSpieltag });
  if (!liste.length) return null;
  const name = gameState.players.find((p) => p.id === playerId)?.name ?? "Er";
  const tage = [...new Set(liste.map((d) => d.spieltag))];
  const sichtbar = tage.slice(0, MAX_ZEILEN);
  const rest = liste.filter((d) => !sichtbar.includes(d.spieltag));
  return (
    <div className="ibx-zd" data-testid="ereignis-zusage-disziplinen">
      <span className="ibx-zd-kopf">Darum geht es: sein Rang im Kader in diesen Disziplinen</span>
      {sichtbar.map((tag) => (
        <span key={tag} className="ibx-zd-tag">
          <span className="ibx-zd-st">ST {tag}</span>
          {liste
            .filter((d) => d.spieltag === tag)
            .map((d) => (
              <span key={d.disziplinId} className={`ibx-zd-d${d.drin ? " ibx-drin" : ""}`} data-bc-tip={satz(d, name)} data-testid="ereignis-zusage-disziplin" data-drin={d.drin ? "1" : "0"}>
                <BcIcon name={d.drin ? "check" : "x"} />
                <span>
                  <strong>{d.name}</strong>
                  <em>
                    {d.plaetze} Plätze · Rang {d.rang}
                  </em>
                </span>
              </span>
            ))}
        </span>
      ))}
      {rest.length ? (
        <span className="ibx-zd-mehr" data-bc-tip={rest.map((d) => satz(d, name)).join(" ")}>
          +{rest.length} weitere Disziplinen
        </span>
      ) : null}
      <span className="ibx-zd-legende">Haken: nach Eignung käme er in die Plätze.</span>
    </div>
  );
}
