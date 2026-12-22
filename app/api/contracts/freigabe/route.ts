export const dynamic = "force-dynamic";

import { createHash } from "node:crypto";
import { NextResponse } from "next/server";

import { gespielteSpieltage } from "@/lib/contracts/verlaengerung-in-saison";
import { gibSpielerFrei, nimmFreigabeZurueck } from "@/lib/contracts/vertrag-freigeben";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

type FreigabeBody = {
  saveId?: string;
  teamId?: string;
  playerId?: string;
  action?: "freigeben" | "zuruecknehmen";
  dryRun?: boolean;
  confirmToken?: string | null;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/** SPIELER FREIGEBEN (Chris 22.12.): der Klub sagt, dass er nicht verlaengert, oder nimmt das zurueck. Ohne `dryRun: false` nur Pruefung. */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as FreigabeBody;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const playerId = body.playerId?.trim() ?? "";
    const action = body.action === "freigeben" || body.action === "zuruecknehmen" ? body.action : null;
    const dryRun = body.dryRun !== false;
    if (!saveId || !teamId || !playerId || !action) {
      return NextResponse.json({ success: false, error: "saveId, teamId, playerId und action sind nötig." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });

    const ergebnis =
      action === "freigeben"
        ? gibSpielerFrei(save.gameState, { teamId, playerId, von: "mensch", spieltag: gespielteSpieltage(save.gameState) })
        : nimmFreigabeZurueck(save.gameState, { teamId, playerId });
    const confirmToken = createHash("sha256").update(`${saveId}|${save.gameState.season.id}|${teamId}|${playerId}|${action}`).digest("hex").slice(0, 24);

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "contract_renewal",
      source: "sqlite",
      dryRun,
      confirmToken: body.confirmToken,
      expectedConfirmToken: confirmToken,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason, warnings: writeAuth.warnings }, { status: writeAuth.status });
    }
    if (!ergebnis.ok) return NextResponse.json({ success: false, error: ergebnis.grund, confirmToken }, { status: dryRun ? 200 : 409 });

    if (!dryRun) persistence.saveSingleplayerState(saveId, ergebnis.gameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: `contract_${action}`,
      eventType: "save_updated",
      affectedViews: ["home", "team", "contracts"],
      dryRun,
      success: true,
    });
    return NextResponse.json({ success: true, confirmToken });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Freigabe fehlgeschlagen." }, { status: 500 });
  }
}
