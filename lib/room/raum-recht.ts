/**
 * Wer mit einem Raum an einen Spielstand darf (27.12.). Nur mit aktiver Anmeldung gefragt (`lib/socket/server.ts`).
 */
import { DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID, RAMONA_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { findSeatByToken } from "@/lib/room/rejoin";
import { getRoom } from "@/lib/room/room-store";
import type { PersistenceService } from "@/lib/persistence/types";
import { isSandboxRoomSave } from "@/lib/room/room-flow-controller";

/**
 * Ein neuer Raum für einen vorhandenen Spielstand: nur der Verwalter oder wer ihn angelegt hat. Wer darin nur ein Team führt,
 * tritt dem Raum mit dem Code bei; ein eigener zweiter Raum würde die Team-Zuordnung im Spielstand überschreiben.
 * Ein Spielstand, den es nicht gibt, ist frei (der Raum legt beim Start einen neuen an).
 */
export function darfRaumFuerSpielstand(
  saveId: unknown,
  ownerId: string,
  persistence: PersistenceService = createPersistenceService(),
): boolean {
  const id = typeof saveId === "string" ? saveId.trim() : "";
  if (!id || isSandboxRoomSave(id) || ownerId === DEFAULT_ACTIVE_OWNER_ID) return true;
  const eintrag = persistence.listSaves().find((entry) => entry.saveId === id);
  return !eintrag || eintrag.createdBy === ownerId;
}

const KONTEN_PLAETZE = new Set<string>([DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID, RAMONA_OWNER_ID]);

/** Gehört der Sitz mit diesem Token nachweislich einer anderen Person als der angemeldeten? */
export function sitzGehoertAnderemKonto(roomCode: string, seatToken: string, ownerId: string): boolean {
  const room = getRoom(roomCode);
  if (!room) return false;
  const role = findSeatByToken(room, seatToken);
  const seat = role ? room.seats[role] : null;
  if (!seat) return false;
  const userId = room.state.roomParticipants.find((entry) => entry.participantId === seat.participantId)?.userId;
  return Boolean(userId && userId !== ownerId && KONTEN_PLAETZE.has(userId));
}
