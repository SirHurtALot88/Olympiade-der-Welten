export const dynamic = "force-dynamic";

import { neueSaisonFrei } from "@/lib/season/saison-kalender";
import { NextResponse } from "next/server";

import { applySeasonEndContractTickMitVerkaufsabsicht } from "@/lib/contracts/ki-verkaufsabsicht-saisonende";
import {
  applyPreSeasonNextSeasonSetup,
  buildPreSeasonWorkflowPreview,
} from "@/lib/season/preseason-workflow-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { starteKiSaisonstartKaufLaufImHintergrund, type KiPreseasonLaufScope } from "@/lib/ai/ai-preseason-background-service";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { beginneLauf, LAEUFT_SCHON, laeuftSchon, saisonSetupSchluessel } from "@/lib/season/laufende-laeufe";
import { saisonstartKaufStand, starteSaisonstartKaufNebenlauf } from "@/lib/season/saisonstart-kauflauf";

type PreSeasonWorkflowBody = {
  saveId?: string;
  dryRun?: boolean;
  stepId?: string | null;
  confirmToken?: string | null;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
};

const kiScope = (auth: { room: KiPreseasonLaufScope["room"]; participant: KiPreseasonLaufScope["participant"] }, activeOwnerId: string | null) => ({
  room: auth.room,
  participant: auth.participant,
  activeOwnerId,
});

/** Stand des KI-Kauffensters zum Saisonstart im Nebenprozess (fuer die Fortschrittsanzeige). Nur lesend. */
export async function GET(request: Request) {
  const saveId = new URL(request.url).searchParams.get("saveId")?.trim() ?? "";
  return NextResponse.json(
    { lauf: saveId ? saisonstartKaufStand(saveId) : null, setupLaeuft: saveId ? laeuftSchon(saisonSetupSchluessel(saveId)) : false },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  let frei: (() => void) | null = null;
  try {
    const body = (await request.json().catch(() => ({}))) as PreSeasonWorkflowBody;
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
      confirmToken: body.confirmToken,
      jederMitspieler: neueSaisonFrei(save.gameState) && (dryRun || body.stepId === "next_season_setup"),
    });
    if (!writeAuth.allowed) {
      return NextResponse.json(
        { success: false, error: writeAuth.reason, summary: null, warnings: writeAuth.warnings, blockingReasons: [writeAuth.reason] },
        { status: writeAuth.status },
      );
    }

    // „Neue Saison starten“ läuft genau einmal: Doppelklick, zweiter Tab oder Mitspieler bekommen „läuft schon“.
    if (!dryRun && body.stepId === "next_season_setup") {
      frei = beginneLauf(saisonSetupSchluessel(saveId));
      if (!frei) {
        return NextResponse.json(
          { success: false, error: LAEUFT_SCHON, summary: null, warnings: writeAuth.warnings, blockingReasons: [LAEUFT_SCHON] },
          { status: 409 },
        );
      }
    }

    const summary = dryRun
      ? await buildPreSeasonWorkflowPreview(save, persistence)
      : body.stepId === "next_season_setup"
        ? await applyPreSeasonNextSeasonSetup(save, body.confirmToken, persistence, { ohneVorschau: true })
        : body.stepId === "contract_renewal"
          ? applySeasonEndContractTickMitVerkaufsabsicht(save, body.confirmToken, persistence)
        : null;

    if (!summary) {
      return NextResponse.json(
        { success: false, error: "unsupported_preseason_apply_step", summary: null },
        { status: 409 },
      );
    }

    const success = "applied" in summary ? summary.applied : summary.ok;
    const kiKauflaufHinweise: string[] = [];
    if (!dryRun && success) {
      const meldeRaum = (action: "season_transition" | "ai_preseason_background") =>
        notifyRoomGameplayWrite(writeAuth, {
          saveId,
          teamId: null,
          action,
          eventType: "save_updated",
          affectedViews: ["home", "season", "team", "contracts"],
          dryRun: false,
          success: true,
        });
      meldeRaum("season_transition");
      const onFertig = () => meldeRaum("ai_preseason_background");
      /**
       * DAS KAUFFENSTER DER NEUEN SAISON STOESST JETZT DER SERVER AN.
       *
       * Saisontest 02.11. (Battle Mode, VW-Spielstand): der Saisonwechsel lief ueber genau diese
       * Route, danach war die Shell nicht offen — und Saison 2 begann mit 8-11 Spielern je
       * KI-Kader, null Kaeufen, null Krediten, ohne Lauf-Datensatz. Der einzige Ausloeser fuer den
       * KI-Kauflauf der Folgesaison sass im Browser. Detached: die ~2 Minuten wartet hier niemand
       * ab; oeffnet der Spieler die Shell, sieht sie den laufenden Datensatz und stoesst keinen
       * zweiten an (gemeinsame Sperre im Dienst).
       */
      // Kauffenster der neuen Saison: im Nebenprozess (Server bleibt frei, Fortschritt per GET), sonst wie bisher im Server-Prozess.
      if (body.stepId === "next_season_setup") {
        try {
          const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
          const lauf = { saveId, scope: kiScope(writeAuth, activeOwnerId), persistence, logPrefix: "[preseason-workflow]", onFertig };
          const grund = starteSaisonstartKaufNebenlauf(lauf) ? "angestossen" : starteKiSaisonstartKaufLaufImHintergrund(lauf).grund;
          kiKauflaufHinweise.push(`ki_saisonstart_kauflauf:${grund}`);
        } catch (error) {
          kiKauflaufHinweise.push(`ki_saisonstart_kauflauf_fehler:${error instanceof Error ? error.message : "unbekannt"}`);
        }
      }
    }
    return NextResponse.json(
      {
        success,
        summary,
        warnings: [...writeAuth.warnings, ...summary.warnings, ...kiKauflaufHinweise],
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
        error: error instanceof Error ? error.message : "Pre-Season workflow failed.",
        summary: null,
      },
      { status: 500 },
    );
  } finally {
    frei?.();
  }
}
