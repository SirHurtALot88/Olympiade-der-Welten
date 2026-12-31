export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { getManualControlTeamIds } from "@/lib/foundation/team-control-settings";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import {
  PlayoffAufstellungFehlt,
  playoffRundenAufstellung,
  spieleNaechstesPlayoffSpiel,
  uebernehmePlayoffVorschlag,
} from "@/lib/season/playoff-arena";
import { erstellePlayoffSerie, standDesDuells } from "@/lib/season/playoff-anlegen";
import { playoffStelltSelbstAuf } from "@/lib/season/playoff-lage";

type PlayoffBody = {
  saveId?: string;
  teamId?: string;
  duellNr?: number;
  /** Welches Spiel (0 bis 2) der Aufrufer spielen will; ist es schon gespielt, ändert sich nichts. */
  spielIndex?: number;
  /** Statt eines einzelnen Spiels: alle offenen Duelle ohne selbst aufstellende Menschen zu Ende rechnen. */
  rest?: boolean;
  /** Fehlt die eigene Aufstellung der Runde, wird vorher der Vorschlag der Assistentin übernommen. */
  vorschlag?: boolean;
  /** Nur den Vorschlag speichern (zum Ändern in der Einsatzliste), nichts spielen. */
  nurAufstellen?: boolean;
  /** Das eigene Duell bis zur Entscheidung rechnen („Nur das Ergebnis“). */
  bisEnde?: boolean;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  activeOwnerId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/** Die Aufstellung der laufenden Runde des eigenen Duells (gespeichert oder Vorschlag), für die Woche der Aufstiegsspiele. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const saveId = url.searchParams.get("saveId")?.trim() ?? "";
  const teamId = url.searchParams.get("teamId")?.trim() ?? "";
  if (!saveId || !teamId) return NextResponse.json({ success: false, error: "saveId and teamId are required." }, { status: 400 });
  const save = createPersistenceService().getSaveById(saveId);
  if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
  return NextResponse.json({ success: true, aufstellung: playoffRundenAufstellung(save.gameState, saveId, teamId) });
}

/**
 * Ein Spiel eines Playoff-Duells in der Arena rechnen und speichern (22.12.). Das eigene Duell spielt nur, wer eines der beiden
 * Teams führt, und erst, wenn alle selbst aufstellenden Teams abgegeben haben; ein Duell ohne Menschen darf jeder Mensch
 * anstoßen (`rest`). Offene Spiele rechnet spätestens der Saisonwechsel.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as PlayoffBody;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const duellNr = Number(body.duellNr);
    const spielIndex = Number(body.spielIndex);
    if (body.source === "prisma") {
      return NextResponse.json({ success: false, error: "Prisma/Supabase mode is read-only in this build." }, { status: 409 });
    }
    const rest = body.rest === true;
    const eigenesGanz = body.nurAufstellen === true || body.bisEnde === true;
    if (!saveId || !teamId || (!rest && (!Number.isInteger(duellNr) || (!eigenesGanz && !Number.isInteger(spielIndex))))) {
      return NextResponse.json({ success: false, error: "saveId, teamId, duellNr and spielIndex are required." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) {
      return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    }
    // Noch ungespielte, falsch gebildete Paarungen werden zuerst neu gebildet (23.12.); gespielt wird erst mit den neuen.
    const abgeglichen = erstellePlayoffSerie(save.gameState);
    const neuGepaart = Boolean(save.gameState.seasonState.playoffSerie) && abgeglichen !== save.gameState;
    const serie = save.gameState.seasonState.playoffSerie;
    const duell = serie?.duelle.find((d) => (rest ? true : d.nr === duellNr));
    if (!serie || !duell || serie.seasonId !== save.gameState.season.id) {
      return NextResponse.json({ success: false, error: "playoff_duell_nicht_gefunden" }, { status: 404 });
    }

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "playoff_spiel",
      source: "sqlite",
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });
    }
    let nextGameState = save.gameState;
    if (neuGepaart) {
      nextGameState = abgeglichen;
    } else if (rest) {
      for (const offen of serie.duelle) {
        if ([offen.liga1TeamId, offen.liga2TeamId].some((id) => playoffStelltSelbstAuf(save.gameState, id))) continue;
        for (let i = standDesDuells(offen).naechstesSpiel; i != null && i < offen.disziplinen.length; i++) {
          nextGameState = await spieleNaechstesPlayoffSpiel(nextGameState, { saveId, duellNr: offen.nr });
        }
      }
    } else {
      const menschen = getManualControlTeamIds(save.gameState);
      const imDuell = [duell.liga1TeamId, duell.liga2TeamId].filter((id) => menschen.has(id));
      if (imDuell.length > 0 && !imDuell.includes(teamId)) {
        return NextResponse.json({ success: false, error: "playoff_duell_nicht_deins" }, { status: 403 });
      }
      if (!eigenesGanz && duell.spiele.length !== spielIndex) {
        return NextResponse.json({ success: true, unveraendert: true, saveVersion: save.gameState.saveVersion });
      }
      const eigenesDuell = imDuell.includes(teamId);
      const aufstellen = (stand: typeof save.gameState) =>
        body.vorschlag === true && eigenesDuell ? uebernehmePlayoffVorschlag(stand, saveId, teamId) : stand;
      if (body.nurAufstellen === true) {
        nextGameState = aufstellen(save.gameState);
      } else if (body.bisEnde === true) {
        for (let i = standDesDuells(duell).naechstesSpiel; i != null && i < duell.disziplinen.length; i++) {
          nextGameState = await spieleNaechstesPlayoffSpiel(aufstellen(nextGameState), { saveId, duellNr });
          const jetzt = nextGameState.seasonState.playoffSerie?.duelle.find((d) => d.nr === duellNr);
          if (!jetzt || standDesDuells(jetzt).naechstesSpiel == null) break;
        }
      } else {
        nextGameState = await spieleNaechstesPlayoffSpiel(aufstellen(save.gameState), { saveId, duellNr });
      }
    }
    if (nextGameState === save.gameState) {
      return NextResponse.json({ success: true, unveraendert: true, saveVersion: save.gameState.saveVersion });
    }
    // Das Spiel rechnet mit Wartezeit: hat inzwischen jemand anders gespeichert, nicht darüberschreiben.
    if ((persistence.getSaveById(saveId)?.gameState.saveVersion ?? 0) !== (save.gameState.saveVersion ?? 0)) {
      return NextResponse.json({ success: false, error: "save_version_conflict" }, { status: 409 });
    }
    const persisted = persistence.saveSingleplayerState(saveId, nextGameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "playoff_spiel",
      eventType: "save_updated",
      affectedViews: ["seasonV2"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, saveVersion: persisted.gameState.saveVersion, ...(neuGepaart ? { neuGepaart } : {}) });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    if (error instanceof PlayoffAufstellungFehlt) {
      return NextResponse.json({ success: false, error: error.message, teamId: error.teamId }, { status: 409 });
    }
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "playoff_spiel_failed" }, { status: 500 });
  }
}
