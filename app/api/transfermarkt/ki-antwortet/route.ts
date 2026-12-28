export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { kiBeantwortetAnfragen } from "@/lib/market/ki-antwortet-angebote";
import { gleicheTransferGeldAbUndSpeichere } from "@/lib/market/transfer-geld-sofort";
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { kiBeantwortetAuslandsAngebote, vollziehAngenommene } from "@/lib/schatten/auslands-angebote";
import { spielstandSchutzStufe } from "@/lib/persistence/spielstand-schutz";
import { kiFensterPlanAktivFuer } from "@/lib/resolve/ki-fenster-plan";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { kalenderFuer } from "@/lib/season/saison-kalender";

type Body = {
  saveId?: string;
  teamId?: string;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * „Die KI soll das machen“ in der Marktwoche (Preseason Woche 2, Stempel `kiFensterPlan`): beantwortet die offenen Angebote an das eigene Team wie ein
 * KI-Klub. Gekauft wird nichts; die Woche beendet danach `/api/kalender/fertig`. Nur der Besitzer des Teams.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    if (!saveId || !teamId) return NextResponse.json({ ok: false, reason: "missing_fields", meldung: "Angaben fehlen." }, { status: 400 });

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
    if (!writeAuth.allowed) {
      return NextResponse.json({ ok: false, reason: writeAuth.reason, meldung: "Dieses Team gehört dir nicht." }, { status: writeAuth.status });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found", meldung: "Spielstand nicht gefunden." }, { status: 404 });
    const woche = kalenderFuer(save.gameState)?.aktuell;
    if (!kiFensterPlanAktivFuer(save.gameState) || woche?.art !== "preseason" || woche.imBlock !== 2) {
      return NextResponse.json({ ok: false, reason: "keine_marktwoche", meldung: "Gerade ist keine Marktwoche." }, { status: 409 });
    }

    const liga = kiBeantwortetAnfragen(save.gameState, saveId, teamId);
    // Auch die Angebote aus dem Ausland (Chris 28.12.: die Regeln gelten für alle).
    const ausland = kiBeantwortetAuslandsAngebote(liga.gameState, teamId);
    const antwort = { ...liga, gameState: ausland.gameState, angenommen: liga.angenommen + ausland.angenommen, abgelehnt: liga.abgelehnt + ausland.abgelehnt };
    if (antwort.gameState !== save.gameState) {
      const schreibe = () => {
        persistence.saveSingleplayerState(saveId, antwort.gameState, { status: save.status });
        // Wie nach einem Klick auf „Annehmen“ bzw. „Verhandeln“: was zugesagt ist, läuft im offenen Fenster gleich.
        try {
          fuehreAngeboteAus({ saveId, persistence, abschluss: false });
          vollziehAngenommene({ saveId, persistence });
        } catch {
          // Die Antwort steht; die Ausführung holt der nächste Schritt nach.
        }
        gleicheTransferGeldAbUndSpeichere({ saveId, persistence });
      };
      if (spielstandSchutzStufe() === "scharf") gesammeltSpeichern(saveId, schreibe);
      else schreibe();
      notifyRoomGameplayWrite(writeAuth, {
        saveId,
        teamId,
        action: "transfermarkt_sell",
        eventType: "transfer_completed",
        affectedViews: ["team", "market", "inbox"],
        dryRun: false,
        success: true,
      });
    }
    const { angenommen, gegengefordert, abgelehnt, offen } = antwort;
    return NextResponse.json({ ok: true, reason: null, angenommen, gegengefordert, abgelehnt, offen });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ ok: false, reason: error instanceof Error ? error.message : "ki_antwortet_failed", meldung: "Das hat nicht geklappt." }, { status: 500 });
  }
}
