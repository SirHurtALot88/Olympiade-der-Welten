export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { kiWuerdeAngebotVorlegen } from "@/lib/contracts/ki-verlaengerung-in-saison";
import { gibAnsprache, kiAnsprachen, reicheVersprechenNach } from "@/lib/morale/ansprache";
import { bitteUmAufschub } from "@/lib/morale/beschwerde";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type AnspracheBody = {
  saveId?: string;
  teamId?: string;
  playerId?: string;
  /** "loben" | "klartext" | "ruhe"; fehlt beim Nachreichen eines Versprechens */
  ton?: string;
  /** M8, freiwillig: "einsaetze" | "rolle" | "vertrag" */
  versprechen?: string | null;
  /** Teil "gespraech-zwei": Eintrag eines offenen Versprechens, fuer das um Aufschub gebeten wird. */
  aufschub?: string | null;
  /** Der Spieltag, den die Seite zeigt; ist er vorbei, wird abgelehnt statt auf den naechsten gebucht. */
  matchdayId?: string;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * Ansprache an einen eigenen Spieler (Spur Menschen M7a, lib/morale/ansprache.ts). Schreibweg wie `app/api/leiden/behandlung`:
 * Team muss dem Aufrufer gehoeren (`authorizeServerRoomWrite`), immer frisch vom Server lesen. Eine zweite Ansprache am selben
 * Spieltag wird abgelehnt.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as AnspracheBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const playerId = body.playerId?.trim() ?? "";
    const ton = body.ton?.trim() ?? "";

    if (source === "prisma") {
      return NextResponse.json({ ok: false, reason: "prisma_read_only", meldung: "Nur lesbar." }, { status: 409 });
    }
    const versprechen = body.versprechen?.trim() || null;
    // Ohne Ton: das Versprechen wird zur Ansprache dieses Spieltags nachgereicht.
    const aufschub = body.aufschub?.trim() || null;
    if (!saveId || !teamId || !playerId || (!ton && !versprechen && !aufschub)) {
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
      action: "ansprache",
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

    if (aufschub) {
      const bitte = bitteUmAufschub(save.gameState, { teamId, eintragId: aufschub });
      if (!bitte.ok) return NextResponse.json({ ok: false, reason: "aufschub_nicht_moeglich", meldung: bitte.grund }, { status: 409 });
      persistence.saveSingleplayerState(saveId, bitte.gameState);
      notifyRoomGameplayWrite(writeAuth, { saveId, teamId, action: "ansprache", eventType: "save_updated", affectedViews: ["home", "team"], dryRun: false, success: true });
      return NextResponse.json({ ok: true, reason: null, meldung: bitte.satz, angenommen: bitte.angenommen });
    }

    const ergebnis = ton
      ? gibAnsprache(save.gameState, { teamId, playerId, ton, versprechen })
      : reicheVersprechenNach(save.gameState, { teamId, playerId, versprechen: versprechen! });
    if (!ergebnis.ok) return NextResponse.json({ ok: false, reason: ergebnis.fehler, meldung: ergebnis.meldung }, { status: 409 });
    // Gleich mit der ersten Ansprache sprechen auch die KI-Klubs fuer diesen Spieltag (sonst erst beim Abschluss).
    const legtAngebotVor = (klub: string, spieler: string) => kiWuerdeAngebotVorlegen(save, klub, spieler);
    persistence.saveSingleplayerState(saveId, kiAnsprachen(ergebnis.gameState, { matchdayId, auchDelegierte: false, legtAngebotVor }));
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "ansprache",
      eventType: "save_updated",
      affectedViews: ["home", "team"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ ok: true, reason: null, meldung: ergebnis.grund, eintrag: ergebnis.eintrag });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      { ok: false, reason: error instanceof Error ? error.message : "ansprache_failed", meldung: "Das hat nicht geklappt." },
      { status: 500 },
    );
  }
}
