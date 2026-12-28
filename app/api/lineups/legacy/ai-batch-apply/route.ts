export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { SaveResolutionError } from "@/lib/persistence/resolve-local-save";
import { parseRoomWriteContextFromRequestAndBody } from "@/lib/room/parse-room-write-context";
import { abschliessbar } from "@/lib/season/abschluss-nebenlauf";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

function parseSource(request: Request) {
  return new URL(request.url).searchParams.get("source")?.trim() === "prisma" ? "prisma" : "sqlite";
}

/** Die Version sagt dem Browser, ob er den Stand überhaupt neu holen muss; `null` = unbekannt, dann holt er. */
function standVersion(saveId: string) {
  try {
    return createPersistenceService().getSaveVersionMetadata(saveId)?.saveVersion ?? null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const saveId = searchParams.get("saveId")?.trim() ?? "";
  const seasonId = searchParams.get("seasonId")?.trim() ?? "";
  const matchdayId = searchParams.get("matchdayId")?.trim() ?? "";

  if (!saveId || !seasonId || !matchdayId) {
    return NextResponse.json({ error: "saveId, seasonId and matchdayId are required." }, { status: 400 });
  }

  if (parseSource(request) === "prisma") {
    return NextResponse.json(
      {
        error: "Prisma/Supabase mode is read-only in this build.",
      },
      { status: 409 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    dryRun?: boolean;
    confirm?: boolean;
    includeWarningTeams?: boolean;
    overwriteExisting?: boolean;
    forceAiTeams?: boolean;
  };

  const dryRun = body.dryRun ?? true;
  if (!dryRun && body.confirm !== true) {
    return NextResponse.json(
      {
        error: "Batch apply requires explicit confirm=true.",
      },
      { status: 409 },
    );
  }

  const writeAuth = authorizeServerRoomWrite({
    ...parseRoomWriteContextFromRequestAndBody(request, body),
    saveId,
    action: "lineup_ai_batch_apply",
    source: "sqlite",
    dryRun,
  });
  if (!writeAuth.allowed) {
    return NextResponse.json({ error: writeAuth.reason, warnings: writeAuth.warnings }, { status: writeAuth.status });
  }

  try {
    // Ist der Spieltag fertig gewertet (wartet nur noch auf den Abschluss), aendert keine Aufstellung mehr etwas. Ein Schreiben verwarf aber den
    // vorgerechneten Abschluss; deshalb dann nur rechnen.
    const nurRechnen = dryRun || (await abschliessbar({ saveId, seasonId }));

    const result = applyAiLegacyLineupBatchLocally({
      saveId,
      seasonId,
      matchdayId,
      dryRun: nurRechnen,
      includeWarningTeams: body.includeWarningTeams ?? false,
      overwriteExisting: body.overwriteExisting ?? false,
      forceAiTeams: body.forceAiTeams ?? false,
    });

    if (!nurRechnen && result.summary.savedTeams > 0) {
      notifyRoomGameplayWrite(writeAuth, {
        saveId,
        teamId: null,
        action: "lineup_ai_batch_apply",
        eventType: "lineup_updated",
        affectedViews: ["home", "lineup", "matchday", "arena"],
        dryRun: false,
        success: true,
      });
    }

    return NextResponse.json({ ...result, saveVersion: standVersion(saveId) });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    if (error instanceof SaveResolutionError) {
      return NextResponse.json({ error: error.code, message: error.message }, { status: error.status });
    }
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "AI batch apply failed.",
      },
      { status: 500 },
    );
  }
}
