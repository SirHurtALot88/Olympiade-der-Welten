"use client";

/** „Dein Team“ (02.01.): Porträts mit PP des letzten Spieltags und dem Grund; ein Klick öffnet das Profil. */
import { useMemo } from "react";

import { Bild, punkteText } from "@/app/foundation/start-kalender/teile";
import { BcMoralGesicht } from "@/components/foundation/broadcast";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueDeinTeam, type TeamKachel } from "@/lib/foundation/start-kalender/dein-team";

function Grund({ k }: { k: TeamKachel }) {
  const g = k.grund;
  if (g.art === "moral") return <BcMoralGesicht wert={g.wert} groesse={16} titel={`Moral ${g.wert}`} />;
  if (g.art === "form") return <>Form {g.wert}</>;
  if (g.art === "soll") return <>{g.prozent >= 0 ? `${g.prozent} % über Soll` : `${-g.prozent} % unter Soll`}</>;
  return <>{g.name}</>;
}

export default function DeinTeam(props: {
  gameState: GameState;
  teamId: string;
  spielerBild: (playerId: string) => { src: string | null; kuerzel: string };
  onSpieler: (playerId: string) => void;
  onOeffnen: () => void;
}) {
  const { gameState, teamId } = props;
  const team = useMemo(() => baueDeinTeam(gameState, teamId), [gameState, teamId]);
  const kacheln = [...team.stark, ...team.krise];
  return (
    <section className="skal-tafel skal-deinteam" data-testid="start-dein-team" aria-label="Dein Team">
      <header>
        <h2>Dein Team</h2>
        <small>{team.spieltag != null ? `stark und in der Krise nach Spieltag ${team.spieltag}` : "noch kein Spiel gewertet"}</small>
        <button type="button" className="skal-mehr" onClick={props.onOeffnen}>
          Mannschaft ›
        </button>
      </header>
      {kacheln.length === 0 ? (
        <p className="skal-still skal-mitte">Nach dem ersten Spieltag steht hier, wer liefert.</p>
      ) : (
        <div className="skal-gesichter">
          {kacheln.map((k) => (
            <button type="button" key={k.playerId} className={`skal-gesicht is-${k.klasse}`} data-testid={`start-team-${k.klasse}`} title={k.name} onClick={() => props.onSpieler(k.playerId)}>
              <span className="skal-gesichtbild">
                <Bild {...props.spielerBild(k.playerId)} className="skal-portrait" />
                <i aria-hidden="true">{k.klasse === "stark" ? "▲" : "▼"}</i>
              </span>
              <b>{k.name}</b>
              <span className="skal-pp">{k.pp != null ? <>{punkteText(k.pp)}<small> PP</small></> : <small>ohne Einsatz</small>}</span>
              <span className="skal-grund">
                <Grund k={k} />
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
