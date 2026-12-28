export const dynamic = "force-dynamic";

import { budgetHebelAktivFuer } from "@/lib/resolve/budget-hebel";
import { frischeVerschobenesZielAuf } from "@/lib/board/team-season-objectives-service";
import { NextResponse } from "next/server";

import {
  beantrageAlleAufEineKarte,
  setzeUmschichtung,
  type VorstandAktionErgebnis,
} from "@/lib/finance/vorstand-budget-aktionen";
import {
  nimmGegenangebotAn,
  stelleGespraechAntrag,
  ziehGegenangebotZurueck,
  type GespraechAntrag,
} from "@/lib/finance/vorstand-gespraech";
import { unterschreibeBudgetVereinbarung, type BudgetWahl } from "@/lib/finance/vorstand-budget-gespraech";
import { unterschreibeTisch, verhandlungstischGilt, type TischWahl } from "@/lib/finance/verhandlungstisch";
import { lasseSaisonGespraech, unterschreibeSaisonTisch, type SaisonWahl } from "@/lib/finance/verhandlungstisch-saison";
import { setzePraemienPlan } from "@/lib/finance/vorstand-praemien";
import { beantworteSommerUrteil } from "@/lib/finance/sommer-urteil";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

type VorstandBody = {
  saveId?: string;
  seasonId?: string;
  teamId?: string;
  /**
   * "umschichten" | "vorstand_fordert_annehmen" | "gespraech_antrag" | "gespraech_annehmen" | "gespraech_zurueckziehen" | "praemien_setzen" | "budget_unterschreiben" (Budget-Gespraech vor dem Draft / Fenster) | "tisch_unterschreiben" (Verhandlungstisch) | "tisch_saison_unterschreiben" (Tisch in der Saison) | "gespraech_lassen" (ohne Änderung akzeptieren).
   * „ruecklage_anzapfen" und „alles_auf_eine_karte" gibt es fuer den Menschen nur noch im Vorstandsgespraech (Office 21.11).
   */
  aktion?: string;
  /** Vorstandsgespraech: Bitte, Betrag, Ziel und Zusagen (siehe `GespraechAntrag`). */
  antrag?: GespraechAntrag;
  /** Budget-Gespraech (23.11.): die gewaehlte Vereinbarung (Ambition, Ruecklage, Aufteilung, Zusagen). */
  wahl?: Partial<BudgetWahl>;
  /** Verhandlungstisch (24.12.): je Punkt die Stufe; der Server rechnet selbst nach, Ausgegrautes zaehlt nicht. */
  punkte?: Record<string, unknown>;
  /** Praemien: Stufen 0 bis 2. */
  siegStufe?: number;
  treueStufe?: number;
  /** Sommergeld: Antwort auf das Urteil in Woche 4 (`lib/finance/sommer-urteil.ts`). */
  antwort?: string;
  /** Betrag in C (Umschichten: + Transfer -> Gehalt; Anzapfen: Gesamtbetrag). */
  betrag?: number;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  activeOwnerId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

/**
 * Finanzseite: Umschichten, Ruecklage anzapfen, „Alles auf eine Karte“ (Finanzkonzept V2, Zwei Budgets des Vorstands).
 * Schreibweg wie die Kredit-Routen: Identitaet aus der Sitzung bzw. dem Raum (`authorizeServerRoomWrite`), nur das
 * eigene Team des Aufrufers, frisch vom Server gelesen. Die Regeln selbst liegen in `lib/finance/vorstand-budget-aktionen.ts`
 * und werden hier nicht noch einmal geprueft.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as VorstandBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const seasonId = body.seasonId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const aktion = body.aktion?.trim() ?? "";

    if (source === "prisma") {
      return NextResponse.json({ ok: false, reason: "prisma_read_only", meldung: "Nur lesbar." }, { status: 409 });
    }
    if (!saveId || !teamId || !aktion) {
      return NextResponse.json({ ok: false, reason: "missing_fields", meldung: "Angaben fehlen." }, { status: 400 });
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ ok: false, reason: "save_not_found", meldung: "Spielstand nicht gefunden." }, { status: 404 });
    if (seasonId && seasonId !== save.gameState.season.id) {
      return NextResponse.json({ ok: false, reason: "stale_season", meldung: "Die Saison hat gewechselt." }, { status: 409 });
    }

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "vorstand_budget_update",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ ok: false, reason: writeAuth.reason, meldung: "Dieses Team gehoert dir nicht." }, { status: writeAuth.status });
    }

    let ergebnis: VorstandAktionErgebnis;
    if (aktion === "umschichten") {
      ergebnis = setzeUmschichtung(save.gameState, teamId, typeof body.betrag === "number" ? body.betrag : NaN);
    } else if (aktion === "ruecklage_anzapfen" || aktion === "alles_auf_eine_karte") {
      return NextResponse.json(
        { ok: false, reason: "nur_im_gespraech", meldung: "Das geht nur noch im Gespräch mit dem Vorstand (Office, Reiter Gespräch)." },
        { status: 400 },
      );
    } else if (aktion === "gespraech_antrag" || aktion === "gespraech_annehmen" || aktion === "gespraech_zurueckziehen") {
      const g =
        aktion === "gespraech_antrag"
          ? body.antrag && typeof body.antrag.bitte === "string"
            ? stelleGespraechAntrag(save.gameState, teamId, { ...body.antrag, zusagen: Array.isArray(body.antrag.zusagen) ? body.antrag.zusagen : [] })
            : null
          : aktion === "gespraech_annehmen"
            ? nimmGegenangebotAn(save.gameState, teamId)
            : ziehGegenangebotZurueck(save.gameState, teamId);
      if (!g) return NextResponse.json({ ok: false, reason: "missing_fields", meldung: "Angaben fehlen." }, { status: 400 });
      if (!g.ok) return NextResponse.json({ ok: false, reason: g.reason, meldung: g.meldung }, { status: 400 });
      ergebnis = { ok: true, reason: g.ausgang, meldung: g.meldung, gameState: g.gameState, stand: null };
    } else if (aktion === "sommer_antwort") {
      const u = beantworteSommerUrteil(save.gameState, teamId, typeof body.antwort === "string" ? body.antwort : "");
      ergebnis = { ok: u.ok, reason: u.reason, meldung: u.meldung, gameState: u.gameState, stand: null };
    } else if (aktion === "tisch_saison_unterschreiben" || aktion === "gespraech_lassen") {
      const punkte: SaisonWahl = {};
      for (const [id, stufe] of Object.entries(body.punkte ?? {})) if (typeof stufe === "number") punkte[id] = stufe;
      const u = aktion === "gespraech_lassen" ? lasseSaisonGespraech(save.gameState, teamId) : unterschreibeSaisonTisch(save.gameState, teamId, punkte);
      ergebnis = { ok: u.ok, reason: u.reason, meldung: u.meldung, gameState: u.gameState, stand: null };
    } else if (aktion === "tisch_unterschreiben") {
      const punkte: TischWahl = {};
      for (const [id, stufe] of Object.entries(body.punkte ?? {})) if (typeof stufe === "number") punkte[id as keyof TischWahl] = stufe;
      const u = unterschreibeTisch(save.gameState, teamId, punkte, activeOwnerId ?? null);
      ergebnis = { ok: u.ok, reason: u.reason, meldung: u.meldung, gameState: u.gameState, stand: null };
    } else if (aktion === "budget_unterschreiben" && verhandlungstischGilt(save.gameState)) {
      // Am Tisch geht die alte Aktion nur ohne eigene Wahl: sein Vorschlag = leerer Tisch.
      if (Object.keys(body.wahl ?? {}).length > 0) {
        return NextResponse.json({ ok: false, reason: "am_tisch_unterschreiben", meldung: "In diesem Spiel wird am Verhandlungstisch unterschrieben." }, { status: 400 });
      }
      const u = unterschreibeTisch(save.gameState, teamId, {}, activeOwnerId ?? null);
      ergebnis = { ok: u.ok, reason: u.reason, meldung: u.meldung, gameState: u.gameState, stand: null };
    } else if (aktion === "budget_unterschreiben") {
      const w = body.wahl ?? {};
      const wahl: BudgetWahl = {
        ambition: w.ambition === "tief" || w.ambition === "hoch" || w.ambition === "alles" ? w.ambition : "ziel",
        ruecklage: w.ruecklage === "vorsichtig" || w.ruecklage === "mutig" ? w.ruecklage : "normal",
        umschichtung: typeof w.umschichtung === "number" && Number.isFinite(w.umschichtung) ? w.umschichtung : 0,
        zusagen: Array.isArray(w.zusagen) ? w.zusagen.filter((a): a is "deckel" | "vertrauen" => a === "deckel" || a === "vertrauen") : [],
      };
      // BUDGET-HEBEL (13.12.): die vier Hebel nur lesen, wenn der Stempel im Spielstand sie gelten laesst (sonst bleibt es bei den drei Karten).
      if (budgetHebelAktivFuer(save.gameState)) {
        wahl.ruecklage = w.ruecklage === "eisern" || w.ruecklage === "vorsichtig" || w.ruecklage === "locker" || w.ruecklage === "mutig" ? w.ruecklage : "normal";
        if (w.ambitionSchritt === -2 || w.ambitionSchritt === -1 || w.ambitionSchritt === 0 || w.ambitionSchritt === 1 || w.ambitionSchritt === 2) wahl.ambitionSchritt = w.ambitionSchritt;
        if (w.gehaltsrahmen === "stars" || w.gehaltsrahmen === "grosszuegig" || w.gehaltsrahmen === "vorschlag" || w.gehaltsrahmen === "diszipliniert" || w.gehaltsrahmen === "sparkurs") wahl.gehaltsrahmen = w.gehaltsrahmen;
        if (w.investition === 0.05 || w.investition === 0.1 || w.investition === 0.15) wahl.investition = w.investition;
      }
      const u = unterschreibeBudgetVereinbarung(save.gameState, teamId, wahl, activeOwnerId ?? null);
      ergebnis = { ok: u.ok, reason: u.reason, meldung: u.meldung, gameState: u.gameState, stand: null };
    } else if (aktion === "praemien_setzen") {
      const p = setzePraemienPlan(save.gameState, teamId, {
        siegStufe: typeof body.siegStufe === "number" ? body.siegStufe : NaN,
        treueStufe: typeof body.treueStufe === "number" ? body.treueStufe : NaN,
      });
      ergebnis = { ok: p.ok, reason: p.reason, meldung: p.meldung, gameState: p.gameState, stand: null };
    } else if (aktion === "vorstand_fordert_annehmen") {
      const r = beantrageAlleAufEineKarte(save.gameState, teamId, "vorstand");
      // Die Karte ersetzt das Saisonziel: der gespeicherte Stand zieht sofort nach.
      ergebnis = r.ok ? { ...r, gameState: frischeVerschobenesZielAuf(save.gameState, r.gameState, teamId) } : r;
    } else {
      return NextResponse.json({ ok: false, reason: "unknown_action", meldung: "Unbekannte Aktion." }, { status: 400 });
    }

    // Ein abgelehnter Antrag haelt den Vermerk fuer die Anzeige fest; jede andere Ablehnung aendert nichts.
    if (!ergebnis.ok && ergebnis.reason !== "vorstand_lehnt_ab") {
      return NextResponse.json({ ok: false, reason: ergebnis.reason, meldung: ergebnis.meldung }, { status: 400 });
    }
    persistence.saveSingleplayerState(saveId, ergebnis.gameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "vorstand_budget_update",
      eventType: "save_updated",
      affectedViews: ["home", "finances", "market", "facilities"],
      dryRun: false,
      success: ergebnis.ok,
    });
    return NextResponse.json({ ok: ergebnis.ok, reason: ergebnis.reason, meldung: ergebnis.meldung });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      { ok: false, reason: error instanceof Error ? error.message : "vorstand_update_failed", meldung: "Das hat nicht geklappt." },
      { status: 500 },
    );
  }
}
