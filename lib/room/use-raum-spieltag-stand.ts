"use client";

import { useEffect, useState } from "react";

import { RAUM_SITZE_HEADER, sitzeAlsHeader } from "@/lib/room/raum-sitze";
import type { SpieltagStand } from "@/lib/room/spieltag-stand";
import type { OlyRoomState } from "@/types/game";

/** Neu gelesen wird, wenn sich im Raum etwas tut (Abgabe, Buchung, Verbindung) — kein Takt, kein eigenes Socket-Abo. */
export function useRaumSpieltagStand(roomCode: string | null, seatToken: string | null, state: OlyRoomState | null): SpieltagStand | null {
  const [stand, setStand] = useState<SpieltagStand | null>(null);
  const marke = state
    ? [
        state.multiplayerRoom.status,
        state.roomEvents.at(-1)?.eventId ?? "",
        state.roomParticipants.map((person) => `${person.participantId}:${person.connectionStatus}`).join("|"),
      ].join("#")
    : "";

  const aktiv = Boolean(roomCode && seatToken && marke && !marke.startsWith("lobby"));

  useEffect(() => {
    if (!aktiv || !roomCode || !seatToken) return undefined;
    let abgebrochen = false;
    fetch("/api/raum/stand", { cache: "no-store", headers: { [RAUM_SITZE_HEADER]: sitzeAlsHeader([{ roomCode, seatToken }]) } })
      .then((antwort) => (antwort.ok ? antwort.json() : null))
      .then((daten: { stand?: SpieltagStand | null } | null) => {
        if (!abgebrochen && daten) setStand(daten.stand ?? null);
      })
      .catch(() => {
        /* Nur Anzeige: bei einem Fehler bleibt der letzte Stand stehen. */
      });
    return () => {
      abgebrochen = true;
    };
  }, [aktiv, roomCode, seatToken, marke]);

  return aktiv ? stand : null;
}
