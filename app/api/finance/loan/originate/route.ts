export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { ganzeMillionen } from "@/lib/finance/kredit-konditionen-rein";
import { pruefeKreditAufnahme } from "@/lib/finance/kredit-pruefung";
import { saisonKreditVorschlag } from "@/lib/finance/saison-kredit";
import { originateLoan } from "@/lib/finance/loan-service";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

type LoanOriginateBody = {
  saveId?: string;
  seasonId?: string;
  teamId?: string;
  principal?: number;
  termSeasons?: number;
  /**
   * Non-null selects a team offer (Phase 3 — see
   * docs/design/kredit-system.md "Phase 3 — Team-zu-Team-Kredite").
   * `null`/omitted means the bank.
   */
  lenderTeamId?: string | null;
  adminOverride?: boolean;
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
 * Kreditaufnahme (Bank), Phase 1 — siehe docs/design/kredit-system.md.
 * Preseason-only (dieselbe Gate-Logik wie `sponsor_choice`,
 * `evaluateGamePhaseAction`), fog-of-war-safe (nur das eigene Team des
 * Aufrufers via `authorizeServerRoomWrite`), Kern-Validierung/Kapazität
 * bleibt in `originateLoan` (lib/finance/loan-service.ts) — diese Route
 * validiert nur die Transport-Ebene und persistiert das Ergebnis.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as LoanOriginateBody;
    const source = body.source === "prisma" ? "prisma" : "sqlite";
    const saveId = body.saveId?.trim() ?? "";
    const seasonId = body.seasonId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const principal = typeof body.principal === "number" ? body.principal : NaN;
    const termSeasons = typeof body.termSeasons === "number" ? body.termSeasons : NaN;
    const lenderTeamId = typeof body.lenderTeamId === "string" ? body.lenderTeamId.trim() : "";
    // Admin-Override nur in Singleplayer-Spielständen (kein Raum) — ein
    // Room-Save behält die echten Regeln, siehe docs/design/kredit-system.md.
    const adminOverride = body.adminOverride === true && !body.roomCode;

    if (source === "prisma") {
      return NextResponse.json(
        { ok: false, reason: "prisma_read_only", loan: null, capacity: 0, terms: null },
        { status: 409 },
      );
    }
    if (!saveId || !teamId) {
      return NextResponse.json(
        { ok: false, reason: "missing_fields", loan: null, capacity: 0, terms: null },
        { status: 400 },
      );
    }
    if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(termSeasons)) {
      return NextResponse.json(
        { ok: false, reason: "invalid_principal", loan: null, capacity: 0, terms: null },
        { status: 400 },
      );
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) {
      return NextResponse.json(
        { ok: false, reason: "save_not_found", loan: null, capacity: 0, terms: null },
        { status: 404 },
      );
    }

    if (seasonId && seasonId !== save.gameState.season.id) {
      return NextResponse.json(
        { ok: false, reason: "stale_season", loan: null, capacity: 0, terms: null },
        { status: 409 },
      );
    }

    // Preseason-only Gate — dieselbe Policy wie `sponsor_choice` (siehe
    // lib/foundation/game-phase-action-policy.ts), aber mit dem im Auftrag
    // fest verlangten Reason-String, damit der Client eine stabile,
    // sprachneutrale Fehlerkonstante bekommt.
    const phaseGate = evaluateGamePhaseAction(save.gameState, "credit_take");
    if (!adminOverride && !phaseGate.allowed) {
      return NextResponse.json(
        { ok: false, reason: "not_preseason", loan: null, capacity: 0, terms: null },
        { status: 409 },
      );
    }

    // Stufe 0.3 (Befund B2): Identitaet AUSSERHALB eines Raums kommt serverseitig aus der Sitzung,
    // nie aus `body.activeOwnerId` — siehe Kommentar an `resolveAuthoritativeWriteOwnerId`.
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "credit_borrow",
      source,
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json(
        { ok: false, reason: writeAuth.reason, loan: null, capacity: 0, terms: null },
        { status: writeAuth.status },
      );
    }

    // Kern-Validierung (Betrag, Laufzeit, Kapazität, Verleiher-Eligibilität)
    // lebt im Service — hier nie den Client-Betrag/Laufzeit/Verleiher blind
    // vertrauen, `originateLoan` clamped/prüft erneut serverseitig und
    // liefert den maßgeblichen `reason`. `lenderTeamId` non-empty selects a
    // team offer (Phase 3); leer/omitted bleibt die Bank (unverändertes
    // Verhalten).
    const eingabe = {
      borrowerTeamId: teamId,
      principal,
      termSeasons,
      ...(lenderTeamId ? { lenderType: "team" as const, lenderTeamId } : {}),
    };

    // SAISON_KREDIT (22.12., Stempel `saisonKredit`): ein Bankkredit bis zum vorgeschlagenen Betrag deckt die Zahlungsfaehigkeit bis Saisonende und wird von
    // Rahmen, 20 % Schuldendienst und Sparauflage nicht gesperrt. Dieselbe Rechnung wie die Seite.
    const vorschlag = lenderTeamId ? null : saisonKreditVorschlag(save.gameState, teamId);
    const saison = vorschlag != null && ganzeMillionen(principal) <= vorschlag.betrag;

    // SPERREN DES VORSTANDS (22.11., lib/finance/kredit-pruefung.ts): Obergrenze Schuldendienst 20 % der Planeinnahmen und keine freiwilligen
    // Kredite in der Sparauflage. Dieselbe Funktion sperrt auf der Seite den Knopf; hier lehnt der Server ab, was die Seite nicht anbietet.
    if (!adminOverride && !saison) {
      const vorschau = originateLoan(save.gameState, eingabe);
      if (vorschau.ok && vorschau.loan) {
        const pruefung = pruefeKreditAufnahme(save.gameState, teamId, vorschau.loan.installmentPerSeason);
        if (!pruefung.ok) {
          return NextResponse.json(
            { ok: false, reason: pruefung.reason, loan: null, capacity: vorschau.capacity, terms: vorschau.terms },
            { status: 409 },
          );
        }
      }
    }

    const result = originateLoan(save.gameState, eingabe, { execute: true, allowSeason1: adminOverride, saison });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, reason: result.reason, loan: null, capacity: result.capacity, terms: result.terms },
        { status: 400 },
      );
    }

    persistence.saveSingleplayerState(saveId, result.gameState);
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "credit_borrow",
      eventType: "save_updated",
      affectedViews: ["home", "credits"],
      dryRun: false,
      success: true,
    });

    return NextResponse.json({
      ok: true,
      reason: null,
      loan: result.loan,
      capacity: result.capacity,
      terms: result.terms,
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      {
        ok: false,
        reason: error instanceof Error ? error.message : "loan_originate_failed",
        loan: null,
        capacity: 0,
        terms: null,
      },
      { status: 500 },
    );
  }
}
