export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { applyAiLegacyLineupBatchLocally, ergaenzeDelegierteFormkarten } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { pflichtKartenOffen } from "@/lib/ai/pflichtkarten";
import { mittelRundeOffen } from "@/lib/ai/ki-mittelrunde";
import { schliesseAnsage } from "@/lib/ansage/ansage";
import { ensureMatchdayResolveSnapshot } from "@/lib/foundation/matchday-resolve-snapshot";
import { kickoffArenaVorlauf } from "@/lib/battle/arena-vorlauf-service";
import { describeLineupCommitment } from "@/lib/lineups/matchday-lineup-lock";
import {
  getLocalLegacyLineupDraft,
  saveLocalLegacyLineupDraft,
} from "@/lib/lineups/legacy-lineup-local-service";
import type { GameState, LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { LegacyLineupService } from "@/lib/lineups/legacy-lineup-service";
import type { LegacyLineupEntryInput, LegacyLineupKeyParams } from "@/lib/lineups/legacy-lineup-types";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { mapSaveResolutionErrorToResponse } from "@/lib/persistence/save-resolution-response";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { findePlayoffRunde } from "@/lib/season/playoff-spielstand";
import { allesOderNichtsLaeuft, gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import { spieltagBuendeln } from "@/lib/persistence/spieltag-buendeln";
import { gleicheVorstandsVertrauenAb, vertrauenErstAmEnde } from "@/lib/board/vertrauen-abgleich";
import { nachDerAntwort } from "@/lib/lineups/nach-der-antwort";

function parseKeyParams(request: Request): LegacyLineupKeyParams | null {
  const { searchParams } = new URL(request.url);
  const saveId = searchParams.get("saveId")?.trim() ?? "";
  const seasonId = searchParams.get("seasonId")?.trim() ?? "";
  const matchdayId = searchParams.get("matchdayId")?.trim() ?? "";
  const teamId = searchParams.get("teamId")?.trim() ?? "";

  if (!saveId || !seasonId || !matchdayId || !teamId) {
    return null;
  }

  return { saveId, seasonId, matchdayId, teamId };
}

function parseSource(request: Request) {
  return new URL(request.url).searchParams.get("source")?.trim() === "prisma" ? "prisma" : "sqlite";
}

function parseRoomWriteContext(request: Request) {
  const { searchParams } = new URL(request.url);
  return {
    roomCode: searchParams.get("roomCode"),
    participantId: searchParams.get("participantId"),
    seatToken: searchParams.get("seatToken"),
    userId: searchParams.get("userId"),
    activeManagerTeamId: searchParams.get("activeManagerTeamId"),
    // Stufe 0.3 (Befund B2): NICHT mehr aus der Query gelesen — die Identitaet kommt serverseitig
    // ueber `resolveAuthoritativeWriteOwnerId()` (siehe PUT unten). Das Feld hier bleibt entfernt,
    // damit niemand versehentlich wieder darauf zurueckfaellt.
    controlMode: searchParams.get("controlMode") as "human" | "ai" | "passive" | "manual" | null,
  };
}

/**
 * Sobald der Spieler seine Aufstellung abgibt, geben die KI-Teams ihre auch ab.
 * Das muss VOR der Arena passieren: Die Buehne ist nicht mehr nur Vorschau, sie
 * zeigt genau das, was am Ende jeder Disziplin gebucht wird — und dafuer muessen
 * die Gegner-Aufstellungen feststehen. Frueher entstanden sie erst beim Abschluss,
 * die Vorschau eines frischen Spieltags rechnete also gegen ein halb leeres Feld.
 * Ein Fehlschlag darf das Speichern der eigenen Aufstellung nicht kippen — die
 * fehlenden KI-Aufstellungen holt der Ergebnis-Commit dann wie bisher nach.
 */
function stelleKiAufstellungen(params: LegacyLineupKeyParams, standVorAbgabe: GameState) {
  try {
    // `overwriteExisting: false` laesst bereits vorhandene Aufstellungen unangetastet; der Aufruf ist damit idempotent und bei
    // vollstaendigem Feld praktisch kostenlos. Waehrend die KI zur Saisonmitte noch handelt, keine KI-Aufstellungen aus halbem Kader
    // (der Fensterlauf holt sie nach).
    if (!mittelRundeOffen(standVorAbgabe)) applyAiLegacyLineupBatchLocally({
      saveId: params.saveId,
      seasonId: params.seasonId,
      matchdayId: params.matchdayId,
      dryRun: false,
      // `true` wie frueher der zweite Client-Batch nach dem Speichern (entfaellt seit 21.11.):
      // auch KI-Teams mit Vorschau-Status "warning" bekommen ihre Aufstellung sofort.
      includeWarningTeams: true,
      overwriteExisting: false,
    });
  } catch {
    // bewusst geschluckt, siehe oben
  }
}

/** Läuft nach der Antwort (`nachDerAntwort`): liest den dann gespeicherten Stand, mit allem, was inzwischen dazukam. */
function rechneVoraus(params: LegacyLineupKeyParams) {
  // Wird gerade alles-oder-nichts weitergerechnet (Saisonwechsel), braeche ein Schreiben dazwischen diesen Lauf ab.
  if (allesOderNichtsLaeuft(params.saveId)) return;

  const scope = { saveId: params.saveId, seasonId: params.seasonId, matchdayId: params.matchdayId };
  const rechne = () => {
    // Steht das Feld, wird der Spieltag hier EINMAL gerechnet und abgelegt. Ab da
    // lesen die Arena-Buehne und beide Disziplin-Buchungen aus demselben Ergebnis,
    // statt jeweils neu zu rechnen — nur so zeigt die Buehne exakt das, was gebucht
    // wird. Ein Fehlschlag kippt nichts, es wird nur spaeter live gerechnet.
    try {
      ensureMatchdayResolveSnapshot(scope);
    } catch {
      // bewusst geschluckt, siehe oben
    }

    // ARENA-VORLAUF (PR 3, K1 — Plan Abschnitt 2.3): genau der Moment, in dem die "eine Rechnung"
    // oben steht, ist auch der richtige Moment, den Arena-Vorlauf anzustossen (detached, kein
    // Chromium in diesem Request). Battle Mode ohne arena-aufgeloeste Disziplin an D1/D2 liefert
    // `applicable: false` und tut nichts — unveraendertes Verhalten dort.
    try {
      kickoffArenaVorlauf(scope);
    } catch {
      // bewusst geschluckt, siehe oben
    }
  };
  try {
    // Die Vorausrechnung aendert keine Vorstandsziele: das Vertrauen ist mit der Abgabe schon nachgezogen.
    vertrauenErstAmEnde(() => (spieltagBuendeln() ? gesammeltSpeichern(params.saveId, rechne) : rechne()));
  } catch (error) {
    console.warn("[lineups] Vorausrechnung nach der Abgabe nicht gespeichert, die Arena holt sie nach", params.saveId, error);
  }
}

function schliesseAnsageNachAbgabe(params: LegacyLineupKeyParams) {
  try {
    const persistence = createPersistenceService();
    const stand = persistence.getSaveById(params.saveId)?.gameState;
    if (!stand) return;
    const geschlossen = schliesseAnsage(stand, params.teamId, params.matchdayId);
    if (geschlossen !== stand) persistence.saveSingleplayerState(params.saveId, geschlossen);
  } catch {
    // Kippt das Speichern nicht: die Arena schließt die Ansage beim Öffnen wie bisher selbst.
  }
}

export async function GET(request: Request) {
  const params = parseKeyParams(request);
  if (!params) {
    return NextResponse.json({ error: "saveId, seasonId, matchdayId and teamId are required." }, { status: 400 });
  }

  if (parseSource(request) !== "prisma") {
    try {
      const draft = getLocalLegacyLineupDraft(params);
      return NextResponse.json({ draft, source: "sqlite", readOnly: false });
    } catch (error) {
      const mapped = mapSaveResolutionErrorToResponse(error);
      if (mapped) return mapped;
      const koopKonflikt = koopSchreibkonfliktAntwort(error);
      if (koopKonflikt) return koopKonflikt;
      throw error;
    }
  }

  const service = new LegacyLineupService();
  const draft = await service.getLegacyLineupDraft(params);
  return NextResponse.json({ draft, source: "prisma", readOnly: true });
}

export async function PUT(request: Request) {
  const params = parseKeyParams(request);
  if (!params) {
    return NextResponse.json({ error: "saveId, seasonId, matchdayId and teamId are required." }, { status: 400 });
  }

  const body = (await request.json()) as {
    entries?: LegacyLineupEntryInput[];
    modifiers?: LineupDraftModifiers;
    /**
     * Bestaetigung des Managers, dass die Abgabe festgenagelt werden darf. Ohne sie speichert
     * die Route NICHT — sie meldet zurueck, was eingesetzt wird, damit die Oberflaeche danach
     * fragen kann. Siehe `lib/lineups/matchday-lineup-lock.ts` fuer den Missbrauch dahinter.
     */
    confirmLock?: boolean;
    /** Die Oberfläche fragt nur nach, was sie bestätigen lassen soll: Antwort 200 statt 409 (Spieltest 22.12.). */
    nurNachfragen?: boolean;
    /** Die Oberfläche geht nach dem Speichern sofort in die Arena: die Ansage wird gleich mit geschlossen. */
    arenaDirekt?: boolean;
  };
  if (!Array.isArray(body.entries)) {
    return NextResponse.json({ error: "entries array is required." }, { status: 400 });
  }

  if (parseSource(request) !== "prisma") {
    const save = createPersistenceService().getSaveById(params.saveId);
    if (!save) {
      return NextResponse.json({ error: "save_not_found", warnings: [], blockingReasons: ["save_not_found"] }, { status: 404 });
    }
    const phaseGate = evaluateGamePhaseAction(save.gameState, "set_lineup");
    if (!phaseGate.allowed) {
      return NextResponse.json(
        {
          error: phaseGate.reason,
          warnings: phaseGate.warnings,
          blockingReasons: phaseGate.reason ? [phaseGate.reason] : [],
        },
        { status: 409 },
      );
    }

    // Stufe 0.3 (Befund B2): Identitaet AUSSERHALB eines Raums kommt serverseitig aus der Sitzung,
    // nie aus der Query — siehe Kommentar an `resolveAuthoritativeWriteOwnerId`.
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      ...parseRoomWriteContext(request),
      saveId: params.saveId,
      teamId: params.teamId,
      action: "lineup_save",
      source: "sqlite",
      dryRun: false,
      activeOwnerId,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ error: writeAuth.reason, warnings: writeAuth.warnings }, { status: writeAuth.status });
    }

    /**
     * Der Riegel gegen das Nachbessern zwischen zwei Arena-Blicken: die Abgabe wird beim
     * Speichern festgenagelt. Weil das unwiderruflich ist, speichert die Route erst nach
     * ausdruecklicher Bestaetigung — vorher meldet sie nur zurueck, WAS eingesetzt wird.
     *
     * Die Oberflaeche fragt mit `nurNachfragen` und bekommt 200 mit `confirmationRequired`: der
     * 409 stand bei jeder Abgabe als „Speicher-Konflikt“ im Protokoll. Wer ohne Bestaetigung und
     * ohne `nurNachfragen` schreibt, bekommt weiter 409. `commitment` sagt
     * der Oberflaeche, wie sie zu fragen hat: ohne Formkarte UND ohne Kapitaen ist die Abgabe
     * fast nie Absicht und braucht eine deutlichere Rueckfrage.
     */
    const commitment = describeLineupCommitment(body.entries, body.modifiers);
    // Fehlende Pflichtkarten (30.12.): die Oberfläche warnt damit vor dem Abgeben. Ein Fehler hier hält die Abgabe nicht auf.
    let pflicht = { fehlen: 0, punkte: 0 };
    if (!body.confirmLock) {
      try {
        pflicht = pflichtKartenOffen({ gameState: save.gameState, params, entries: body.entries, modifiers: body.modifiers });
      } catch (error) {
        console.warn("[lineups] Pflichtkarten nicht geprüft", params.teamId, error);
      }
    }
    if (!body.confirmLock && body.nurNachfragen) {
      return NextResponse.json({ confirmationRequired: true, commitment, pflicht, warnings: [], blockingReasons: [] });
    }
    if (!body.confirmLock) {
      return NextResponse.json(
        {
          error: "lineup_lock_confirmation_required",
          commitment,
          pflicht,
          warnings: [],
          blockingReasons: [],
        },
        { status: 409 },
      );
    }

    const playoff = findePlayoffRunde(save.gameState, params.matchdayId) != null;
    let rechnetVoraus = false;
    const abgeben = () => {
      // Delegierte „Taktik und Formkarten“: fehlende Karten VOR dem Sperren nachlegen. Ein Fehlschlag kippt das Speichern nicht.
      let modifiers = body.modifiers;
      try {
        modifiers = ergaenzeDelegierteFormkarten({ gameState: save.gameState, params, entries: body.entries!, modifiers }) ?? undefined;
      } catch (error) {
        console.warn("[lineups] delegierte Formkarten nicht nachgelegt", params.teamId, error);
      }
      const gespeichert = saveLocalLegacyLineupDraft(params, body.entries!, modifiers, undefined, { lockMatchday: true });
      // Auf-/Abstiegs-Playoff: kein Liga-Spieltag, also weder KI-Aufstellungen für alle noch Vorausrechnung.
      if (gespeichert.ok && !playoff) {
        stelleKiAufstellungen(params, save.gameState);
        // Sonst schrieb `POST /api/ansage` beim Öffnen der Arena den Stand ein zweites Mal, und der Browser holte alles neu.
        if (body.arenaDirekt === true) schliesseAnsageNachAbgabe(params);
        rechnetVoraus = true;
      }
      return gespeichert;
    };
    // Ab hier bis zur Antwort läuft alles ohne `await`: kein anderer Schreibweg dieses Prozesses kommt dazwischen.
    const versionVorher = createPersistenceService().getSaveVersionMetadata(params.saveId)?.saveVersion ?? null;
    // Aufstellung, KI-Aufstellungen und Ansage rechnen das Vorstandsvertrauen EINMAL nach (am Ende) statt je Zwischenschritt.
    const abgebenGesammelt = () => {
      const gespeichert = vertrauenErstAmEnde(abgeben);
      const persistence = createPersistenceService();
      const stand = gespeichert.ok ? persistence.getSaveById(params.saveId)?.gameState : null;
      const nachgezogen = stand ? gleicheVorstandsVertrauenAb(stand) : stand;
      if (nachgezogen && nachgezogen !== stand) vertrauenErstAmEnde(() => persistence.saveSingleplayerState(params.saveId, nachgezogen));
      return gespeichert;
    };
    let result;
    try {
      // Aufstellung und KI-Aufstellungen in EINEM Schreibvorgang (Tempo 24.12., `OLY_SPIELTAG_BUENDELN=aus`).
      result = spieltagBuendeln() ? gesammeltSpeichern(params.saveId, abgebenGesammelt) : abgeben();
    } catch (error) {
      const mapped = mapSaveResolutionErrorToResponse(error);
      if (mapped) return mapped;
      const koopKonflikt = koopSchreibkonfliktAntwort(error);
      if (koopKonflikt) return koopKonflikt;
      throw error;
    }
    if (!result.ok) {
      return NextResponse.json(
        {
          errors: result.errors,
          warnings: result.warnings,
        },
        { status: 422 },
      );
    }
    if (playoff) {
      notifyRoomGameplayWrite(writeAuth, {
        saveId: params.saveId,
        teamId: params.teamId,
        action: "lineup_save",
        eventType: "lineup_updated",
        affectedViews: ["home", "lineup"],
        dryRun: false,
        success: true,
      });
      const meta = createPersistenceService().getSaveVersionMetadata(params.saveId);
      return NextResponse.json({
        draft: result.draft,
        saveVersion: meta?.saveVersion ?? null,
        contentSignature: meta?.contentSignature ?? null,
        warnings: [...phaseGate.warnings, ...writeAuth.warnings, ...result.warnings],
        source: "sqlite",
        readOnly: false,
      });
    }

    notifyRoomGameplayWrite(writeAuth, {
      saveId: params.saveId,
      teamId: params.teamId,
      action: "lineup_save",
      eventType: "lineup_updated",
      affectedViews: ["home", "lineup", "matchday", "arena"],
      dryRun: false,
      success: true,
    });

    const versionMeta = createPersistenceService().getSaveVersionMetadata(params.saveId);

    // Erst jetzt, die Aufstellung ist gespeichert: Spieltag vorausrechnen und Arena vorbereiten.
    if (rechnetVoraus) nachDerAntwort(() => rechneVoraus(params));

    return NextResponse.json({
      draft: result.draft,
      saveVersion: versionMeta?.saveVersion ?? null,
      contentSignature: versionMeta?.contentSignature ?? null,
      // Wertungen und Spielerverzeichnis lesen keine Aufstellungen: der Browser behält sie (`lib/foundation/nachlade-version.ts`).
      versionVorher: process.env.OLY_NACHLADEN_BEREICHE === "aus" ? null : versionVorher,
      warnings: [...phaseGate.warnings, ...writeAuth.warnings, ...result.warnings],
      source: "sqlite",
      readOnly: false,
    });
  }

  return NextResponse.json(
    {
      error: "Prisma/Supabase mode is read-only in this build.",
    },
    { status: 409 },
  );
}
