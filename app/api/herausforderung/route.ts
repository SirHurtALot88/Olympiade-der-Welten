export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { setzeHerausforderungAntwort } from "@/lib/herausforderung/herausforderung";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type Body = {
  saveId?: string;
  teamId?: string;
  /** Der Spieltag, den die Seite zeigt; ist er vorbei, wird abgelehnt. */
  matchdayId?: string;
  /** "staerken", "bremsen" oder null (wieder nichts tun). */
  antwort?: unknown;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * „Rücken stärken“ / „Bremsen“ (lib/herausforderung). Schreibweg wie `app/api/ansage`: Team muss dem Aufrufer gehören,
 * immer frisch vom Server lesen. Jeder ändert nur die Antwort seines eigenen Klubs.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const antwort = body.antwort === "staerken" || body.antwort === "bremsen" ? body.antwort : null;

    if (source === "prisma") {
      return NextResponse.json({ ok: false, reason: "prisma_read_only", meldung: "Nur lesbar." }, { status: 409 });
    }
    if (!saveId || !teamId || (antwort == null && body.antwort !== null)) {
      return NextResponse.json({ ok: false, reason: "missing_fields", meldung: "Angaben fehlen." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "herausforderung",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ ok: false, reason: writeAuth.reason, meldung: "Dieses Team gehört dir nicht." }, { status: writeAuth.status });
    }

    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found", meldung: "Spielstand nicht gefunden." }, { status: 404 });
    const matchdayId = save.gameState.matchdayState.matchdayId;
    if (body.matchdayId && body.matchdayId !== matchdayId) {
      return NextResponse.json({ ok: false, reason: "stale_matchday", meldung: "Der Spieltag ist schon vorbei." }, { status: 409 });
    }
    const ergebnis = setzeHerausforderungAntwort(save.gameState, { teamId, matchdayId, antwort });
    if (!ergebnis.ok) return NextResponse.json({ ok: false, reason: ergebnis.fehler, meldung: ergebnis.meldung }, { status: 409 });
    const persisted = persistence.saveSingleplayerState(saveId, ergebnis.gameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "herausforderung",
      eventType: "save_updated",
      affectedViews: ["home"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ ok: true, saveVersion: persisted.gameState.saveVersion });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ ok: false, reason: error instanceof Error ? error.message : "herausforderung_failed", meldung: "Das hat nicht geklappt." }, { status: 500 });
  }
}
