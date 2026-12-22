export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { istMittelFensterOffen, mittelSpieltagNummer, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { naechstesVerkaufsFenster, transferImmerAktiv } from "@/lib/market/vormerk-regel";
import { merkeVerkaufVor, nimmVormerkungZurueck, vormerkungenFuer } from "@/lib/market/verkauf-vormerkung";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

/**
 * VERKAUF VORMERKEN (Chris 18.12., Stempel `transferMitte`): „vormerken“ legt den Spieler auf die Liste, die beim naechsten Fenster
 * (Saisonmitte oder Saisonende) zum Wert dieses Zeitpunkts verkauft wird; „zuruecknehmen“ nimmt ihn wieder heraus; „lesen“ liefert
 * die Liste des Teams samt Warntext. Schreibweg wie der Verkauf: nur das eigene Team, frisch vom Server.
 */
type Body = {
  saveId?: string;
  teamId?: string;
  activePlayerId?: string;
  aktion?: "vormerken" | "zuruecknehmen" | "lesen";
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
    const activePlayerId = body.activePlayerId?.trim() ?? "";
    const aktion = body.aktion ?? "lesen";
    if (!saveId || !teamId || (aktion !== "lesen" && !activePlayerId)) {
      return NextResponse.json({ success: false, error: "saveId, teamId und (zum Schreiben) activePlayerId sind noetig." }, { status: 400 });
    }
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    const gameState = save.gameState;

    const antwortLesen = (stand: typeof gameState) => ({
      regelAktiv: transferMitteAktiv(stand),
      fensterZurMitteOffen: istMittelFensterOffen(stand),
      mittelSpieltag: mittelSpieltagNummer(stand),
      vormerkungen: vormerkungenFuer(stand, teamId),
      /** Welches Fenster eine Vormerkung jetzt ausfuehren wuerde: "mitte" (erste Haelfte) oder "wechsel" (Saisonende). */
      naechstesFenster: naechstesVerkaufsFenster(stand),
      immerAktiv: transferImmerAktiv(stand),
    });

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "sell",
      source: "sqlite",
      // Lesen prueft denselben Besitz wie Schreiben (sonst sieht man mit fremder teamId die Vormerkungen und die Kasse eines anderen).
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

    if (aktion === "lesen") return NextResponse.json({ success: true, ...antwortLesen(gameState) });

    let naechsterStand = gameState;
    if (aktion === "vormerken") {
      const ergebnis = merkeVerkaufVor(gameState, { teamId, activePlayerId });
      if (!ergebnis.ok) return NextResponse.json({ success: false, error: ergebnis.grund, ...antwortLesen(gameState) }, { status: 409 });
      naechsterStand = ergebnis.gameState;
    } else {
      naechsterStand = nimmVormerkungZurueck(gameState, teamId, activePlayerId);
    }
    if (naechsterStand !== gameState) persistence.saveSingleplayerState(saveId, naechsterStand, { status: save.status });
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "transfermarkt_sell",
      eventType: "transfer_completed",
      affectedViews: ["team", "market"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, ...antwortLesen(naechsterStand) });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Vormerken fehlgeschlagen." }, { status: 500 });
  }
}
