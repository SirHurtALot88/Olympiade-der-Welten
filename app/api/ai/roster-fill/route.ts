export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { nebelKasseFuerAntwort } from "@/lib/finance/nebel-kasse-filter";

import { AUTO_ROSTER_FILL_CONFIRM_TOKEN } from "@/lib/ai/auto-roster-fill-contract";
import {
  runAutoRosterFillForMatchdaySetup,
} from "@/lib/ai/auto-roster-fill-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resolveAiBulkTeamWriteScope } from "@/lib/room/ai-bulk-team-write-scope";
import { parseRoomWriteContextFromRequestAndBody } from "@/lib/room/parse-room-write-context";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite, resolveSaveCreatedByOwnerId } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { ligaDraftLaeuft } from "@/lib/draft/liga-draft-modell";

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const saveId = searchParams.get("saveId")?.trim() ?? "";
  const seasonId = searchParams.get("seasonId")?.trim() ?? "";
  const source = searchParams.get("source")?.trim() === "prisma" ? "prisma" : "sqlite";

  if (!saveId || !seasonId) {
    return NextResponse.json({ error: "saveId and seasonId are required." }, { status: 400 });
  }

  if (source === "prisma") {
    return NextResponse.json(
      {
        error: "Prisma/Supabase mode is read-only in this build.",
      },
      { status: 409 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    dryRun?: boolean;
    confirmToken?: string | null;
  };
  const dryRun = body.dryRun ?? true;

  if (!dryRun && body.confirmToken !== AUTO_ROSTER_FILL_CONFIRM_TOKEN) {
    return NextResponse.json(
      {
        error: "Roster fill execute requires the explicit confirm token.",
        confirmTokenRequired: AUTO_ROSTER_FILL_CONFIRM_TOKEN,
      },
      { status: 409 },
    );
  }

  const roomWriteContext = parseRoomWriteContextFromRequestAndBody(request, body);
  const writeAuth = authorizeServerRoomWrite({
    ...roomWriteContext,
    saveId,
    action: "ai_roster_fill_execute",
    source: "sqlite",
    dryRun,
    confirmToken: body.confirmToken ?? null,
  });
  if (!writeAuth.allowed) {
    return NextResponse.json({ error: writeAuth.reason, warnings: writeAuth.warnings }, { status: writeAuth.status });
  }

  // Server-side ownership ceiling on top of the host-level `writeAuth` above: a bulk roster-fill run
  // may only ever buy for AI/passive-controlled teams plus the caller's own team(s), never another
  // human participant's team — see `resolveAiBulkTeamWriteScope`. Read fresh so nothing here trusts
  // a client-supplied claim. When the save can't be resolved yet, omit the restriction and let the
  // service's own save-resolution error surface as before.
  //
  // Stufe 0.3 (Befund B2): die Identitaet fuer den Nicht-Raum-Fall kommt serverseitig aus der
  // Sitzung (`resolveAuthoritativeWriteOwnerId`), nicht mehr aus `roomWriteContext.activeOwnerId`.
  const freshSaveForScope = createPersistenceService().getSaveById(saveId);
  // LIGA-DRAFT LAEUFT (Review #1619, A1): kein Auto-Auffuellen neben dem Einzelschritt-Draft. Schalter aus: nie.
  if (!dryRun && freshSaveForScope && ligaDraftLaeuft(freshSaveForScope.gameState)) {
    return NextResponse.json({ error: "liga_draft_laeuft" }, { status: 409 });
  }
  const scopeOwnerId = await resolveAuthoritativeWriteOwnerId();
  const callerWritableTeamIds = freshSaveForScope
    ? Array.from(
        resolveAiBulkTeamWriteScope({
          gameState: freshSaveForScope.gameState,
          room: writeAuth.room,
          participant: writeAuth.participant,
          activeOwnerId: scopeOwnerId,
        }).writableTeamIds,
      )
    : null;

  try {
    const result = await runAutoRosterFillForMatchdaySetup({
      source: "sqlite",
      saveId,
      seasonId,
      dryRun,
      confirmToken: body.confirmToken ?? null,
      ...(callerWritableTeamIds ? { callerWritableTeamIds } : {}),
    });

    if (!dryRun && result.summary.appliedBuys > 0) {
      notifyRoomGameplayWrite(writeAuth, {
        saveId,
        teamId: null,
        action: "ai_roster_fill_execute",
        eventType: "roster_updated",
        affectedViews: ["home", "team", "lineup"],
        dryRun: false,
        success: true,
      });
    }

    // Nebel-Kasse (07.12.): Kasse vorher/nachher nicht verwalteter Teams nur als Stufe.
    return NextResponse.json(freshSaveForScope ? nebelKasseFuerAntwort(result, freshSaveForScope.gameState, scopeOwnerId, resolveSaveCreatedByOwnerId(saveId)) : result);
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Auto roster fill failed.",
      },
      { status: 500 },
    );
  }
}
