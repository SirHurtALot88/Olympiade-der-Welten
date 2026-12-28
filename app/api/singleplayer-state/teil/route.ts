export const dynamic = "force-dynamic";

import { speichereKleineAenderung } from "@/lib/persistence/kleines-speichern";
import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { TEIL_LISTEN, TEIL_SPEICHERN_AUS_CODE, schluesselVon, standInhaltGleich, teilDerOp, wendeTeilAenderungAn, type TeilAenderung } from "@/lib/foundation/teil-speichern";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { normalisiereMerklistenBesitzer } from "@/lib/merkliste/merkliste-service";
import { allesOderNichtsLaeuft } from "@/lib/persistence/gesammelt-speichern";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { SCHREIBSPERRE_CODE, schreibsperreGrund } from "@/lib/persistence/schreibsperre";
import { resolveRoomParticipantActiveOwnerId } from "@/lib/room/online-room-model";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type TeilBody = {
  saveId?: string;
  teamId?: string;
  teil?: TeilAenderung;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
};

const MAX_OPS = 1000;

function istTeilAenderung(wert: unknown): wert is TeilAenderung {
  const teil = wert as TeilAenderung | null;
  if (!teil || typeof teil.saisonId !== "string" || !Array.isArray(teil.ops) || teil.ops.length === 0 || teil.ops.length > MAX_OPS) return false;
  return teil.ops.every(
    (op) =>
      op != null &&
      (TEIL_LISTEN as readonly string[]).includes(op.liste) &&
      typeof op.schluessel === "string" &&
      Array.isArray(op.zeilen) &&
      // Jede Zeile muss zu ihrem Schlüssel passen: sonst könnte ein Schlüssel des eigenen Teams eine fremde Zeile tragen.
      op.zeilen.every((zeile) => zeile != null && typeof zeile === "object" && schluesselVon(op.liste, zeile) === op.schluessel),
  );
}

/**
 * TEIL-SPEICHERN (`lib/foundation/teil-speichern.ts`): Merken, Entfernen, Umsortieren und Verkauf-Vormerken schicken nur ihre
 * Änderung. Der Server liest SEINEN Stand, setzt die Zeilen ein und speichert. Besitz wie bei jedem Team-Schreibweg
 * (`authorizeServerRoomWrite`), auch im Raum. Rückweg: `OLY_TEIL_SPEICHERN=aus` (der Browser speichert dann wie früher alles).
 */
export async function POST(request: Request) {
  try {
    if (process.env.OLY_TEIL_SPEICHERN?.trim() === "aus") {
      return NextResponse.json({ success: false, code: TEIL_SPEICHERN_AUS_CODE }, { status: 409 });
    }
    const body = (await request.json().catch(() => ({}))) as TeilBody;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const teil = body.teil;
    if (!saveId || !teamId || !istTeilAenderung(teil)) {
      return NextResponse.json({ success: false, error: "saveId, teamId and teil are required." }, { status: 400 });
    }

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) {
      return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    }

    const teamIds = new Set([teamId, ...teil.ops.filter((op) => op.liste !== "merkliste").map(teilDerOp)]);
    const erlaubteBesitzer = new Set<string>();
    for (const id of teamIds) {
      if (!save.gameState.teams.some((team) => team.teamId === id)) {
        return NextResponse.json({ success: false, error: "team_not_found" }, { status: 404 });
      }
      const recht = authorizeServerRoomWrite({
        roomCode: body.roomCode,
        participantId: body.participantId,
        seatToken: body.seatToken,
        userId: body.userId,
        saveId,
        teamId: id,
        action: "merken",
        source: "sqlite",
        dryRun: false,
        activeOwnerId,
      });
      if (!recht.allowed) {
        return NextResponse.json({ success: false, error: recht.reason }, { status: recht.status });
      }
      const teamBesitzer = getTeamControlSettings(save.gameState, id)?.ownerId;
      if (teamBesitzer && teamBesitzer !== "ai") erlaubteBesitzer.add(normalisiereMerklistenBesitzer(teamBesitzer));
      // Lesezeichen gehören dem Manager: im Raum dem Sitz, sonst der Anmeldung.
      const eigener = recht.participant ? resolveRoomParticipantActiveOwnerId(recht.participant) : activeOwnerId;
      if (eigener) erlaubteBesitzer.add(normalisiereMerklistenBesitzer(eigener));
    }
    if (teil.ops.some((op) => op.liste === "merkliste" && !erlaubteBesitzer.has(teilDerOp(op)))) {
      return NextResponse.json({ success: false, error: "merkliste_fremder_besitzer" }, { status: 403 });
    }
    if (teil.saisonId !== save.gameState.season.id) {
      return NextResponse.json({ success: false, code: "saison_gewechselt", error: "save_version_conflict" }, { status: 409 });
    }

    const vorherigeVersion = save.gameState.saveVersion ?? 0;
    const next = wendeTeilAenderungAn(save.gameState, teil);
    if (standInhaltGleich(next, save.gameState)) {
      return NextResponse.json({ success: true, saveVersion: vorherigeVersion, vorherigeVersion });
    }
    // Zwischen Prüfung und Schreiben kein `await` (wie beim ganzen Spielstand).
    // Auch waehrend eines Saisonwechsels („alles oder nichts“) warten: sonst braeche dieser Klick den Wechsel ab.
    const sperrgrund = schreibsperreGrund(saveId) ?? (allesOderNichtsLaeuft(saveId) ? "Der Spielstand wird gerade weitergerechnet." : null);
    if (sperrgrund) {
      return NextResponse.json({ success: false, code: SCHREIBSPERRE_CODE, error: sperrgrund, message: sperrgrund }, { status: 409 });
    }
    // Nur Merkliste: kleines Speichern; alles andere wie bisher der ganze Stand.
    const gespeichert = speichereKleineAenderung(persistence, saveId, next);
    return NextResponse.json({ success: true, saveVersion: gespeichert.gameState.saveVersion, vorherigeVersion });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "teil_speichern_failed" }, { status: 500 });
  }
}
