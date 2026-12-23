"use client";

import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import { standTextFuer, standUeberschrift, standWarteText } from "@/lib/room/spieltag-stand";
import { useRaumSpieltagStand } from "@/lib/room/use-raum-spieltag-stand";
import type { OlyRoomState } from "@/types/game";

export type FoundationRoomFlowBarProps = {
  roomContext: FoundationRoomContext;
  roomLiveState: OlyRoomState;
};

/**
 * Die Raum-Leiste in der Foundation-Shell zeigt den echten Stand des Spieltags: wer hat abgegeben, auf wen wird gewartet (23.12.).
 *
 * Vorher standen hier die Bereit-Schritte des Raum-Ablaufs ("Training prüfen", "Transfers finalisieren" …). Sie haben im Spiel nichts
 * gesperrt und hinkten ihm hinterher. Gespielt wird ueber die Abgabe der Einsatzliste, die Arena und den "Weiter"-Knopf. In der Arena
 * wird die Leiste gar nicht erst eingehaengt, damit sie nichts verdeckt. Ohne laufenden Spieltag (Draft, Transferfenster, Saisonende)
 * zeigt sie nichts.
 */
export function FoundationRoomFlowBar({ roomContext, roomLiveState }: FoundationRoomFlowBarProps) {
  const stand = useRaumSpieltagStand(roomContext.roomCode, roomContext.seatToken, roomLiveState);
  if (!stand || stand.art === "keiner") return null;

  return (
    <section
      className={`foundation-flow-controller ${stand.art === "alle_abgegeben" ? "is-ready" : "is-warning"}`}
      data-testid="foundation-room-flow-bar"
      aria-label="Stand des Spieltags im Raum"
    >
      <div className="foundation-flow-copy">
        <strong>{standUeberschrift(stand)}: Aufstellungen</strong>
        <div className="foundation-room-flow-waiting" data-testid="foundation-room-flow-waiting">
          {stand.teilnehmer.map((person) => (
            <span
              key={person.participantId}
              className={`pill${person.abgegeben >= person.teams ? " is-ready" : " is-warning"}`}
              data-testid="foundation-room-flow-participant-pill"
            >
              {person.name}: {standTextFuer(person)}
              {person.offline ? " · getrennt" : ""}
            </span>
          ))}
        </div>
      </div>
      <div className="foundation-flow-actions">
        <strong data-testid="foundation-room-flow-status">{standWarteText(stand)}</strong>
      </div>
    </section>
  );
}
