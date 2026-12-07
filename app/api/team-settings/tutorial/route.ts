export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { normalisiereTutorialStand, setzeTutorialStand, tutorialBesitzerFuerTeam, tutorialServerAktiv } from "@/lib/tutorial/tutorial-stand";

type TutorialBody = {
  saveId?: string;
  teamId?: string;
  /** Der ganze Stand dieses Managers (wird normalisiert). Zweimal senden ist einmal senden. */
  stand?: unknown;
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
 * Notbremse lesen: `OLY_TUTORIAL=aus` laedt das Overlay nicht (nur Server, compose + `.env`). Die Seite fragt einmal beim Start.
 */
export async function GET() {
  return NextResponse.json({ success: true, aktiv: tutorialServerAktiv() });
}

/**
 * Tutorial-Fortschritt je Manager (07.12.). Schreibweg wie die Saisonende-Feier (`/api/season/feier-gesehen`): frisch vom Server lesen,
 * das Team muss dem Aufrufer gehoeren (`authorizeServerRoomWrite`), nur `seasonState.tutorialStand[<Besitzer des Teams>]` aendert sich.
 * Der Besitzer kommt aus dem Spielstand (nie aus dem Request), ein KI-Team hat keine Tour (409).
 */
export async function POST(request: Request) {
  try {
    if (!tutorialServerAktiv()) {
      return NextResponse.json({ success: false, error: "tutorial_aus" }, { status: 409 });
    }
    const body = (await request.json().catch(() => ({}))) as TutorialBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";

    if (source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !teamId || body.stand == null || typeof body.stand !== "object") {
      return NextResponse.json({ success: false, error: "saveId, teamId and stand are required." }, { status: 400 });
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
      action: "tutorial_update",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });
    }

    const besitzer = tutorialBesitzerFuerTeam(save.gameState, teamId);
    if (!besitzer) {
      return NextResponse.json({ success: false, error: "team_without_owner" }, { status: 409 });
    }
    const nextGameState = setzeTutorialStand(save.gameState, besitzer, normalisiereTutorialStand(body.stand));
    if (nextGameState === save.gameState) {
      return NextResponse.json({ success: true, saveVersion: save.gameState.saveVersion, unveraendert: true });
    }
    const persisted = persistence.saveSingleplayerState(saveId, nextGameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "tutorial_update",
      eventType: "save_updated",
      affectedViews: ["home"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, saveVersion: persisted.gameState.saveVersion, ownerId: besitzer });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "tutorial_update_failed" },
      { status: 500 },
    );
  }
}
