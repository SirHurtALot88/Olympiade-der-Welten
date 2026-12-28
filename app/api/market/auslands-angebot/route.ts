export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { gleicheTransferGeldAbUndSpeichere } from "@/lib/market/transfer-geld-sofort";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import {
  auslandsAnnahmeHindernis,
  auslandsAngebote,
  beantworteAuslandsAngebot,
  fordereAuslandsGegenangebot,
  vollziehAngenommene,
  type AuslandsAntwortErgebnis,
  type AuslandsGegenAusgang,
} from "@/lib/schatten/auslands-angebote";
import { auslandsHindernisSatz } from "@/lib/schatten/auslands-lesen";

type Body = {
  saveId?: string;
  /** Das Team, dem der Spieler gehört (das aktive Team des Antwortenden). */
  teamId?: string;
  angebotId?: string;
  antwort?: "annehmen" | "ablehnen" | "fordern";
  /** Nur bei "fordern": die Gegenforderung in C (der Klub entscheidet, was davon gilt). */
  forderung?: number;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * Nur lesen (23.12.): kann dieses offene Angebot heute noch angenommen werden? `hindernis` ist der Satz fürs Postfach, sonst `null`.
 */
export async function GET(request: Request) {
  const parameter = new URL(request.url).searchParams;
  const save = createPersistenceService().getSaveById(parameter.get("saveId")?.trim() ?? "");
  const angebot = save ? auslandsAngebote(save.gameState).find((a) => a.id === parameter.get("angebotId") && a.status === "offen") : null;
  const grund = save && angebot ? auslandsAnnahmeHindernis(save.gameState, angebot) : null;
  return NextResponse.json({ angebotId: angebot?.id ?? null, hindernis: grund ? auslandsHindernisSatz(grund) : null });
}

/**
 * Antwort auf das Angebot eines Auslandsklubs (19.12., lib/schatten/auslands-angebote.ts). Besitz über `authorizeServerRoomWrite`;
 * Betrag und Bedingungen kommen NIE vom Client, sondern aus dem Angebot im Spielstand. Ein Annehmen ist eine Vormerkung: ist das
 * Verkaufsfenster schon offen, läuft der Wechsel gleich danach, sonst im nächsten Fenster.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const angebotId = body.angebotId?.trim() ?? "";
    if (!saveId || !teamId || !angebotId || (body.antwort !== "annehmen" && body.antwort !== "ablehnen" && !(body.antwort === "fordern" && Number.isFinite(body.forderung)))) {
      return NextResponse.json({ ok: false, reason: "missing_fields" }, { status: 400 });
    }
    if (body.source === "prisma") return NextResponse.json({ ok: false, reason: "prisma_read_only" }, { status: 409 });

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found" }, { status: 404 });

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
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) return NextResponse.json({ ok: false, reason: writeAuth.reason }, { status: writeAuth.status });

    const ergebnis: AuslandsAntwortErgebnis & { ausgang?: AuslandsGegenAusgang } =
      body.antwort === "fordern"
        ? fordereAuslandsGegenangebot(save.gameState, angebotId, teamId, Number(body.forderung))
        : beantworteAuslandsAngebot(save.gameState, angebotId, body.antwort, teamId);
    if (ergebnis.gameState !== save.gameState) {
      persistence.saveSingleplayerState(saveId, ergebnis.gameState);
      // Angenommen und das Fenster ist offen: der Wechsel läuft gleich (sonst tut `vollziehAngenommene` nichts).
      const vollzug = ergebnis.angebot?.status === "angenommen" ? vollziehAngenommene({ saveId, persistence }) : [];
      // Geschlossenes Fenster: das Geld fliesst trotzdem jetzt (TRANSFER_GELD_SOFORT).
      gleicheTransferGeldAbUndSpeichere({ saveId, persistence });
      notifyRoomGameplayWrite(writeAuth, {
        saveId,
        teamId,
        action: "sell",
        eventType: "save_updated",
        affectedViews: ["home", "market", "inbox"],
        dryRun: false,
        success: ergebnis.ok,
      });
      return NextResponse.json({ ok: ergebnis.ok, reason: ergebnis.reason, ausgang: ergebnis.ausgang, angebot: ergebnis.angebot, vollzug });
    }
    return NextResponse.json({ ok: ergebnis.ok, reason: ergebnis.reason, angebot: ergebnis.angebot }, { status: ergebnis.ok ? 200 : 409 });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ ok: false, reason: error instanceof Error ? error.message : "auslands_angebot_failed" }, { status: 500 });
  }
}
