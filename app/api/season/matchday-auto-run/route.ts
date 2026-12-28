export const dynamic = "force-dynamic";

import { stosseZfVorrechnenAn } from "@/lib/battle/zeitfahren-strecken-vorrechnen";
import { NextResponse } from "next/server";

import {
  MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
  runLocalMatchdayAutoRun,
  type MatchdayAutoRunParams,
} from "@/lib/season/matchday-auto-run-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { planeAbschlussVorrechnen } from "@/lib/season/abschluss-nebenlauf";
import { KALENDER_WOCHE_OFFEN, kalenderSperrtSpieltag } from "@/lib/season/kalender-sperre";
import { bucheGebuendelt, rechneAbschlussZurVorbuchung, rechneBuchungVor, uebernimmVorbuchung } from "@/lib/season/matchday-vorbuchung";
import { SaveResolutionError } from "@/lib/persistence/resolve-local-save";
import type { LegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

type MatchdayAutoRunBody = {
  saveId?: string;
  seasonId?: string;
  matchdayId?: string;
  source?: "sqlite" | "prisma";
  dryRun?: boolean;
  execute?: boolean;
  confirmToken?: string;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  options?: {
    includeWarningLineups?: boolean;
    overwriteExistingLineups?: boolean;
    stopOnTie?: boolean;
    advanceAfterCashApply?: boolean;
    commitThroughSide?: "d1" | "d2";
    /** Die Preview, die die Arena gezeigt hat — sie wird gebucht statt neu gerechnet. */
    submittedPreview?: LegacyMatchdayResolvePreview | null;
    /**
     * QUICK-SIM (27.10.): `true` nur, wenn die Buehne nach einem Druck auf "⏩ Quick-Sim" bucht --
     * dann rechnet der Arena-Vorlauf per Node statt Chromium (s. `arenaModus` unten).
     */
    arenaQuickSim?: boolean;
    /** Nur vorrechnen, nichts schreiben (waehrend die Disziplin laeuft), s. `matchday-vorbuchung.ts`. */
    vorbereiten?: boolean;
  };
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as MatchdayAutoRunBody;
    const saveId = body.saveId?.trim() ?? "";
    const seasonId = body.seasonId?.trim() ?? "";
    const matchdayId = body.matchdayId?.trim() ?? "";
    const source: "sqlite" | "prisma" = body.source === "prisma" ? "prisma" : "sqlite";
    const execute = body.execute === true;
    const dryRun = execute ? false : body.dryRun ?? true;

    if (!saveId || !seasonId || !matchdayId) {
      return NextResponse.json(
        { error: "saveId, seasonId and matchdayId are required." },
        { status: 400 },
      );
    }

    if (source === "prisma") {
      return NextResponse.json(
        {
          error: "Prisma/Supabase mode is read-only in this build.",
        },
        { status: 409 },
      );
    }

    if (!dryRun && body.confirmToken !== MATCHDAY_AUTO_RUN_CONFIRM_TOKEN) {
      return NextResponse.json(
        {
          error: "Matchday Auto-Run execute requires explicit confirmToken.",
        },
        { status: 409 },
      );
    }

    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      action: "matchday_resolve",
      source,
      dryRun,
      confirmToken: body.confirmToken,
      expectedConfirmToken: dryRun ? null : MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: writeAuth.reason,
          warnings: writeAuth.warnings,
          blockingReasons: [writeAuth.reason],
        },
        { status: writeAuth.status },
      );
    }

    // WOCHE OHNE SPIEL (27.12., `lib/season/kalender-sperre.ts`): solange ein Mensch dort noch nicht fertig ist, wird nicht gewertet.
    if (!dryRun) {
      const stand = createPersistenceService().getSaveById(saveId)?.gameState;
      if (stand && kalenderSperrtSpieltag(stand, writeAuth.room?.state ?? null)) {
        return NextResponse.json(
          { success: false, error: KALENDER_WOCHE_OFFEN, warnings: writeAuth.warnings, blockingReasons: [KALENDER_WOCHE_OFFEN] },
          { status: 409 },
        );
      }
    }

    const params: MatchdayAutoRunParams = {
      saveId,
      seasonId,
      matchdayId,
      source,
      dryRun,
      execute,
      confirmToken: body.confirmToken,
      options: {
        includeWarningLineups: body.options?.includeWarningLineups ?? false,
        overwriteExistingLineups: body.options?.overwriteExistingLineups ?? false,
        stopOnTie: body.options?.stopOnTie ?? true,
        advanceAfterCashApply: body.options?.advanceAfterCashApply ?? true,
        commitThroughSide: body.options?.commitThroughSide === "d1" ? "d1" : "d2",
        submittedPreview: body.options?.submittedPreview ?? null,
        // PR 3 (K1, Plan Abschnitt 2.3/2.4): der HTTP-Pfad wartet NIE auf Chromium — fest verdrahtet,
        // nicht vom Request-Body ueberschreibbar. Skripte (Smoke, Admin-Simulation) rufen
        // `runLocalMatchdayAutoRun()` direkt und nutzen dafuer den Service-Default `"inline"`.
        // QUICK-SIM (27.10.): die einzige Ausnahme waehlt `"quick-sim"` -- das wartet auf einen
        // Node-Vorlauf (begrenzt durch `OLY_ARENA_NODE_TIMEOUT_MS`), weiterhin NIE auf Chromium.
        arenaModus: body.options?.arenaQuickSim === true ? "quick-sim" : "hintergrund",
      },
    };

    if (body.options?.vorbereiten === true) {
      const vorbereitet = await rechneBuchungVor(params);
      if (vorbereitet) rechneAbschlussZurVorbuchung(params);
      return NextResponse.json({ success: true, vorbereitet });
    }

    const result = (await uebernimmVorbuchung(params)) ?? (await bucheGebuendelt(params)) ?? (await runLocalMatchdayAutoRun(params));

    if (!result.ok) {
      // ARENA-VORLAUF LAEUFT NOCH (Plan Abschnitt 2.3/2.4): kein Fehler, sondern "bitte gleich
      // nochmal fragen" — 202 statt 422, damit die UI das von einer echten Blockade (fehlende
      // Aufstellung o.ae.) unterscheiden kann.
      // Ebenso, solange die KI-Einkaufsrunde zur Saisonmitte laeuft (`ki_mittelrunde_laeuft`).
      if (result.blockingReasons.includes("arena_vorlauf_laeuft") || result.blockingReasons.includes("ki_mittelrunde_laeuft")) {
        return NextResponse.json(
          {
            success: true,
            summary: result,
            dryRun: result.dryRun,
            executed: false,
            arenaVorlauf: { status: "in_progress" },
            warnings: [...writeAuth.warnings, ...result.warnings],
          },
          { status: 202 },
        );
      }
      return NextResponse.json(
        {
          success: false,
          error: result.blockingReasons[0] ?? "Matchday Auto-Run is blocked.",
          summary: result,
          blockingReasons: result.blockingReasons,
        },
        { status: 422 },
      );
    }

    if (result.executed === true && params.options?.advanceAfterCashApply !== false) stosseZfVorrechnenAn(saveId);
    // Die Arena hat die letzte Disziplin gebucht, der Spieltag steht noch: den Abschluss schon waehrend des Ergebnisbilds rechnen.
    if (result.executed === true && params.options?.advanceAfterCashApply === false && params.options.commitThroughSide === "d2") {
      planeAbschlussVorrechnen({ saveId, seasonId });
    }
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      action: "matchday_auto_run",
      eventType: "matchday_resolved",
      affectedViews: ["home", "season", "matchday", "arena", "lineup"],
      dryRun,
      success: result.executed === true || dryRun,
    });

    return NextResponse.json({
      success: true,
      summary: result,
      dryRun: result.dryRun,
      executed: result.executed,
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
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Matchday Auto-Run failed.",
        blockingReasons: ["matchday_auto_run_failed"],
      },
      { status: 500 },
    );
  }
}
