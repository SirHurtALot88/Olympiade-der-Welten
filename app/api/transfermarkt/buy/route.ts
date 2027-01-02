export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { executeLocalTransfermarktBuy, kaufAntwortDesSpielers, previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import type { TransfermarktBuyExecuteResult, TransfermarktBuyPreview } from "@/lib/market/transfermarkt-buy-service";
import type { ContractShape, GameState } from "@/lib/data/olyDataTypes";
import { leseVertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { vereinslosSofortLage } from "@/lib/market/vereinslos-sofort-kauf";
import { zusageFensterLage } from "@/lib/market/kauf-zusage";
import { foundationBrowserGameState } from "@/lib/persistence/foundation-browser-state-cache";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { standDeltaAktiv } from "@/lib/persistence/stand-delta/manifest";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite, resolveSaveCreatedByOwnerId } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId, resolveSessionOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { ligaDraftDieserSaison, ligaDraftSperrtMarktkauf, werIstDran } from "@/lib/draft/liga-draft-modell";
import { bucheMenschPick, draftVerhandlungsLage, LigaDraftFehler } from "@/lib/draft/liga-draft-dienst";
import { starteDraftVorrechnung } from "@/lib/draft/draft-vorrechnen";
import { draftKaufSchluessel } from "@/lib/draft/draft-vorrechnen-speicher";

/** Ist dieses Team ein Mensch, der im Liga-Draft gerade am Zug ist (ohne Auto-Pick)? */
function menschAmZug(gameState: GameState, teamId: string): boolean {
  const draft = ligaDraftDieserSaison(gameState);
  if (!draft) return false;
  const team = draft.teams[teamId];
  if (!team || team.art !== "mensch" || team.autoPick) return false;
  return werIstDran(draft)?.teamId === teamId;
}

type BuyRequestBody = {
  saveId?: string;
  seasonId?: string;
  teamId?: string;
  playerId?: string;
  contractLength?: number;
  contractShape?: ContractShape;
  offeredSalary?: number;
  /** Extra-Handgeld in C (nur Vertragslose, nur mit Stempel `handgeldAufschlag`). */
  handgeldAufschlag?: number;
  /** VERTRAGS_PUNKTE (nur Draft-Tisch): Rolle, Ausstiegsklausel, Einsatzprämie; fehlt = seine Forderung. */
  vertragsPunkte?: unknown;
  /** Werbeklausel (23.11.): -1 / 0 / 1. */
  marketingKlausel?: number | null;
  /** Optionaler Idempotenz-Schlüssel: verhindert Doppelbuchung bei Doppelklick/Retry. */
  idempotencyKey?: string;
  dryRun?: boolean;
  /** Regel `vereinslosSofort`: Vertragslosen sofort verpflichten, auch bei geschlossenem Fenster. */
  sofort?: boolean;
  /** KAUF_ZUSAGE: nur Vorschau. Verhandlung mit einem Vertragslosen, der erst im nächsten Fenster kommt. */
  fuerFenster?: boolean;
  source?: "sqlite" | "prisma";
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  activeOwnerId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
  confirmToken?: string | null;
  expectedConfirmToken?: string | null;
  /** Der Browser laedt nach dem Kauf selbst nur die Aenderung nach (`stand-delta/client.ts`). */
  standDelta?: boolean;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as BuyRequestBody;
    const saveId = body.saveId?.trim() ?? "";
    const seasonId = body.seasonId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const playerId = body.playerId?.trim() ?? "";
    const dryRun = body.dryRun !== false;
    const source = body.source === "prisma" ? "prisma" : "sqlite";

    if (!saveId || !seasonId || !teamId || !playerId) {
      return NextResponse.json(
        {
          success: false,
          error: "saveId, seasonId, teamId and playerId are required.",
          summary: null,
          warnings: [],
          scope: { saveId, seasonId, teamId, playerId, dryRun, source },
        },
        { status: 400 },
      );
    }

    const params = {
      saveId,
      seasonId,
      teamId,
      playerId,
      contractLength: body.contractLength,
      contractShape: body.contractShape,
      offeredSalary: body.offeredSalary,
      handgeldAufschlag: typeof body.handgeldAufschlag === "number" && Number.isFinite(body.handgeldAufschlag) && body.handgeldAufschlag > 0 ? body.handgeldAufschlag : undefined,
      marketingKlausel: body.marketingKlausel === -1 ? (-1 as const) : body.marketingKlausel === 0 ? (0 as const) : body.marketingKlausel === 1 ? (1 as const) : null,
      // Schickt der Client denselben Schlüssel erneut (Doppelklick/Retry), wird der Kauf
      // nicht ein zweites Mal gebucht — siehe `executeLocalTransfermarktBuy`.
      idempotencyKey: typeof body.idempotencyKey === "string" ? body.idempotencyKey : undefined,
      sofort: body.sofort === true,
      fuerFenster: body.fuerFenster === true && dryRun,
    };

    if (source === "prisma") {
      return NextResponse.json(
        {
          success: false,
          error: "Prisma-Referenz ist read-only. Für Käufe bitte lokalen Testspielstand starten.",
          summary: null,
          warnings: [],
          scope: { saveId, seasonId, teamId, playerId, dryRun, source },
        },
        { status: 409 },
      );
    }

    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) {
      return NextResponse.json(
        {
          success: false,
          error: "save_not_found",
          summary: null,
          warnings: [],
          scope: { saveId, seasonId, teamId, playerId, dryRun, source },
        },
        { status: 404 },
      );
    }

    const phaseGate = evaluateGamePhaseAction(save.gameState, "buy_players");
    // KAUF_ZUSAGE: verhandeln darf man auch bei geschlossenem Fenster (die Vorschau prüft, ob er vertragslos ist); gebucht wird hier nichts.
    const nurVerhandlung = params.fuerFenster && zusageFensterLage(save.gameState) != null;
    if (!phaseGate.allowed && !nurVerhandlung && !(params.sofort && vereinslosSofortLage(save.gameState, playerId).moeglich)) {
      return NextResponse.json(
        {
          success: false,
          error: phaseGate.reason,
          summary: null,
          warnings: phaseGate.warnings,
          scope: { saveId, seasonId, teamId, playerId, dryRun, source, phase: phaseGate.phase },
        },
        { status: 409 },
      );
    }

    // Liga-Draft im Einzelschritt (docs/design/draft-neubau-kern-18-11.md): waehrend der geordneten Phase kauft niemand
    // am Draft vorbei — sonst haette ein Mensch die Reihenfolge umgangen. Gepickt wird dann ueber /api/draft. Nur mit
    // Schalter an (`ligaDraftSperrtMarktkauf` fragt ihn selbst): ein liegengebliebener Draft sperrt sonst nichts.
    // AUSNAHME (Chris 19.11.: „der Draft geht nicht weiter, wenn ich den Vertrag abschließe“): ist dieses Menschen-Team im
    // Draft am Zug, zaehlt der am Verhandlungstisch abgeschlossene Vertrag als sein Pick (mit den verhandelten Konditionen).
    // DRAFT_VERHANDLUNG (24.12.): dann laeuft jeder eigene Pick ueber diesen Tisch. Die Abloese bleibt der Draft-Preis, Gehalt und Vertrag
    // werden verhandelt, und die Vorschau traegt dieselben Sperren wie die Buchung (gezeigt = gebucht). Auch im Nachzug.
    const verhandlung = draftVerhandlungsLage(save.gameState, teamId, playerId, params.handgeldAufschlag ?? 0);
    // VERTRAGS_PUNKTE (24.12.): am Draft-Tisch und am Verhandlungstisch (Schluessel mitgeschickt); Vorschau, Vorrechnen und Buchung lesen dieselbe geprüfte Eingabe.
    const vertragsPunkte = verhandlung || "vertragsPunkte" in body ? (leseVertragsPunkteWahl(body.vertragsPunkte) ?? null) : undefined;
    const tischParams = verhandlung
      ? { ...params, sofort: false, fuerFenster: false, draftFestkonditionen: true, draftVerhandlung: true, transferSource: "manual_transfermarkt_buy", vertragsPunkte }
      : vertragsPunkte === undefined
        ? params
        : { ...params, vertragsPunkte };
    const draftPickAmZug = !dryRun && (verhandlung ? verhandlung.darfPicken : ligaDraftSperrtMarktkauf(save.gameState) && menschAmZug(save.gameState, teamId));
    if (!dryRun && ligaDraftSperrtMarktkauf(save.gameState) && !draftPickAmZug) {
      return NextResponse.json(
        {
          success: false,
          error: "liga_draft_laeuft",
          summary: null,
          warnings: [],
          scope: { saveId, seasonId, teamId, playerId, dryRun, source },
        },
        { status: 409 },
      );
    }

    // Stufe 0.3 (Befund B2): Identitaet AUSSERHALB eines Raums kommt serverseitig aus der Sitzung
    // (resolveAuthoritativeWriteOwnerId), nie aus `body.activeOwnerId` — der Client schickte dort
    // die Owner-ID des ZIELTEAMS, nicht die eigene. Im Raum ignoriert der Guard dieses Feld ohnehin
    // (Sitz-Token entscheidet).
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "buy",
      source,
      dryRun,
      confirmToken: body.confirmToken,
      expectedConfirmToken: body.expectedConfirmToken,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: writeAuth.reason,
          summary: null,
          warnings: writeAuth.warnings,
          scope: { saveId, seasonId, teamId, playerId, dryRun, source, roomCode: body.roomCode ?? null },
        },
        { status: writeAuth.status },
      );
    }

    // `executeLocalTransfermarktBuy` hat den resultierenden, bereits persistierten Spielstand schon
    // in der Hand (`gameStateAfter`) — nur bei einem echten, erfolgreichen lokalen Kauf gesetzt. Vor
    // dem Rausschicken aus `summary` herausziehen (der ungekürzte Zustand würde bei jedem Kauf das
    // ganze Saisonarchiv mitschicken) und stattdessen kompakt daneben mitgeben — in genau derselben
    // Form (`compactFoundationInitialGameState`), die auch der State-Endpunkt mit `compactInitial`
    // liefert. Der Client übernimmt ihn dann direkt, statt den ganzen Spielstand neu zu holen. Fehlt
    // er (alte Summary-Form, Preview, Batch-Pfad), bleibt es bei `null` — der Client fällt dann auf
    // den bisherigen vollständigen Reload zurück.
    let gameStateAfter: GameState | null = null;
    // So gibt die Route Länge und Konditionen an den Pick; das Vorrechnen nach der Vorschau nimmt dieselben.
    const pickKonditionen = {
      contractLength: typeof body.contractLength === "number" ? body.contractLength : null,
      verhandelt: verhandlung ? { contractShape: params.contractShape, offeredSalary: params.offeredSalary, marketingKlausel: params.marketingKlausel, handgeldAufschlag: params.handgeldAufschlag, vertragsPunkte } : null,
    };
    let summary: TransfermarktBuyPreview | TransfermarktBuyExecuteResult;
    if (draftPickAmZug) {
      try {
        const pick = bucheMenschPick({
          persistence,
          saveId,
          teamId,
          playerId,
          idempotencyKey: params.idempotencyKey,
          ...pickKonditionen,
        });
        summary = pick.kauf;
      } catch (fehler) {
        if (fehler instanceof LigaDraftFehler) {
          return NextResponse.json(
            { success: false, error: fehler.code, summary: null, warnings: [], scope: { saveId, seasonId, teamId, playerId, dryRun, source } },
            { status: fehler.status ?? 409 },
          );
        }
        throw fehler;
      }
    } else if (dryRun) {
      summary = previewLocalTransfermarktBuy(tischParams);
      if (verhandlung && verhandlung.sperren.length > 0) {
        summary = { ...summary, canBuy: false, blockingReasons: [...verhandlung.sperren, ...summary.blockingReasons] };
      }
      // Draft-Tisch (02.01.): seine Forderung je Laufzeit 1..5, damit die Prozente an den Knöpfen zum gezeigten Gehalt passen.
      if (verhandlung) {
        summary = { ...summary, forderungJeLaufzeit: [1, 2, 3, 4, 5].map((laufzeit) => kaufAntwortDesSpielers({ ...tischParams, contractLength: laufzeit }).expectedSalary ?? null) };
      }
      // DRAFT VORRECHNEN (24.12.): mit genau den Konditionen dieser Vorschau die KI-Züge danach vorrechnen, erst nach der Antwort.
      if (verhandlung?.darfPicken && summary.canBuy) {
        const ergebnis = draftKaufSchluessel(summary);
        setImmediate(() => {
          try {
            starteDraftVorrechnung({ persistence, saveId, teamId, playerId, konditionen: pickKonditionen, ergebnis });
          } catch (fehler) {
            console.warn(`[draft-vorrechnen] ${saveId}: ${fehler instanceof Error ? fehler.message : String(fehler)}`);
          }
        });
      }
    } else {
      // VERTRAGS_PUNKTE: auch die Buchung am Tisch der Vertragslosen bekommt Rolle und Klauseln (gezeigt = gebucht).
      const executed = executeLocalTransfermarktBuy(verhandlung ? params : tischParams);
      // Umbauplan Schritt 3: laedt der Browser nur Aenderungen nach, braucht er den ganzen Stand (9 MB) nicht in der Antwort.
      if (executed.gameStateAfter && !(body.standDelta === true && standDeltaAktiv())) {
        // Genau die Auslieferung von GET /api/singleplayer-state: Ausruestung, fremde Kassen (Nebel-Kasse) UND Marktwert-Anzeige. Ohne den Marktwert-Schritt bekam der Browser nach jedem Kauf
        // den verdeckten Leistungswert als „Marktwert“ (Kaderwert sprang) und das verdeckte Buch dazu.
        const betrachter = await resolveSessionOwnerId();
        gameStateAfter = foundationBrowserGameState({
          quelle: executed.gameStateAfter,
          saveId,
          name: save.name,
          ownerId: betrachter,
          erstellerId: betrachter ? resolveSaveCreatedByOwnerId(saveId) : null,
        });
      }
      const { gameStateAfter: _executedGameStateAfter, ...summaryWithoutState } = executed;
      summary = summaryWithoutState;
    }

    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "transfermarkt_buy",
      eventType: "transfer_completed",
      affectedViews: ["home", "team", "market", "contracts"],
      dryRun,
      success: summary.canBuy,
    });

    return NextResponse.json(
      {
        success: summary.canBuy,
        summary,
        gameStateAfter,
        warnings: [...phaseGate.warnings, ...writeAuth.warnings, ...summary.warnings],
        scope: { saveId, seasonId, teamId, playerId, dryRun, source },
      },
      { status: summary.canBuy ? 200 : 409 },
    );
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    const message = error instanceof Error ? error.message : "Transfermarkt buy could not be processed.";
    return NextResponse.json(
      {
        success: false,
        error: message,
        summary: null,
        warnings: [],
        scope: null,
      },
      { status: 500 },
    );
  }
}
