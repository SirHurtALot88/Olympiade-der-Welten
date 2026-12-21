export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { angeboteAnVerkaeufer, angeboteVonKaeufer, angebotReserviert } from "@/lib/market/angebot-lesen";
import {
  angebotVorgangAktiv,
  antworteAlsVerkaeufer,
  antworteAufGegenforderung,
  fuehreAngeboteAus,
  legeAngebotAn,
  nimmAngebotZurueck,
  type AngebotAenderungErgebnis,
} from "@/lib/market/angebot-vorgang";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

/**
 * ANGEBOTE ZWISCHEN TEAMS (20.12., Stempel `angebotVorgang`, Doku `docs/regeln/angebote.md`).
 *   lesen             meine Angebote (als Kaeufer) und die Angebote an mich (als Verkaeufer)
 *   anbieten          Kaeufer: Angebot fuer einen Spieler eines anderen Teams (playerId, betrag), der Betrag wird im Budget reserviert
 *   zuruecknehmen     Kaeufer: eigenes Angebot zurueck (angebotId)
 *   gegen_annehmen    Kaeufer: Gegenforderung des Verkaeufers annehmen (angebotId); gegen_ablehnen: ablehnen
 *   annehmen          Verkaeufer (Mensch): Angebot zum gebotenen Betrag annehmen; ablehnen; gegenfordern (betrag ueber dem Gebot)
 * Betrag und Konditionen kommen beim Antworten NIE vom Client, sondern aus dem Vorgang im Spielstand. Ist ein Kauffenster schon offen, laufen
 * Antwort der Verkaeufer-KI und der Wechsel gleich danach (`fuehreAngeboteAus`), sonst im naechsten Spieltagsabschluss bzw. Fenster.
 */
type Aktion = "lesen" | "anbieten" | "zuruecknehmen" | "gegen_annehmen" | "gegen_ablehnen" | "annehmen" | "ablehnen" | "gegenfordern";

type Body = {
  saveId?: string;
  teamId?: string;
  aktion?: Aktion;
  playerId?: string;
  betrag?: number;
  /** ABLOESE-RATEN (21.12.): Anzahl der Raten (0 bis 3) und Anteil der Anzahlung (ein Drittel bis voll); nur beim Anbieten. */
  raten?: number;
  anzahlungAnteil?: number;
  angebotId?: string;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
  confirmToken?: string | null;
  expectedConfirmToken?: string | null;
};

const AKTIONEN = new Set<Aktion>(["lesen", "anbieten", "zuruecknehmen", "gegen_annehmen", "gegen_ablehnen", "annehmen", "ablehnen", "gegenfordern"]);

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const aktion = body.aktion ?? "lesen";
    if (!saveId || !teamId || !AKTIONEN.has(aktion)) {
      return NextResponse.json({ success: false, error: "saveId, teamId und eine bekannte aktion sind noetig." }, { status: 400 });
    }
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    const gameState = save.gameState;

    const antwortLesen = (stand: typeof gameState) => {
      const kasse = stand.teams.find((team) => team.teamId === teamId)?.cash ?? null;
      const reserviert = angebotReserviert(stand, teamId);
      return {
        regelAktiv: angebotVorgangAktiv(stand),
        meine: angeboteVonKaeufer(stand, teamId),
        anMich: angeboteAnVerkaeufer(stand, teamId),
        kasse,
        reserviert,
      };
    };

    if (aktion === "lesen") return NextResponse.json({ success: true, ...antwortLesen(gameState) });

    const alsVerkaeufer = aktion === "annehmen" || aktion === "ablehnen" || aktion === "gegenfordern";
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: alsVerkaeufer ? "sell" : "buy",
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

    const angebotId = body.angebotId?.trim() ?? "";
    let ergebnis: AngebotAenderungErgebnis | { ok: true; gameState: typeof gameState } | { ok: false; grund: string };
    if (aktion === "anbieten") {
      const playerId = body.playerId?.trim() ?? "";
      if (!playerId) return NextResponse.json({ success: false, error: "playerId ist noetig." }, { status: 400 });
      ergebnis = legeAngebotAn(gameState, { kaeuferTeamId: teamId, playerId, betrag: Number(body.betrag), anbieterart: "mensch", raten: body.raten ?? null, anzahlungAnteil: body.anzahlungAnteil ?? null });
    } else if (!angebotId) {
      return NextResponse.json({ success: false, error: "angebotId ist noetig." }, { status: 400 });
    } else if (aktion === "zuruecknehmen") {
      ergebnis = nimmAngebotZurueck(gameState, teamId, angebotId);
    } else if (aktion === "gegen_annehmen" || aktion === "gegen_ablehnen") {
      ergebnis = antworteAufGegenforderung(gameState, teamId, angebotId, aktion === "gegen_annehmen" ? "annehmen" : "ablehnen");
    } else {
      ergebnis = antworteAlsVerkaeufer(
        gameState,
        teamId,
        angebotId,
        aktion === "annehmen" ? { art: "annehmen" } : aktion === "ablehnen" ? { art: "ablehnen" } : { art: "gegenfordern", betrag: Number(body.betrag) },
      );
    }
    if (!ergebnis.ok) return NextResponse.json({ success: false, error: ergebnis.grund, ...antwortLesen(gameState) }, { status: 409 });

    persistence.saveSingleplayerState(saveId, ergebnis.gameState, { status: save.status });
    // Ist ein Kauffenster schon offen, antwortet die Verkaeufer-KI gleich und ein angenommenes Angebot laeuft sofort (sonst tut der Aufruf nichts).
    let ausfuehrungen: Awaited<ReturnType<typeof fuehreAngeboteAus>> = [];
    try {
      ausfuehrungen = fuehreAngeboteAus({ saveId, persistence, abschluss: false });
    } catch {
      // Der Vorgang steht; die Ausfuehrung holt der naechste Spieltagsabschluss nach.
    }
    const neu = persistence.getSaveById(saveId)?.gameState ?? ergebnis.gameState;
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: alsVerkaeufer ? "transfermarkt_sell" : "transfermarkt_buy",
      eventType: "transfer_completed",
      affectedViews: ["team", "market", "inbox"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, ausfuehrungen, ...antwortLesen(neu) });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Angebot fehlgeschlagen." }, { status: 500 });
  }
}
