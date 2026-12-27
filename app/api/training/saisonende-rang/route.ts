export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveSessionOwnerId } from "@/lib/auth/session";
import { canFoundationLocalUserManageTeam } from "@/lib/foundation/foundation-admin-dev-flags";
import { canOwnerManageTeam, getTeamControlSettings, ownsTeamAsSaveCreatorOnDefaultSlot } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resolveSaveCreatedByOwnerId } from "@/lib/room/server-authoritative-write-guard";
import { berechneRangAmSaisonende, type PlanStand } from "@/lib/training/rang-saisonende";

const luft = () => new Promise<void>((fertig) => setImmediate(fertig));

/** Planstand des eigenen Teams aus der Adresse; Unbekanntes fällt weg. */
function lesePlaene(roh: string | null): PlanStand {
  if (!roh) return {};
  const plaene: PlanStand = {};
  for (const [id, wert] of Object.entries(JSON.parse(roh) as Record<string, { m?: unknown; z?: unknown }>)) {
    const ziel = wert?.z as { disziplinId?: unknown; weg?: unknown } | null | undefined;
    plaene[id] = {
      modus: wert?.m === "leicht" || wert?.m === "mittel" || wert?.m === "hart" ? wert.m : undefined,
      ziel:
        ziel && typeof ziel.disziplinId === "string" && (ziel.weg === 0 || ziel.weg === 1 || ziel.weg === 2)
          ? { disziplinId: ziel.disziplinId, weg: ziel.weg }
          : null,
    };
  }
  return plaene;
}

/**
 * Rang und Eignung am Saisonende für die Spieler EINES Teams (`lib/training/rang-saisonende.ts`). Reines Lesen. Nur für ein Team, das
 * ein Mensch führt und der Angemeldete verwalten darf; fremde Werte und Pläne gehen nie hinaus.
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

    const ergebnis = await berechneRangAmSaisonende({
      gameState: save.gameState,
      teamId,
      saveKey: saveId,
      plaene: lesePlaene(searchParams.get("plaene")),
      pause: luft,
    });
    return NextResponse.json(ergebnis);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "rang_saisonende_failed" }, { status: 500 });
  }
}
