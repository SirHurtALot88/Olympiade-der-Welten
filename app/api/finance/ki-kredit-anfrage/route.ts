export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { beantworteKiKreditAnfrage } from "@/lib/ai/ki-kredit-anfrage";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type Body = {
  saveId?: string;
  /** Das Team, das verleiht (das aktive Team des Antwortenden). */
  teamId?: string;
  anfrageId?: string;
  antwort?: "annehmen" | "ablehnen";
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * Antwort auf die Kreditanfrage eines KI-Teams (18.12., lib/ai/ki-kredit-anfrage.ts). Wie die anderen Finanzwege: Besitz ueber
 * `authorizeServerRoomWrite`, der Betrag und die Bedingungen kommen NIE vom Client, sondern aus der Anfrage im Spielstand.
 * Eine Antwort gibt es auch ausserhalb des Management-Fensters, solange die Anfrage offen ist (sie verfaellt mit dem Spieltagsabschluss).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const anfrageId = body.anfrageId?.trim() ?? "";
    if (!saveId || !teamId || !anfrageId || (body.antwort !== "annehmen" && body.antwort !== "ablehnen")) {
      return NextResponse.json({ ok: false, reason: "missing_fields" }, { status: 400 });
    }
    if (body.source === "prisma") return NextResponse.json({ ok: false, reason: "prisma_read_only" }, { status: 409 });

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found" }, { status: 404 });

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "credit_borrow",
      source: "sqlite",
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) return NextResponse.json({ ok: false, reason: writeAuth.reason }, { status: writeAuth.status });

    const ergebnis = beantworteKiKreditAnfrage(save.gameState, anfrageId, body.antwort, teamId);
    // Ein Annehmen, das nicht mehr geht, schliesst die Anfrage trotzdem (das KI-Team geht woanders hin): der neue Stand wird immer gespeichert,
    // sobald sich etwas geaendert hat.
    if (ergebnis.gameState !== save.gameState) {
      persistence.saveSingleplayerState(saveId, ergebnis.gameState);
      notifyRoomGameplayWrite(writeAuth, {
        saveId,
        teamId,
        action: "credit_borrow",
        eventType: "save_updated",
        affectedViews: ["home", "credits", "inbox"],
        dryRun: false,
        success: ergebnis.ok,
      });
    }
    return NextResponse.json({ ok: ergebnis.ok, reason: ergebnis.reason, anfrage: ergebnis.anfrage }, { status: ergebnis.ok || ergebnis.gameState !== save.gameState ? 200 : 409 });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ ok: false, reason: error instanceof Error ? error.message : "ki_kredit_anfrage_failed" }, { status: 500 });
  }
}
