export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { spielerTischBieten } from "@/lib/contracts/spieler-tisch";
import { charakterVon, gruendeAus, standMarke, tischAnsicht, type TischWunsch } from "@/lib/contracts/spieler-tisch-ansicht";
import { spielerTischLage } from "@/lib/contracts/spieler-tisch-stand";
import { antwortSatz } from "@/lib/contracts/spieler-tisch-texte";
import { zieheVertragsalterungNach } from "@/lib/contracts/vertragsalterung-nachziehen";
import { leseVertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import type { ContractShape } from "@/lib/data/olyDataTypes";
import { merkeVertragsGespraech } from "@/lib/morale/versprechen";
import { speichereKleineAenderung } from "@/lib/persistence/kleines-speichern";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

/**
 * AM TISCH MIT DEM SPIELER (28.12., Schritt 6b). `lesen` schreibt nie, `bieten` fuehrt eine Runde. Beide nur fuer das eigene Team
 * (`authorizeServerRoomWrite`), immer frisch vom Server. Die Antwort ist schmal (`spieler-tisch-ansicht.ts`): keine Schwellen.
 */
type Body = {
  saveId?: string;
  teamId?: string;
  playerId?: string;
  aktion?: "lesen" | "bieten";
  /** Nur `bieten`: der Stand, den der Mensch gesehen hat. Doppelklick und zweiter Tab buchen so nichts doppelt. */
  marke?: string;
  laufzeit?: number | null;
  /** `null` = genau seine Forderung. */
  gehalt?: number | null;
  form?: ContractShape;
  wahl?: unknown;
  werbeklausel?: number | null;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const playerId = body.playerId?.trim() ?? "";
    const aktion = body.aktion === "bieten" ? "bieten" : "lesen";
    if (body.source === "prisma") return NextResponse.json({ success: false, error: "prisma_read_only" }, { status: 409 });
    if (!saveId || !teamId || !playerId) return NextResponse.json({ success: false, error: "saveId, teamId und playerId sind noetig." }, { status: 400 });

    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "contract_renewal",
      source: "sqlite",
      // Lesen prueft denselben Besitz wie Bieten: sonst saehe man die Forderungen eines fremden Spielers.
      dryRun: aktion === "lesen",
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId: await resolveAuthoritativeWriteOwnerId(),
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });

    const persistence = createPersistenceService();
    const gefunden = persistence.getSaveById(saveId);
    if (!gefunden) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    const save = zieheVertragsalterungNach({ save: gefunden, persistence }).save;

    const zahl = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);
    const form: ContractShape = body.form === "front_loaded" || body.form === "back_loaded" ? body.form : "balanced";
    const werbeklausel = body.werbeklausel === -1 || body.werbeklausel === 1 ? body.werbeklausel : 0;
    const wunsch: TischWunsch = { laufzeit: zahl(body.laufzeit), form, werbeklausel, wahl: leseVertragsPunkteWahl(body.wahl) ?? null };
    const lies = (stand = persistence.getSaveById(saveId) ?? save) => tischAnsicht({ save: stand, teamId, playerId, wunsch });

    if (aktion === "lesen") {
      const ansicht = lies(save);
      if (!ansicht.ok) return NextResponse.json({ success: false, error: ansicht.grund }, { status: 409 });
      return NextResponse.json({ success: true, ansicht: ansicht.daten });
    }

    // Ab hier schreibt es. Alles Folgende laeuft ohne `await`, also als ein Zug: zwei Klicks kommen nacheinander dran.
    const lage = spielerTischLage(save.gameState, teamId, playerId);
    if (body.marke !== standMarke(lage.stand)) {
      const ansicht = lies();
      return NextResponse.json({ success: false, error: "stand_veraltet", ansicht: ansicht.ok ? ansicht.daten : null }, { status: 409 });
    }
    const wahl = wunsch.wahl ?? null;
    const ergebnis = spielerTischBieten({
      save,
      teamId,
      playerId,
      persistence,
      merken: (gameState) => void speichereKleineAenderung(persistence, saveId, gameState),
      angebot: { laufzeit: Math.round(zahl(body.laufzeit) ?? 0), gehalt: zahl(body.gehalt), form, wahl, werbeklausel },
    });
    if (!ergebnis.ok) {
      const ansicht = lies();
      return NextResponse.json({ success: false, error: ergebnis.grund, sperren: ergebnis.sperren ?? [], ansicht: ansicht.ok ? ansicht.daten : null }, { status: 409 });
    }

    // Ein vorgelegtes Angebot fuehrt ein zugesagtes Vertragsgespraech (Versprechen M8), wie im bisherigen Fenster.
    let stand = persistence.getSaveById(saveId)!;
    const vermerkt = merkeVertragsGespraech(stand.gameState, teamId, playerId);
    if (vermerkt !== stand.gameState) {
      persistence.saveSingleplayerState(saveId, vermerkt, { status: stand.status });
      stand = persistence.getSaveById(saveId)!;
    }
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: ergebnis.unterschrieben ? "contract_renew" : "contract_talk",
      eventType: "save_updated",
      affectedViews: ["home", "team", "contracts"],
      dryRun: false,
      success: true,
    });

    // Nach der Unterschrift kommen die Zahlen aus dem VERTRAG, nicht aus der Vorschau.
    const eintrag = ergebnis.unterschrieben ? stand.gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId) : null;
    const vertrag = eintrag
      ? {
          gehalt: eintrag.negotiatedAnnualSalary ?? eintrag.salary,
          laufzeit: eintrag.contractLength,
          jahresplan: (eintrag.yearlySalarySchedule ?? []).map((z) => z.salary),
        }
      : null;
    const satz = antwortSatz({
      charakter: charakterVon(stand.gameState, playerId).typ,
      antwort: ergebnis.antwort,
      verlangt: vertrag?.gehalt ?? ergebnis.verlangt,
      neinGrund: ergebnis.stand.neinGrund,
      grund: gruendeAus(ergebnis.vorschau).ichForm,
      runde: ergebnis.stand.verlauf.length,
    });
    const ansicht = vertrag ? null : lies(stand);
    return NextResponse.json({
      success: true,
      antwort: ergebnis.antwort,
      satz,
      verlangt: ergebnis.verlangt,
      vertrag,
      ansicht: ansicht?.ok ? ansicht.daten : null,
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Speichern fehlgeschlagen." }, { status: 500 });
  }
}
