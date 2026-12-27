export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { aktuelleMarke, erzaehleRueckblick, gleicheMarke } from "@/lib/assistent/rueckblick/rueckblick";
import { RUECKBLICK_AUSWAHL, type RueckblickAuswahl } from "@/lib/assistent/rueckblick/typen";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type Body = {
  saveId?: string;
  teamId?: string;
  auswahl?: string;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * „Erzähl mir …“ (27.12., `lib/assistent/rueckblick/`): die Geschichte erst beim Anklicken, frisch vom Server gelesen und nur
 * für den Besitzer des Teams. Geschrieben wird allein bei „seit dem letzten Mal“, und nur, wenn seither etwas passiert ist:
 * `seasonState.assistentRueckblick[teamId]`. Wer im selben Stand noch einmal fragt, hört dieselbe Geschichte.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const auswahl = RUECKBLICK_AUSWAHL.find((a) => a.id === body.auswahl)?.id as RueckblickAuswahl | undefined;

    if (source === "prisma") return NextResponse.json({ success: false, error: "prisma_read_only" }, { status: 409 });
    if (!saveId || !teamId || !auswahl) return NextResponse.json({ success: false, error: "missing_fields" }, { status: 400 });

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "assistent_rueckblick",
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
    const gameState = save.gameState;

    if (auswahl !== "seit") {
      return NextResponse.json({ success: true, rueckblick: erzaehleRueckblick(gameState, teamId, auswahl) });
    }

    const gemerkt = gameState.seasonState.assistentRueckblick?.[teamId] ?? null;
    const jetzt = aktuelleMarke(gameState);
    const unveraendert = gemerkt != null && gleicheMarke(gemerkt.bis, jetzt);
    const ab = unveraendert ? gemerkt.davor : (gemerkt?.bis ?? null);
    const rueckblick = erzaehleRueckblick(gameState, teamId, auswahl, ab);

    if (!unveraendert) {
      persistence.saveSingleplayerState(
        saveId,
        {
          ...gameState,
          seasonState: {
            ...gameState.seasonState,
            assistentRueckblick: { ...gameState.seasonState.assistentRueckblick, [teamId]: { bis: jetzt, davor: ab } },
          },
        },
        { status: save.status },
      );
      notifyRoomGameplayWrite(writeAuth, {
        saveId,
        teamId,
        action: "assistent_rueckblick",
        eventType: "save_updated",
        affectedViews: ["home"],
        dryRun: false,
        success: true,
      });
    }
    return NextResponse.json({ success: true, rueckblick, gemerkt: !unveraendert });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "rueckblick_failed" }, { status: 500 });
  }
}
