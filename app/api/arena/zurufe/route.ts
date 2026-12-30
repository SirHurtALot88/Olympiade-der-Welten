export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { zurufAnhaengen, zurufTeamStand, type ZurufAblehnung } from "@/lib/resolve/eingriffe-zurufe";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { getMatchdayScoringProgress } from "@/lib/season/season-discipline-schedule";

type ZurufBody = {
  saveId?: string;
  teamId?: string;
  matchdayId?: string;
  disziplin?: string;
  ruf?: unknown;
  /** Das Team hat das Spiel zu Ende gesehen. */
  fertig?: boolean;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

const MELDUNG: Record<ZurufAblehnung, string> = {
  regel_aus: "Zurufe gibt es in diesem Spiel nicht.",
  disziplin: "In dieser Disziplin gibt es keine Zurufe.",
  ungueltig: "Der Zuruf ist unbrauchbar.",
  schon_gesehen: "Das Rennen ist schon gelaufen.",
  zu_spaet: "Zu spät für diesen Zuruf.",
  voll: "Keine Zurufe mehr.",
};

/** Die Rufe eines Spiels (beide Teams), damit der zweite Mensch sie im Bild sieht. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const saveId = q.get("saveId")?.trim() ?? "";
  const matchdayId = q.get("matchdayId")?.trim() ?? "";
  const disziplin = q.get("disziplin")?.trim() ?? "";
  const teamIds = (q.get("teamIds") ?? "").split(",").filter(Boolean).slice(0, 2);
  if (!saveId || !matchdayId || !disziplin || teamIds.length !== 2) {
    return NextResponse.json({ ok: false, reason: "missing_fields" }, { status: 400 });
  }
  const save = createPersistenceService().getSaveById(saveId);
  if (!save) return NextResponse.json({ ok: false, reason: "save_not_found" }, { status: 404 });
  return NextResponse.json({ ok: true, teams: teamIds.map((teamId) => zurufTeamStand(save.gameState, matchdayId, disziplin, teamId)) });
}

/**
 * Ein Zuruf im laufenden Spiel (lib/resolve/eingriffe-zurufe.ts). Schreibweg wie `app/api/ansage`: das Team muss dem Aufrufer gehoeren
 * (`authorizeServerRoomWrite`), immer frisch vom Server lesen. Nach der Buchung dieser Disziplin gilt kein Ruf mehr.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as ZurufBody;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const matchdayId = body.matchdayId?.trim() ?? "";
    const disziplin = body.disziplin?.trim() ?? "";
    if (!saveId || !teamId || !matchdayId || !disziplin || (body.ruf === undefined && body.fertig !== true)) {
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
      action: "zuruf",
      source: "sqlite",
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
    if (matchdayId !== save.gameState.matchdayState.matchdayId) {
      return NextResponse.json({ ok: false, reason: "stale_matchday", meldung: "Der Spieltag ist schon vorbei." }, { status: 409 });
    }
    const stand = getMatchdayScoringProgress(save.gameState, matchdayId);
    if ([stand.d1, stand.d2].some((seite) => seite.scored && seite.disciplineId === disziplin)) {
      return NextResponse.json({ ok: false, reason: "schon_gebucht", meldung: "Das Rennen ist schon gewertet." }, { status: 409 });
    }

    const ergebnis = zurufAnhaengen(save.gameState, { matchdayId, disziplin, teamId, ruf: body.ruf, fertig: body.fertig === true });
    if (!ergebnis.ok) {
      return NextResponse.json({ ok: false, reason: ergebnis.grund, meldung: MELDUNG[ergebnis.grund] }, { status: 409 });
    }
    const persisted = persistence.saveSingleplayerState(saveId, ergebnis.gameState);
    notifyRoomGameplayWrite(writeAuth, { saveId, teamId, action: "zuruf", eventType: "save_updated", affectedViews: ["home"], dryRun: false, success: true });
    return NextResponse.json({ ok: true, saveVersion: persisted.gameState.saveVersion });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ ok: false, reason: error instanceof Error ? error.message : "zuruf_failed", meldung: "Das hat nicht geklappt." }, { status: 500 });
  }
}
