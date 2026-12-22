export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { abschlussAktiv, type AbschlussArt } from "@/lib/market/abschluss-bestaetigung";
import { abschlussAnsichten } from "@/lib/market/abschluss-ansicht";
import { akzeptiereAbschluss, brecheAbschluss } from "@/lib/market/abschluss-ausfuehrung";
import { gleicheTransferGeldAbUndSpeichere } from "@/lib/market/transfer-geld-sofort";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

/**
 * ABSCHLUSS-BESTÄTIGUNG (Chris 22.12., Stempel `abschlussBestaetigung`): „lesen“ liefert die offenen Bestätigungen des eigenen Teams samt
 * Spielerprofil; „akzeptieren“ macht den Transfer fest (im offenen Fenster sofort, sonst beim nächsten), „abbrechen“ verwirft ihn ohne Kosten.
 */
type Body = {
  saveId?: string;
  teamId?: string;
  aktion?: "lesen" | "akzeptieren" | "abbrechen";
  art?: AbschlussArt;
  id?: string;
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
    const aktion = body.aktion ?? "lesen";
    if (!saveId || !teamId || (aktion !== "lesen" && (!body.art || !body.id))) {
      return NextResponse.json({ success: false, error: "saveId, teamId und (zum Antworten) art und id sind noetig." }, { status: 400 });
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
      // Lesen prueft denselben Besitz wie Schreiben (sonst sieht man mit fremder teamId Angebote und Kasse eines anderen).
      dryRun: aktion === "lesen",
      confirmToken: body.confirmToken,
      expectedConfirmToken: body.expectedConfirmToken,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason, warnings: writeAuth.warnings }, { status: writeAuth.status });
    }

    const lesen = () => {
      const stand = persistence.getSaveById(saveId)?.gameState ?? save.gameState;
      return { regelAktiv: abschlussAktiv(stand), offen: abschlussAnsichten(stand, saveId, teamId) };
    };
    if (aktion === "lesen") return NextResponse.json({ success: true, ...lesen() });

    const eingabe = { persistence, saveId, teamId, art: body.art!, id: body.id! };
    const ergebnis = aktion === "akzeptieren" ? akzeptiereAbschluss(eingabe) : brecheAbschluss(eingabe);
    // TRANSFER_GELD_SOFORT: „Akzeptieren“ macht den Wechsel fest, das Geld fliesst jetzt.
    gleicheTransferGeldAbUndSpeichere({ saveId, persistence });
    if (!ergebnis.ok) return NextResponse.json({ success: false, error: ergebnis.grund, ...lesen() }, { status: 409 });
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "transfermarkt_buy",
      eventType: "transfer_completed",
      affectedViews: ["team", "market"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, gebucht: ergebnis.gebucht, ...lesen() });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Speichern fehlgeschlagen." }, { status: 500 });
  }
}
