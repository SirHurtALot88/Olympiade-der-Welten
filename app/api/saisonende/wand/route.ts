export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type WandBody = {
  saveId?: string;
  teamId?: string;
  playerId?: string;
  disciplineId?: string;
  matchdayId?: string;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * DIE WAND (Postseason Woche 2): den schönsten Moment der Saison für das eigene Team merken. Nur Erinnerung. Schreibweg wie
 * `feier-gesehen`: frisch vom Server lesen, das Team muss dem Aufrufer gehören, nur `seasonState.saisonWand` ändert sich.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as WandBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const playerId = body.playerId?.trim() ?? "";
    const disciplineId = body.disciplineId?.trim() ?? "";
    const matchdayId = body.matchdayId?.trim() ?? "";

    if (source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !teamId || !playerId || !disciplineId || !matchdayId || [playerId, disciplineId, matchdayId].some((w) => w.length > 120)) {
      return NextResponse.json({ success: false, error: "saveId, teamId, playerId, disciplineId and matchdayId are required." }, { status: 400 });
    }

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "saisonwand",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    if (!save.gameState.rosters.some((r) => r.teamId === teamId && r.playerId === playerId)) {
      return NextResponse.json({ success: false, error: "player_not_in_team" }, { status: 409 });
    }

    const seasonId = save.gameState.season.id;
    const vorhanden = save.gameState.seasonState.saisonWand;
    const proTeam = vorhanden?.seasonId === seasonId ? vorhanden.proTeam : {};
    const persisted = persistence.saveSingleplayerState(saveId, {
      ...save.gameState,
      seasonState: {
        ...save.gameState.seasonState,
        saisonWand: { seasonId, proTeam: { ...proTeam, [teamId]: { playerId, disciplineId, matchdayId } } },
      },
    });
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "saisonwand",
      eventType: "save_updated",
      affectedViews: ["home"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, saveVersion: persisted.gameState.saveVersion });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "saisonwand_failed" }, { status: 500 });
  }
}
