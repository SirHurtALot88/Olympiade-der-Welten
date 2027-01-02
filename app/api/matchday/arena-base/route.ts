export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { loadMatchdayArenaBase } from "@/lib/foundation/matchday-arena-base-service";
import { DEFAULT_ACTIVE_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { requireLocalPersistedSave, SaveResolutionError } from "@/lib/persistence/resolve-local-save";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { leseArenaReplayAntwort } from "@/lib/foundation/battle-arena/arena-replay-ablage";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const saveId = searchParams.get("saveId")?.trim() ?? "";
    const seasonId = searchParams.get("seasonId")?.trim() ?? "";
    const matchdayId = searchParams.get("matchdayId")?.trim() ?? "";
    const teamId = searchParams.get("teamId")?.trim() ?? "";
    const source = searchParams.get("source")?.trim() === "prisma" ? "prisma" : "sqlite";
    const activeOwnerId = searchParams.get("activeOwnerId")?.trim() || DEFAULT_ACTIVE_OWNER_ID;

    if (source === "prisma") {
      return NextResponse.json(
        { error: "Prisma/Supabase mode is read-only in this build." },
        { status: 409 },
      );
    }

    if (!saveId || !seasonId || !matchdayId || !teamId) {
      return NextResponse.json(
        { error: "saveId, seasonId, matchdayId and teamId are required." },
        { status: 400 },
      );
    }

    // REPLAY-ABLAGE (06.12., docs/design/replay-gebucht-06-12.md): nur lesen, kurzer Weg ohne Vorlauf-Anstoss und
    // ohne Vorschau. Liefert die beim Buchen abgelegten Team-Eingaben der Gruppe von `teamId` fuer diese Disziplin.
    const replayDisciplineId = searchParams.get("replayDisciplineId")?.trim() ?? "";
    if (replayDisciplineId) {
      const persistence = createPersistenceService();
      const { save } = requireLocalPersistedSave(persistence, saveId);
      return NextResponse.json({
        ok: true,
        arenaReplay: leseArenaReplayAntwort(save.gameState, { saveId: save.saveId, seasonId, matchdayId }, replayDisciplineId, teamId),
      });
    }

    const includeDetailsParam = searchParams.get("includeDetails")?.trim().toLowerCase() ?? "";
    const includeDetails =
      includeDetailsParam === "1" ||
      includeDetailsParam === "true" ||
      includeDetailsParam === "yes";

    const payload = await loadMatchdayArenaBase({
      saveId,
      seasonId,
      matchdayId,
      teamId,
      activeOwnerId,
      includeDetails,
      arenaErneut: searchParams.get("arenaErneut") === "1",
    });

    if (!payload.context) {
      return NextResponse.json(
        {
          ok: false,
          error: payload.contextErrors[0] ?? "Arena base context could not be loaded.",
          contextErrors: payload.contextErrors,
          contextWarnings: payload.contextWarnings,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      ...payload,
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    if (error instanceof SaveResolutionError) {
      return NextResponse.json({ ok: false, error: error.code, message: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Arena base could not be loaded." },
      { status: 500 },
    );
  }
}
