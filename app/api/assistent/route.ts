export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { assistentFuer, mitAssistentStand, normalisiereVorgaben, wendeSchonungAn } from "@/lib/assistent/assistent-stand";
import { beantworteHinweis } from "@/lib/assistent/vorausschau";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type AssistentBody = {
  saveId?: string;
  teamId?: string;
  /** Die neuen Grenzen dieses Teams, immer vollstaendig. */
  vorgaben?: unknown;
  /** Antwort auf den großen Hinweis („So machen“, „Lass mal“ bzw. „Doch nicht“). */
  hinweis?: { schluessel?: string; antwort?: string };
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * Vorgaben an den Assistenten (Paket P12, `lib/assistent/`). Nur der Besitzer des Teams, gelesen wird frisch vom Server.
 * Die Trainings-Regel wirkt sofort (jederzeit umkehrbar); Reparieren und Verlaengern erst mit dem naechsten Lauf, damit ein
 * Klick am Regler nie etwas unterschreibt.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as AssistentBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";

    if (source === "prisma") return NextResponse.json({ success: false, error: "prisma_read_only" }, { status: 409 });
    const antwort = body.hinweis?.antwort === "so_machen" || body.hinweis?.antwort === "lass_mal" || body.hinweis?.antwort === "doch_nicht" ? body.hinweis.antwort : null;
    const schluessel = body.hinweis?.schluessel?.trim() ?? "";
    if (!saveId || !teamId || (!(antwort && schluessel) && (!body.vorgaben || typeof body.vorgaben !== "object"))) {
      return NextResponse.json({ success: false, error: "missing_fields" }, { status: 400 });
    }

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "assistent_vorgaben",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    const assistent = assistentFuer(save.gameState, teamId);
    if (!assistent) return NextResponse.json({ success: false, error: "assistent_nicht_verfuegbar" }, { status: 409 });

    // Frisch gerechnet: gebucht wird nur der Hinweis, den der Mensch gesehen hat.
    const vorgaben = antwort ? assistent.stand.vorgaben : normalisiereVorgaben(body.vorgaben);
    const naechster = antwort
      ? beantworteHinweis(save.gameState, teamId, schluessel, antwort)
      : wendeSchonungAn(mitAssistentStand(save.gameState, teamId, { ...assistent.stand, vorgaben }), teamId);
    if (!naechster) return NextResponse.json({ success: false, error: "hinweis_veraltet" }, { status: 409 });
    persistence.saveSingleplayerState(saveId, naechster, { status: save.status });
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "assistent_vorgaben",
      eventType: "save_updated",
      affectedViews: ["home", "teamSettings", "training", "lineup"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, vorgaben });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "assistent_failed" }, { status: 500 });
  }
}
