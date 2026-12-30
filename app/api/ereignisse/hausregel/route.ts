export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { stelleHausregelUm } from "@/lib/ereignisse/karten-gespraech";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { kartenStrafenAktivFuer } from "@/lib/resolve/karten-strafen";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type HausregelBody = {
  saveId?: string;
  teamId?: string;
  zahler?: string;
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
 * Hausregel bei Karten („Klub zahlt“ / „Spieler zahlt“), je Team. Schreibweg wie die Antwort auf einen Brief: frisch lesen, das Team muss
 * dem Aufrufer gehören. Mit dem Zahler wechseln nur Karten, deren Gespräch noch offen ist; alle anderen gebuchten Strafen bleiben.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as HausregelBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const zahler = body.zahler === "klub" || body.zahler === "spieler" ? body.zahler : null;

    if (source === "prisma") {
      return NextResponse.json({ ok: false, reason: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !teamId || !zahler) return NextResponse.json({ ok: false, reason: "saveId, teamId and zahler are required." }, { status: 400 });

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found" }, { status: 404 });
    if (!save.gameState.teams.some((t) => t.teamId === teamId)) return NextResponse.json({ ok: false, reason: "team_not_found" }, { status: 404 });
    if (!kartenStrafenAktivFuer(save.gameState)) return NextResponse.json({ ok: false, reason: "regel_nicht_aktiv" }, { status: 409 });

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "ereignis_antwort",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) return NextResponse.json({ ok: false, reason: writeAuth.reason }, { status: writeAuth.status });

    persistence.saveSingleplayerState(saveId, stelleHausregelUm(save.gameState, teamId, zahler));
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "ereignis_antwort",
      eventType: "save_updated",
      affectedViews: ["inbox"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ ok: false, reason: error instanceof Error ? error.message : "hausregel_failed" }, { status: 500 });
  }
}
