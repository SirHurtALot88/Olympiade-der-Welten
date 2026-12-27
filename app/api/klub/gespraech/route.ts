export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { antworteAufAnruf, gespraechAnsicht, schlageVor, type Vorschlag } from "@/lib/klub/klub-gespraech";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

/**
 * KLUBGESPRÄCH (KM5, Stempel `klubGespraech`, `docs/regeln/klub-gespraech.md`).
 *   ansicht      (nur lesen) was diese Woche mit diesem Klub auf den Tisch kann (gegenTeamId)
 *   vorschlagen  Vorschlag machen; ein KI-Klub antwortet gleich, ein Mensch bekommt ihn
 *   handschlag   einen angenommenen Vorschlag an den KI-Klub buchen
 *   annehmen / ablehnen  Antwort auf einen Anruf oder Vorschlag (anrufId)
 * Werte und Antworten rechnet nur der Server.
 */
type Body = {
  saveId?: string;
  teamId?: string;
  aktion?: "ansicht" | "vorschlagen" | "handschlag" | "annehmen" | "ablehnen";
  gegenTeamId?: string;
  anrufId?: string;
  vorschlag?: Vorschlag;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
  confirmToken?: string | null;
  expectedConfirmToken?: string | null;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const aktion = body.aktion ?? "ansicht";
    if (!saveId || !teamId || !["ansicht", "vorschlagen", "handschlag", "annehmen", "ablehnen"].includes(aktion)) {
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
      // Lesen prüft denselben Besitz wie Schreiben: sonst sähe man mit fremder teamId Wissen und Kasse eines anderen Menschen.
      dryRun: aktion === "ansicht",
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
    if (aktion === "ansicht") {
      const vorschlag = body.vorschlag ? { gebe: body.vorschlag.gebe ?? [], bekomme: body.vorschlag.bekomme ?? [] } : null;
      const ansicht = gespraechAnsicht(save.gameState, teamId, gegen, null, vorschlag);
      return NextResponse.json(ansicht ? { success: true, ansicht } : { success: false, error: "In diesem Spielstand gibt es keine Klubgespräche." });
    }

    const ergebnis =
      aktion === "vorschlagen" || aktion === "handschlag"
        ? schlageVor(save.gameState, teamId, gegen, { gebe: body.vorschlag?.gebe ?? [], bekomme: body.vorschlag?.bekomme ?? [] }, aktion === "handschlag")
        : antworteAufAnruf(save.gameState, teamId, body.anrufId?.trim() ?? "", aktion === "annehmen");
    if (!ergebnis.ok) return NextResponse.json({ success: false, error: ergebnis.grund }, { status: 409 });
    const geaendert = ergebnis.gameState !== save.gameState;
    if (geaendert) {
      persistence.saveSingleplayerState(saveId, ergebnis.gameState, { status: save.status });
      notifyRoomGameplayWrite(writeAuth, { saveId, teamId, action: "transfermarkt_buy", eventType: "transfer_completed", affectedViews: ["team", "market", "inbox"], dryRun: false, success: true });
    }
    return NextResponse.json({
      success: true,
      geaendert,
      gesendet: ergebnis.gesendet ?? false,
      // Nach einem Vorschlag bleibt die Kredit-Rechnung stehen; nach einem Handschlag ist der Tisch leer.
      ansicht: gegen ? gespraechAnsicht(ergebnis.gameState, teamId, gegen, ergebnis.antwort, aktion === "vorschlagen" ? (body.vorschlag ?? null) : null) : null,
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Gespraech fehlgeschlagen." }, { status: 500 });
  }
}
