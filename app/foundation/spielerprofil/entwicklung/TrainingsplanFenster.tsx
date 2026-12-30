"use client";

/**
 * „Trainingsplan ändern“ direkt im Reiter Entwicklung (Chris 23.12.): Disziplin, Weg und Intensität. Gespeichert wird über
 * dieselben Wege wie auf der Trainingsseite (`training.onSetZiel`, `training.onSetMode`); jede Wahl gilt sofort und ab dem
 * nächsten Spieltag. Hier wird nichts gerechnet, nur gewählt.
 */
import { altersHartHinweis } from "@/lib/verletzung/alters-training-risiko";
import { useEffect, useMemo } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { ATTRIBUT_LABEL } from "@/lib/foundation/spielerprofil-modell";
import { ACHSEN_FARBE_HEX, ACHSEN_REIHENFOLGE, DISZIPLINEN_GEORDNET, achseDerDisziplin } from "@/lib/market/disziplin-reihenfolge";
import { trainingsVorliebenAktivFuer } from "@/lib/resolve/trainings-vorlieben";
import { baueTrainingsZielKontext, bestimmeAusfallSpielerFuerSpieltag, bestimmeTrainingsZiel, wegeFuerDisziplin } from "@/lib/training/spieltag-training";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import { vorliebeArt } from "@/lib/training/trainings-vorlieben";
import type { TrainingSteuerung } from "../TabEntwicklung";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { baueTrainingsPlanWirkung } from "./trainingsplan-wirkung";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

const ACHSEN_NAME = { pow: "Kraft", spe: "Tempo", men: "Kopf", soc: "Auftreten" } as const;

const punkteText = (n: number) => `+${n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;

export function TrainingsplanFenster({ data, modell, training, onZu }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell; training: TrainingSteuerung; onZu: () => void }) {
  const gameState = modell.gameState;
  const player = gameState?.players.find((p) => p.id === data.playerId) ?? null;

  useEffect(() => {
    function beiTaste(ereignis: KeyboardEvent) {
      if (ereignis.key === "Escape") onZu();
    }
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  }, [onZu]);

  const bestimmt = useMemo(() => {
    if (!gameState || !player) return null;
    const matchdayId = gameState.matchdayState?.matchdayId ?? null;
    const ausfall = matchdayId ? bestimmeAusfallSpielerFuerSpieltag(gameState, matchdayId) : new Set<string>();
    return bestimmeTrainingsZiel(baueTrainingsZielKontext(gameState, matchdayId, ausfall), player);
  }, [gameState, player]);

  const modus = (training.row?.mode ?? player?.trainingMode ?? "mittel") as PlayerTrainingMode;
  const wirkung = useMemo(
    () => (gameState && player && bestimmt?.ziel ? baueTrainingsPlanWirkung({ gameState, player, ziel: bestimmt.ziel, quelle: bestimmt.quelle, modus }) : null),
    [gameState, player, bestimmt, modus],
  );

  if (!gameState || !player) return null;
  const ziel = bestimmt?.ziel ?? null;
  const hartHinweis = altersHartHinweis(gameState, player);
  const zahlen = wirkung && wirkung.spieltage > 0 ? wirkung : null;
  const vonHand = bestimmt?.quelle === "manager";
  const gesperrt = training.readOnly || !training.onSetZiel;
  const vorlieben = trainingsVorliebenAktivFuer(gameState);
  const namen = new Map(gameState.disciplines.map((d) => [d.id, d.name] as const));
  const wege = ziel ? wegeFuerDisziplin(ziel.disziplinId, matrixStandFuer(gameState)) : [];

  return (
    <div className="ew-plan" role="dialog" aria-label={`Trainingsplan für ${data.name}`} data-testid="spielerprofil-trainingsplan-fenster">
      <header className="ew-plan__kopf">
        <h2>Trainingsplan für {data.name}</h2>
        <span className="ew-plan__hinweis">Gilt ab dem nächsten Spieltag.</span>
        <button type="button" className="spr-kn is-gold" onClick={onZu} data-testid="spielerprofil-trainingsplan-fertig">
          Fertig
        </button>
      </header>

      <div className="ew-plan__reihe">
        <span className="ew-gk">Intensität</span>
        <span className="spr-seg" role="group" aria-label="Trainingsintensität">
          {training.modeOptions.map((o) => (
            <button key={o.value} type="button" className={training.row?.mode === o.value ? "is-an" : undefined} aria-pressed={training.row?.mode === o.value} disabled={training.readOnly} title={o.note} onClick={() => training.onSetMode?.(data.playerId, o.value)}>
              {o.label}
              {zahlen ? <em>{punkteText(zahlen.modi.get(o.value as PlayerTrainingMode) ?? 0)}</em> : null}
            </button>
          ))}
        </span>
        <span className="ew-gk">Weg</span>
        <span className="spr-seg" role="group" aria-label="Weg zum Ziel">
          {wege.map((w) => (
            <button key={w.weg} type="button" className={ziel?.weg === w.weg ? "is-an" : undefined} aria-pressed={ziel?.weg === w.weg} disabled={gesperrt} onClick={() => ziel && training.onSetZiel?.(data.playerId, { disziplinId: ziel.disziplinId, weg: w.weg })}>
              {w.art === "primaer" ? "Hauptweg" : "Nebenweg"} · {ATTRIBUT_LABEL[w.hauptAttribut]}
              {zahlen ? <em>{punkteText(zahlen.wege.get(w.weg) ?? 0)}</em> : null}
            </button>
          ))}
        </span>
        <span className="ew-plan__wer">
          {vonHand ? (
            <button type="button" className="spr-kn" disabled={gesperrt} onClick={() => training.onSetZiel?.(data.playerId, null)}>
              Trainer entscheiden lassen
            </button>
          ) : (
            "Gerade entscheidet der Trainer."
          )}
        </span>
      </div>

      {hartHinweis ? (
        <p className="ew-plan__bringt" data-testid="spielerprofil-trainingsplan-alters-risiko">
          {hartHinweis}
        </p>
      ) : null}

      {zahlen?.gewaehlt ? (
        <p className="ew-plan__bringt" data-testid="spielerprofil-trainingsplan-bringt">
          <b>Das bringt die Wahl:</b> {punkteText(zahlen.gewaehlt.punkte)} Attributpunkte durch Training bis Saisonende
          {zahlen.gewaehlt.attribute.length > 0 ? ` (${zahlen.gewaehlt.attribute.slice(0, 4).map((a) => `${a.label} ${punkteText(a.punkte)}`).join(" · ")})` : ""}.
          <span title="Die Zahlen an den Knöpfen sind dieselbe Schätzung für die jeweilige Wahl. Weitere Attribute wachsen durch die normale Entwicklung nebenher mit.">
            Noch {zahlen.spieltage} {zahlen.spieltage === 1 ? "Trainingstag" : "Trainingstage"} ⓘ
          </span>
        </p>
      ) : null}

      <div className="ew-plan__disz">
        {ACHSEN_REIHENFOLGE.map((achse) => (
          <div key={achse} className="ew-plan__spalte">
            <span className="ew-gk" style={{ color: ACHSEN_FARBE_HEX[achse] }}>
              {ACHSEN_NAME[achse]}
            </span>
            {DISZIPLINEN_GEORDNET.filter((id) => achseDerDisziplin(id) === achse).map((id) => {
              const art = vorlieben ? vorliebeArt(player, id, gameState.season.id) : 0;
              const an = ziel?.disziplinId === id;
              const bringt = wirkung?.disziplinen.get(id);
              return (
                <button key={id} type="button" className={an ? "is-an" : undefined} aria-pressed={an} disabled={gesperrt} onClick={() => training.onSetZiel?.(data.playerId, { disziplinId: id, weg: an ? ziel.weg : 0 })} data-disziplin={id}>
                  <DisziplinIkon disciplineId={id} label={namen.get(id) ?? id} />
                  <span>{namen.get(id) ?? id}</span>
                  {art !== 0 ? <small className={art > 0 ? "is-plus" : "is-minus"}>{art > 0 ? "Liebling" : "ungeliebt"}</small> : null}
                  {bringt ? <i className="ew-plan__attr">{bringt.attribute.join(" · ")}</i> : null}
                  {zahlen && bringt ? <b className="ew-plan__punkte">{punkteText(bringt.punkte)}</b> : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
