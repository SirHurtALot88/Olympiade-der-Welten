export const dynamic = "force-dynamic";

import { repariereDelegierteGebaeude } from "@/lib/ai/gm-delegiert-reparaturen";
import { holeMarktRundeNach, kiMarktRunde, type KiMarktSchritt } from "@/lib/ai/ki-markt-runde";
import { NextResponse } from "next/server";

import { aktualisiereKlubPlaene } from "@/lib/ai/klub-plan";
import { fuehreAssistentAus } from "@/lib/assistent/assistent-lauf";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { kiKaufVorSpieltag } from "@/lib/season/ki-kauf-vor-spieltag";
import { kalenderHaltStand, meldeKalenderFertig } from "@/lib/season/kalender-halt";
import { beobachteMarkt, nimmMarktVorrat, warteAufMarktVorrat } from "@/lib/season/markt-vorrat";
import { beginneLauf, LAEUFT_SCHON, laeuftSchon, wochenLaufSchluessel } from "@/lib/season/laufende-laeufe";
import { holeWinterDurchgangNach } from "@/lib/season/winterpause-wirkung";
import { fuehreWochenWirkungAus } from "@/lib/season/wochen-wirkungen";

type FertigBody = {
  saveId?: string;
  /** Ein eigenes Team; gemeldet wird der Mensch, dem es gehört, mit allen seinen Teams. */
  teamId?: string;
  /** Die Woche, die die Seite zeigt; ist sie vorbei, wird abgelehnt statt die nächste abzuhaken. */
  wocheNr?: number;
  /** `false` nimmt „Fertig“ zurück. */
  fertig?: boolean;
  /** Marktrunden: die Runde, die die Seite zeigt. */
  runde?: number | null;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * „Fertig“ für eine Woche ohne Spiel (Paket P3, `lib/season/kalender-halt.ts`). Schreibweg wie `app/api/ansprache`: das Team muss
 * dem Aufrufer gehören (`authorizeServerRoomWrite`), gelesen wird frisch vom Server, zwischen Lesen und Schreiben liegt kein
 * `await` (zwei gleichzeitige Klicks gehen nacheinander durch).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as FertigBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const wocheNr = typeof body.wocheNr === "number" && Number.isInteger(body.wocheNr) ? body.wocheNr : null;

    if (source === "prisma") {
      return NextResponse.json({ ok: false, reason: "prisma_read_only", meldung: "Nur lesbar." }, { status: 409 });
    }
    if (!saveId || !teamId || wocheNr == null) {
      return NextResponse.json({ ok: false, reason: "missing_fields", meldung: "Angaben fehlen." }, { status: 400 });
    }

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "kalender_fertig",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ ok: false, reason: writeAuth.reason, meldung: "Dieses Team gehört dir nicht." }, { status: writeAuth.status });
    }

    const persistence = createPersistenceService();
    // Blieb der Durchgang der vorigen Winterwoche liegen (Neustart), kommt er vor der nächsten Woche.
    holeWinterDurchgangNach(saveId, persistence);
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found", meldung: "Spielstand nicht gefunden." }, { status: 404 });

    // MARKT_VORRAT: beendet dieser Klick die Runde und wird sie gerade vorgerechnet, lohnt das kurze Warten. Danach frisch lesen.
    if (body.fertig !== false) {
      const offen = kalenderHaltStand(save.gameState, writeAuth.room?.state ?? null)?.menschen.filter((mensch) => mensch.status === "offen");
      if (offen?.length === 1 && offen[0]!.teamIds.includes(teamId)) await warteAufMarktVorrat(saveId);
    }
    const frisch = persistence.getSaveById(saveId)!;

    // Genau ein Lauf: solange das Ende der letzten Woche noch rechnet, wird keine weitere geschlossen.
    if (laeuftSchon(wochenLaufSchluessel(saveId))) {
      return NextResponse.json({ ok: false, reason: LAEUFT_SCHON, meldung: "Die letzte Woche wird noch abgeschlossen. Bitte kurz warten." }, { status: 409 });
    }
    // MARKTRUNDEN: fehlt der Schritt der laufenden Runde, kommt er jetzt; die Seite lädt neu und zeigt ihn.
    if (holeMarktRundeNach(saveId, persistence)) {
      return NextResponse.json({ ok: false, reason: "woche_vorbei", meldung: "Die anderen Klubs waren noch dran." }, { status: 409 });
    }
    const halt = kalenderHaltStand(frisch.gameState, writeAuth.room?.state ?? null);
    if (body.fertig !== false && halt && halt.woche.nr === wocheNr && halt.woche.art === "preseason" && halt.woche.imBlock === 3) {
      const kiKauft = kiKaufVorSpieltag(saveId, persistence);
      if (kiKauft) return NextResponse.json({ ok: false, reason: LAEUFT_SCHON, meldung: kiKauft }, { status: 409 });
    }

    const runde = typeof body.runde === "number" && Number.isInteger(body.runde) ? body.runde : null;
    const ergebnis = meldeKalenderFertig(frisch.gameState, { teamId, wocheNr, fertig: body.fertig !== false, runde }, writeAuth.room?.state ?? null);
    if (!ergebnis.ok) return NextResponse.json({ ok: false, reason: ergebnis.grund, meldung: ergebnis.meldung }, { status: 409 });

    // MARKT_VORRAT: ist die Runde schon auf genau diesem Stand vorgerechnet, ersetzt sie die Rechnung (kein `await` seit dem Lesen).
    const vorratSchritt = ergebnis.neueRunde
      ? `runde${ergebnis.neueRunde - 1}`
      : ergebnis.weiter && ergebnis.woche.art === "preseason"
        ? (["auftakt", "runde3"][ergebnis.woche.imBlock - 1] ?? null)
        : null;
    const vorrat = vorratSchritt ? nimmMarktVorrat(saveId, vorratSchritt) : null;

    // Ist die Woche für alle vorbei, planen die KI-Klubs neu, falls sich ihre Lage geändert hat (K2, nur neue Spiele, synchron wie oben).
    let gameState = ergebnis.gameState;
    if (vorrat) {
      // Die Version zählt die Datenbank weiter. Die Runde selbst gilt darin als erledigt und läuft unten nicht noch einmal.
      gameState = { ...vorrat, saveVersion: ergebnis.gameState.saveVersion };
    } else if (ergebnis.weiter) {
      try {
        gameState = aktualisiereKlubPlaene(gameState);
      } catch (error) {
        console.warn("[klub-plan] nach der Kalenderwoche uebersprungen:", error);
      }
    }
    persistence.saveSingleplayerState(saveId, gameState);
    // MARKTRUNDEN: alle sind durch die Runde, jetzt sind die KI-Klubs dran (ihre Geschäfte fallen erst nach dem Klick).
    if (ergebnis.neueRunde) {
      const frei = beginneLauf(wochenLaufSchluessel(saveId));
      try {
        kiMarktRunde({ saveId, persistence, schritt: `runde${ergebnis.neueRunde - 1}` as KiMarktSchritt });
      } finally {
        frei?.();
      }
    }
    // Was beim Ende der Woche passiert (Klubs antworten usw.). Ein Fehlschlag darf die beendete Woche nicht zuruecknehmen.
    // Der Auftakt-Vorrat enthält schon das ganze Ende von Woche 1.
    if (ergebnis.weiter && !(vorrat && vorratSchritt === "auftakt")) {
      const frei = beginneLauf(wochenLaufSchluessel(saveId));
      try {
        await fuehreWochenWirkungAus({ saveId, persistence, woche: ergebnis.woche });
      } catch (error) {
        console.warn("[kalender] Wirkung der Woche uebersprungen:", error);
      } finally {
        frei?.();
      }
    }
    // Der Assistent (P12) arbeitet fuer die naechste Woche, sobald sie beginnt, sonst fuer das Team, das gerade fertig meldet.
    // Ein Fehlschlag darf das gemeldete „Fertig“ nicht zuruecknehmen.
    if (body.fertig !== false) {
      try {
        fuehreAssistentAus({ saveId, persistence, teamIds: ergebnis.weiter ? undefined : [teamId] });
      } catch (error) {
        console.warn("[assistent] nach der Kalenderwoche uebersprungen:", error);
      }
      // Gebaeude an den GM abgegeben: repariert wird im Verwaltungsfenster, also hier.
      try {
        repariereDelegierteGebaeude({ saveId, persistence });
      } catch (error) {
        console.warn("[gm] Reparaturen nach der Kalenderwoche uebersprungen:", error);
      }
    }
    // MARKT_VORRAT: die nächste Runde schon rechnen, während der Mensch diese liest.
    beobachteMarkt(saveId);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "kalender_fertig",
      eventType: "save_updated",
      affectedViews: ["home", "team", "market", "inbox"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ ok: true, reason: null, weiter: ergebnis.weiter, wocheNr: ergebnis.woche.nr, wartetAuf: ergebnis.wartetAuf });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      { ok: false, reason: error instanceof Error ? error.message : "kalender_fertig_failed", meldung: "Das hat nicht geklappt." },
      { status: 500 },
    );
  }
}
