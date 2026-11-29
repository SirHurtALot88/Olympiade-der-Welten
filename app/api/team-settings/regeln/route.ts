export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

/**
 * SPIELREGEL-SCHALTER DES SPIELSTANDS (29.11., Einstellungen neu, Reiter „Spielregeln“).
 *
 * Heute genau ein Schalter: `scoutingNebelAus` (Fog of War, `scenarioMeta.scoutingNebelAus`, gelesen von
 * `lib/market/transfermarkt-nebel-einstellung.ts`). Bisher gab es dafuer keinen Schreibweg aus der App.
 * Saveweit, kein einzelnes Team: Host-Wache `spielregel_update` wie bei der Zuordnung (`team_ownership_update`). Gelesen wird frisch vom
 * Server, nur das eine Feld wird geaendert (nie ein Client-Snapshot).
 */
type SpielregelBody = {
  saveId?: string;
  scoutingNebelAus?: boolean;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as SpielregelBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    if (source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || typeof body.scoutingNebelAus !== "boolean") {
      return NextResponse.json({ success: false, error: "saveId and scoutingNebelAus (boolean) are required." }, { status: 400 });
    }
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) {
      return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    }
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      action: "spielregel_update",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });
    }
    const nextGameState = {
      ...save.gameState,
      scenarioMeta: { ...save.gameState.scenarioMeta, scoutingNebelAus: body.scoutingNebelAus },
    } as typeof save.gameState;
    const persisted = persistence.saveSingleplayerState(saveId, nextGameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId: null,
      action: "spielregel_update",
      eventType: "save_updated",
      affectedViews: ["home", "teamSettings", "scoutingCenterV2", "marketV2"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({
      success: true,
      saveVersion: persisted.gameState.saveVersion,
      scoutingNebelAus: persisted.gameState.scenarioMeta?.scoutingNebelAus === true,
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "spielregel_update_failed" }, { status: 500 });
  }
}
