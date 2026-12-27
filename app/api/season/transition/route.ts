export const dynamic = "force-dynamic";

import { neueSaisonFrei } from "@/lib/season/saison-kalender";
import { NextResponse } from "next/server";

import { transferWechselAktiv } from "@/lib/market/transfer-wechsel-fenster";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import {
  advanceSeasonTransitionStep,
  advanceSeasonTransitionToTransferWindow,
  buildSeasonTransitionPreview,
  startSeasonTransition,
} from "@/lib/season/season-transition-service";
import { holeWechselFensterLaufNach, starteWechselFensterLauf } from "@/lib/season/wechsel-fenster-lauf";

type SeasonTransitionBody = {
  saveId?: string;
  dryRun?: boolean;
  /**
   * `advance_step` schaltet den Assistenten eine Station weiter. Ohne diese Aktion endete die
   * Kette bei `season_review` — und weil Verkaufen erst in `preseason_management` /
   * `transfer_sell_phase` oeffnet, war es nach dem ersten Spieltag dauerhaft zu.
   */
  /**
   * `open_transfer_window` schaltet in einem Zug bis zur ersten Phase mit offenem
   * Transferfenster durch. Der Saisonabschluss-Bildschirm schickt zum Kader ("Im Kader kannst
   * du verhandeln") — ohne diesen Weg war dort jede Handlung gesperrt.
   */
  /** `open_wechsel_window`: nach den Vertraegen das Fenster zum Saisonwechsel oeffnen (alle restlichen Stationen samt Markt). */
  action?: "start_transition" | "advance_step" | "open_transfer_window" | "open_wechsel_window" | "preview";
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
};

/** Stand des Hintergrundlaufs „Transferfenster öffnen“; holt nach einem Neustart auch einen liegengebliebenen Lauf nach. */
export async function GET(request: Request) {
  const saveId = new URL(request.url).searchParams.get("saveId")?.trim() ?? "";
  if (!saveId) return NextResponse.json({ success: false, error: "saveId is required." }, { status: 400 });
  return NextResponse.json({ success: true, lauf: holeWechselFensterLaufNach(saveId) });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as SeasonTransitionBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const dryRun = body.dryRun !== false;

    if (source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    if (!saveId) {
      return NextResponse.json({ success: false, error: "saveId is required.", summary: null }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) {
      return NextResponse.json({ success: false, error: "save_not_found", summary: null }, { status: 404 });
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
      // Mit Kalender haben am Ende der Postseason alle „Fertig“ gemeldet: die neue Saison darf dann jeder beginnen, auch ohne den Host.
      jederMitspieler: neueSaisonFrei(save.gameState) && (body.action === "open_transfer_window" || body.action === "open_wechsel_window"),
    });
    if (!writeAuth.allowed) {
      return NextResponse.json(
        { success: false, error: writeAuth.reason, summary: null, warnings: writeAuth.warnings, blockingReasons: [writeAuth.reason] },
        { status: writeAuth.status },
      );
    }

    // Das Fenster zum Saisonwechsel rechnet minutenlang: es laeuft im Hintergrund, die Antwort kommt sofort. Auch der Cockpit-Einzelschritt
    // an den Vertraegen loest genau diesen Lauf aus (sonst stuende der Server solange still).
    const oeffnetFenster =
      body.action === "open_wechsel_window" ||
      (body.action === "advance_step" && save.gameState.gamePhase === "season_end_management" && transferWechselAktiv(save.gameState));
    if (!dryRun && oeffnetFenster) {
      const { stand, blockingReasons } = starteWechselFensterLauf({
        save,
        persistence,
        onFertig: () =>
          notifyRoomGameplayWrite(writeAuth, {
            saveId,
            action: "season_transition",
            eventType: "season_advanced",
            affectedViews: ["home", "season", "team", "contracts"],
            dryRun,
            success: true,
          }),
      });
      const preview = buildSeasonTransitionPreview(persistence.getSaveById(saveId) ?? save);
      const success = blockingReasons.length === 0;
      return NextResponse.json(
        { success, summary: preview, lauf: stand, warnings: writeAuth.warnings, blockingReasons },
        { status: success ? (stand ? 202 : 200) : 409 },
      );
    }

    // Die Schaltwege sind asynchron (der Schritt „Verkaeufe" laesst die Transferfenster-Sitzung laufen);
    // `await` auf die synchronen Zweige reicht sie unveraendert durch.
    const summary = await (dryRun
      ? buildSeasonTransitionPreview(save)
      : body.action === "start_transition"
        ? startSeasonTransition(save, persistence)
        : body.action === "advance_step"
          ? advanceSeasonTransitionStep(save, persistence)
          : body.action === "open_transfer_window"
            ? advanceSeasonTransitionToTransferWindow(save, persistence)
            : buildSeasonTransitionPreview(save));
    const success = "applied" in summary ? Boolean(summary.applied) : summary.ok;
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      action: "season_transition",
      eventType: "season_advanced",
      affectedViews: ["home", "season", "team", "contracts"],
      dryRun,
      success,
    });

    return NextResponse.json(
      {
        success,
        summary,
        warnings: [...writeAuth.warnings, ...summary.warnings],
        blockingReasons: summary.blockingReasons,
      },
      { status: success || dryRun ? 200 : 409 },
    );
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Season transition failed.",
        summary: null,
      },
      { status: 500 },
    );
  }
}
