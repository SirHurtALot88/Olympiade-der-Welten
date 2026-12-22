export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { istMittelFensterOffen, mittelSpieltagNummer, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { kaufVormerkungenFuer, mittelFensterLiegtVoraus, merkeKaufVor, naechstesKaufFenster, nimmKaufVormerkungZurueck } from "@/lib/market/kauf-vormerkung";
import { previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { transferImmerAktiv } from "@/lib/market/vormerk-regel";
import { kaufReserviert } from "@/lib/market/kauf-vormerkung";
import { transferWechselAktiv } from "@/lib/market/transfer-wechsel-fenster";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

/**
 * KAUF VORMERKEN (Chris 18.12., Stempel `transferMitte`): „vormerken“ legt einen freien Spieler auf die Liste, die im Fenster zur Saisonmitte
 * zum Preis dieses Zeitpunkts gekauft wird (Standard-Konditionen); „zuruecknehmen“ nimmt ihn wieder heraus; „lesen“ liefert die Liste des
 * Teams. Es gibt keinen Sofort-Kauf. Schreibweg wie der Kauf: nur das eigene Team, frisch vom Server.
 */
type Body = {
  saveId?: string;
  teamId?: string;
  playerId?: string;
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
    const playerId = body.playerId?.trim() ?? "";
    const aktion = body.aktion ?? "lesen";
    if (!saveId || !teamId || (aktion !== "lesen" && !playerId)) {
      return NextResponse.json({ success: false, error: "saveId, teamId und (zum Schreiben) playerId sind noetig." }, { status: 400 });
    }
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    const gameState = save.gameState;

    const antwortLesen = (stand: typeof gameState) => ({
      regelAktiv: transferMitteAktiv(stand) || transferWechselAktiv(stand),
      fensterZurMitteOffen: istMittelFensterOffen(stand),
      mittelSpieltag: mittelSpieltagNummer(stand),
      vormerkungen: kaufVormerkungenFuer(stand, teamId),
      mittelFensterLiegtVoraus: mittelFensterLiegtVoraus(stand),
      /** Welches Fenster eine Vormerkung jetzt ausfuehren wuerde: "mitte", "wechsel" oder null (keines mehr / gerade offen). */
      naechstesFenster: naechstesKaufFenster(stand),
      /** Stempel `transferImmer`: Preise vorgemerkter Kaeufe sind im Budget reserviert (gebucht wird erst bei der Ausfuehrung). */
      immerAktiv: transferImmerAktiv(stand),
      reserviert: kaufReserviert(stand, teamId),
      kasse: stand.teams.find((team) => team.teamId === teamId)?.cash ?? null,
    });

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
      // Preisschaetzung von heute fuer die Reservierung (nur mit Stempel `transferImmer`); die Vorschau rechnet auch bei geschlossenem Fenster.
      let preisSchaetzung: number | null = null;
      let kasse: number | null = null;
      if (transferImmerAktiv(gameState)) {
        try {
          const vorschau = previewLocalTransfermarktBuy({ saveId, seasonId: gameState.season.id, teamId, playerId });
          preisSchaetzung = vorschau.purchasePrice ?? null;
          kasse = vorschau.cashBefore ?? null;
        } catch {
          // Ohne Schaetzung wird nichts reserviert; die Vormerkung selbst geht trotzdem.
        }
      }
      const ergebnis = merkeKaufVor(gameState, { teamId, playerId, preisSchaetzung, kasse });
      if (!ergebnis.ok) return NextResponse.json({ success: false, error: ergebnis.grund, ...antwortLesen(gameState) }, { status: 409 });
      naechsterStand = ergebnis.gameState;
    } else {
      naechsterStand = nimmKaufVormerkungZurueck(gameState, teamId, playerId);
    }
    if (naechsterStand !== gameState) persistence.saveSingleplayerState(saveId, naechsterStand, { status: save.status });
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "transfermarkt_buy",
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
