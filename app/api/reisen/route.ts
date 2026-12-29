export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { setzeReiseWahl } from "@/lib/reisen/reisen-buch";
import { auswaertsfahrt, istReiseStufe, reisenAktiv } from "@/lib/reisen/reisen-kern";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type ReiseBody = {
  saveId?: string;
  teamId?: string;
  stufe?: string;
  /** „immer so“: gilt für alle weiten Fahrten, bis man neu wählt. */
  immer?: boolean;
  /** Der Spieltag, den die Seite zeigt; ist er vorbei, wird abgelehnt statt auf den nächsten gebucht. */
  matchdayId?: string;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/** Wahl für eine weite Auswärtsfahrt (lib/reisen/). Schreibweg wie `app/api/ansprache`: eigenes Team, frisch vom Server lesen. */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as ReiseBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const stufe = body.stufe;

    if (source === "prisma") {
      return NextResponse.json({ ok: false, reason: "prisma_read_only", meldung: "Nur lesbar." }, { status: 409 });
    }
    if (!saveId || !teamId || !istReiseStufe(stufe)) {
      return NextResponse.json({ ok: false, reason: "missing_fields", meldung: "Angaben fehlen." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "reise",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ ok: false, reason: writeAuth.reason, meldung: "Dieses Team gehört dir nicht." }, { status: writeAuth.status });
    }

    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found", meldung: "Spielstand nicht gefunden." }, { status: 404 });
    const matchdayId = save.gameState.matchdayState.matchdayId;
    if (body.matchdayId && body.matchdayId !== matchdayId) {
      return NextResponse.json({ ok: false, reason: "stale_matchday", meldung: "Der Spieltag ist schon vorbei." }, { status: 409 });
    }
    if (!reisenAktiv(save.gameState, matchdayId) || !auswaertsfahrt(save.gameState, teamId, matchdayId)?.weit) {
      return NextResponse.json({ ok: false, reason: "keine_wahl", meldung: "Für dieses Spiel gibt es keine Wahl." }, { status: 409 });
    }

    persistence.saveSingleplayerState(saveId, setzeReiseWahl(save.gameState, { teamId, matchdayId, stufe, immer: body.immer === true }));
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "reise",
      eventType: "save_updated",
      affectedViews: ["home", "team"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ ok: true, reason: null });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      { ok: false, reason: error instanceof Error ? error.message : "reise_failed", meldung: "Das hat nicht geklappt." },
      { status: 500 },
    );
  }
}
