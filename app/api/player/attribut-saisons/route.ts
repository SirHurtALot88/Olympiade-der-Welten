export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveSessionOwnerId } from "@/lib/auth/session";
import { canFoundationLocalUserManageTeam } from "@/lib/foundation/foundation-admin-dev-flags";
import { baueAttributSaisons } from "@/lib/foundation/spielerprofil-attribut-saisons";
import { canOwnerManageTeam, getTeamControlSettings, ownsTeamAsSaveCreatorOnDefaultSlot } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resolveSaveCreatedByOwnerId } from "@/lib/room/server-authoritative-write-guard";

/**
 * Attribute eines Spielers über alle Saisons (Reiter „Entwicklung“). Reines Lesen, erst beim Öffnen der Ansicht.
 * Nur für Spieler eines Teams, das ein Mensch führt und der Angemeldete verwalten darf (wie die Zahlen zum Wachstum im Profil).
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const saveId = searchParams.get("saveId")?.trim() ?? "";
    const playerId = searchParams.get("playerId")?.trim() ?? "";
    if (!saveId || !playerId) return NextResponse.json({ error: "saveId and playerId are required." }, { status: 400 });

    const save = createPersistenceService().getSaveById(saveId);
    if (!save) return NextResponse.json({ error: "save_not_found" }, { status: 404 });

    const teamId = save.gameState.rosters.find((r) => r.playerId === playerId)?.teamId ?? null;
    const settings = teamId ? getTeamControlSettings(save.gameState, teamId) : null;
    const ownerId = await resolveSessionOwnerId();
    const darf =
      settings?.controlMode === "manual" &&
      (!ownerId ||
        canOwnerManageTeam(settings, ownerId) ||
        ownsTeamAsSaveCreatorOnDefaultSlot(settings, ownerId, resolveSaveCreatedByOwnerId(saveId)));
    if (!canFoundationLocalUserManageTeam(darf)) return NextResponse.json({ error: "team_not_owned" }, { status: 403 });

    return NextResponse.json({ spalten: baueAttributSaisons(save.gameState, playerId) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "attribut_saisons_failed" }, { status: 500 });
  }
}
