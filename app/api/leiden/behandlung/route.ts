export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { setzeLeidenBehandlung } from "@/lib/leiden/leiden-angebot";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type BehandlungBody = {
  saveId?: string;
  teamId?: string;
  playerId?: string;
  leidenId?: string;
  an?: boolean;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * Behandlung eines chronischen Leidens beginnen oder beenden (Stempel `leidenBehandlung`). Schreibweg wie Training und Postfach: frisch vom
 * Server lesen, das Team muss dem Aufrufer gehören (`authorizeServerRoomWrite`), nur die Wahl an diesem Leiden ändert sich. Platz und Kasse
 * prüft dieselbe Funktion, die auch die Anzeige füllt.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as BehandlungBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const playerId = body.playerId?.trim() ?? "";
    const leidenId = body.leidenId?.trim() ?? "";

    if (source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !teamId || !playerId || !leidenId || typeof body.an !== "boolean") {
      return NextResponse.json({ success: false, error: "saveId, teamId, playerId, leidenId and an are required." }, { status: 400 });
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
      teamId,
      action: "leiden_behandlung",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });
    }

    const ergebnis = setzeLeidenBehandlung(save.gameState, teamId, playerId, leidenId, body.an);
    if (!ergebnis.ok) {
      return NextResponse.json({ success: false, error: ergebnis.grund }, { status: 409 });
    }
    const persisted = persistence.saveSingleplayerState(saveId, ergebnis.gameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "leiden_behandlung",
      eventType: "save_updated",
      affectedViews: ["team", "inbox"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, saveVersion: persisted.gameState.saveVersion });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "leiden_behandlung_failed" }, { status: 500 });
  }
}
