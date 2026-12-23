import type { RaumSitz } from "@/lib/room/raum-sitze";
import { findSeatByToken } from "@/lib/room/rejoin";
import { getRoom } from "@/lib/room/room-store";

export type MeinRaum = {
  roomCode: string;
  saveId: string;
  istHost: boolean;
  /** Die anderen Menschen im Raum. */
  mit: string[];
};

/** Welche der gespeicherten Sitzplaetze fuehren noch in einen offenen Raum? Beendete und abgelaufene Raeume fallen heraus. */
export function meineRaeume(sitze: readonly RaumSitz[]): MeinRaum[] {
  const gefunden: MeinRaum[] = [];
  for (const sitz of sitze) {
    const room = getRoom(sitz.roomCode);
    if (!room || room.state.multiplayerRoom.status === "completed") continue;
    const rolle = findSeatByToken(room, sitz.seatToken);
    if (!rolle) continue;
    const eigen = room.seats[rolle]!.participantId;
    gefunden.push({
      roomCode: room.roomCode,
      saveId: room.state.multiplayerRoom.saveId,
      istHost: rolle === "A",
      mit: room.state.roomParticipants
        .filter((person) => person.participantId !== eigen && person.role !== "spectator")
        .map((person) => person.displayName),
    });
  }
  return gefunden;
}
