export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { setzeFormwoche } from "@/lib/morale/formwoche";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type FormwocheBody = {
  saveId?: string;
  teamId?: string;
  playerIds?: unknown;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  activeOwnerId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * FORMWOCHE (26.12., Spur Menschen M9a): die Auswahl eines Teams (0 bis 2 Spieler) für den offenen Spieltag. Frisch vom
 * Server lesen, das Team muss dem Aufrufer gehören; die Regeln prüft allein der Server (`setzeFormwoche`).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as FormwocheBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const playerIds = Array.isArray(body.playerIds) && body.playerIds.every((id) => typeof id === "string") ? (body.playerIds as string[]) : null;

    if (source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !teamId || !playerIds) {
      return NextResponse.json({ success: false, error: "saveId, teamId and playerIds are required." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    if (!save.gameState.teams.some((team) => team.teamId === teamId)) {
      return NextResponse.json({ success: false, error: "team_not_found" }, { status: 404 });
    }

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "training_update",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });

    const ergebnis = setzeFormwoche(save.gameState, { teamId, playerIds });
    if (!ergebnis.ok) return NextResponse.json({ success: false, error: ergebnis.fehler }, { status: 409 });
    const persisted = persistence.saveSingleplayerState(saveId, ergebnis.gameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "training_update",
      eventType: "save_updated",
      affectedViews: ["training"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, matchdayId: ergebnis.matchdayId, saveVersion: persisted.gameState.saveVersion });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "formwoche_failed" }, { status: 500 });
  }
}
