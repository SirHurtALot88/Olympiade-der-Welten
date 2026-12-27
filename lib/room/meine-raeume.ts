import type { CoachRole } from "@/types/game";
import type { RaumSitz } from "@/lib/room/raum-sitze";
import { findSeatByToken, RAUM_SITZE } from "@/lib/room/rejoin";
import { alleOffenenRaeume, getRoom } from "@/lib/room/room-store";

export type MeinRaum = {
  roomCode: string;
  saveId: string;
  istHost: boolean;
  /** Die anderen Menschen im Raum. */
  mit: string[];
};

/**
 * Welche offenen Raeume gehoeren diesem Browser (gespeicherte Sitzplaetze) oder diesem Zugang (`ownerId` der geprueften
 * Anmeldung, auch auf einem neuen Geraet)? Beendete und abgelaufene Raeume fallen heraus.
 */
export function meineRaeume(sitze: readonly RaumSitz[], ownerId?: string | null): MeinRaum[] {
  const gefunden = new Map<string, MeinRaum>();
  const merke = (room: NonNullable<ReturnType<typeof getRoom>>, rolle: CoachRole) => {
    if (room.state.multiplayerRoom.status === "completed" || gefunden.has(room.roomCode)) return;
    const eigen = room.seats[rolle]!.participantId;
    gefunden.set(room.roomCode, {
      roomCode: room.roomCode,
      saveId: room.state.multiplayerRoom.saveId,
      istHost: rolle === "A",
      mit: room.state.roomParticipants
        .filter((person) => person.participantId !== eigen && person.role !== "spectator")
        .map((person) => person.displayName),
    });
  };
  for (const sitz of sitze) {
    const room = getRoom(sitz.roomCode);
    const rolle = room ? findSeatByToken(room, sitz.seatToken) : null;
    if (room && rolle) merke(room, rolle);
  }
  if (ownerId) {
    for (const room of alleOffenenRaeume()) {
      const rolle = RAUM_SITZE.find((kandidat) => {
        const seat = room.seats[kandidat];
        return Boolean(seat) && room.state.roomParticipants.some((person) => person.participantId === seat!.participantId && person.userId === ownerId);
      });
      if (rolle) merke(room, rolle);
    }
  }
  return [...gefunden.values()];
}
