export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { istTutorialAbgeschaltet, merkeTutorialAbschaltung } from "@/lib/tutorial/tutorial-abschaltung";
import { tutorialAktivAusEnv } from "@/lib/tutorial/tutorial-schalter";
import { pruefeTutorialAktion, setzeTutorialStand, tutorialBesitzerFuerTeam, tutorialStandFuer } from "@/lib/tutorial/tutorial-stand";

type TutorialBody = {
  saveId?: string;
  teamId?: string;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  activeOwnerId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
} & Record<string, unknown>;

/**
 * Notbremse und Probe: sagt dem Browser, ob das Tutorial geladen werden darf (`OLY_TUTORIAL=aus` schaltet es ab) und ob dieser Manager
 * (`?besitzer=`) die Tour beendet hat.
 */
export async function GET(request: Request) {
  const besitzer = new URL(request.url).searchParams.get("besitzer")?.trim();
  return NextResponse.json({ aktiv: tutorialAktivAusEnv(), abgeschaltet: besitzer ? istTutorialAbgeschaltet(besitzer) : false });
}

/**
 * Tutorial-Stand je Manager (13.12.). Schreibweg wie Postfach und Feier: frisch vom Server lesen, das Team muss dem Aufrufer gehoeren
 * (`authorizeServerRoomWrite`), nur `seasonState.tutorialStand[<Besitzer des Teams>]` aendert sich. Zweimal senden ist einmal senden.
 * Ein Tutorial haelt nie einen Spieltag auf: die Route fasst weder Wertung noch Ablauf an.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as TutorialBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const aktion = pruefeTutorialAktion(body);

    if (source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !teamId || !aktion) {
      return NextResponse.json({ success: false, error: "saveId, teamId and a valid aktion are required." }, { status: 400 });
    }
    if (!tutorialAktivAusEnv()) {
      return NextResponse.json({ success: false, error: "tutorial_disabled" }, { status: 409 });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) {
      return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    }
    if (!save.gameState.teams.some((team) => team.teamId === teamId)) {
      return NextResponse.json({ success: false, error: "team_not_found" }, { status: 404 });
    }

    // Identitaet AUSSERHALB eines Raums kommt serverseitig aus der Sitzung, nie aus `body.activeOwnerId` (Befund B2).
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "tutorial_stand",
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
    merkeTutorialAbschaltung(besitzer, aktion);
    const nextGameState = setzeTutorialStand(save.gameState, besitzer, aktion);
    if (nextGameState === save.gameState) {
      return NextResponse.json({
        success: true,
        saveVersion: save.gameState.saveVersion,
        unveraendert: true,
        ownerId: besitzer,
        tutorialStand: tutorialStandFuer(save.gameState, besitzer),
      });
    }
    const persisted = persistence.saveSingleplayerState(saveId, nextGameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "tutorial_stand",
      eventType: "save_updated",
      affectedViews: ["home"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({
      success: true,
      saveVersion: persisted.gameState.saveVersion,
      ownerId: besitzer,
      tutorialStand: tutorialStandFuer(persisted.gameState, besitzer),
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "tutorial_stand_failed" },
      { status: 500 },
    );
  }
}
