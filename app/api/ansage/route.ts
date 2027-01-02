export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { kiAnsagen, schliesseAnsage, setzeAnsage, type AnsageWahl } from "@/lib/ansage/ansage";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { schliesseHerausforderung } from "@/lib/herausforderung/herausforderung";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type AnsageBody = {
  saveId?: string;
  teamId?: string;
  /** Der Spieltag, den die Seite zeigt; ist er vorbei, wird abgelehnt. */
  matchdayId?: string;
  /** Die Wahl mit der Stufe, die der Manager gesehen hat; fehlt beim Schließen (Arena geöffnet). */
  wahl?: unknown;
  schliessen?: boolean;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

function liesWahl(roh: unknown): AnsageWahl | null {
  const w = (roh ?? {}) as Record<string, unknown>;
  const mut = w.mut === "sicher" || w.mut === "offen" || w.mut === "mutig" ? w.mut : null;
  if (w.art === "nichts") return { art: "nichts" };
  if (w.art === "disziplin" && typeof w.disciplineId === "string" && mut) return { art: "disziplin", disciplineId: w.disciplineId, mut };
  if (w.art === "spieler" && typeof w.playerId === "string" && mut) return { art: "spieler", playerId: w.playerId, mut };
  return null;
}

/**
 * Ansage vor dem Spieltag (lib/ansage/ansage.ts). Schreibweg wie `app/api/ansprache`: Team muss dem Aufrufer gehören
 * (`authorizeServerRoomWrite`), immer frisch vom Server lesen, die Vorschläge rechnet der Server selbst.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as AnsageBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const wahl = body.schliessen ? null : liesWahl(body.wahl);

    if (source === "prisma") {
      return NextResponse.json({ ok: false, reason: "prisma_read_only", meldung: "Nur lesbar." }, { status: 409 });
    }
    if (!saveId || !teamId || (!wahl && !body.schliessen)) {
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
      action: "ansage",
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

    let nextGameState = save.gameState;
    if (wahl) {
      const ergebnis = setzeAnsage(save.gameState, { teamId, matchdayId, wahl, saveId });
      if (!ergebnis.ok) return NextResponse.json({ ok: false, reason: ergebnis.fehler, meldung: ergebnis.meldung }, { status: 409 });
      // Mit der ersten Wahl sagen auch die KI-Klubs für diesen Spieltag an (vor Spieltag 1 sonst noch niemand).
      nextGameState = kiAnsagen(ergebnis.gameState, matchdayId, saveId);
    } else {
      nextGameState = schliesseHerausforderung(schliesseAnsage(save.gameState, teamId, matchdayId), teamId, matchdayId);
    }
    if (nextGameState === save.gameState) return NextResponse.json({ ok: true, saveVersion: save.gameState.saveVersion });
    const persisted = persistence.saveSingleplayerState(saveId, nextGameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "ansage",
      eventType: "save_updated",
      affectedViews: ["home"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ ok: true, saveVersion: persisted.gameState.saveVersion });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ ok: false, reason: error instanceof Error ? error.message : "ansage_failed", meldung: "Das hat nicht geklappt." }, { status: 500 });
  }
}
