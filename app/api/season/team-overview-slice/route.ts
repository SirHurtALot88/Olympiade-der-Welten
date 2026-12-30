export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { buildTeamOverviewSlice } from "@/lib/foundation/team-overview-slice-build";
import { resolveSliceSave } from "@/lib/foundation/resolve-slice-save-context";
import { respondWithSliceEtag } from "@/lib/foundation/season-slice-http";
import { resolveSessionOwnerId } from "@/lib/auth/session";
import { nebelKasseFuerUebersicht, nebelSliceSchluessel } from "@/lib/finance/nebel-kasse-filter";
import { resolveSaveCreatedByOwnerId } from "@/lib/room/server-authoritative-write-guard";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const saveId = searchParams.get("saveId")?.trim() || undefined;
    const seasonId = searchParams.get("seasonId")?.trim() || undefined;
    const contentSignature = searchParams.get("contentSignature")?.trim() || undefined;
    const ownerId = await resolveSessionOwnerId();

    const resolved = resolveSliceSave({
      saveId,
      contentSignature,
      allowProjectionOnly: Boolean(contentSignature),
      ownerId,
    });

    if (!resolved) {
      return NextResponse.json({ error: "Save could not be resolved." }, { status: 404 });
    }

    if (!resolved.gameState) {
      return NextResponse.json({ error: "Save could not be materialized." }, { status: 500 });
    }

    const payload = buildTeamOverviewSlice({
      gameState: resolved.gameState,
      saveId: resolved.saveId,
      seasonId: seasonId ?? resolved.gameState.season.id,
      contentSignature: contentSignature ?? resolved.contentSignature ?? null,
    });
    // Nebel-Kasse (07.12.): fremde Kassen und GuV der laufenden Saison nur als Stufe; abgeschlossene Saisons exakt.
    const genebelt = {
      ...payload,
      rows: nebelKasseFuerUebersicht(payload.rows, resolved.gameState, ownerId, payload.scope.seasonId, ownerId ? resolveSaveCreatedByOwnerId(resolved.saveId) : null),
    };
    const responsePayload = resolved.projectionOnly
      ? { ...genebelt, warnings: ["projection_read"] as string[] }
      : genebelt;

    return respondWithSliceEtag(request, {
      slice: nebelSliceSchluessel("team-overview-slice", ownerId),
      saveId: payload.scope.saveId,
      seasonId: payload.scope.seasonId,
      contentSignature: payload.scope.contentSignature,
      payload: responsePayload,
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    const message = error instanceof Error ? error.message : "Team overview slice could not be loaded.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
