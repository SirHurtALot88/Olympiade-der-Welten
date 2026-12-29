export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { stosseZfVorrechnenAn } from "@/lib/battle/zeitfahren-strecken-vorrechnen";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { SaveResolutionError } from "@/lib/persistence/resolve-local-save";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { namenDieDenAbschlussAufhalten } from "@/lib/room/arena-sync-state";
import { getRoom } from "@/lib/room/room-store";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { abschlussFortschritt, fuehreAbschlussAus } from "@/lib/season/abschluss-nebenlauf";
import { previewMatchdayAdvance } from "@/lib/season/matchday-progress-service";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

type MatchdayAdvanceRequestBody = {
  saveId?: string;
  seasonId?: string;
  source?: "sqlite" | "prisma";
  dryRun?: boolean;
  execute?: boolean;
  confirm?: string;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  /** Zu zweit/dritt: der Host geht ausdruecklich ohne die weiter, die noch schauen. */
  ohneWarten?: boolean;
};

/** Läuft der Abschluss gerade im Nebenlauf, und woran? Nur lesend, ohne den Spielstand zu öffnen. */
export async function GET(request: Request) {
  const saveId = new URL(request.url).searchParams.get("saveId")?.trim();
  if (!saveId) return NextResponse.json({ error: "saveId is required." }, { status: 400 });
  return NextResponse.json({ lauf: abschlussFortschritt(saveId) });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as MatchdayAdvanceRequestBody;
    const saveId = body.saveId?.trim() ?? "";
    const seasonId = body.seasonId?.trim() ?? "";
    const source: "sqlite" | "prisma" = body.source === "prisma" ? "prisma" : "sqlite";
    const execute = body.execute === true;
    const dryRun = execute ? false : body.dryRun ?? true;

    if (!saveId || !seasonId) {
      return NextResponse.json({ error: "saveId and seasonId are required." }, { status: 400 });
    }

    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      action: "season_transition",
      source,
      dryRun,
      confirmToken: body.confirm,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json(
        { success: false, error: writeAuth.reason, warnings: writeAuth.warnings, blockingReasons: [writeAuth.reason] },
        { status: writeAuth.status },
      );
    }

    // Zu zweit/dritt: niemand wird aus seinem Spiel gerissen. Weiter erst, wenn alle Anwesenden „Bereit“ sind oder der Host sie uebergeht.
    const raum = execute && body.ohneWarten !== true && body.roomCode ? getRoom(body.roomCode) : null;
    if (raum) {
      const spieltagId = createPersistenceService().getSaveById(saveId)?.gameState.matchdayState?.matchdayId ?? null;
      const offen = namenDieDenAbschlussAufhalten(raum.state, spieltagId, body.participantId ?? null);
      if (offen.length > 0) {
        const grund = `${offen.join(" und ")} ${offen.length > 1 ? "sind" : "ist"} noch nicht bereit. Schalte aus der Spieltagswertung weiter.`;
        return NextResponse.json({ success: false, error: grund, blockingReasons: [grund] }, { status: 409 });
      }
    }

    const params = { saveId, seasonId, source, dryRun, execute, confirm: body.confirm };
    const result = execute ? await fuehreAbschlussAus(params) : await previewMatchdayAdvance(params);

    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          error: result.blockingReasons[0] ?? "Matchday advance is blocked.",
          source: result.source,
          canApply: result.canApply,
          blockingReasons: result.blockingReasons,
          summary: result,
        },
        { status: source === "prisma" ? 409 : 422 },
      );
    }
    if (result.applied === true) stosseZfVorrechnenAn(saveId);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      action: "matchday_advance",
      eventType: "season_advanced",
      affectedViews: ["home", "season", "matchday", "standings"],
      dryRun,
      success: result.applied === true,
    });

    return NextResponse.json({
      success: true,
      source,
      dryRun: result.dryRun,
      applied: result.applied,
      summary: result,
      warnings: [...writeAuth.warnings, ...result.warnings],
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    if (error instanceof SaveResolutionError) {
      return NextResponse.json(
        { success: false, error: error.code, message: error.message, blockingReasons: [error.code] },
        { status: error.status },
      );
    }
    const message = error instanceof Error ? error.message : "Matchday advance preview could not be loaded.";
    return NextResponse.json(
      {
        success: false,
        error: message,
        blockingReasons: ["matchday_advance_preview_failed"],
      },
      { status: 500 },
    );
  }
}
