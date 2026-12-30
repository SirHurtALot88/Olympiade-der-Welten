export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveSessionOwnerId } from "@/lib/auth/session";
import { canFoundationLocalUserManageTeam } from "@/lib/foundation/foundation-admin-dev-flags";
import { buildSaisonSpotlight } from "@/lib/foundation/saison-spotlight";
import { canOwnerManageTeam, getTeamControlSettings, ownsTeamAsSaveCreatorOnDefaultSlot } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resolveSaveCreatedByOwnerId } from "@/lib/room/server-authoritative-write-guard";

/**
 * Saison-Rückblick EINES Teams (`lib/foundation/saison-spotlight.ts`). Reines Lesen. Der Server rechnet, weil er das Saisonarchiv schon hat;
 * der Browser müsste es sonst megabyteweise nachladen. Nur für ein Team, das ein Mensch führt und der Angemeldete verwalten darf.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const saveId = searchParams.get("saveId")?.trim() ?? "";
    const teamId = searchParams.get("teamId")?.trim() ?? "";
    if (!saveId || !teamId) return NextResponse.json({ error: "saveId and teamId are required." }, { status: 400 });

    const save = createPersistenceService().getSaveById(saveId);
    if (!save) return NextResponse.json({ error: "save_not_found" }, { status: 404 });

    const settings = getTeamControlSettings(save.gameState, teamId);
    const ownerId = await resolveSessionOwnerId();
    const darf =
      settings?.controlMode === "manual" &&
      (!ownerId ||
        canOwnerManageTeam(settings, ownerId) ||
        ownsTeamAsSaveCreatorOnDefaultSlot(settings, ownerId, resolveSaveCreatedByOwnerId(saveId)));
    if (!canFoundationLocalUserManageTeam(darf)) return NextResponse.json({ error: "team_not_owned" }, { status: 403 });

    return NextResponse.json({ rueckblick: buildSaisonSpotlight({ gameState: save.gameState, teamId }) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "rueckblick_failed" }, { status: 500 });
  }
}
