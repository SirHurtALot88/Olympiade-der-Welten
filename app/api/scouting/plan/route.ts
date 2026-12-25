export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import type { ScoutProfilSuche } from "@/lib/data/olyDataTypes";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { laufeScoutVorDraft, pruefeScoutAuftragEingabe, scoutAuftragStand, scoutVorDraftGelaufen, setzeScoutAuftragStand } from "@/lib/scouting/scout-auftraege";
import { baueScoutPlanAkten, baueScoutPlanAnsicht, SCOUT_PLAN_STANDARD, type ScoutPlanAnfrage } from "@/lib/scouting/scout-plan-ansicht";

type Body = {
  saveId?: string;
  teamId?: string;
  aktion?: "ansicht" | "akten" | "vor_draft";
  profile?: Array<{ id?: string; profil?: ScoutProfilSuche; anteil?: number; breite?: number; ziel?: "halb" | "ganz" }>;
  mappe?: boolean;
  bericht?: string | null;
  /** `aktion: "akten"`: nur die Berichte dieser Spieler. */
  akten?: string[];
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  activeOwnerId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

const zahl = (x: unknown, von: number, bis: number, sonst: number) => (typeof x === "number" && Number.isFinite(x) ? Math.max(von, Math.min(bis, x)) : sonst);

/**
 * Scout-Plan eines Teams (22.12.): Trefferzahlen, Vorschau, Mappe und Spielerbericht, alles schon als Spanne. `vor_draft` schickt die Scouts
 * einmalig vor dem ersten Draft los (8.000 Punkte). Beides nur für das eigene Team (`authorizeServerRoomWrite`), immer frisch vom Server.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const aktion = body.aktion === "vor_draft" || body.aktion === "akten" ? body.aktion : "ansicht";
    const profile = (Array.isArray(body.profile) ? body.profile : []).slice(0, 3).flatMap((p) => {
      const profil = p?.profil ?? {};
      if (pruefeScoutAuftragEingabe({ bereich: { art: "offen" }, filter: { profil } })) return [];
      return [{ id: p.id, profil, anteil: zahl(p.anteil, 1, 3, SCOUT_PLAN_STANDARD.anteil), breite: zahl(p.breite, 0, 1, SCOUT_PLAN_STANDARD.breite), ziel: p.ziel }];
    });
    if (!saveId || !teamId) {
      return NextResponse.json({ success: false, error: "saveId and teamId are required." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    if (!save.gameState.teams.some((team) => team.teamId === teamId)) return NextResponse.json({ success: false, error: "team_not_found" }, { status: 404 });
    if (!scoutKraftAktivFuer(save.gameState)) return NextResponse.json({ success: false, error: "regel_aus" }, { status: 409 });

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
      dryRun: aktion !== "vor_draft",
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) return NextResponse.json({ success: false, error: writeAuth.reason }, { status: writeAuth.status });

    const anfrage: ScoutPlanAnfrage = { profile, mappe: body.mappe === true, bericht: body.bericht ?? null };
    if (aktion === "akten") {
      const ids = (Array.isArray(body.akten) ? body.akten : []).filter((x): x is string => typeof x === "string");
      return NextResponse.json({ success: true, akten: baueScoutPlanAkten(save.gameState, teamId, ids, anfrage) });
    }
    if (aktion === "ansicht") {
      return NextResponse.json({ success: true, ansicht: baueScoutPlanAnsicht(save.gameState, teamId, anfrage) });
    }

    if (scoutVorDraftGelaufen(save.gameState, teamId)) return NextResponse.json({ success: false, error: "schon_gelaufen" }, { status: 409 });
    // Die Profile des Aufrufers gelten sofort: was auf der Seite steht, wird gescoutet (auch wenn das Speichern noch unterwegs ist).
    const stand = scoutAuftragStand(save.gameState, teamId);
    const bekannt = new Map(stand.auftraege.map((a) => [a.id, a] as const));
    const auftraege = profile.map((p, i) => ({
      ...(bekannt.get(p.id ?? "") ?? {
        id: `scout-auftrag:${teamId}:${stand.naechsteNr + i}`,
        saisonId: save.gameState.season.id,
        gestartetAm: new Date().toISOString(),
        gesichtet: [],
        abgelehnt: [],
        funde: [],
        knappDaneben: [],
        letzterLauf: null,
      }),
      quelle: "mensch" as const,
      bereich: { art: "offen" as const },
      staerken: [],
      filter: { auchAndereTeams: true, profil: p.profil },
      anteil: p.anteil,
      breite: p.breite,
      ziel: p.ziel === "halb" ? ("halb" as const) : ("ganz" as const),
    }));
    const vorbereitet = setzeScoutAuftragStand(save.gameState, teamId, { ...stand, auftraege, naechsteNr: stand.naechsteNr + profile.length });
    const next = laufeScoutVorDraft(vorbereitet, teamId);
    const gespeichert = persistence.saveSingleplayerState(saveId, next);
    notifyRoomGameplayWrite(writeAuth, { saveId, teamId, action: "scout_vor_draft", eventType: "save_updated", affectedViews: ["home"], dryRun: false, success: true });
    return NextResponse.json({
      success: true,
      saveVersion: gespeichert.gameState.saveVersion,
      scoutWissen: next.seasonState.scoutWissen,
      stand: scoutAuftragStand(next, teamId),
      ansicht: baueScoutPlanAnsicht(next, teamId, anfrage),
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "scout_plan_failed" }, { status: 500 });
  }
}
