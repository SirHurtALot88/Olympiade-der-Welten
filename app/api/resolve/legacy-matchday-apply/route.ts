export const dynamic = "force-dynamic";

import { stelleBeiKaderFremdenNeuAuf } from "@/lib/lineups/aufstellung-neu-bei-kaderfremden";
import { KI_MITTELRUNDE_LAEUFT } from "@/lib/ai/ki-mittelrunde";
import { holeMittelRundeNach } from "@/lib/ai/ki-mittelrunde-nachholen";
import { NextResponse } from "next/server";

import {
  LegacyMatchdayResultApplyService,
} from "@/lib/resolve/legacy-matchday-result-apply-service";
import { kickoffArenaMatchdayApply } from "@/lib/season/arena-matchday-resolve-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type ApplyBody = {
  saveId?: string;
  seasonId?: string;
  matchdayId?: string;
  source?: "sqlite" | "prisma";
  dryRun?: boolean;
  execute?: boolean;
  confirm?: string;
  forceReplace?: boolean;
  allowIncompleteOverride?: boolean;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as ApplyBody;
  const saveId = body.saveId?.trim() ?? "";
  const seasonId = body.seasonId?.trim() ?? "";
  const matchdayId = body.matchdayId?.trim() ?? "";
  const source = body.source === "prisma" ? "prisma" : "sqlite";
  const execute = body.execute === true;
  const dryRun = execute ? false : body.dryRun ?? true;

  if (!saveId || !seasonId || !matchdayId) {
    return NextResponse.json(
      { error: "saveId, seasonId and matchdayId are required." },
      { status: 400 },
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
    confirmToken: body.confirm,
  });
  if (!writeAuth.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: writeAuth.reason,
        warnings: writeAuth.warnings,
      },
      { status: writeAuth.status },
    );
  }

  // KI-Einkaufsrunde zur Saisonmitte offen (z. B. nach einem Neustart): erst fertig, dann werten.
  if (execute && source === "sqlite") {
    const offen = await holeMittelRundeNach({ saveId, persistence: createPersistenceService(), logPrefix: "[legacy-matchday-apply]" });
    if (offen) {
      return NextResponse.json(
        { success: false, error: KI_MITTELRUNDE_LAEUFT, blockingReasons: [KI_MITTELRUNDE_LAEUFT], warnings: writeAuth.warnings },
        { status: 409 },
      );
    }
  }

  // Haengt ein Spielstand mit kaderfremden Spielern in offenen Aufstellungen, stellt die KI hier neu auf.
  if (execute && source === "sqlite") {
    stelleBeiKaderFremdenNeuAuf(createPersistenceService(), { saveId, seasonId, matchdayId });
  }

  // Battle Mode PR7 (docs/design/battle-mode-spielmodus-plan.md, Abschnitt 3.4), seit der
  // Gewichtheben- (S6, docs/design/gewichtheben-produktivierung.md) und der Hockey-
  // Produktivierung (docs/design/hockey-produktivierung.md) disziplinuebergreifend: ein echter
  // "Spieltag simulieren"-Klick, der Arena-Duelle braucht (Basketball, Gewichtheben oder
  // Hockey), dauert 6-16+ Sekunden (Playwright-Chromium) — zu lang fuer
  // diesen Request. `kickoffArenaMatchdayApply()` prueft SELBST, ob dieser Spieltag ueberhaupt
  // betroffen ist (Battle Mode UND eine arena-aufgeloeste Disziplin an diesem Spieltag); ist er
  // es nicht (Manager Mode, jede andere Disziplin, ein reiner Dry-Run-Preview), liefert es
  // `{ applicable: false }` und der bisherige synchrone Pfad laeuft unveraendert weiter.
  if (execute && source === "sqlite") {
    const kickoff = await kickoffArenaMatchdayApply({
      persistence: createPersistenceService(),
      saveId,
      seasonId,
      matchdayId,
      forceReplace: body.forceReplace ?? false,
      allowIncompleteOverride: body.allowIncompleteOverride ?? false,
      logPrefix: "[legacy-matchday-apply]",
    });
    if (kickoff.applicable && !kickoff.booked) {
      // Vorlauf laeuft noch (oder wurde gerade erst angestossen, Plan 2.8) — GENAUSO wie vorher:
      // kein Chromium in diesem Request, die UI pollt ueber den Status weiter.
      notifyRoomGameplayWrite(writeAuth, {
        saveId,
        action: "matchday_apply",
        eventType: "matchday_applied",
        affectedViews: ["home", "season", "matchday", "arena", "standings"],
        dryRun: false,
        success: false,
      });
      return NextResponse.json({
        success: true,
        source,
        dryRun: false,
        applied: false,
        arenaMatchdayResolveStatus: kickoff.status,
        previewStatus: null,
        summary: null,
        warnings: writeAuth.warnings,
      });
    }
    if (kickoff.applicable && kickoff.booked) {
      // Der Vorlauf war schon fertig — gebucht wurde SYNCHRON aus dem Snapshot, ohne Chromium in
      // diesem Request (Plan 2.8/F3).
      const result = kickoff.result;
      if (!result.ok) {
        return NextResponse.json(
          {
            success: false,
            error: result.error,
            source: result.source,
            previewStatus: result.previewStatus ?? null,
            canApply: result.canApply ?? false,
            blockingReasons: result.blockingReasons ?? [],
          },
          // Dieser Zweig laeuft nur innerhalb von `source === "sqlite"` (s. umschliessende
          // Bedingung oben) — anders als beim allgemeinen Fehlerpfad unten ist `source` hier also
          // nie `"prisma"`, deshalb fest 422 statt der (sonst toten) Fallunterscheidung.
          { status: 422 },
        );
      }
      notifyRoomGameplayWrite(writeAuth, {
        saveId,
        action: "matchday_apply",
        eventType: "matchday_applied",
        affectedViews: ["home", "season", "matchday", "arena", "standings"],
        dryRun: false,
        success: result.applied === true,
      });
      return NextResponse.json({
        success: true,
        source,
        dryRun: result.dryRun,
        applied: result.applied,
        arenaMatchdayResolveStatus: "ready",
        previewStatus: result.previewStatus,
        summary: result,
        warnings: [...writeAuth.warnings, ...result.blockingReasons],
      });
    }
  }

  const service = new LegacyMatchdayResultApplyService();
  const result = await service.applyLegacyMatchdayResult({
    saveId,
    seasonId,
    matchdayId,
    source,
    dryRun,
    execute,
    confirm: body.confirm,
    forceReplace: body.forceReplace ?? false,
    allowIncompleteOverride: body.allowIncompleteOverride ?? false,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        success: false,
        error: result.error,
        source: result.source,
        previewStatus: result.previewStatus ?? null,
        canApply: result.canApply ?? false,
        blockingReasons: result.blockingReasons ?? [],
      },
      { status: source === "prisma" ? 409 : 422 },
    );
  }
  notifyRoomGameplayWrite(writeAuth, {
    saveId,
    action: "matchday_apply",
    eventType: "matchday_applied",
    affectedViews: ["home", "season", "matchday", "arena", "standings"],
    dryRun,
    success: result.applied === true,
  });

  return NextResponse.json({
    success: true,
    source,
    dryRun: result.dryRun,
    applied: result.applied,
    previewStatus: result.previewStatus,
    summary: result,
    warnings: [...writeAuth.warnings, ...result.blockingReasons],
  });
}
