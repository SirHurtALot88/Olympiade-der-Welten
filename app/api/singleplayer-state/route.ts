export const dynamic = "force-dynamic";

import { merkeDraftAbsage } from "@/lib/draft/draft-verhandlung";
import { mitVorrechnungsKette } from "@/lib/draft/draft-vorrechnen-speicher";
import { ligaDraftDieserSaison } from "@/lib/draft/liga-draft-modell";
import { browserStandFehltTransfer, browserStandHinterDraft } from "@/lib/draft/liga-draft-veralteter-stand";
import { draftVerhandlungAktivFuer } from "@/lib/resolve/draft-verhandlung";
import { marktwertFuerBrowser } from "@/lib/marktwert/marktwert-sicht";
import { NextResponse } from "next/server";

import { projectFoundationStateFromPrisma } from "@/lib/db/read/foundation-read-projection";
import { loadFoundationSnapshotFromPrisma } from "@/lib/db/read/foundation-read-repository";
import type {
  ContractNegotiationDraftStatus,
  GameState,
  NewGameFlowStepId,
  NewGameFlowStepStatus,
} from "@/lib/data/olyDataTypes";
import { withNormalizedTeamIdentityOverrides } from "@/lib/foundation/team-identity-settings";
import { withNormalizedTeamGeneralManagers } from "@/lib/foundation/team-general-managers";
import {
  withNormalizedTeamControlSettings,
} from "@/lib/foundation/team-control-settings";
import { withNormalizedTeamStrategyProfiles } from "@/lib/foundation/team-strategy-profiles";
import { istEigenerVerlorenerStand, merkeSchreibstand } from "@/lib/persistence/eigener-schreibstand";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { rehydrateGameStateAfterCompactPut } from "@/lib/persistence/foundation-initial-compact-state";
import { prepareGameStateForPersistence } from "@/lib/foundation/materialize-on-save";
import { withPersistedSeasonDerivations } from "@/lib/foundation/materialize-season-derivations";
import {
  isOnlineSaveMode,
  matchesFoundationSaveMode,
  normalizeFoundationSaveMode,
  resolveFoundationSaveMode,
  type FoundationSaveMode,
} from "@/lib/persistence/foundation-save-mode";
import { buildScenarioMeta } from "@/lib/persistence/scenario-meta";
import type { PersistedSaveGame, PersistenceService, SaveSummary } from "@/lib/persistence/types";
import { ergaenzeVorstandsStaende } from "@/lib/board/vorstand-staende-ergaenzen";
import { istSpielstandKoerper } from "@/lib/persistence/spielstand-koerper";
import { refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import { setTeamCaptain } from "@/lib/morale/team-captain-service";
import { buildContractNegotiationDraft } from "@/lib/market/contract-negotiation-preview";
import type { TransfermarktBuyPreview } from "@/lib/market/transfermarkt-buy-service";
import { getActiveRoomBySaveId } from "@/lib/room/room-store";
import { darfGepacktAntworten, GEPACKT_ANTWORTKOPF } from "@/lib/server/gepackte-antwort";
import { leseSpielstandUpload } from "@/lib/server/spielstand-upload";
import { findSeatByToken } from "@/lib/room/rejoin";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite, resolveSaveCreatedByOwnerId, type ServerRoomWriteAuthorization } from "@/lib/room/server-authoritative-write-guard";
import { applyNewGameFlowStepUpdate } from "@/lib/game/new-game-flow-scope";
import { ensureSeasonSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { erstellePlayoffSerie } from "@/lib/season/playoff-anlegen";
import { heileSponsorAchsenAusgangslage } from "@/lib/sponsor/sponsor-achsen-ausgangslage-heilung";
import { getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";
import { kickoffLeagueSetupDraft } from "@/lib/game/league-setup-draft-service";
import { createSchnellstartSave } from "@/lib/game/new-game-setup-service";
import { PC_KEIN_NEUES_SPIEL } from "@/lib/pc-abgleich/ausleihe";
import { pcAbgleichRolle } from "@/lib/pc-abgleich/schalter";
import { resolveAuthoritativeWriteOwnerId, resolveSessionOwnerId } from "@/lib/auth/session";
import { istKoopSchreibkonflikt } from "@/lib/persistence/koop-schreibkonflikt";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { SCHREIBSPERRE_CODE, schreibsperreGrund } from "@/lib/persistence/schreibsperre";
import { spielstandFuerBrowser, uebernehmeServerAusruestung } from "@/lib/ausruestung/ausruestung-sicht";
import { mitVerzichtStand } from "@/lib/market/verzicht-stand";
import { uebernehmeServerSpielerTisch } from "@/lib/contracts/spieler-tisch-stand";
import { angeboteStandFuerBrowser, uebernehmeServerAngebotsWerte } from "@/lib/market/angebote-sicht";
import { nebelKasseFuerBrowser, nebelKasseSaisonKonflikt, uebernehmeServerKassen } from "@/lib/finance/nebel-kasse-filter";
import { foundationBrowserGameStateJson, foundationBrowserGepackteAntwort, foundationBrowserStandAntwort } from "@/lib/persistence/foundation-browser-state-cache";
import { STAND_PARAMETER } from "@/lib/persistence/stand-delta/client";
import { standDeltaAktiv } from "@/lib/persistence/stand-delta/manifest";
import { mischeEigeneEingabenAufServerstand, uebernehmeFremdeTeamsVomServer } from "@/lib/foundation/fremde-teams-schutz";
import { istHinterKiRunde } from "@/lib/ai/ki-mittelrunde";

/**
 * Room-write context a caller may attach to a team-scoped gameplay action so it can be
 * authorized via `authorizeServerRoomWrite` (mirrors the fields every dedicated guarded route —
 * e.g. `app/api/training/route.ts` — accepts). Optional/absent in solo play, where
 * `authorizeServerRoomWrite` falls back to the local-singleplayer ownership check unchanged.
 */
type RoomWriteContextFields = {
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  activeOwnerId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
};

type SaveActionBody =
  /**
   * `manualTeamIds`: die im Klub-Picker gewaehlten Teams. Ohne sie entstand ein Spielstand mit
   * NULL eigenen Teams — gemeldet als „ich waehle dort ein team aus aber dann wird fuer mich
   * gepickt". Siehe `createSave` in `lib/persistence/persistence-service.ts`.
   */
  | { action: "create"; name: string; manualTeamIds?: string[] }
  | { action: "clone"; sourceSaveId: string; name: string; activate?: boolean }
  | { action: "snapshot"; sourceSaveId: string; name?: string; activate?: boolean }
  | { action: "activate"; saveId: string }
  | { action: "fresh-season-1"; name?: string }
  | { action: "delete"; saveIds: string[] }
  | ({
      action: "assign-team-captain";
      saveId: string;
      teamId: string;
      playerId: string;
      /** KAPITAENS-PROFIL (07.12.): "vize" ernennt den Vize-Kapitaen; fehlt = Kapitaen. */
      rolle?: "kapitaen" | "vize";
    } & RoomWriteContextFields)
  | ({
      action: "new-game-flow-step";
      saveId: string;
      stepId: NewGameFlowStepId;
      status: NewGameFlowStepStatus;
      selectedTeamId?: string | null;
    } & RoomWriteContextFields)
  | ({
      action: "contract-negotiation-outcome";
      saveId: string;
      summary: TransfermarktBuyPreview;
      status: ContractNegotiationDraftStatus;
      extraWarnings?: string[];
    } & RoomWriteContextFields);

const NEW_GAME_FLOW_STEP_IDS: NewGameFlowStepId[] = [
  "season_intro",
  "team_confirm",
  "roster_review",
  "appoint_captain",
  "first_transfers",
  "fill_roster",
  "training_facilities",
  // Fehlte bis 02.11.: der Client meldet nach der Sponsorwahl `choose_sponsor` (use-foundation-
  // shell-router-body-scope.tsx), der Typ kennt den Schritt, `applyNewGameSetup` legt ihn an —
  // nur diese Liste nicht. Folge: 400 „Flow-Schritt konnte nicht gespeichert werden" nach jeder
  // Sponsorwahl, und jeder andere Schritt baute die Liste ohne `choose_sponsor` neu auf.
  "choose_sponsor",
  "set_lineup",
];

const NEW_GAME_FLOW_STEP_STATUSES: NewGameFlowStepStatus[] = ["open", "completed", "skipped"];

function serializeSave(save: {
  saveId: string;
  name: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  gameState: GameState;
}) {
  return {
    saveId: save.saveId,
    name: save.name,
    status: save.status,
    createdAt: save.createdAt,
    updatedAt: save.updatedAt,
    gameState: save.gameState,
  };
}

function serializeSaveSummary(save: {
  saveId: string;
  name: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  scenarioMeta?: unknown;
  saveMode?: unknown;
}) {
  return {
    saveId: save.saveId,
    name: save.name,
    status: save.status,
    createdAt: save.createdAt,
    updatedAt: save.updatedAt,
    scenarioMeta: save.scenarioMeta,
    saveMode: save.saveMode,
  };
}

function enrichSaveSummary(save: SaveSummary): SaveSummary {
  return {
    ...save,
    saveMode: resolveFoundationSaveMode(save),
  };
}

function listSavesForMode(persistence: PersistenceService, saveMode: FoundationSaveMode) {
  const summaries = persistence.listSaves().map(enrichSaveSummary);
  return saveMode === "all" ? summaries : summaries.filter((save) => matchesFoundationSaveMode(saveMode, save));
}

async function loadPrismaResponse(saveId?: string) {
  const snapshot = await loadFoundationSnapshotFromPrisma(saveId);
  if (!snapshot) {
    return NextResponse.json(
      {
        save: null,
        saves: [],
        _meta: {
          source: "prisma",
          readOnly: true,
          generatedAt: new Date().toISOString(),
        },
        error: "Prisma foundation snapshot could not be loaded.",
      },
      { status: 404 },
    );
  }

  const projected = projectFoundationStateFromPrisma(snapshot);
  return NextResponse.json({
    save: projected.save,
    saves: projected.saves,
    _meta: {
      source: "prisma",
      readOnly: true,
      generatedAt: new Date().toISOString(),
    },
  });
}

/**
 * Self-heals saves that reached the sponsor-choice flow (or already play a season) without
 * ever having sponsor offers generated for their human-controlled team(s) — e.g. saves created
 * before offer seeding was added to new-game setup, or saves whose preseason workflow / AI
 * autopilot hasn't run yet. Offer generation (`buildSponsorOffersForTeam`) is deterministic for
 * a given (season id, teamId): it derives entirely from stable hashes of those ids plus the
 * current gameState-derived team quality, never `Math.random()`. So it's safe to generate here
 * and persist once — the result won't reshuffle on a later, redundant call.
 *
 * Guarded to only touch real singleplayer sqlite saves: callers only invoke this from the
 * sqlite load path (never the read-only Prisma path), and we additionally skip any save that is
 * currently an active multiplayer room save (rooms own their own write path and explicitly
 * forbid writes through the singleplayer fallback, see the PUT handler above).
 */
function healSponsorOffersForSave(persistence: PersistenceService, save: PersistedSaveGame): GameState {
  if (getActiveRoomBySaveId(save.saveId)) {
    return save.gameState;
  }

  /**
   * ZUERST DIE VERSCHOBENE ACHSEN-AUSGANGSLAGE — Begruendung und Grenzen der Heilung stehen in
   * `sponsor-achsen-ausgangslage-heilung.ts`, hier steht nur die Reihenfolge.
   *
   * SIE LAEUFT VOR dem Angebots-Heal und unabhaengig von dessen Bedingung: die greift nur bei
   * Teams OHNE Vertrag, und der reparierte Wert steckt gerade in einem UNTERSCHRIEBENEN. Beide
   * schreiben denselben `gameState` fort, deshalb wird einmal gespeichert statt zweimal.
   */
  const mitGeheilterAchse = heileSponsorAchsenAusgangslage(save.gameState);
  const basis = mitGeheilterAchse === save.gameState ? save.gameState : persistence.saveSingleplayerState(save.saveId, mitGeheilterAchse).gameState;

  // Zu früh oder aus der falschen Tabelle gebildete Playoff-Paarungen (23.12.): solange nichts gespielt ist, neu bilden.
  if (basis.seasonState.playoffSerie) {
    const mitPaarungen = erstellePlayoffSerie(basis);
    if (mitPaarungen !== basis) return healSponsorOffersForSave(persistence, persistence.saveSingleplayerState(save.saveId, mitPaarungen));
  }

  const needsHeal = basis.teams.some((team) => {
    if (!team.humanControlled) {
      return false;
    }
    if (getTeamSponsorContract(basis, team.teamId)) {
      return false;
    }
    return getTeamSponsorOffers(basis, team.teamId).length === 0;
  });
  if (!needsHeal) {
    return basis;
  }

  const healedGameState = ensureSeasonSponsorOffers(basis);
  if (healedGameState === basis) {
    return basis;
  }

  const persisted = persistence.saveSingleplayerState(save.saveId, healedGameState);
  return persisted.gameState;
}

function loadSqliteResponse(
  saveId?: string,
  requestedSaveMode: FoundationSaveMode = "all",
  compactInitial = false,
  ownerId: string | null = null,
  standKennung: string | null = null,
  nimmtGzip = false,
) {
  const persistence = createPersistenceService();
  let allSaves = persistence.listSaves().map(enrichSaveSummary);
  if (allSaves.length === 0) {
    persistence.bootstrapSingleplayerSave();
    allSaves = persistence.listSaves().map(enrichSaveSummary);
  }

  // Audit S5: this is a READ. It may resolve THIS owner's active save (or the explicit saveId),
  // but it must never activate/archive anything — picking some other save (e.g. the most recently
  // updated save in the list, which could easily belong to the OTHER owner) and calling
  // `activateSave` on it here would silently repoint this owner's active_saves pointer at another
  // player's save and flip that save's status, as a side effect of a plain page load / GET. If
  // neither an explicit saveId nor an active save can be resolved for this owner, fall through to
  // the "no save" 404 below instead of guessing.
  const activeSave = persistence.getActiveSave(ownerId);
  const activeSaveSummary =
    activeSave && (requestedSaveMode === "all" || matchesFoundationSaveMode(requestedSaveMode, activeSave))
      ? activeSave
      : null;
  const save = saveId ? persistence.getSaveById(saveId) : activeSaveSummary;
  const responseModeSaves =
    requestedSaveMode === "all"
      ? allSaves
      : allSaves.filter((summary) => matchesFoundationSaveMode(requestedSaveMode, summary));

  if (!save) {
    return NextResponse.json(
      {
        save: null,
        saves: [],
        _meta: {
          source: "sqlite",
          readOnly: false,
          generatedAt: new Date().toISOString(),
          saveMode: requestedSaveMode,
        },
        error: "SQLite save could not be loaded.",
      },
      { status: 404 },
    );
  }

  // Das Nachreichen darf das Laden nie verhindern (31.12.): bei Schreibsperre (Hintergrundlauf) oder Schreibkonflikt wirft es;
  // dann geht der gespeicherte Stand ungeheilt raus, der nächste Aufruf holt es nach.
  let healedGameState = save.gameState;
  try {
    healedGameState = healSponsorOffersForSave(persistence, save);
  } catch (fehler) {
    console.warn("Sponsor-Angebote konnten beim Laden nicht nachgereicht werden.", fehler);
    healedGameState = persistence.getSaveById(save.saveId)?.gameState ?? save.gameState;
  }
  // Healing may have bumped this save's updatedAt/saveVersion — refresh the summary list so it
  // doesn't report stale metadata for the entry we just persisted.
  const finalResponseModeSaves =
    healedGameState === save.gameState
      ? responseModeSaves
      : listSavesForMode(persistence, requestedSaveMode);
  const meta = {
    source: "sqlite",
    readOnly: false,
    generatedAt: new Date().toISOString(),
    saveMode: requestedSaveMode,
  };

  if (compactInitial) {
    // Zwischenspeicher (Tempo-Check 16.12.): der kompakte, je Betrachter gefilterte Stand samt fertigem JSON-Text wird je Stand und
    // Betrachter einmal gebaut (lib/persistence/foundation-browser-state-cache.ts), derselbe wie in der HTML-Seite. Ausruestung und
    // Nebel-Kasse werden dort angewendet (Betrachter im Schluessel).
    const stateInput = {
      quelle: healedGameState,
      saveId: save.saveId,
      name: save.name,
      updatedAt: healedGameState === save.gameState ? save.updatedAt : null,
      ownerId,
      erstellerId: ownerId ? resolveSaveCreatedByOwnerId(save.saveId) : null,
    };
    // Umbauplan Schritt 3: nennt der Browser seinen Stand (`?stand=`), geht nur die Aenderung raus (stand-delta/manifest.ts).
    const antwort = standKennung !== null && standDeltaAktiv() ? foundationBrowserStandAntwort(stateInput, standKennung) : null;
    // Der Stand bleibt ein eigenes Textteil: beim Packen wird er nie an den Rahmen geklebt (Speicher).
    const [standName, standText] =
      antwort?.deltaJson !== undefined ? ["delta", antwort.deltaJson] : ["gameState", antwort?.gameStateJson ?? foundationBrowserGameStateJson(stateInput)];
    const standMarke = antwort ? `,"stand":${JSON.stringify({ kennung: antwort.kennung, ...(antwort.deltaJson !== undefined ? { basis: antwort.basis } : {}) })}` : "";
    const kopf = JSON.stringify({
      saveId: save.saveId,
      name: save.name,
      status: save.status,
      createdAt: save.createdAt,
      updatedAt: save.updatedAt,
    });
    const savesJson = JSON.stringify(finalResponseModeSaves.map(serializeSaveSummary));
    const antwortTeile = () => [`{"save":${kopf.slice(0, -1)},"${standName}":`, standText, `},"saves":${savesJson},"_meta":${JSON.stringify(meta)}${standMarke}}`];
    const headers: Record<string, string> = { "content-type": "application/json" };
    // Der ganze Stand geht fertig gepackt und aufgehoben raus (31.12.); die Huelle `api-kompression` laesst Gepacktes in Ruhe.
    // Die kleine Aenderung (`delta`) packt wie bisher die Huelle selbst.
    if (nimmtGzip && antwort?.deltaJson === undefined) {
      const rahmen = [kopf, savesJson, requestedSaveMode, standMarke].join("\u0001");
      return foundationBrowserGepackteAntwort(stateInput, rahmen, antwortTeile).then(
        (bytes) =>
          new Response(new Uint8Array(bytes), {
            status: 200,
            headers: { ...headers, [GEPACKT_ANTWORTKOPF]: "gzip", vary: "Accept-Encoding" },
          }),
      );
    }
    return new Response(antwortTeile().join(""), { status: 200, headers });
  }

  const normalizedGameState = withNormalizedLocalTeamSettings(healedGameState);
  const gameState = refreshTeamObjectiveState(normalizedGameState);

  return NextResponse.json({
    save: serializeSave({
      ...save,
      // Ausruestung: fremde Lager, Ruhm und die Saat verlassen den Server nicht (lib/ausruestung/ausruestung-sicht.ts).
      // Nebel-Kasse (07.12.): fremde Kassen der laufenden Saison verlassen den Server nur als Stufe (lib/finance/nebel-kasse-filter.ts).
      // Marktwert: nur die Anzeige dieses Betrachters, nie das verdeckte Buch (lib/marktwert/marktwert-sicht.ts).
      gameState: mitVerzichtStand(
        marktwertFuerBrowser(
          gameState,
          nebelKasseFuerBrowser(spielstandFuerBrowser(angeboteStandFuerBrowser(gameState), ownerId), ownerId, ownerId ? resolveSaveCreatedByOwnerId(save.saveId) : null),
          ownerId,
          ownerId ? resolveSaveCreatedByOwnerId(save.saveId) : null,
        ),
        gameState,
        ownerId,
        ownerId ? resolveSaveCreatedByOwnerId(save.saveId) : null,
      ),
    }),
    saves: finalResponseModeSaves.map(serializeSaveSummary),
    _meta: meta,
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const saveId = searchParams.get("saveId")?.trim() || undefined;
  const source = searchParams.get("source")?.trim();
  const saveMode = normalizeFoundationSaveMode(searchParams.get("saveMode")?.trim());
  const compactInitial = searchParams.get("compact") === "foundation-initial";

  if (source === "prisma") {
    return loadPrismaResponse(saveId);
  }

  const ownerId = await resolveSessionOwnerId();
  return loadSqliteResponse(saveId, saveMode, compactInitial, ownerId, searchParams.get(STAND_PARAMETER), darfGepacktAntworten(request));
}

export async function PUT(request: Request) {
  const { searchParams } = new URL(request.url);
  const source = searchParams.get("source")?.trim();
  const saveMode = normalizeFoundationSaveMode(searchParams.get("saveMode")?.trim());
  if (source === "prisma") {
    return NextResponse.json(
      {
        error: "Prisma/Supabase mode is read-only in this build.",
      },
      { status: 409 },
    );
  }

  const body = (await leseSpielstandUpload(request)) as {
    saveId?: string;
    gameState?: GameState;
    expectedSaveVersion?: number;
    expectedUpdatedAt?: string;
    materializeSeasonDerivations?: boolean;
    compactPut?: boolean;
    skipMaterializeIfUnchanged?: boolean;
    schreibId?: string;
    offeneSchreibIds?: string[];
  };
  if (!body.saveId || !body.gameState) {
    return NextResponse.json({ error: "saveId and gameState are required." }, { status: 400 });
  }
  // Unvollstaendiger Koerper: 400 statt 500 aus der Rehydrierung (lib/persistence/spielstand-koerper.ts).
  if (!istSpielstandKoerper(body.gameState)) {
    return NextResponse.json({ error: "game_state_incomplete", message: "gameState ist unvollstaendig (players, teams, rosters, season, seasonState, matchdayState)." }, { status: 400 });
  }

  const persistence = createPersistenceService();
  const existing = persistence.getSaveById(body.saveId);
  if (!existing) {
    return NextResponse.json({ error: `Save ${body.saveId} not found.` }, { status: 404 });
  }

  // KI-Einkaufsrunde zur Saisonmitte: hat sie seit dem Laden gebucht, kennt der Browser die Kaeufe noch nicht. Dann kein Konflikt, sondern der
  // Server-Stand als Grundlage plus die eigenen Eingaben (unten) – nichts geht verloren, weder die Eingabe noch ein Kauf der KI.
  const hinterKiRunde = istHinterKiRunde(body.gameState, existing.gameState);
  const currentSaveVersion = existing.gameState.saveVersion ?? 0;
  // Die Antwort auf ein eigenes Speichern kam nie an (`eigener-schreibstand.ts`): der Browser ist aktuell, nur seine Nummer ist alt.
  let browserVersion = currentSaveVersion;
  if (body.expectedSaveVersion !== undefined && body.expectedSaveVersion < currentSaveVersion &&
    istEigenerVerlorenerStand(body.saveId, currentSaveVersion, body.offeneSchreibIds)) {
    browserVersion = body.expectedSaveVersion;
    body.expectedSaveVersion = currentSaveVersion;
    body.gameState = { ...body.gameState, saveVersion: currentSaveVersion };
  }
  if (!hinterKiRunde && body.expectedSaveVersion !== undefined && body.expectedSaveVersion !== currentSaveVersion) {
    return NextResponse.json(
      {
        error: "save_version_conflict",
        currentSaveVersion,
        message: `Expected saveVersion ${body.expectedSaveVersion}, current is ${currentSaveVersion}.`,
      },
      { status: 409 },
    );
  }
  if (!hinterKiRunde && body.expectedUpdatedAt !== undefined && body.expectedUpdatedAt !== existing.updatedAt) {
    return NextResponse.json(
      {
        error: "save_version_conflict",
        currentUpdatedAt: existing.updatedAt,
        message: "Save was updated elsewhere before this write could be applied.",
      },
      { status: 409 },
    );
  }

  // Zweites Netz neben der Versionsnummer (z. B. ein offenes Fenster mit älterem Programmstand): kennt der Browser Server-Fortschritt nicht, speichert er nicht.
  if (!hinterKiRunde && (browserStandHinterDraft(body.gameState, existing.gameState) ||
    (process.env.OLY_BROWSER_STAND_SCHUTZ?.trim() !== "aus" && browserStandFehltTransfer(body.gameState, existing.gameState)))) {
    return NextResponse.json(
      { error: "save_version_conflict", currentSaveVersion, message: "Der Spielstand auf dem Server ist schon weiter; die Seite lädt neu." },
      { status: 409 },
    );
  }

  const activeRoom = getActiveRoomBySaveId(body.saveId);
  if (activeRoom) {
    return NextResponse.json(
      {
        error: "room_save_generic_write_forbidden",
        roomCode: activeRoom.roomCode,
        message: "Room-Saves dürfen nicht über den Singleplayer-Fallback geschrieben werden.",
      },
      { status: 409 },
    );
  }

  // Der Browser kennt nur die eigenen Lager: der Besitz des Servers gilt, nie der des Clients (lib/ausruestung/ausruestung-sicht.ts).
  // Ebenso die Finanzfelder nicht verwalteter Teams (Nebel-Kasse Schritt 3): der Browser bekommt dort nur Stufenzahlen, geschrieben wird nie
  // eine fremde Kasse vom Client. Verwalter = Besitz laut Server-Spielstand und angemeldete Sitzung, nie ein Feld aus dem Body.
  if (nebelKasseSaisonKonflikt(body.gameState, existing.gameState)) {
    return NextResponse.json(
      { error: "save_version_conflict", message: "Die Kassenansicht des Clients stammt aus einer anderen Saison; bitte neu laden." },
      { status: 409 },
    );
  }
  const schreibBesitzer = await resolveAuthoritativeWriteOwnerId();
  // Kaderschutz (Backlog O1, lib/foundation/fremde-teams-schutz.ts): im Mehrspieler-Betrieb gelten fuer Teams, die der angemeldete Besitzer nicht
  // verwalten darf, alle team-bezogenen Daten des Servers. Ohne Sitzung (Login aus) und im Einzelspieler bleibt der Blob unveraendert.
  const sitzungsBesitzer = await resolveSessionOwnerId();
  const onlineModus = isOnlineSaveMode(
    resolveFoundationSaveMode({ name: existing.name, scenarioMeta: existing.gameState.scenarioMeta, gameState: existing.gameState }),
  );
  // Urheber des Spielstands: sein Team auf dem Standard-Platz (`user_local`) ist nicht fremd (`ownsTeamAsSaveCreatorOnDefaultSlot`).
  const erstellerId = sitzungsBesitzer ? resolveSaveCreatedByOwnerId(body.saveId) : null;
  const clientStand = uebernehmeServerKassen(
    uebernehmeServerAusruestung(
      uebernehmeFremdeTeamsVomServer(
        rehydrateGameStateAfterCompactPut(existing.gameState, body.gameState),
        existing.gameState,
        sitzungsBesitzer,
        onlineModus,
        erstellerId,
      ),
      existing.gameState,
    ),
    // Fehlen dem Server Ziele oder Vertrauen eines Teams (altes Spiel ohne Server-Refresh), ergaenzt er sie selbst; Body-Werte fremder Teams gelten nie.
    ergaenzeVorstandsStaende(existing.gameState),
    schreibBesitzer,
    erstellerId,
  );
  const rehydratedGameState = uebernehmeServerSpielerTisch(uebernehmeServerAngebotsWerte(clientStand, existing.gameState), existing.gameState);
  // Die Marke der KI-Einkaufsrunde zur Saisonmitte schreibt nur der Server: ein veralteter Stand im Browser darf sie nicht wieder auf „offen“ setzen.
  const normalisiert = withNormalizedLocalTeamSettings(
    hinterKiRunde ? mischeEigeneEingabenAufServerstand(rehydratedGameState, existing.gameState, sitzungsBesitzer, erstellerId) : rehydratedGameState,
  );
  const nextGameState = {
    ...normalisiert,
    seasonState: { ...normalisiert.seasonState, kiMittelRunde: existing.gameState.seasonState.kiMittelRunde },
  };
  const preparedGameState = body.materializeSeasonDerivations
    ? withPersistedSeasonDerivations(nextGameState)
    : body.skipMaterializeIfUnchanged === false
      ? withPersistedSeasonDerivations(nextGameState)
      : prepareGameStateForPersistence(existing.gameState, nextGameState);
  // Ein Hintergrundlauf rechnet gerade auf diesem Stand (`lib/persistence/schreibsperre.ts`): abweisen, nicht als Serverfehler melden.
  // Direkt vor dem Speichern und ohne `await` dazwischen, damit die Sperre nicht zwischen Pruefung und Schreiben fallen kann.
  const sperrgrund = schreibsperreGrund(body.saveId);
  if (sperrgrund) {
    return NextResponse.json({ error: sperrgrund, code: SCHREIBSPERRE_CODE, message: sperrgrund }, { status: 409 });
  }
  let save: PersistedSaveGame;
  try {
    save = persistence.saveSingleplayerState(body.saveId, preparedGameState);
  } catch (error) {
    // Veralteter Stand (Spielstand-Schutz) ist ein Konflikt (409): der Browser laedt dann neu.
    const konflikt = istKoopSchreibkonflikt(error) ? koopSchreibkonfliktAntwort(error) : null;
    if (konflikt) return konflikt;
    throw error;
  }

  merkeSchreibstand(body.saveId, body.schreibId, save.gameState.saveVersion);

  return NextResponse.json({
    save: {
      saveId: save.saveId,
      name: save.name,
      saveVersion: save.gameState.saveVersion,
    },
    // Für den Browser: nur wenn er vorher auf diesem Stand war, kennt er auch den gespeicherten (lib/foundation/server-version.ts).
    vorherigeVersion: browserVersion,
    saves: listSavesForMode(persistence, saveMode).map(serializeSaveSummary),
  });
}

/** Ein gesperrter Spielstand (Hintergrundlauf, `lib/persistence/schreibsperre.ts`) ist ein Konflikt (409), kein Serverfehler. */
export async function POST(request: Request) {
  try {
    return await bearbeitePost(request);
  } catch (error) {
    const koopKonflikt = istKoopSchreibkonflikt(error) ? koopSchreibkonfliktAntwort(error) : null;
    if (koopKonflikt) return koopKonflikt;
    throw error;
  }
}

async function bearbeitePost(request: Request) {
  const { searchParams } = new URL(request.url);
  const source = searchParams.get("source")?.trim();
  const saveMode = normalizeFoundationSaveMode(searchParams.get("saveMode")?.trim());
  if (source === "prisma") {
    return NextResponse.json(
      {
        error: "Prisma/Supabase mode is read-only in this build.",
      },
      { status: 409 },
    );
  }

  const body = (await request.json()) as SaveActionBody;
  if (pcAbgleichRolle() === "pc" && ["create", "clone", "snapshot", "fresh-season-1"].includes(body.action)) {
    return NextResponse.json({ error: PC_KEIN_NEUES_SPIEL }, { status: 409 });
  }
  const persistence = createPersistenceService();
  // Stufe 0.3 (Befund B2): Identitaet AUSSERHALB eines Raums kommt serverseitig aus der Sitzung,
  // nie aus `body.activeOwnerId` — siehe Kommentar an `resolveAuthoritativeWriteOwnerId`. Einmal
  // pro Request aufgeloest, weil alle drei team-gebundenen Aktionen unten dieselbe Identitaet
  // brauchen.
  const activeOwnerId = await resolveAuthoritativeWriteOwnerId();

  let vorherigeVersion: number | undefined;
  let save:
    | ReturnType<typeof persistence.createSave>
    | ReturnType<typeof persistence.cloneSave>
    | ReturnType<typeof persistence.activateSave>
    | null = null;

  if (body.action === "create") {
    // Per-user active-save scoping: with auth on, creating a save only moves THIS owner's
    // pointer and never blanket-archives/repoints the other player's active save. Auth off ->
    // ownerId null -> unchanged global behavior.
    const ownerId = await resolveSessionOwnerId();
    save = persistence.createSave(body.name, ownerId, body.manualTeamIds ?? null);
  } else if (body.action === "clone") {
    const ownerId = await resolveSessionOwnerId();
    save = persistence.cloneSave(body.sourceSaveId, body.name, ownerId, { activate: body.activate !== false });
  } else if (body.action === "snapshot") {
    const source = persistence.getSaveById(body.sourceSaveId);
    if (!source) {
      return NextResponse.json({ error: "sourceSaveId could not be resolved." }, { status: 404 });
    }
    // EIN SNAPSHOT IST EIN MANUELLER SPIELSTAND — die Kategorie wird hier gesetzt und nicht geerbt.
    //
    // GEMESSEN (Koop-Audit, Abschnitt C): der Snapshot verschwand kurz nach dem Anlegen wieder,
    // und der naechste Zugriff auf seine ID kam als HTTP 500 "Save ... wurde nicht gefunden."
    // zurueck. Die Ursache sitzt in der Vererbung: `buildScenarioMeta` uebernimmt
    // `gameState.scenarioMeta.saveCategory` der QUELLE (scenario-meta.ts:103) — und das muss es
    // auch, weil `withScenarioMeta` bei JEDEM Schreibvorgang darueber laeuft und ein Save sonst
    // seine Kategorie bei jedem Speichern verloere. Nur beim ANLEGEN eines Snapshots ist die
    // Vererbung falsch: ein Snapshot der Vorsaison-Sicherung wurde selbst zur Vorsaison-Sicherung,
    // landete damit in einer rotierenden Fuenfergruppe (save-retention.ts) und war ab dem Moment
    // Freiwild, in dem ihn ein `activate` seinen `active`-Schutz kostete.
    //
    // Der Rueckfall `saveCategory ?? "manual"` in persistence-service.ts:270 sagt genau das schon —
    // er lief nur nie, weil das geerbte Feld bereits gefuellt war. Hier steht die Absicht jetzt an
    // der Stelle, an der der Snapshot entsteht: wer auf "Snapshot" klickt, will ihn behalten.
    //
    // NACHGEMESSEN an einer Kopie von Chris' Datenbank (40 Spielstaende): der Snapshot fiel in die
    // Gruppe singleplayer:pre-season, die dadurch von sechs auf fuenf Zeilen gestutzt wurde — zwei
    // fremde Spielstaende vom 17. und 18.08. waren weg, ohne dass jemand ein Loeschen angefordert
    // haette. "manual" ist eine geschuetzte Kategorie (PROTECTED_CATEGORIES in save-retention.ts)
    // und rotiert gar nicht erst mit.
    const scenarioMeta = buildScenarioMeta({
      gameState: source.gameState,
      label: body.name ?? `${source.name} Snapshot`,
      sourceSaveId: source.saveId,
      saveCategory: "manual",
      isStableTestPoint: true,
    });
    const ownerId = await resolveSessionOwnerId();
    save = persistence.createScenarioSnapshot({
      sourceSaveId: source.saveId,
      name: body.name ?? scenarioMeta.label,
      scenarioMeta,
      ownerId,
      // `activate: false`: Sicherung ohne Wechsel des aktiven Spielstands.
      ...(body.activate === false ? { status: "archived" as const } : {}),
    });
  } else if (body.action === "activate") {
    // Per-user active-save scoping: with auth on, activating only moves THIS owner's pointer and
    // never archives the other player's active save. Auth off -> ownerId null -> global behavior.
    const ownerId = await resolveSessionOwnerId();
    save = persistence.activateSave(body.saveId, ownerId);
  } else if (body.action === "fresh-season-1") {
    const ownerId = await resolveSessionOwnerId();
    // Derselbe Aufbau wie der Assistent "Neues Spiel" (alle Regel-Stempel), siehe createSchnellstartSave.
    const created = createSchnellstartSave({ name: body.name, ownerId }, persistence);
    // A fresh Season 1 seeds all 32 teams with EMPTY rosters; matchdays cannot resolve until every team has a
    // roster/lineup. The whole-league AI draft (~40s) runs in the BACKGROUND (detached) via the SHARED
    // league-setup-draft-service (also used by app/api/new-game/route.ts and lib/room/room-store.ts's
    // `startRoom`, so all three "new league" entry points behave identically — see that module's header
    // comment for the full rationale). No `excludeTeamIds`: fresh-season-1 has no human team yet, the whole
    // league (including the eventual human team) is drafted.
    const setupSaveId = created.saveId;
    const setupSeasonId = created.gameState.season.id;
    save =
      kickoffLeagueSetupDraft({
        persistence,
        saveId: setupSaveId,
        seasonId: setupSeasonId,
        logPrefix: "[fresh-season-1]",
      }) ?? created;
  } else if (body.action === "delete") {
    if (!Array.isArray(body.saveIds) || body.saveIds.length === 0) {
      return NextResponse.json({ error: "saveIds ist erforderlich und darf nicht leer sein." }, { status: 400 });
    }

    // Audit S4: resolve per-OWNER, not a single global "active save" — with auth on, two players
    // each have their own active_saves pointer, so a global lookup could fail to protect the
    // requesting owner's own active save (or block deletion of a save that's actually the other
    // owner's active save). Auth off -> ownerId null -> unchanged global behavior.
    const deleteOwnerId = await resolveSessionOwnerId();
    const activeSave = persistence.getActiveSave(deleteOwnerId);
    // F3 (Notausfahrt-Korrektur, docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md — Chris wörtlich: "franky
    // darf den auch nicht löschen"): der Riegel unten (`activeRoom`) blockt Löschen nur, SOLANGE
    // ein Raum für den Save existiert — danach war Löschen für jeden frei, Gast wie Host. Ein
    // Mehrspieler-Spielstand (`saveMode === "online_4v4"`, dieselbe Erkennung, die auch die
    // Save-Liste für den Modus-Filter benutzt, siehe `enrichSaveSummary` oben) darf NUR sein Host
    // löschen — für immer, nicht nur während der Raum läuft.
    //
    // `createdBy` (save-repository.ts, Spalte existiert bereits für Befund B3 in
    // server-authoritative-write-guard.ts) ist die richtige Größe dafür: sie wird EINMALIG beim
    // Anlegen festgeschrieben und nie wieder verändert. Seit dieser Korrektur stempelt `startRoom`
    // (room-store.ts) sie beim Anlegen des Koop-Saves mit der Host-Identität (Sitzung, wenn Login
    // aktiv ist, sonst ein zufälliger, NICHT erratbarer Platzhalter).
    //
    // OHNE LOGIN gibt es serverseitig KEINE Identität, die Chris von Franky unterscheidet — beide
    // Browser sprechen denselben Server ohne Session-Cookie, `deleteOwnerId` ist für BEIDE `null`
    // und kann nie mit dem (nicht erratbaren) `createdBy` übereinstimmen. Der Save bleibt dann für
    // JEDEN gesperrt statt (wie vor dieser Korrektur) für jeden offen — die einzige Richtung, in
    // die sich "ohne Identität nicht unterscheidbar" sicher auflösen lässt: lieber niemand löscht
    // ihn versehentlich, als dass Franky es könnte. Mit aktivem Login (`OLY_AUTH_ENABLED=1`)
    // funktioniert der Vergleich exakt.
    const enrichedSaves = persistence.listSaves().map(enrichSaveSummary);
    const blockedSaveIds: Array<{ saveId: string; reason: string }> = [];
    const deletionCandidates: string[] = [];
    for (const saveId of body.saveIds) {
      if (activeSave && saveId === activeSave.saveId) {
        blockedSaveIds.push({
          saveId,
          reason: "Der aktive Spielstand kann nicht gelöscht werden — lade zuerst einen anderen.",
        });
        continue;
      }
      const activeRoom = getActiveRoomBySaveId(saveId);
      if (activeRoom) {
        blockedSaveIds.push({
          saveId,
          reason: `Save wird gerade in Online-Room ${activeRoom.roomCode} verwendet.`,
        });
        continue;
      }
      const summary = enrichedSaves.find((entry) => entry.saveId === saveId);
      const isVerifiedHost = deleteOwnerId != null && summary?.createdBy != null && deleteOwnerId === summary.createdBy;
      if (isOnlineSaveMode(summary?.saveMode) && !isVerifiedHost) {
        blockedSaveIds.push({
          saveId,
          reason: "Nur der Host dieses Mehrspieler-Spielstands darf ihn löschen.",
        });
        continue;
      }
      deletionCandidates.push(saveId);
    }

    const deletedSaveIds = persistence.deleteSaves(deletionCandidates);
    const stillMissingSaveIds = deletionCandidates.filter((saveId) => !deletedSaveIds.includes(saveId));
    for (const saveId of stillMissingSaveIds) {
      blockedSaveIds.push({ saveId, reason: "Spielstand wurde nicht gefunden." });
    }

    return NextResponse.json({
      save: null,
      saves: listSavesForMode(persistence, saveMode).map(serializeSaveSummary),
      deletedSaveIds,
      blockedSaveIds,
    });
  } else if (body.action === "assign-team-captain") {
    if (!body.saveId || !body.teamId || !body.playerId) {
      return NextResponse.json({ error: "saveId, teamId and playerId are required." }, { status: 400 });
    }

    const sourceSave = persistence.getSaveById(body.saveId);
    if (!sourceSave) {
      return NextResponse.json({ error: "saveId could not be resolved." }, { status: 404 });
    }

    const team = sourceSave.gameState.teams.find((entry) => entry.teamId === body.teamId);
    if (!team?.humanControlled) {
      return NextResponse.json({ error: "Kapitän kann nur für manuell geführte Teams gesetzt werden." }, { status: 403 });
    }

    // Team-ownership guard: appointing a captain mutates this team's shared save state, so a
    // room participant may only do it for a team they actually control. Mirrors the pattern in
    // app/api/training/route.ts / app/api/team-settings/identity/route.ts.
    const captainWriteAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId: body.saveId,
      teamId: body.teamId,
      action: "team_captain_assign",
      source: "sqlite",
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!captainWriteAuth.allowed) {
      return NextResponse.json({ error: captainWriteAuth.reason }, { status: captainWriteAuth.status });
    }

    let nextGameState: GameState;
    try {
      // KAPITAENS-PROFIL (07.12.): `rolle` "vize" ernennt den Vize; ein zweiter Wechsel mitten in der Saison wird abgelehnt (400 mit Grund).
      nextGameState = setTeamCaptain(sourceSave.gameState, body.teamId, body.playerId, { rolle: body.rolle === "vize" ? "vize" : "kapitaen" });
    } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Kapitän konnte nicht gesetzt werden." },
        { status: 400 },
      );
    }

    vorherigeVersion = sourceSave.gameState.saveVersion;
    save = persistence.saveSingleplayerState(body.saveId, withNormalizedLocalTeamSettings(nextGameState));
    notifyRoomGameplayWrite(captainWriteAuth, {
      saveId: body.saveId,
      teamId: body.teamId,
      action: "team_captain_assign",
      eventType: "save_updated",
      affectedViews: ["home", "team"],
      dryRun: false,
      success: true,
    });
  } else if (body.action === "new-game-flow-step") {
    if (!body.saveId || !NEW_GAME_FLOW_STEP_IDS.includes(body.stepId) || !NEW_GAME_FLOW_STEP_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: "saveId, stepId and status are required." }, { status: 400 });
    }

    const sourceSave = persistence.getSaveById(body.saveId);
    if (!sourceSave) {
      return NextResponse.json({ error: "saveId could not be resolved." }, { status: 404 });
    }

    const now = new Date().toISOString();
    const previousFlow = sourceSave.gameState.seasonState.newGameFlow ?? {
      active: true,
      selectedTeamId: body.selectedTeamId ?? null,
      steps: [],
    };

    // Team-ownership guard: the onboarding wizard tracks per-team steps (appoint_captain,
    // first_transfers, ...), so once a team is known, a room participant may only flip step
    // status for a team they actually control — otherwise a partner could mark the OTHER
    // human's onboarding steps completed/skipped. Steps that fire before any team is selected
    // (e.g. the very first "season_intro") have no team to authorize against yet and stay
    // ungated, unchanged from before this fix.
    const flowStepTeamId = body.selectedTeamId ?? previousFlow.selectedTeamId ?? null;
    let flowStepWriteAuth: ServerRoomWriteAuthorization | null = null;
    if (flowStepTeamId) {
      flowStepWriteAuth = authorizeServerRoomWrite({
        roomCode: body.roomCode,
        participantId: body.participantId,
        seatToken: body.seatToken,
        userId: body.userId,
        saveId: body.saveId,
        teamId: flowStepTeamId,
        action: "new_game_flow_step",
        source: "sqlite",
        dryRun: false,
        activeManagerTeamId: body.activeManagerTeamId,
        activeOwnerId,
        controlMode: body.controlMode,
      });
      if (!flowStepWriteAuth.allowed) {
        return NextResponse.json({ error: flowStepWriteAuth.reason }, { status: flowStepWriteAuth.status });
      }
    }

    // KOOP: pro Raum-Teilnehmer getrennter Fortschritt statt EINES Werts fuer den ganzen Save,
    // siehe `NewGameFlowState.byParticipant` (olyDataTypes.ts) und `applyNewGameFlowStepUpdate`
    // (lib/game/new-game-flow-scope.ts) fuer die Migrationsregel/Begruendung. Der obige Guard
    // kennt den Teilnehmer nur, sobald ein Team bekannt ist (`flowStepTeamId`) — der allererste,
    // team-lose Schritt (`season_intro`) braucht eine eigene, rein lesende Identitaets-Aufloesung
    // ueber Raum-Code + Sitzplatz-Token (keine Schreibrechte-Pruefung, nur "wer schreibt hier").
    let writingParticipantId: string | null = flowStepWriteAuth?.participant?.participantId ?? null;
    if (!writingParticipantId && body.roomCode && body.seatToken) {
      const room = getActiveRoomBySaveId(body.saveId);
      if (room) {
        const role = findSeatByToken(room, body.seatToken);
        writingParticipantId = role ? (room.seats[role]?.participantId ?? null) : null;
      }
    }

    // KOOP-Zweig: getrennter Fortschritt pro Teilnehmer, korrekt aus `isHandled` berechnet (siehe
    // `applyNewGameFlowStepUpdate`). SOLO-Zweig (kein `writingParticipantId`): bewusst NICHT ueber
    // dieselbe Funktion, sondern beim alten, hart codierten `active:true`/`dismissed:false`
    // belassen — das IST das bestehende, bekannt selbstheilende Solo-Verhalten (siehe Kommentar an
    // `applyNewGameFlowStepUpdate`), "Solo bleibt unveraendert" heisst hier woertlich unveraendert.
    const nextSharedFlow = writingParticipantId
      ? applyNewGameFlowStepUpdate({
          previous: sourceSave.gameState.seasonState.newGameFlow,
          participantId: writingParticipantId,
          stepId: body.stepId,
          status: body.status,
          selectedTeamId: body.selectedTeamId,
          stepIds: NEW_GAME_FLOW_STEP_IDS,
          now,
        })
      : (() => {
          const nextSteps = NEW_GAME_FLOW_STEP_IDS.map((stepId) => {
            const stored = previousFlow.steps?.find((step) => step.stepId === stepId);
            if (stepId !== body.stepId) {
              return stored ?? { stepId, status: "open" as const };
            }
            return {
              stepId,
              status: body.status,
              completedAt: body.status === "completed" ? now : (stored?.completedAt ?? null),
              skippedAt: body.status === "skipped" ? now : (stored?.skippedAt ?? null),
            };
          });
          const isHandled = nextSteps.every((step) => step.status === "completed" || step.status === "skipped");
          return {
            ...previousFlow,
            active: true,
            dismissed: false,
            selectedTeamId: body.selectedTeamId ?? previousFlow.selectedTeamId ?? null,
            steps: nextSteps,
            updatedAt: now,
            completedAt: isHandled ? (previousFlow.completedAt ?? now) : (previousFlow.completedAt ?? null),
          };
        })();

    const nextGameState = withNormalizedLocalTeamSettings({
      ...sourceSave.gameState,
      seasonState: {
        ...sourceSave.gameState.seasonState,
        newGameFlow: nextSharedFlow,
      },
    });

    vorherigeVersion = sourceSave.gameState.saveVersion;
    save = persistence.saveSingleplayerState(body.saveId, nextGameState);
    if (flowStepWriteAuth) {
      notifyRoomGameplayWrite(flowStepWriteAuth, {
        saveId: body.saveId,
        teamId: flowStepTeamId,
        action: "new_game_flow_step",
        eventType: "flow_step_changed",
        affectedViews: ["home", "team"],
        dryRun: false,
        success: true,
      });
    }
  } else if (body.action === "contract-negotiation-outcome") {
    if (!body.saveId || !body.summary?.player?.id || !body.summary?.team?.id) {
      return NextResponse.json({ error: "saveId und summary mit Team/Spieler sind erforderlich." }, { status: 400 });
    }

    const sourceSave = persistence.getSaveById(body.saveId);
    if (!sourceSave) {
      return NextResponse.json({ error: "saveId could not be resolved." }, { status: 404 });
    }

    const summary = body.summary;
    const summaryTeam = summary.team;
    const summaryPlayer = summary.player;
    if (!summaryTeam || !summaryPlayer) {
      return NextResponse.json({ error: "summary team/player missing." }, { status: 400 });
    }

    // The negotiation's teamId comes straight from the client-held preview (summary.team.id) —
    // verify it actually names a team in this save before authorizing against it, so a
    // participant can't smuggle a write onto an arbitrary teamId string.
    const negotiationTeam = sourceSave.gameState.teams.find((entry) => entry.teamId === summaryTeam.id);
    if (!negotiationTeam) {
      return NextResponse.json({ error: "team_not_found" }, { status: 404 });
    }

    const negotiationWriteAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId: body.saveId,
      teamId: summaryTeam.id,
      action: "contract_negotiation_outcome",
      source: "sqlite",
      dryRun: false,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!negotiationWriteAuth.allowed) {
      return NextResponse.json({ error: negotiationWriteAuth.reason }, { status: negotiationWriteAuth.status });
    }

    // Der Trotz-Aufschlag (verhandlung-rework.md Abschnitt 9.1) waechst nur monoton. Der
    // Vorwert muss deshalb HIER gelesen werden, nicht im Client: der Client schickt eine
    // Vorschau, und die kennt nur ihre eigene Runde. Ohne den Vorwert fiele der Aufschlag bei
    // jedem Schreiben auf das zurueck, was das aktuelle Angebot gerade rechtfertigt — ein
    // Lowball waere durch ein anschliessend hoeheres Angebot gratis zurueckgenommen.
    const priorNegotiationDraft = (sourceSave.gameState.seasonState.contractNegotiationDrafts ?? []).find(
      (entry) => entry.teamId === summaryTeam.id && entry.playerId === summaryPlayer.id,
    );

    const draft = buildContractNegotiationDraft({
      saveId: body.saveId,
      seasonId: sourceSave.gameState.season.id,
      teamId: summaryTeam.id,
      playerId: summaryPlayer.id,
      playerName: summaryPlayer.name,
      priorDefianceSurchargePct: priorNegotiationDraft?.defianceSurchargePct ?? 0,
      priorGenannteZusage:
        (priorNegotiationDraft?.vertragsKennung ?? null) === (summary.vertragsPunkte?.kennung ?? null) ? priorNegotiationDraft?.genannteZusage : null,
      handgeldBonus: summary.handgeldBonus,
      preview: {
        expectedSalary: summary.expectedSalary ?? null,
        baseExpectedSalary: summary.baseExpectedSalary ?? null,
        demandMultiplier: summary.demandMultiplier ?? null,
        offeredSalary: summary.offeredSalary ?? null,
        offerRatio: summary.offerRatio ?? null,
        contractLength: summary.contractLength,
        contractShape: summary.contractShape ?? "balanced",
        yearlySalarySchedule: summary.yearlySalarySchedule ?? [],
        totalSalary: summary.totalSalary ?? null,
        roundingAdjustment: summary.roundingAdjustment ?? null,
        buyoutCost: summary.buyoutCost ?? null,
        bracket: summary.bracket ?? null,
        teamFit: summary.teamFit ?? null,
        acceptanceScore: summary.acceptanceScore ?? null,
        acceptChance: summary.acceptChance ?? null,
        counterChance: summary.counterChance ?? null,
        rejectChance: summary.rejectChance ?? null,
        contractPreference: summary.contractPreference ?? null,
        demandBreakdown: summary.demandBreakdown ?? [],
        scoreBreakdown: summary.negotiationScoreBreakdown ?? [],
        reasons: summary.negotiationReasons ?? [],
        warnings: [...(summary.negotiationWarnings ?? []), ...(body.extraWarnings ?? [])],
        blockingReasons: summary.negotiationBlockingReasons ?? [],
        // Verdikt und Gegenangebot entscheiden, ob es ein Geld-Wort zu merken gibt (9.3);
        // pendingDefianceSurchargePct ist der Aufschlag, den der Klick jetzt festschreibt (9.1).
        verdict: summary.verdict ?? null,
        counterSalary: summary.counterSalary ?? null,
        counterConditions: summary.counterConditions ?? null,
        pendingDefianceSurchargePct: summary.pendingDefianceSurchargePct ?? 0,
        status: body.status,
      },
    });

    // VERTRAGS_PUNKTE (24.12.): zu welchem Paket das Angebot gehörte (ein anderes Paket ist kein Rückzieher).
    if (summary.vertragsPunkte) draft.vertragsKennung = summary.vertragsPunkte.kennung;

    const currentDrafts = sourceSave.gameState.seasonState.contractNegotiationDrafts ?? [];
    const nextGameState = withNormalizedLocalTeamSettings({
      ...sourceSave.gameState,
      seasonState: {
        ...sourceSave.gameState.seasonState,
        contractNegotiationDrafts: [
          draft,
          ...currentDrafts.filter((entry) => entry.draftId !== draft.draftId),
        ],
      },
    });

    // DRAFT_VERHANDLUNG (24.12.): eine Absage beim Draft-Pick sperrt den Spieler bis zum naechsten eigenen Zug.
    const draftZustand = ligaDraftDieserSaison(nextGameState);
    const absageVerdikt = summary.verdict;
    const stand =
      draftZustand && draftZustand.status !== "fertig" && body.status === "rejected_bad_experience" && draftVerhandlungAktivFuer(nextGameState) &&
      (absageVerdikt === "reject_lowball" || absageVerdikt === "reject_not_about_money" || absageVerdikt === "reject_affront")
        ? { ...nextGameState, seasonState: { ...nextGameState.seasonState, ligaDraft: merkeDraftAbsage(draftZustand, summaryTeam.id, summaryPlayer.id, absageVerdikt) } }
        : nextGameState;

    // Draft-Vorrechnen (24.12.): die Verhandlungsrunde kommt direkt vor dem Pick und ändert nichts, was die KI-Teams lesen.
    const negotiationSaveId = body.saveId;
    save = mitVorrechnungsKette(negotiationSaveId, () => persistence.saveSingleplayerState(negotiationSaveId, stand), true);
    notifyRoomGameplayWrite(negotiationWriteAuth, {
      saveId: body.saveId,
      teamId: summaryTeam.id,
      action: "contract_negotiation_outcome",
      eventType: "save_updated",
      affectedViews: ["home", "team", "market"],
      dryRun: false,
      success: true,
    });
  }

  return NextResponse.json({
    // Kapitän und Flow-Schritt: die Version vor dem eigenen Schreiben (lib/foundation/server-version.ts).
    vorherigeVersion,
    save: save
      ? {
          saveId: save.saveId,
          name: save.name,
          saveVersion: save.gameState.saveVersion,
        }
      : null,
    saves: listSavesForMode(persistence, saveMode).map(serializeSaveSummary),
  });
}
function withNormalizedLocalTeamSettings(gameState: GameState): GameState {
  return withNormalizedTeamStrategyProfiles(
    withNormalizedTeamControlSettings(
      withNormalizedTeamGeneralManagers(withNormalizedTeamIdentityOverrides(gameState)),
    ),
  );
}
