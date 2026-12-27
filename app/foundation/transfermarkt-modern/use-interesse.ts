"use client";

import { useEffect, useState } from "react";

import type { InteresseAnsicht } from "@/lib/market/interesse-ansicht";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";

import { postJson, schreibKontext } from "./tm-daten";

/** Liest „Wer ihn will“ für EINEN eigenen Spieler vom Server (Stempel `interesseStufen`). Der Klub-Plan der KI bleibt dort. */
export function useInteresse(input: {
  aktiv: boolean;
  saveId: string | null;
  teamId: string;
  playerId: string | null;
  controlMode: string | null;
  roomContext: FoundationRoomContext | null | undefined;
  /** Ändert sich, wenn neu gelesen werden soll (Spieltag, Angebote). */
  stand?: string;
}): InteresseAnsicht | null {
  const [daten, setDaten] = useState<InteresseAnsicht | null>(null);
  const { aktiv, saveId, teamId, playerId, stand } = input;

  useEffect(() => {
    if (!aktiv || !saveId || !playerId) return;
    let abgebrochen = false;
    void postJson<{ success?: boolean; ansicht?: InteresseAnsicht }>(
      "/api/transfermarkt/interesse",
      schreibKontext({ saveId, teamId, playerId }, { teamId, controlMode: input.controlMode, roomContext: input.roomContext }),
    )
      .then(({ daten: antwort }) => {
        if (!abgebrochen) setDaten(antwort.success ? (antwort.ansicht ?? null) : null);
      })
      .catch(() => {
        if (!abgebrochen) setDaten(null);
      });
    return () => {
      abgebrochen = true;
    };
    // controlMode und roomContext gehören zum Raum und wechseln nicht je Spieler.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktiv, saveId, teamId, playerId, stand]);

  // Nie die Zahlen des vorher gewählten Spielers zeigen.
  return aktiv && daten && daten.playerId === playerId ? daten : null;
}
