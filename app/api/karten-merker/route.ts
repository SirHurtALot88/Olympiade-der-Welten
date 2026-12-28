export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import type { KartenMerker } from "@/lib/data/olyDataTypes";
import { liesKartenMerker, setzeKartenMerker } from "@/lib/foundation/start-kalender/merker";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { kalenderFuer } from "@/lib/season/saison-kalender";

type MerkerBody = {
  saveId?: string;
  teamId?: string;
  merker?: unknown;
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
 * Drei Karten der Startseite (P8): merkt je Team, was schon Karte war (`seasonState.kartenMerker`). Schreibweg wie Gelesen-Marken:
 * frisch vom Server lesen, das Team muss dem Aufrufer gehören, nur dieses eine Feld ändert sich.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as MerkerBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const merker: KartenMerker | null = liesKartenMerker(body.merker);

    if (source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !teamId || !merker) {
      return NextResponse.json({ success: false, error: "saveId, teamId and merker are required." }, { status: 400 });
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
      action: "karten_merker",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });
    }

    // Nur Spiele mit Kalender, und nur die laufende Saison: alles andere wäre ein veralteter Stand.
    if (kalenderFuer(save.gameState)?.seasonId !== merker.seasonId) {
      return NextResponse.json({ success: true, saveVersion: save.gameState.saveVersion, unveraendert: true });
    }
    const nextGameState = setzeKartenMerker(save.gameState, teamId, merker);
    if (nextGameState === save.gameState) {
      return NextResponse.json({ success: true, saveVersion: save.gameState.saveVersion, unveraendert: true });
    }
    const persisted = persistence.saveSingleplayerState(saveId, nextGameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "karten_merker",
      eventType: "save_updated",
      affectedViews: ["inbox"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, saveVersion: persisted.gameState.saveVersion });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "karten_merker_failed" }, { status: 500 });
  }
}
