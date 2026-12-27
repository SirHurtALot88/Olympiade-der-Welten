/**
 * Wer mit einem Raum an einen Spielstand darf (27.12.). Nur mit aktiver Anmeldung gefragt (`lib/socket/server.ts`).
 */
import { DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID, RAMONA_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { findSeatByToken } from "@/lib/room/rejoin";
import { getRoom } from "@/lib/room/room-store";
import type { TeamControlSettings } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";
import { isSandboxRoomSave } from "@/lib/room/room-flow-controller";

/**
 * Ein neuer Raum für einen vorhandenen Spielstand: Verwalter immer; sonst nur, wer ihn angelegt hat oder darin ein Team führt.
 * Ein Spielstand, den es nicht gibt, ist frei (der Raum legt beim Start einen neuen an).
 */
export function darfRaumFuerSpielstand(
  saveId: string | null | undefined,
  ownerId: string,
  persistence: PersistenceService = createPersistenceService(),
): boolean {
  const id = saveId?.trim();
  if (!id || isSandboxRoomSave(id) || ownerId === DEFAULT_ACTIVE_OWNER_ID) return true;
  const save = persistence.getSaveById(id);
  if (!save) return true;
  if (persistence.listSaves().find((entry) => entry.saveId === id)?.createdBy === ownerId) return true;
  const zuteilung: Record<string, TeamControlSettings> = save.gameState.seasonState.teamControlSettings ?? {};
  return Object.values(zuteilung).some((setting) => setting.controlMode === "manual" && setting.ownerId === ownerId);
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
