export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { kiUebernimmtVertraege } from "@/lib/contracts/ki-uebernimmt-vertraege";
import { zieheVertragsalterungNach } from "@/lib/contracts/vertragsalterung-nachziehen";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type Body = {
  saveId?: string;
  teamId?: string;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/** „Die KI soll das machen“ bei den auslaufenden Vertraegen (Postseason Woche 3). Nur der Besitzer des Teams. */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    if (source === "prisma") return NextResponse.json({ success: false, error: "prisma_read_only" }, { status: 409 });
    if (!saveId || !teamId) return NextResponse.json({ success: false, error: "missing_fields" }, { status: 400 });

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "contract_renewal",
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
    zieheVertragsalterungNach({ save, persistence });
    const ergebnis = kiUebernimmtVertraege({ saveId, teamId, persistence });
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "contract_renew",
      eventType: "save_updated",
      affectedViews: ["home", "team", "contracts"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, ...ergebnis });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "ki_vertraege_failed" }, { status: 500 });
  }
}
