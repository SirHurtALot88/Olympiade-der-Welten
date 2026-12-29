export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { AUSLAND_WAHL, leiheAnsicht, leiheZug, type LeiheAktion, type LeiheWunsch } from "@/lib/leihe/leihe-ansicht";
import { keinAuslandsziel } from "@/lib/leihe/leihe-ausland";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

/**
 * LEIHE (KM6, Stempel `leihe`, `docs/regeln/leihe.md`).
 *   ansicht      (nur lesen) was mit diesem Klub geht, samt Kosten (gegenTeamId, wunsch)
 *   verhandeln   (nur lesen) der KI-Manager antwortet: ja, Gegenvorschlag oder Nein
 *   vorschlagen  Leihe abschliessen (KI antwortet gleich) bzw. dem Mitspieler vorlegen
 *   annehmen / ablehnen  Antwort auf den Vorschlag eines Mitspielers (angebotId)
 *   rueckruf / kaufoption  auf einer laufenden Leihe (playerId)
 */
type Body = {
  saveId?: string;
  teamId?: string;
  aktion?: "ansicht" | "verhandeln" | LeiheAktion;
  gegenTeamId?: string;
  wunsch?: LeiheWunsch;
  angebotId?: string;
  playerId?: string;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
  confirmToken?: string | null;
  expectedConfirmToken?: string | null;
};

const AKTIONEN = ["ansicht", "verhandeln", "vorschlagen", "annehmen", "ablehnen", "rueckruf", "kaufoption"];

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const aktion = body.aktion ?? "ansicht";
    if (!saveId || !teamId || !AKTIONEN.includes(aktion)) {
      return NextResponse.json({ success: false, error: "saveId, teamId und eine bekannte aktion sind noetig." }, { status: 400 });
    }
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "buy",
      source: "sqlite",
      // Lesen prueft denselben Besitz wie Schreiben: sonst saehe man mit fremder teamId Wissen und Kasse eines anderen Menschen.
      dryRun: aktion === "ansicht" || aktion === "verhandeln",
      confirmToken: body.confirmToken,
      expectedConfirmToken: body.expectedConfirmToken,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason, warnings: writeAuth.warnings }, { status: writeAuth.status });
    }

    const gegen = body.gegenTeamId?.trim() ?? "";
    if (aktion === "ansicht" || aktion === "verhandeln") {
      const ansicht = leiheAnsicht(save.gameState, teamId, gegen, body.wunsch ?? {}, null, aktion === "verhandeln");
      return NextResponse.json(ansicht ? { success: true, ansicht } : { success: false, error: gegen === AUSLAND_WAHL ? keinAuslandsziel(save.gameState, body.wunsch?.playerId) : "In diesem Spielstand gibt es keine Leihen." });
    }

    const ergebnis = leiheZug(save.gameState, teamId, aktion, { gegenTeamId: gegen, wunsch: body.wunsch, angebotId: body.angebotId, playerId: body.playerId });
    if (!ergebnis.ok) return NextResponse.json({ success: false, error: ergebnis.grund }, { status: 409 });
    persistence.saveSingleplayerState(saveId, ergebnis.gameState, { status: save.status });
    notifyRoomGameplayWrite(writeAuth, { saveId, teamId, action: "transfermarkt_buy", eventType: "transfer_completed", affectedViews: ["team", "market", "inbox"], dryRun: false, success: true });
    return NextResponse.json({ success: true, geaendert: true, ansicht: gegen && gegen !== AUSLAND_WAHL ? leiheAnsicht(ergebnis.gameState, teamId, gegen, body.wunsch ?? {}, ergebnis.meldung) : null });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Leihe fehlgeschlagen." }, { status: 500 });
  }
}
