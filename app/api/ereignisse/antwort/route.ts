export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { BESCHWERDE_NR } from "@/lib/ereignisse/katalog-beschwerde";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type AntwortBody = {
  saveId?: string;
  teamId?: string;
  eintragId?: string;
  optionId?: string;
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
 * Ereignis-Brief beantworten (22.12.). Schreibweg wie die Gelesen-Marke: frisch vom Server lesen, das Team muss dem Aufrufer
 * gehören, Folgen und Geld rechnet allein der Server (`beantworteEreignis`), ein zweiter Klick bucht nichts.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as AntwortBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const eintragId = body.eintragId?.trim() ?? "";
    const optionId = body.optionId?.trim() ?? "";

    if (source === "prisma") {
      return NextResponse.json({ ok: false, reason: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !teamId || !eintragId || !optionId) {
      return NextResponse.json({ ok: false, reason: "saveId, teamId, eintragId and optionId are required." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found" }, { status: 404 });
    const eintrag = ereignisEintraege(save.gameState).find((e) => e.id === eintragId);
    if (!eintrag || eintrag.teamId !== teamId) return NextResponse.json({ ok: false, reason: "ereignis_not_found" }, { status: 404 });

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

    // Wer am Tisch verhandelt, zahlt nicht ueber den alten Sofortweg den vollen Wunsch.
    const gefragt = ereignisEintraege(save.gameState).find((e) => e.id === eintragId);
    if (optionId === "gehalt" && gefragt?.katalogNr === BESCHWERDE_NR && (save.gameState.seasonState.teamControlSettings?.[gefragt.teamId]?.controlMode ?? "manual") === "manual" && spielerTischAktiv(save.gameState)) {
      return NextResponse.json({ ok: false, reason: "Bitte am Tisch verhandeln." }, { status: 409 });
    }
    const ergebnis = beantworteEreignis(save.gameState, { eintragId, optionId, von: "mensch", saveId });
    if (!ergebnis.ok) return NextResponse.json({ ok: false, reason: ergebnis.fehler }, { status: 409 });
    const persisted = persistence.saveSingleplayerState(saveId, ergebnis.gameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "ereignis_antwort",
      eventType: "save_updated",
      affectedViews: ["inbox"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ ok: true, saveVersion: persisted.gameState.saveVersion });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ ok: false, reason: error instanceof Error ? error.message : "ereignis_antwort_failed" }, { status: 500 });
  }
}
