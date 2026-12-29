export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { interesseAnsichtFuer } from "@/lib/market/interesse-ansicht";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

/**
 * WER WILL IHN? (27.12., Paket KM3, Stempel `interesseStufen`, Doku `docs/regeln/interesse-stufen.md`). Nur lesen, nur für EIGENE Spieler des fragenden
 * Teams: der Klub-Plan der KI bleibt auf dem Server, zurück kommen nur Klubs, Stufen, Sätze und die eigenen Zahlen.
 */
type Body = {
  saveId?: string;
  teamId?: string;
  playerId?: string;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
  confirmToken?: string | null;
  expectedConfirmToken?: string | null;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const playerId = body.playerId?.trim() ?? "";
    if (!saveId || !teamId || !playerId) {
      return NextResponse.json({ success: false, error: "saveId, teamId und playerId sind noetig." }, { status: 400 });
    }
    const save = createPersistenceService().getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    // Lesen prueft denselben Besitz wie Schreiben: sonst saehe man mit fremder teamId, wer einen Spieler eines anderen Menschen will.
    const auth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "sell",
      source: "sqlite",
      dryRun: true,
      confirmToken: body.confirmToken,
      expectedConfirmToken: body.expectedConfirmToken,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!auth.allowed) return NextResponse.json({ success: false, error: auth.reason, warnings: auth.warnings }, { status: auth.status });
    const ansicht = interesseAnsichtFuer(save.gameState, teamId, playerId);
    if (!ansicht) return NextResponse.json({ success: false, error: "spieler_nicht_im_kader" }, { status: 404 });
    return NextResponse.json({ success: true, ansicht });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "interesse_fehlgeschlagen" }, { status: 500 });
  }
}
