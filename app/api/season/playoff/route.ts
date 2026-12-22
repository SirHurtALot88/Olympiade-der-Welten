export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { getManualControlTeamIds } from "@/lib/foundation/team-control-settings";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { spieleNaechstesPlayoffSpiel } from "@/lib/season/playoff-arena";

type PlayoffBody = {
  saveId?: string;
  teamId?: string;
  duellNr?: number;
  /** Welches Spiel (0 bis 2) der Aufrufer spielen will; ist es schon gespielt, ändert sich nichts. */
  spielIndex?: number;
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
 * Ein Spiel eines Playoff-Duells in der Arena rechnen und speichern (22.12.). Das eigene Duell spielt nur, wer eines der beiden
 * Teams führt; ein Duell ohne Menschen darf jeder Mensch anstoßen. Offene Spiele rechnet spätestens der Saisonwechsel.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as PlayoffBody;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const duellNr = Number(body.duellNr);
    const spielIndex = Number(body.spielIndex);
    if (body.source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId || !teamId || !Number.isInteger(duellNr) || !Number.isInteger(spielIndex)) {
      return NextResponse.json({ success: false, error: "saveId, teamId, duellNr and spielIndex are required." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) {
      return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    }
    const duell = save.gameState.seasonState.playoffSerie?.duelle.find((d) => d.nr === duellNr);
    if (!duell || save.gameState.seasonState.playoffSerie?.seasonId !== save.gameState.season.id) {
      return NextResponse.json({ success: false, error: "playoff_duell_nicht_gefunden" }, { status: 404 });
    }

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "playoff_spiel",
      source: "sqlite",
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });
    }
    const menschen = getManualControlTeamIds(save.gameState);
    const imDuell = [duell.liga1TeamId, duell.liga2TeamId].filter((id) => menschen.has(id));
    if (imDuell.length > 0 && !imDuell.includes(teamId)) {
      return NextResponse.json({ success: false, error: "playoff_duell_nicht_deins" }, { status: 403 });
    }
    if (duell.spiele.length !== spielIndex) {
      return NextResponse.json({ success: true, unveraendert: true, saveVersion: save.gameState.saveVersion });
    }

    const nextGameState = await spieleNaechstesPlayoffSpiel(save.gameState, { saveId, duellNr });
    if (nextGameState === save.gameState) {
      return NextResponse.json({ success: true, unveraendert: true, saveVersion: save.gameState.saveVersion });
    }
    const persisted = persistence.saveSingleplayerState(saveId, nextGameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "playoff_spiel",
      eventType: "save_updated",
      affectedViews: ["seasonV2"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, saveVersion: persisted.gameState.saveVersion });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "playoff_spiel_failed" }, { status: 500 });
  }
}
