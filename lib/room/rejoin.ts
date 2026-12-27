import type { CoachRole } from "@/types/game";
import type { RuntimeRoom } from "@/types/room";

/** Alle Sitze eines Raums: Gastgeber und zwei Gaeste. */
export const RAUM_SITZE: readonly CoachRole[] = ["A", "B", "C"];

export function findSeatByToken(room: RuntimeRoom, seatToken: string): CoachRole | null {
  for (const role of RAUM_SITZE) {
    const seat = room.seats[role];
    if (seat?.seatToken === seatToken) {
      return role;
    }
  }

  return null;
}
