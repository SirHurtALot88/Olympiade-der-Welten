export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { eigeneTransferliste } from "@/lib/market/transferliste-markt";
import { bucheListenStimmung, listenVorschau } from "@/lib/market/listen-reaktion";
import { istGelistet, nimmVonTransferliste, setzeAufTransferliste, setzeWunschpreis } from "@/lib/market/transferliste";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

/**
 * TRANSFERLISTE (TL1, 19.12., Stempel `transferlisteRegel`): „setzen“ legt einen eigenen Spieler auf die Liste (mit freiwilligem
 * `wunschpreis`), „preis“ aendert den Wunschpreis, „entfernen“ nimmt ihn herunter, „lesen“ liefert die Liste des Teams. Kein Sofortverkauf. Schreibweg wie der Verkauf: nur das eigene Team,
 * frisch vom Server, nie ein hart gesetzter Benutzer.
 */
type Body = {
  saveId?: string;
  teamId?: string;
  activePlayerId?: string;
  aktion?: "setzen" | "preis" | "entfernen" | "lesen";
  wunschpreis?: number | null;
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

    if (aktion === "lesen") {
      // Mit Spieler: dazu die Vorschau „wie nimmt er es auf“ (hier gerechnet, weil dem Browser die Marktwerte fehlen).
      const vorschau = activePlayerId ? gameState.rosters.find((r) => r.id === activePlayerId && r.teamId === teamId) : null;
      return NextResponse.json({ success: true, ...eigeneTransferliste(gameState, teamId), reaktion: vorschau ? listenVorschau(gameState, teamId, vorschau.playerId) : null });
    }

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
      dryRun: false,
      confirmToken: body.confirmToken,
      expectedConfirmToken: body.expectedConfirmToken,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason, warnings: writeAuth.warnings }, { status: writeAuth.status });
    }

    let naechsterStand = gameState;
    if (aktion === "setzen") {
      const ergebnis = setzeAufTransferliste(gameState, { teamId, activePlayerId, quelle: "mensch", wunschpreis: body.wunschpreis });
      if (!ergebnis.ok) return NextResponse.json({ success: false, error: ergebnis.grund, ...eigeneTransferliste(gameState, teamId) }, { status: 409 });
      naechsterStand = ergebnis.gameState;
    } else if (aktion === "preis") {
      if (!istGelistet(gameState, teamId, activePlayerId)) {
        return NextResponse.json({ success: false, error: "nicht_gelistet", ...eigeneTransferliste(gameState, teamId) }, { status: 409 });
      }
      naechsterStand = setzeWunschpreis(gameState, teamId, activePlayerId, body.wunschpreis ?? null);
    } else {
      naechsterStand = nimmVonTransferliste(gameState, teamId, activePlayerId);
    }
    naechsterStand = bucheListenStimmung(gameState, naechsterStand);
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
    return NextResponse.json({ success: true, ...eigeneTransferliste(naechsterStand, teamId) });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Transferliste fehlgeschlagen." }, { status: 500 });
  }
}
