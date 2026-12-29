export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { merkeVerlaengerungVor, nimmVerlaengerungVormerkungZurueck } from "@/lib/contracts/verlaengerung-vormerkung";
import { nimmKaufVormerkungZurueck } from "@/lib/market/kauf-vormerkung";
import { nimmVormerkungZurueck } from "@/lib/market/verkauf-vormerkung";
import { vormerkUebersicht } from "@/lib/market/vormerk-liste";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

/**
 * LISTE „VORGEMERKT“ (Chris 19.12., Stempel `transferImmer`): eine Liste je Team fuer Kauf, Verkauf und Verlaengerung.
 *   lesen                     die Liste samt Reservierung und Kasse
 *   zuruecknehmen             eine Zeile stornieren (art kauf | verkauf | verlaengerung; Kauf per playerId, die anderen per activePlayerId)
 *   verlaengerung_vormerken   einen Spieler im letzten Vertragsjahr zu den Vertraegen des Saisonendes vormerken (laufzeit 1 bis 5)
 * Kauf und Verkauf werden weiter ueber `buy-vormerken` bzw. `sell-vormerken` vorgemerkt. Schreibweg wie der Kauf: nur das eigene Team, frisch vom Server.
 */
type Body = {
  saveId?: string;
  teamId?: string;
  aktion?: "lesen" | "zuruecknehmen" | "verlaengerung_vormerken";
  art?: "kauf" | "verkauf" | "verlaengerung";
  playerId?: string;
  activePlayerId?: string;
  laufzeit?: number;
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
    if (!saveId || !teamId) {
      return NextResponse.json({ success: false, error: "saveId und teamId sind noetig." }, { status: 400 });
    }
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    const gameState = save.gameState;

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: body.art === "verkauf" || body.art === "verlaengerung" || aktion === "verlaengerung_vormerken" ? "sell" : "buy",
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

    if (aktion === "lesen") return NextResponse.json({ success: true, ...vormerkUebersicht(gameState, teamId) });

    let naechsterStand = gameState;
    if (aktion === "verlaengerung_vormerken") {
      const activePlayerId = body.activePlayerId?.trim() ?? "";
      if (!activePlayerId) return NextResponse.json({ success: false, error: "activePlayerId ist noetig." }, { status: 400 });
      // SPIELER-TISCH: eine Vormerkung zu Standard-Konditionen waere ein Weg am Gespraech vorbei.
      if (spielerTischAktiv(gameState)) return NextResponse.json({ success: false, error: "spieler_tisch_pflicht", ...vormerkUebersicht(gameState, teamId) }, { status: 409 });
      const ergebnis = merkeVerlaengerungVor(gameState, { teamId, activePlayerId, laufzeit: Number(body.laufzeit ?? 2) });
      if (!ergebnis.ok) return NextResponse.json({ success: false, error: ergebnis.grund, ...vormerkUebersicht(gameState, teamId) }, { status: 409 });
      naechsterStand = ergebnis.gameState;
    } else if (aktion === "zuruecknehmen") {
      if (body.art === "kauf") naechsterStand = nimmKaufVormerkungZurueck(gameState, teamId, body.playerId?.trim() ?? "");
      else if (body.art === "verkauf") naechsterStand = nimmVormerkungZurueck(gameState, teamId, body.activePlayerId?.trim() ?? "");
      else if (body.art === "verlaengerung") naechsterStand = nimmVerlaengerungVormerkungZurueck(gameState, teamId, body.activePlayerId?.trim() ?? "");
      else return NextResponse.json({ success: false, error: "art muss kauf, verkauf oder verlaengerung sein." }, { status: 400 });
    } else {
      return NextResponse.json({ success: false, error: "unbekannte aktion" }, { status: 400 });
    }
    if (naechsterStand !== gameState) persistence.saveSingleplayerState(saveId, naechsterStand, { status: save.status });
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: body.art === "kauf" ? "transfermarkt_buy" : "transfermarkt_sell",
      eventType: "transfer_completed",
      affectedViews: ["team", "market"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, ...vormerkUebersicht(naechsterStand, teamId) });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Speichern fehlgeschlagen." }, { status: 500 });
  }
}
