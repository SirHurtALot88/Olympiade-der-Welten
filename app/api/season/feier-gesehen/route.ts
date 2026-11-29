export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { feierBesitzerFuerTeam, setzeFeierGesehen } from "@/lib/feier/feier-gesehen";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type GesehenBody = {
  saveId?: string;
  teamId?: string;
  seasonId?: string;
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
 * Saisonende-Feier: „gesehen“-Marke je Manager (Chris, 29.11.: die Feier oeffnet sich einmal von selbst, fuer jeden menschlichen Manager).
 * Schreibweg wie das Postfach: frisch vom Server lesen, das Team muss dem Aufrufer gehoeren (`authorizeServerRoomWrite`), nur
 * `seasonState.feierGesehen[<Besitzer des Teams>]` aendert sich. Zweimal senden ist einmal senden.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as GesehenBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const seasonId = body.seasonId?.trim() ?? "";

    if (source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !teamId || !seasonId || seasonId.length > 120) {
      return NextResponse.json({ success: false, error: "saveId, teamId and seasonId are required." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) {
      return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    }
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
      action: "feier_gesehen",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });
    }

    const besitzer = feierBesitzerFuerTeam(save.gameState, teamId);
    if (!besitzer) {
      return NextResponse.json({ success: false, error: "team_without_owner" }, { status: 409 });
    }
    const nextGameState = setzeFeierGesehen(save.gameState, besitzer, seasonId);
    if (nextGameState === save.gameState) {
      return NextResponse.json({ success: true, saveVersion: save.gameState.saveVersion, unveraendert: true });
    }
    const persisted = persistence.saveSingleplayerState(saveId, nextGameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "feier_gesehen",
      eventType: "save_updated",
      affectedViews: ["saisonFeier"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, saveVersion: persisted.gameState.saveVersion, ownerId: besitzer });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "feier_gesehen_failed" },
      { status: 500 },
    );
  }
}
