export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { istKiStufe, kiStufenMenschen, merkeKiStufeVor } from "@/lib/resolve/ki-stufen";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

/**
 * KI-SCHWIERIGKEIT VORMERKEN (lib/resolve/ki-stufen.ts). Jeder Mitspieler stimmt für sich (nicht nur der Host); der Wechsel gilt erst ab dem
 * nächsten Saisonwechsel und nur, wenn alle menschlichen Manager zugestimmt haben. Gelesen wird frisch vom Server.
 */
type Body = {
  saveId?: string;
  stufe?: string;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    if (source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !istKiStufe(body.stufe)) {
      return NextResponse.json({ success: false, error: "saveId and stufe are required." }, { status: 400 });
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
      jederMitspieler: true,
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });
    }
    // Wer stimmt: der angemeldete Besitzer, sonst der Besitzer des aktiven Teams.
    const menschen = kiStufenMenschen(save.gameState);
    const ownerId =
      activeOwnerId ?? (body.activeManagerTeamId ? getTeamControlSettings(save.gameState, body.activeManagerTeamId)?.ownerId : null) ?? null;
    if (!ownerId || !menschen.includes(ownerId)) {
      return NextResponse.json({ success: false, error: "kein_manager" }, { status: 403 });
    }
    const persisted = persistence.saveSingleplayerState(saveId, merkeKiStufeVor(save.gameState, ownerId, body.stufe));
    notifyRoomGameplayWrite(writeAuth, { saveId, teamId: null, action: "spielregel_update", eventType: "save_updated", affectedViews: ["teamSettings"], dryRun: false, success: true });
    return NextResponse.json({ success: true, kiStufen: persisted.gameState.seasonState.kiStufen ?? null });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "ki_stufe_update_failed" }, { status: 500 });
  }
}
