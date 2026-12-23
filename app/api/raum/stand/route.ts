export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { RAUM_SITZE_HEADER, sitzeAusHeader } from "@/lib/room/raum-sitze";
import { findSeatByToken } from "@/lib/room/rejoin";
import { getRoom } from "@/lib/room/room-store";
import { spieltagStandFuerRaum } from "@/lib/room/spieltag-stand";

/** Nur lesen: wer im Raum hat fuer den laufenden Spieltag abgegeben? Nur mit einem gueltigen Sitzplatz dieses Raums. */
export function GET(request: Request) {
  const [sitz] = sitzeAusHeader(request.headers.get(RAUM_SITZE_HEADER));
  const room = sitz ? getRoom(sitz.roomCode) : null;
  if (!sitz || !room || !findSeatByToken(room, sitz.seatToken)) {
    return NextResponse.json({ error: "kein_sitzplatz" }, { status: 404 });
  }
  const save = createPersistenceService().getSaveById(room.state.multiplayerRoom.saveId);
  return NextResponse.json({ stand: save ? spieltagStandFuerRaum(save.gameState, room.state) : null });
}
