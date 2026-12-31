import { bucheKlubMoral } from "@/lib/klub/klub-buch";
import "@/lib/morale/beschwerde-gehalt-server";
import { beendeFaelligeLeihen } from "@/lib/leihe/leihe";
import { fuehreKiVormerkenAus } from "@/lib/ai/ki-vormerken";
import { merkeMittelRundeOffen } from "@/lib/ai/ki-mittelrunde";
import { fuehreKiNachwuchsAus } from "@/lib/ai/ai-nachwuchs-service";
import { verfalleUnbestaetigte } from "@/lib/market/abschluss-bestaetigung";
import { sichereKiZahlungsfaehigkeit } from "@/lib/finance/saison-kredit";
import { ereignisseNachSpieltag } from "@/lib/ereignisse/takt";
import { stelleRollenSicher, zaehleAusfaelle } from "@/lib/morale/wort-zaehlt";
import { bucheVersprechenTruhen } from "@/lib/ausruestung/ausruestung-helden";
import { managerKarussellNachSpieltag } from "@/lib/season/manager-karussell";
import { klubGedaechtnisFortschreiben } from "@/lib/klub/klub-beziehung";
import { menschenNachSpieltag } from "@/lib/season/menschen-nach-spieltag";
import { formLenkungFuerSpieltag } from "@/lib/morale/form-lenken";
import { marketingAktionenNachSpieltag } from "@/lib/marketing/marketing-aktionen-takt";
import { zeitungBeimSpieltagswechsel } from "@/lib/zeitung/archiv";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { fuehreVertragsMitteAbgabenAus } from "@/lib/contracts/vertrags-mitte";
import { gleicheTransferGeldAbUndSpeichere } from "@/lib/market/transfer-geld-sofort";
import { fuehreVorvertraegeAus } from "@/lib/market/vorvertrag";
import { fuehreKiAngeboteAus } from "@/lib/market/ki-angebote";
import { gesammeltSpeichern, istNurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { fuehreAuslandsKaufRunde, fuehreWinterMarktRunde, winterMarktGemeinsam } from "@/lib/ai/ki-ausland-runde";
import { fuehreNachrueckRunden } from "@/lib/ai/mehr-wechsel-runden";
import { fuehreStreuRunde } from "@/lib/ai/angebots-streuung";
import { fuehreKiNachfassenAus } from "@/lib/market/ki-nachfassen";
import { legeKiAngeboteImAbschluss } from "@/lib/market/ki-kaeufer-ablauf";
import { fuehreKaufVormerkungenAus } from "@/lib/market/kauf-vormerkung";
import { kalenderSperrtSpieltag } from "@/lib/season/kalender-sperre";
import { fuehreAuslandsAngeboteAus } from "@/lib/schatten/auslands-angebote";
import { fuehreAuslandsKaderSicherungAus } from "@/lib/schatten/schatten-spielstand";
import { schattenWertungNachSpieltag } from "@/lib/schatten/schatten-wertung-spielstand";
import { fuehreVerkaufsVormerkungenAus } from "@/lib/market/verkauf-vormerkung";
import { fuehreKiTransferlisteAus } from "@/lib/market/transferliste-ki-service";
import { fuehreKiFehlkaufAus } from "@/lib/ai/ki-fehlkauf";
import { fuehreKiVermittlerAus } from "@/lib/market/spielervermittler-ki-service";
import { fuehreKarriereEntscheidungenAus, karriereAusBeimAbschluss } from "@/lib/alter/karriere-ende-spieltag";
import { fuehreVermittlerSucheAus } from "@/lib/market/spielervermittler-markt";
import { advancePlayerFormState, isFormMoralEnabled } from "@/lib/morale/form-moral-modifikator";
import type { Fixture, GameLogEntry, GameState, LineupDraft, MatchdayAdvanceLogRecord, PlayerMoraleState } from "@/lib/data/olyDataTypes";
import { fuehreKiVereinslosSofortAus } from "@/lib/ai/ai-vereinslos-sofort-service";
import { fuelleKiNotkader } from "@/lib/ai/ai-notkader-service";
import { bauKiRehaBeiSpieltagsabschluss } from "@/lib/ai/ai-reha-bau-service";
import { repariereDelegierteGebaeude } from "@/lib/ai/gm-delegiert-reparaturen";
import { bauKiAusBaufreigabeBeiKassensturz } from "@/lib/ai/ai-baufreigabe-bau-service";
import { bauKiAusUeberschussBeiKassensturz } from "@/lib/ai/ai-ueberschuss-bau-service";
import { bauKiGeldBeiSpieltagsabschluss } from "@/lib/ai/ki-geld-bau";
import { bauKiArenaBeiSpieltagsabschluss } from "@/lib/arena/arena-ki";
import { fuehreAssistentAus } from "@/lib/assistent/assistent-lauf";
import { fuehreKiVerlaengerungenInSaisonAus } from "@/lib/contracts/ki-verlaengerung-in-saison";
import { fuehreKiFruehVerlaengerungenAus } from "@/lib/contracts/ki-frueh-verlaengerung";
import { reevaluateAiTrainingModesForMatchday } from "@/lib/ai/ai-training-mode-reevaluation-service";
import { ueberlastungsAbzuegeFuerSpieltag } from "@/lib/training/spieltag-training";
import { assessPlayerMorale, buildMoraleLookupIndex } from "@/lib/morale/player-morale-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { requireLocalPersistedSave } from "@/lib/persistence/resolve-local-save";
import { advanceScoutIntelTick } from "@/lib/scouting/facility-scout-pipeline-service";
import { lerneAusDuellen } from "@/lib/scouting/scout-duell-wissen";
import { fuehreScoutAuftraegeMitChefscout } from "@/lib/scouting/scout-chefscout";
import { advancePlayerPotentialRevealTick } from "@/lib/progression/player-potential-service";
import { maybeGenerateSponsorEvents } from "@/lib/sponsor/sponsor-event-service";
import { bucheSpieltagFinanzen } from "@/lib/finance/finanzen-je-spieltag-buchung";
import { bucheFaelligeAbloeseRaten } from "@/lib/finance/abloese-raten";
import { bucheKlauselnImAbschluss } from "@/lib/finance/klauseln-abschluss";
import { bucheKassensturzNachSpieltag } from "@/lib/finance/vorstand-baufreigabe-kassensturz";
import { verfalleKiKreditAnfragen } from "@/lib/ai/ki-kredit-anfrage";
import { beantworteTermineDerKi, erzeugeTermine } from "@/lib/sponsors/sponsor-topf-termine";
import { zeichneZielVerlauf } from "@/lib/sponsors/sponsor-sterne-verlauf";
import { aktualisiereKiMerkliste } from "@/lib/ai/ki-merkliste";
import { aktualisiereKlubPlaene } from "@/lib/ai/klub-plan";
import { aktualisiereKaeuferGebote, kaeuferGeboteFensterNach } from "@/lib/ai/kaeufer-gebot";
import { meldeAbschlussSchritt } from "@/lib/season/abschluss-fortschritt";
import { aktualisiereMarktForderung, marktForderungFensterNach } from "@/lib/contracts/gehalts-markt-spielstand";
import { aktualisiereSelbstAngebote } from "@/lib/contracts/selbstangebot-spielstand";
import { buildFrozenValuationSnapshot } from "@/lib/season/frozen-valuation-snapshot";
import { isMatchdayResultFullyCommitted } from "@/lib/season/season-discipline-schedule";

export const ADVANCE_MATCHDAY_CONFIRM_TOKEN = "ADVANCE_LOCAL_MATCHDAY";

export type MatchdayProgressParams = {
  saveId: string;
  seasonId: string;
  source?: "sqlite" | "prisma";
  dryRun?: boolean;
  execute?: boolean;
  confirm?: string;
};

export type MatchdayProgressResult = {
  ok: boolean;
  source: "sqlite" | "prisma";
  dryRun: boolean;
  applied: boolean;
  canApply: boolean;
  blockingReasons: string[];
  warnings: string[];
  scope: {
    saveId: string;
    seasonId: string;
    currentMatchdayId: string;
    nextMatchdayId: string | null;
  };
  summary: {
    currentMatchdayIndex: number;
    nextMatchdayIndex: number | null;
    currentMatchdayLabel: string;
    nextMatchdayLabel: string | null;
    lockedLineups: number;
    resolvedFixtures: number;
    resultApplied: boolean;
    standingsApplied: boolean;
    cashApplied: boolean;
  };
  duplicateDetected: boolean;
  auditLogId: string | null;
};

type PreparedMatchdayProgress = {
  source: "sqlite" | "prisma";
  dryRun: boolean;
  saveId: string;
  seasonId: string;
  currentMatchdayId: string;
  currentMatchdayIndex: number;
  currentMatchdayLabel: string;
  nextMatchdayId: string | null;
  nextMatchdayIndex: number | null;
  nextMatchdayLabel: string | null;
  lockedLineups: LineupDraft[];
  resolvedFixtures: Fixture[];
  blockingReasons: string[];
  warnings: string[];
  duplicateDetected: boolean;
  existingAuditLog: MatchdayAdvanceLogRecord | null;
  resultApplied: boolean;
  standingsApplied: boolean;
  cashApplied: boolean;
};

/**
 * KI-Merkliste (21.11.): beim Spieltagsabschluss neu rechnen. Eine reine Info-Liste darf den Abschluss nie aufhalten; scheitert die
 * Rechnung, bleibt die alte Liste stehen und die Warnung steht im Log.
 */
/**
 * KLUB-PLAN (K2, Stempel `klubPlanRegel`, nur neue Spiele): plant die KI-Klubs neu, deren Lage sich geändert hat (`klubPlanAnlaesse`). Läuft vor Merkliste
 * und Käufer-Geboten, die ihm folgen. Ohne Regel ein No-Op; eine Störung hält den Abschluss nie auf.
 */
function berechneKlubPlaeneBeimAbschluss(gameState: GameState): GameState {
  try {
    return aktualisiereKlubPlaene(gameState);
  } catch (error) {
    console.warn("[klub-plan] beim Spieltagsabschluss uebersprungen:", error);
    return gameState;
  }
}

function berechneKiMerklisteBeimAbschluss(gameState: GameState, saveId: string): GameState {
  try {
    return aktualisiereKiMerkliste(gameState, saveId);
  } catch (error) {
    console.warn("[ki-merkliste] Neuberechnung beim Spieltagsabschluss uebersprungen:", error);
    return gameState;
  }
}

/**
 * KÄUFER-BEWERTUNG (KB1a, 19.12.): die Gebote der KI-Teams für die Fenster nach dem mittleren und dem letzten Spieltag. Nur mit Stempel
 * `kaeuferGebot` neu UND `OLY_VERHANDLUNG=neu` (Standard aus: dieselbe Referenz); schreibt nur `seasonState.kiGebote`, bucht nichts.
 * Eine Störung hält den Abschluss nie auf.
 */
function berechneKaeuferGeboteBeimAbschluss(gameState: GameState, saveId: string, spieltagNr: number): GameState {
  try {
    if (!kaeuferGeboteFensterNach(spieltagNr, gameState.season.matchdayIds?.length ?? 0)) return gameState;
    return aktualisiereKaeuferGebote(gameState, saveId);
  } catch (error) {
    console.warn("[kaeufer-gebot] Gebote beim Abschluss uebersprungen:", error);
    return gameState;
  }
}

/**
 * GEHALTSMARKT (20.12.): Lernen am Markt am Ende der Fenster (Saisonmitte, letzter Spieltag). Nur mit Stempel `gehaltsMarkt` neu UND `OLY_VERHANDLUNG=neu`
 * (Standard aus: dieselbe Referenz); schreibt nur `seasonState.marktForderung`. Eine Störung hält den Abschluss nie auf.
 */
function lerneAmMarktBeimAbschluss(gameState: GameState, spieltagNr: number): GameState {
  try {
    if (!marktForderungFensterNach(spieltagNr, gameState.season.matchdayIds?.length ?? 0)) return gameState;
    // VERTRAGSLOSE BIETEN SICH SELBST AN (20.12.): nach dem Lernen am Markt, mit dem neuen Faktor (eigener Stempel `vertragsloseAngebot`, sonst dieselbe Referenz).
    return aktualisiereSelbstAngebote(aktualisiereMarktForderung(gameState));
  } catch (error) {
    console.warn("[gehalts-markt] Lernen am Markt beim Abschluss uebersprungen:", error);
    return gameState;
  }
}

/**
 * SCOUTING-AUFTRÄGE (13.12.): Chefscout, KI-Aufträge, Sichtung, Auto-Wunschliste und Gerüchte nach dem Spieltag. Hier (Server) und nicht im
 * Scouting-Dienst, weil die Bedarfsrechnung der KI an der Persistenz hängt und der Dienst auch im Browser-Bundle liegt. Ohne Stempel dieselbe
 * Referenz; eine Störung hält den Abschluss nie auf (jeder Schritt warnt selbst).
 */
function scoutAuftraegeNachSpieltag(gameState: GameState, matchdayId: string): GameState {
  try {
    const next = fuehreScoutAuftraegeMitChefscout(gameState, { matchdayId });
    // Ein gelungener Lauf löscht den vermerkten Fehler (nur wenn einer da war, sonst bleibt die Referenz).
    return next.seasonState.scoutLetzterFehler ? { ...next, seasonState: { ...next.seasonState, scoutLetzterFehler: null } } : next;
  } catch (error) {
    console.warn("[scout-auftraege] Spieltag uebersprungen:", error);
    // Nicht still schlucken (19.12.): der Grund steht im Spielstand, die Aufträge-Seite zeigt „Scouting heute nicht gelaufen“.
    const meldung = (error instanceof Error ? error.message : String(error)).slice(0, 200);
    return { ...gameState, seasonState: { ...gameState.seasonState, scoutLetzterFehler: { matchdayId, meldung, zeit: new Date().toISOString() } } };
  }
}

/**
 * KENNENLERNEN IM DUELL (21.12., lib/scouting/scout-duell-wissen.ts, Stempel `scoutDuell`): wer an diesem Spieltag gegen ein Team angetreten ist, kennt dessen eingesetzte Spieler etwas besser.
 * Ohne Stempel dieselbe Referenz; eine Störung hält den Abschluss nie auf.
 */
function scoutDuelleNachSpieltag(gameState: GameState, matchdayId: string): GameState {
  try {
    return lerneAusDuellen(gameState, matchdayId);
  } catch (error) {
    console.warn("[scout-duell] Spieltag uebersprungen:", error);
    return gameState;
  }
}

function normalizeSource(source?: string) {
  return source === "prisma" ? "prisma" : "sqlite";
}

// Audit S4: gameplay writes must never silently fall back to "the active save" — an unresolved
// saveId (missing, stale, or belonging to another player) now throws instead of quietly
// redirecting the matchday advance to a different save while still reporting success.
function resolveLocalSave(persistence: PersistenceService, saveId: string) {
  return requireLocalPersistedSave(persistence, saveId).save;
}

function buildIdempotencyKey(scope: { saveId: string; seasonId: string; currentMatchdayId: string; nextMatchdayId: string | null }) {
  return `matchday-advance:${scope.saveId}:${scope.seasonId}:${scope.currentMatchdayId}:${scope.nextMatchdayId ?? "season-end"}`;
}

function buildAuditLogId(scope: { saveId: string; seasonId: string; currentMatchdayId: string; nextMatchdayId: string | null }) {
  return `matchday-advance-audit__${scope.saveId}__${scope.seasonId}__${scope.currentMatchdayId}__${scope.nextMatchdayId ?? "season-end"}`;
}

function createSeasonLog(message: string): GameLogEntry {
  return {
    id: `season-log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type: "season",
    message,
    createdAt: new Date().toISOString(),
  };
}

function buildCurrentMoraleState(gameState: GameState, matchdayId?: string): PlayerMoraleState[] {
  // Ligaweite Neuberechnung ueber ~320 Kader-Eintraege: den Lookup-Index EINMAL
  // bauen statt pro Spieler linear ueber players/rosters/teams/moraleState zu
  // scannen (players allein ~3000 Eintraege → vorher ~1 Mio Vergleiche/Matchday).
  const index = buildMoraleLookupIndex(gameState);
  const rosteredPlayerIds = new Set(gameState.rosters.map((roster) => roster.playerId));
  const vorherJeSpieler = new Map((gameState.playerMoraleState ?? []).map((entry) => [entry.playerId, entry.morale] as const));
  const activeRows = gameState.rosters
    .map((roster) => assessPlayerMorale({ gameState, playerId: roster.playerId, teamId: roster.teamId, index }))
    .filter((entry): entry is NonNullable<ReturnType<typeof assessPlayerMorale>> => Boolean(entry))
    .map((assessment) => ({
      playerId: assessment.playerId,
      teamId: assessment.teamId,
      morale: assessment.morale,
      visibleMood: assessment.visibleMood,
      lastUpdatedSeasonId: assessment.lastUpdatedSeasonId,
      inactiveSeasons: 0,
      reasons: assessment.reasons,
      contractIntent: assessment.contractIntent,
      ...(assessment.ereignisPunkte ? { ereignisPunkte: assessment.ereignisPunkte } : {}),
      ...(assessment.abschiedPunkte ? { abschiedPunkte: assessment.abschiedPunkte } : {}),
      ...(matchdayId && vorherJeSpieler.has(assessment.playerId)
        ? { vorher: { morale: vorherJeSpieler.get(assessment.playerId)!, matchdayId } }
        : {}),
    }));

  const inactiveRows = (gameState.playerMoraleState ?? []).filter((entry) => !rosteredPlayerIds.has(entry.playerId));
  return [...activeRows, ...inactiveRows];
}

async function prepareMatchdayProgress(
  params: MatchdayProgressParams,
  persistence: PersistenceService,
): Promise<PreparedMatchdayProgress> {
  const source = normalizeSource(params.source);
  const dryRun = params.execute ? false : params.dryRun ?? true;

  if (source === "prisma") {
    return {
      source,
      dryRun,
      saveId: params.saveId,
      seasonId: params.seasonId,
      currentMatchdayId: "",
      currentMatchdayIndex: 0,
      currentMatchdayLabel: "—",
      nextMatchdayId: null,
      nextMatchdayIndex: null,
      nextMatchdayLabel: null,
      lockedLineups: [],
      resolvedFixtures: [],
      blockingReasons: ["Prisma/Supabase mode is read-only. Matchday progress is only allowed in the local SQLite test save."],
      warnings: [],
      duplicateDetected: false,
      existingAuditLog: null,
      resultApplied: false,
      standingsApplied: false,
      cashApplied: false,
    };
  }

  const save = resolveLocalSave(persistence, params.saveId);
  const { gameState } = save;
  const season = gameState.season;
  const currentMatchdayId = gameState.matchdayState.matchdayId;
  const currentMatchdayIndex = season.matchdayIds.findIndex((matchdayId) => matchdayId === currentMatchdayId);
  if (currentMatchdayIndex < 0) {
    throw new Error(`Current matchday ${currentMatchdayId} is not part of season ${season.id}.`);
  }

  const currentMatchdayOrdinal = currentMatchdayIndex + 1;
  const nextMatchdayId = season.matchdayIds[currentMatchdayIndex + 1] ?? null;
  const nextMatchdayIndex = nextMatchdayId ? currentMatchdayOrdinal + 1 : null;
  const currentMatchdayLabel = `Spieltag ${currentMatchdayOrdinal}`;
  const nextMatchdayLabel = nextMatchdayIndex ? `Spieltag ${nextMatchdayIndex}` : null;
  const idempotencyKey = buildIdempotencyKey({ saveId: save.saveId, seasonId: params.seasonId, currentMatchdayId, nextMatchdayId });
  const existingAuditLog =
    (gameState.seasonState.matchdayAdvanceLogs ?? []).find((entry) => entry.payload.idempotencyKey === idempotencyKey) ?? null;
  const duplicateDetected = existingAuditLog != null;

  const hasAnyResultRow = (gameState.seasonState.matchdayResults ?? []).some(
    (entry) => entry.seasonId === params.seasonId && entry.matchdayId === currentMatchdayId,
  );
  // Ein D1-Teil-Commit legt schon eine `matchdayResults`-Zeile an (die Arena bucht D1 und D2
  // einzeln) -- `hasAnyResultRow` allein haelt einen halben Spieltag faelschlich fuer fertig
  // und liesse den Wechsel zu, OHNE dass D2 je gebucht wird. Danach ist der Spieltag schon
  // weitergeschaltet und D2 aus der normalen Ansicht nicht mehr nachholbar: alle Spieler, die
  // in D2 standen, fehlen fuer diesen Spieltag dauerhaft in `playerDisciplinePerformances` --
  // sichtbar u. a. als ein zu niedriger `appearances`-Wert in Moral/Forderungen.
  const resultFullyCommitted = hasAnyResultRow && isMatchdayResultFullyCommitted(gameState, currentMatchdayId);
  const resultApplied = resultFullyCommitted;
  const standingsApplied = (gameState.seasonState.standingsApplyLogs ?? []).some(
    (entry) => entry.seasonId === params.seasonId && entry.matchdayId === currentMatchdayId,
  );
  const cashApplied = (gameState.seasonState.cashPrizeApplyLogs ?? []).some(
    (entry) => entry.seasonId === params.seasonId && entry.matchdayId === currentMatchdayId,
  );

  const lockedLineups = (gameState.seasonState.lineupDrafts ?? []).filter(
    (entry) => entry.seasonId === params.seasonId && entry.matchdayId === currentMatchdayId,
  );
  const resolvedFixtures = (gameState.seasonState.schedule ?? []).filter((fixture) => fixture.matchdayId === currentMatchdayId);

  const blockingReasons: string[] = [];
  if (!hasAnyResultRow) blockingReasons.push("result_apply_missing_for_current_matchday");
  else if (!resultFullyCommitted) blockingReasons.push("result_apply_incomplete_missing_d2_for_current_matchday");
  if (!standingsApplied) blockingReasons.push("standings_apply_missing_for_current_matchday");
  if (duplicateDetected) blockingReasons.push("duplicate_matchday_advance_for_current_scope");
  // A missing next matchday is the normal season-end path. The writer below
  // already resolves the current matchday and leaves the save on season end.

  return {
    source,
    dryRun,
    saveId: save.saveId,
    seasonId: params.seasonId,
    currentMatchdayId,
    currentMatchdayIndex: currentMatchdayOrdinal,
    currentMatchdayLabel,
    nextMatchdayId,
    nextMatchdayIndex,
    nextMatchdayLabel,
    lockedLineups,
    resolvedFixtures,
    blockingReasons,
    warnings: [],
    duplicateDetected,
    existingAuditLog,
    resultApplied,
    standingsApplied,
    cashApplied,
  };
}

function buildResult(prepared: PreparedMatchdayProgress, input: { applied: boolean; auditLogId?: string | null }): MatchdayProgressResult {
  return {
    ok: prepared.blockingReasons.length === 0 || input.applied,
    source: prepared.source,
    dryRun: prepared.dryRun,
    applied: input.applied,
    canApply: prepared.blockingReasons.length === 0,
    blockingReasons: prepared.blockingReasons,
    warnings: prepared.warnings,
    scope: {
      saveId: prepared.saveId,
      seasonId: prepared.seasonId,
      currentMatchdayId: prepared.currentMatchdayId,
      nextMatchdayId: prepared.nextMatchdayId,
    },
    summary: {
      currentMatchdayIndex: prepared.currentMatchdayIndex,
      nextMatchdayIndex: prepared.nextMatchdayIndex,
      currentMatchdayLabel: prepared.currentMatchdayLabel,
      nextMatchdayLabel: prepared.nextMatchdayLabel,
      lockedLineups: prepared.lockedLineups.length,
      resolvedFixtures: prepared.resolvedFixtures.length,
      resultApplied: prepared.resultApplied,
      standingsApplied: prepared.standingsApplied,
      cashApplied: prepared.cashApplied,
    },
    duplicateDetected: prepared.duplicateDetected,
    auditLogId: input.auditLogId ?? null,
  };
}

function writeLocalMatchdayAdvance(prepared: PreparedMatchdayProgress, persistence: PersistenceService) {
  meldeAbschlussSchritt("Spieltag auswerten");
  const save = resolveLocalSave(persistence, prepared.saveId);
  const now = new Date().toISOString();
  const nextSeasonState = {
    ...save.gameState.seasonState,
    schedule: save.gameState.seasonState.schedule.map((fixture) =>
      fixture.matchdayId === prepared.currentMatchdayId ? { ...fixture, status: "resolved" as const } : fixture,
    ),
    lineupDrafts: (save.gameState.seasonState.lineupDrafts ?? []).map((draft) =>
      draft.seasonId === prepared.seasonId && draft.matchdayId === prepared.currentMatchdayId
        ? { ...draft, status: "resolved" as const, updatedAt: now }
        : draft,
    ),
    matchdayAdvanceLogs: [
      ...(save.gameState.seasonState.matchdayAdvanceLogs ?? []),
      {
        id: buildAuditLogId({
          saveId: prepared.saveId,
          seasonId: prepared.seasonId,
          currentMatchdayId: prepared.currentMatchdayId,
          nextMatchdayId: prepared.nextMatchdayId,
        }),
        saveId: prepared.saveId,
        seasonId: prepared.seasonId,
        fromMatchdayId: prepared.currentMatchdayId,
        toMatchdayId: prepared.nextMatchdayId,
        action: "advance",
        payload: {
          idempotencyKey: buildIdempotencyKey({
            saveId: prepared.saveId,
            seasonId: prepared.seasonId,
            currentMatchdayId: prepared.currentMatchdayId,
            nextMatchdayId: prepared.nextMatchdayId,
          }),
          lockedLineups: prepared.lockedLineups.length,
          resolvedFixtures: prepared.resolvedFixtures.length,
          resultApplied: prepared.resultApplied,
          standingsApplied: prepared.standingsApplied,
          cashApplied: prepared.cashApplied,
        },
        createdAt: now,
      } satisfies MatchdayAdvanceLogRecord,
    ],
  };

  const nextGameStateOhneFinanzen: GameState = maybeGenerateSponsorEvents(
    advancePlayerPotentialRevealTick(scoutDuelleNachSpieltag(scoutAuftraegeNachSpieltag(advanceScoutIntelTick({
      gameState: {
        ...save.gameState,
        gamePhase: prepared.nextMatchdayId ? "season_active" : "season_completed",
        season: {
          ...save.gameState.season,
          currentMatchday: prepared.nextMatchdayIndex ?? save.gameState.season.currentMatchday,
        },
        seasonState: nextSeasonState,
        playerMoraleState: buildCurrentMoraleState(save.gameState, prepared.currentMatchdayId),
        // Form-Prototyp (17.11., Standard AUS): ohne OLY_FORM_MORAL=1 kommt das Feld nicht hinzu.
        ...(isFormMoralEnabled()
          ? {
              playerFormState: advancePlayerFormState(
                save.gameState,
                prepared.currentMatchdayId,
                undefined,
                // Regel E (Training je Spieltag): Ueberlastung drueckt die Form gering, mit Grund im Verlauf.
                ueberlastungsAbzuegeFuerSpieltag(save.gameState, prepared.currentMatchdayId),
                // Spur Menschen M9a (26.12., Teil „form“): Lieblingsdisziplin, Frische, Pause, Formwoche; ohne Regel `null`.
                formLenkungFuerSpieltag(save.gameState, prepared.currentMatchdayId),
              ),
            }
          : {}),
        matchdayState: {
          matchdayId: prepared.nextMatchdayId ?? prepared.currentMatchdayId,
          status: prepared.nextMatchdayId ? "planning" : "resolved",
          pendingTeamIds: prepared.nextMatchdayId ? save.gameState.teams.map((team) => team.teamId) : [],
          resolvedFixtureIds: [],
        },
        logs: [
          ...save.gameState.logs,
          createSeasonLog(
            prepared.nextMatchdayId
              ? `${prepared.currentMatchdayLabel} abgeschlossen. Weiter zu ${prepared.nextMatchdayLabel}.`
              : `${prepared.currentMatchdayLabel} abgeschlossen. Kein weiterer Matchday konfiguriert.`,
          ),
        ],
      },
      phase: "matchday",
      matchdayId: prepared.currentMatchdayId,
    }), prepared.currentMatchdayId), prepared.currentMatchdayId)),
    prepared.saveId,
  );
  // FINANZEN JE SPIELTAG (22.11., docs/design/finanzen-je-spieltag-22-11.md): Gehalt, Sponsor-Basis, Gebaeude-Einnahme
  // und -Unterhalt dieses Spieltags, fuer alle Teams gleich und idempotent je Spieltag. Ohne Saison-Stempel unveraendert.
  // ABLOESE-RATEN (21.12., lib/finance/abloese-raten.ts): die Raten zur Saisonmitte werden mit dem Mittelspieltag gebucht (Kasse des Kaeufers runter, des Verkaeufers rauf), idempotent je Rate.
  // KLUB-VERHAELTNIS (23.12.): Moral-Schnitt der Saison mitzaehlen (nur mit Stempel, sonst dieselbe Referenz).
  const nextGameStateNachFinanzen: GameState = bucheKlubMoral(bucheKlauselnImAbschluss(bucheFaelligeAbloeseRaten(bucheSpieltagFinanzen(nextGameStateOhneFinanzen, prepared.currentMatchdayId), prepared.currentMatchdayId), prepared.currentMatchdayId), prepared.currentMatchdayId);
  // SAISON_KREDIT (22.12., Stempel `saisonKredit`): nach dem Buchen schaut jedes KI-Team auf seine Vorschau bis Saisonende; zeigt sie ins Minus, leiht es
  // EINMAL den ganzen Betrag (ohne Stempel dieselbe Referenz). Vor dem Kassensturz: wer geliehen hat, bekommt keine Baufreigabe.
  const nextGameStateNachSaisonKredit: GameState = sichereKiZahlungsfaehigkeit(nextGameStateNachFinanzen).gameState;
  // KASSENSTURZ DES VORSTANDS (13.12., lib/finance/vorstand-baufreigabe-kassensturz.ts): nach Spieltag 5, 10 und 15, wenn die Kasse dieses Spieltags steht.
  // Baufreigabe fuer Gebaeude und Arena je Team; Stempel `vorstandBaufreigabe`, ohne Regel oder Termin dieselbe Referenz.
  const nextGameStateKassensturz: GameState = bucheKassensturzNachSpieltag(nextGameStateNachSaisonKredit, prepared.currentMatchdayId).gameState;
  // KI-KREDITANFRAGEN (18.12., lib/ai/ki-kredit-anfrage.ts): was der Mensch bis zum Abschluss dieses Spieltags nicht beantwortet hat, verfaellt,
  // und das KI-Team leiht sich beim naechstbesten Angebot. Ohne offene Anfrage dieselbe Referenz.
  const nextGameStateGebucht: GameState = verfalleKiKreditAnfragen(nextGameStateKassensturz, prepared.currentMatchdayId);
  // SPONSORENTERMIN (24.11., lib/sponsors/sponsor-topf-termine.ts): neue Termine nach diesem Spieltag; KI-Teams, passive Teams und
  // delegierte Menschen beantworten sie sofort, wer selbst fuehrt, entscheidet auf der Sponsorenseite. Ohne Topf-Stempel dieselbe Referenz.
  // STERNE (07.12.): der Stand des Sponsorziels nach diesem Spieltag (Verlauf auf der Seite, Postfach bei 50 %, Erfuellung, Gefahr).
  const spieltagNr = (nextGameStateGebucht.season.matchdayIds ?? []).indexOf(prepared.currentMatchdayId) + 1;
  // EREIGNISSE (22.12., lib/ereignisse/takt.ts, Stempel `ereignisse`): Zusagen abrechnen, Fristen schliessen, Briefe fuer den naechsten Spieltag. Ohne Stempel dieselbe Referenz.
  // WORT_ZAEHLT (28.12.): verpasste Spieltage merken und neuen Vertraegen ihre Rolle geben, vor den Briefen.
  const nextGameStateWort: GameState = stelleRollenSicher(zaehleAusfaelle(nextGameStateGebucht, save.gameState, spieltagNr));
  const nextGameStateEreignisse: GameState = ereignisseNachSpieltag(nextGameStateWort, {
    saveId: prepared.saveId,
    gewertet: spieltagNr,
    naechster: prepared.nextMatchdayId ? spieltagNr + 1 : null,
  });
  // MARKETING-AKTIONEN (26.12., lib/marketing/marketing-aktionen-takt.ts): KI-Wahl, am Blockende Ausgleich Werbetopf. Ohne Wahl dieselbe Referenz.
  // TRUHEN FUER GEHALTENE VERSPRECHEN (26.12., P11, lib/ausruestung/ausruestung-helden.ts): nach der Abrechnung der Zusagen. Ohne Kalender dieselbe Referenz.
  const nextGameStateVersprechen: GameState = bucheVersprechenTruhen(nextGameStateEreignisse, prepared.currentMatchdayId);
  const nextGameStateMarketing: GameState = marketingAktionenNachSpieltag(nextGameStateVersprechen, {
    saveId: prepared.saveId,
    gewertet: spieltagNr,
    naechster: prepared.nextMatchdayId ? spieltagNr + 1 : null,
  });
  const nextGameStateZiel: GameState = zeichneZielVerlauf(
    beantworteTermineDerKi(erzeugeTermine(nextGameStateMarketing, spieltagNr), { saveId: prepared.saveId }),
    spieltagNr,
  );
  // SCHNELL-WERTUNG DER AUSLANDSKLUBS (T4, 20.12., lib/schatten/schatten-wertung-spielstand.ts, Stempel `schattenWertung`): die 160 Klubs der Schatten-Welt spielen diesen Spieltag
  // mit, nur mit Zahlen (Tabelle, Ergebnisse, PP je Spieler). Im Speicher, im selben Schreibvorgang wie der Spieltag; ohne Welt oder Regel dieselbe Referenz, Fehler werden dort gefangen.
  const nextGameStateSchatten: GameState = schattenWertungNachSpieltag(nextGameStateZiel, prepared.currentMatchdayId);
  // SPUR MENSCHEN (26.12., lib/season/menschen-nach-spieltag.ts, Stempel `menschenRegel`): Beziehungen, Gespraech, Derby, Karriere-Vorzeichen, Chronik, Bewaehrung.
  // Nach allem, was der Spieltag gebucht hat, damit Merkliste, Bewertung und Arenabote es sehen. Ohne Stempel oder Teile dieselbe Referenz.
  const nextGameStateMenschen: GameState = menschenNachSpieltag(nextGameStateSchatten, {
    saveId: prepared.saveId,
    matchdayId: prepared.currentMatchdayId,
    gewertet: spieltagNr,
    naechster: prepared.nextMatchdayId ? spieltagNr + 1 : null,
  });
  // KLUB_GEDAECHTNIS (27.12., lib/klub/klub-beziehung.ts): fälligen Saisonwechsel nachholen und Kredit-Taten buchen. Vor dem Karussell: Die Tat merkt sich, wer heute noch im Amt ist. Ohne Stempel dieselbe Referenz.
  const nextGameStateGedaechtnis: GameState = klubGedaechtnisFortschreiben(nextGameStateMenschen);
  // MANAGER-KARUSSELL (27.12., lib/season/manager-karussell.ts, Stempel `managerKarussell`): höchstens eine Entlassung bei den KI-Klubs.
  // Vor Merkliste und Geboten, damit der neue Manager sie schon prägt. Ohne Stempel oder Anlass dieselbe Referenz.
  const nextGameState: GameState = managerKarussellNachSpieltag(nextGameStateGedaechtnis, {
    saveId: prepared.saveId,
    matchdayId: prepared.currentMatchdayId,
    gewertet: spieltagNr,
    naechster: prepared.nextMatchdayId ? spieltagNr + 1 : null,
  });

  // Season-End (kein weiterer Matchday = MD10 abgeschlossen): OVR/MVS/PPs/MW + Sale-Factor-Bracket
  // über den vollen MD10-Kader-Pool EINFRIEREN. Der Snapshot wird auf dem eben gebauten
  // season_completed-State berechnet (noch OHNE frozenValuationSnapshot → Gates rechnen live) und
  // sorgt dafür, dass spätere Verkäufe/Roster-Änderungen die Werte der übrigen Spieler nicht mehr
  // verschieben.
  const gameStateMitPlan = berechneKlubPlaeneBeimAbschluss(nextGameState);
  const gameStateMitMerkliste = lerneAmMarktBeimAbschluss(berechneKaeuferGeboteBeimAbschluss(berechneKiMerklisteBeimAbschluss(gameStateMitPlan, prepared.saveId), prepared.saveId, spieltagNr), spieltagNr);
  // FENSTER ZUR SAISONMITTE: die KI-Einkaufsrunde steht ab diesem Schreibvorgang als „offen“ im Spielstand, damit sie einen Neustart ueberlebt.
  const gewerteterStand: GameState = prepared.nextMatchdayId
    ? merkeMittelRundeOffen(gameStateMitMerkliste)
    : {
        ...gameStateMitMerkliste,
        seasonState: {
          ...gameStateMitMerkliste.seasonState,
          frozenValuationSnapshot: buildFrozenValuationSnapshot(gameStateMitMerkliste),
        },
      };

  // ARENABOTE (23.12., lib/zeitung/archiv.ts): die Ausgabe des abgeschlossenen Spieltags wird eingefroren (Stand, den die Leser nach dem
  // Spieltag gesehen haben), Vertrags- und Bau-Ereignisse bekommen ihren Spieltag. Reine Anzeige.
  // KARRIEREENDE DURCH VERLETZUNG (lib/alter/karriere-aus.ts): vor der Zeitung, damit es in der Ausgabe dieses Spieltags steht.
  let mitKarriereAus = gewerteterStand;
  try {
    mitKarriereAus = karriereAusBeimAbschluss(save.saveId, gewerteterStand);
  } catch (error) {
    console.warn("[karriere-aus] beim Abschluss uebersprungen:", error);
  }
  const finalGameState = zeitungBeimSpieltagswechsel(save.gameState, mitKarriereAus, { saveId: save.saveId, matchdayId: prepared.currentMatchdayId });
  persistence.saveSingleplayerState(save.saveId, finalGameState);

  // HIER WIRD NUR DER SPIELTAG GESCHRIEBEN — die KI-Aufstellungen fuer den neuen
  // Spieltag entstehen NICHT mehr an dieser Stelle.
  //
  // Sie liefen frueher direkt hier mit, damit die Arena von Anfang an ein volles Feld
  // sieht. Das Erzeugen fuer 32 Teams kostet aber gemessen 15-21 s und machte damit den
  // Loewenanteil des Spieltagsabschlusses aus (82 % von 46,7 s) — Wartezeit, die der
  // Spieler vor einer stehenden Oberflaeche absitzt, obwohl der Spieltagswechsel selbst
  // laengst geschrieben ist.
  //
  // Auf Wunsch von Chris laeuft das Aufwaermen jetzt im HINTERGRUND, sobald der Spieler
  // wieder im Saisonstand ist: `POST /api/lineups/legacy/ai-batch-prewarm`, angestossen
  // vom Spieltags-Auto-Run im Cockpit. Das Netz darunter bleibt unveraendert bestehen —
  // der Spieltags-Lauf (`matchday-auto-run-service`) und das Speichern der eigenen
  // Aufstellung rufen den Batch ohnehin selbst auf und holen fehlende Aufstellungen nach.
  // Bleibt der Hintergrundlauf aus (Abbruch, Reload, Fehler), aendert sich also nichts an
  // der Korrektheit, nur am Zeitpunkt.
  if (prepared.nextMatchdayId) {
    // DER TRAININGSMODUS STEHT, BEVOR IRGENDEINE VORSCHAU GERECHNET WIRD.
    //
    // Die Neubewertung der KI-Trainingsmodi (Fatigue-Schoner) lief frueher mitten im
    // `matchday-auto-run-service` — also NACH der Vorschau, die die Arena dem Spieler
    // gezeigt hatte, und direkt VOR dem Buchen. Genau die Bauart einer zweiten
    // Rechenstelle: der Modus wanderte, die Moral wanderte mit (Trainingswunsch erfuellt
    // oder nicht, siehe `training-mode-demand-service`), und der Moral-Multiplikator
    // wanderte in den Score. GEMESSEN in der Fixture von
    // `tests/matchday-auto-run-service.test.ts`: 280 von 320 gebuchten Spielerzeilen
    // wichen von der gezeigten Vorschau ab, im Mittel um 0,16, maximal um 1,0 Punkte —
    // Verletzte wie Gesunde gleichermassen.
    //
    // Hier ist der richtige Ort: der vorige Spieltag ist abgerechnet, seine Fatigue steht
    // (das ist genau das Signal, auf das der Schoner schauen soll), und der neue Spieltag
    // hat noch keine Aufstellung, keine Vorberechnung und keine gezeigte Zahl. Ab hier
    // sehen KI-Aufstellung, Arena-Vorschau, Buchung und Fatigue-Akkumulation DENSELBEN
    // Modus. Der Aufruf bleibt SYNCHRON, obwohl das Aufstellen ausgelagert wurde: er ist
    // vergleichsweise billig, und der Modus muss stehen, bevor irgendetwas ihn liest —
    // auch der Hintergrund-Batch liest ihn mit.
    try {
      reevaluateAiTrainingModesForMatchday({ saveId: save.saveId, persistence });
    } catch {
      // Ein Fehlschlag darf den Spieltagswechsel niemals kippen — der Wechsel ist
      // bereits persistiert. Ohne Neubewertung bleibt der bisherige Modus stehen.
    }
    // ASSISTENT FUER DIE ROUTINE (26.12., P12, lib/assistent/): Menschen-Teams mit Vorgaben (nur Spiele mit Saisonkalender); wie die
    // Neubewertung oben VOR allem, was den Trainingsmodus liest. Ohne Vorgaben ein No-Op.
    try {
      fuehreAssistentAus({ saveId: save.saveId, persistence });
    } catch (error) {
      console.warn("[assistent] beim Abschluss uebersprungen:", error);
    }
    // GEBAEUDE AN DEN GM ABGEGEBEN (31.12.): Reparaturen vor allem, was aus derselben Kasse baut.
    try {
      repariereDelegierteGebaeude({ saveId: save.saveId, persistence });
    } catch (error) {
      console.warn("[gm] Reparaturen beim Abschluss uebersprungen:", error);
    }
    // KI-REHA IM LAUFENDEN SPIEL (21.11., docs/design/ki-schonung-reha-analyse-21-11.md R4): die KI baut Gebaeude
    // sonst nur in der Preseason, und der Reha-Score haengt an Vorsaison-Verletzungen. Hier prueft jedes KI-Team
    // (und jedes Menschen-Team mit delegiertem Bereich Gebaeude) hoechstens EINE Recovery-Center-Stufe je Spieltag.
    try {
      bauKiRehaBeiSpieltagsabschluss({ saveId: save.saveId, persistence });
    } catch {
      // Wie oben: ein Fehlschlag kippt den bereits persistierten Spieltagswechsel nicht.
    }
    // KI BAUT GELDGEBAEUDE (24.12., Stempel `gebaeudeWerte`, lib/ai/ki-geld-bau.ts): Fanshop und Marketing-Zentrale, die sich in vier Saisons bezahlen; ohne Regel ein No-Op.
    try {
      bauKiGeldBeiSpieltagsabschluss({ saveId: save.saveId, persistence });
    } catch {
      // Wie oben: ein Fehlschlag kippt den bereits persistierten Spieltagswechsel nicht.
    }
    // KI NUTZT DIE BAUFREIGABE (13.12., lib/ai/ai-baufreigabe-bau-service.ts): direkt nach dem Kassensturz (Spieltag 5, 10, 15) baut jedes KI-Team
    // (und jedes Menschen-Team mit delegiertem Bereich Gebaeude) hoechstens eine Stufe aus seiner Baufreigabe; ohne Regel oder Termin ein No-Op.
    try {
      bauKiAusBaufreigabeBeiKassensturz({ saveId: save.saveId, matchdayId: prepared.currentMatchdayId, persistence });
    } catch {
      // Wie oben: ein Fehlschlag kippt den bereits persistierten Spieltagswechsel nicht.
    }
    // KI BAUT AUS DEM UEBERSCHUSS (21.12., Stempel `gebaeudeUeberschuss`, lib/ai/ai-ueberschuss-bau-service.ts): nach dem Kassensturz stecken KI-Teams mit Ueberschuss (Kasse ueber 2,5 x Ruecklage
    // plus 5 % der Einnahmen) bis zu 50 % davon je Saison in Fanshop, Marketing/Sponsoren und Stadion. Ohne Stempel oder Termin ein No-Op.
    try {
      bauKiAusUeberschussBeiKassensturz({ saveId: save.saveId, matchdayId: prepared.currentMatchdayId, persistence });
    } catch {
      // Wie oben: ein Fehlschlag kippt den bereits persistierten Spieltagswechsel nicht.
    }
    // KI-ARENA-AUSBAU (22.11., docs/design/arena-tickets-medaillen-22-11.md): wo der Schnitt der letzten drei Heimspiele bei 90 % liegt und sich der Ausbau
    // in vier Saisons bezahlt, baut die KI nach denselben Regeln wie der Mensch (Kasse, Obergrenze, harte Vorstands-Freigabe).
    try {
      bauKiArenaBeiSpieltagsabschluss({ saveId: save.saveId, persistence });
    } catch {
      // Wie oben: ein Fehlschlag kippt den bereits persistierten Spieltagswechsel nicht.
    }
    // KI-VERLAENGERUNG IM LAUFENDEN SPIEL (21.11., docs/design/verlaengerung-in-saison-21-11.md): dieselbe Entscheidung wie im
    // Saisonende-Tick, nur fuer Vertraege mit Laufzeit 1, einmal je Spieler und Saison, an einem festen Spieltag je Spieler.
    // Das neue Gehalt gilt ab dem naechsten Spieltag; gebucht wird am Saisonende anteilig (`inSaisonVerlaengerung`).
    try {
      fuehreKiVerlaengerungenInSaisonAus({ saveId: save.saveId, persistence });
    } catch {
      // Wie oben: ein Fehlschlag kippt den bereits persistierten Spieltagswechsel nicht.
    }
    // VORZEITIG (Chris 23.12., Stempel `fruehVerlaengern`): Stars und Talente mit Restvertrag. Eigener Schritt, damit ein Fehler den anderen nicht mitnimmt.
    try {
      fuehreKiFruehVerlaengerungenAus({ saveId: save.saveId, persistence });
    } catch {
      // Wie oben.
    }
    // KI-NOTKADER (22.12., Stempel `kiNotkader`): ein KI-Team unter dem Pflichtkader (11) wird vor dem Spieltag mit Vereinslosen aufgefuellt, auch ausserhalb des Fensters.
    // Ohne Stempel `neu` ein No-Op; ein Fehlschlag kippt den bereits persistierten Spieltagswechsel nicht.
    try {
      fuelleKiNotkader({ saveId: save.saveId, persistence });
    } catch {
      // Wie oben: ein Fehlschlag kippt den bereits persistierten Spieltagswechsel nicht.
    }
    // VEREINSLOS_SOFORT (22.12., Stempel `vereinslosSofort`): wie der Mensch holt die KI Vertragslose auch bei geschlossenem Fenster, vor allem bei Verletzungsnot,
    // selten zur Verstaerkung. Ohne Regel ein No-Op; ein Fehlschlag kippt den bereits persistierten Spieltagswechsel nicht.
    try {
      fuehreKiVereinslosSofortAus({ saveId: save.saveId, persistence });
    } catch {
      // Wie oben: ein Fehlschlag kippt den bereits persistierten Spieltagswechsel nicht.
    }
  }

  // ABSCHLUSS_BESTAETIGUNG (22.12., Stempel `abschlussBestaetigung`): ist gerade ein Transferfenster zu Ende gegangen, verfaellt Unbestaetigtes. Vor allen
  // Transferschritten, damit frisch Geeinigtes (Vorvertrag unten) bis zum naechsten Fensterende stehen bleibt. Ohne Regel ein No-Op.
  try {
    const vorVerfall = persistence.getSaveById(save.saveId);
    if (vorVerfall) {
      const nachVerfall = verfalleUnbestaetigte(vorVerfall.gameState);
      if (nachVerfall !== vorVerfall.gameState) persistence.saveSingleplayerState(save.saveId, nachVerfall, { status: vorVerfall.status });
    }
  } catch {
    // Wie oben: der Spieltagswechsel steht bereits.
  }
  // VORVERTRAG (22.12., lib/market/vorvertrag.ts, Stempel `vorvertrag`): auslaufende Spieler werden ab Saisonmitte direkt angesprochen; Bedenkzeit, Gegenangebot
  // des eigenen KI-Klubs, Entscheidung und neue KI-Angebote. Auch beim letzten Spieltag (dann entscheiden alle offenen). Ohne Regel ein No-Op.
  try {
    fuehreVorvertraegeAus({ saveId: save.saveId, persistence });
  } catch {
    // Wie oben: der Spieltagswechsel steht bereits.
  }
  // KARRIEREENDE (A4, 21.12., Stempel `karriereEnde`): ist die Saisonmitte (Spieltag 10) gebucht, entscheiden die Charaktere mit erreichtem Karriereende-Alter, ob sie noch ein Jahr
  // dranhaengen (je Saison einmal, vor dem Fenster zur Saisonmitte, Verkauf bleibt erlaubt). Ohne Regel ein No-Op; ein Fehler kippt den Spieltagswechsel nicht.
  try {
    fuehreKarriereEntscheidungenAus({ saveId: save.saveId, persistence });
  } catch {
    // Wie oben: der Spieltagswechsel steht bereits.
  }
  // KI-FEHLKAUF (22.12., lib/ai/ki-fehlkauf.ts, Stempel `kiFehlkauf`): ab einigen Spieltagen gibt ein KI-Klub einen verpickten Spieler frueh ab (Liste, fester Verkauf an einen KI-Klub, gewechselt im
  // Fenster). Vor der Transferliste, damit er dort gleich steht. Ohne Regel ein No-Op; ein Fehler kippt den bereits persistierten Spieltagswechsel nicht.
  try {
    fuehreKiFehlkaufAus({ saveId: save.saveId, persistence });
  } catch (error) {
    console.warn("[ki-fehlkauf] beim Abschluss uebersprungen:", error);
  }
  // TRANSFERLISTE (TL1, 19.12., Stempel `transferlisteRegel`): die KI-Teams tragen ein, wen sie abgeben wollen; nie beim Klick.
  // Ohne aktive Regel ein No-Op; ein Fehler kippt den bereits persistierten Spieltagswechsel nicht.
  try {
    fuehreKiTransferlisteAus({ saveId: save.saveId, persistence });
  } catch {
    // Wie oben: der Spieltagswechsel steht bereits.
  }
  // SPIELERVERMITTLER (19.12., Stempel `spielervermittler`): KI-Teams mit zu vollem Kader schicken ihre Ueberzaehligen zum Vermittler (Zusage, geht im
  // naechsten Fenster raus). Nie beim Klick; ohne aktive Regel ein No-Op; ein Fehler kippt den Spieltagswechsel nicht.
  try {
    fuehreKiVermittlerAus({ saveId: save.saveId, persistence });
  } catch {
    // Wie oben: der Spieltagswechsel steht bereits.
  }
  // VERMITTLER-ANGEBOTE (Chris 19.12. 23:17): wer den Vermittler beauftragt hat, bekommt die Angebote innerhalb eines Spieltags, nicht erst im Fenster.
  try {
    fuehreVermittlerSucheAus({ saveId: save.saveId, persistence });
  } catch {
    // Wie oben: der Spieltagswechsel steht bereits.
  }
  // VORGEMERKTE VERKAEUFE (18.12., lib/market/verkauf-vormerkung.ts, Stempel `transferMitte`): ist jetzt ein Verkaufsfenster offen (Saisonmitte
  // oder Saisonende), gehen die vorgemerkten Spieler zum Wert dieses Zeitpunkts. Die Fensterlogik der KI laeuft danach (siehe unten).
  // Ohne Vormerkung ein No-Op; ein Fehler kippt den bereits persistierten Spieltagswechsel nicht.
  meldeAbschlussSchritt("Verkäufe und Vormerkungen");
  try {
    fuehreVerkaufsVormerkungenAus({ saveId: save.saveId, persistence });
  } catch {
    // Wie oben: der Spieltagswechsel steht bereits.
  }
  // VORGEMERKTE KAEUFE (18.12., lib/market/kauf-vormerkung.ts): im Fenster zur Saisonmitte, nach den Verkaeufen (Kasse) und vor der KI.
  try {
    fuehreKaufVormerkungenAus({ saveId: save.saveId, persistence, durchgang: "vor_angeboten", abgangFolgt: true });
  } catch {
    // Wie oben.
  }
  meldeAbschlussSchritt("KI-Klubs machen Angebote");
  // ANGEBOTE ZWISCHEN TEAMS (20.12., lib/market/angebot-vorgang.ts, Stempel `angebotVorgang`): die Verkaeufer-KI antwortet auf offene Angebote, die Fristen der
  // Menschen laufen, und ist das Fenster offen, laufen die angenommenen Wechsel (Hoechstgebot zuerst). Vor dem KI-Lauf, damit der Kaderplatz dort schon fehlt.
  // Ohne Regel oder ohne Vorgang ein No-Op; ein Fehler kippt den bereits persistierten Spieltagswechsel nicht.
  // KI-ANGEBOTE (V3, 21.12., lib/market/ki-angebote.ts, Stempel `kiAngebote`): die KI-Teams legen aus ihren Geboten (`kiGebote`) echte Angebote an Teams an, damit Spieler direkt von Team zu Team
  // wechseln und nicht nur ueber den freien Markt. Sie stehen vor dem Antworten und Ausfuehren unten. Ohne Regel ein No-Op.
  try {
    gesammeltSpeichern(save.saveId, () => fuehreKiAngeboteAus({ saveId: save.saveId, persistence }));
  } catch {
    // Wie oben.
  }
  meldeAbschlussSchritt("Klubs verhandeln");
  try {
    // KI ALS KAEUFER (S6, Stempel `kiKaeufer`): die KI-Klubs legen aus ihren Geboten neue Angebote an; unten antwortet der Vorgang (Verkaeufer-KI und Kaeufer-KI im Wechsel).
    // GESAMMELT_SPEICHERN: je Block wird der Spielstand einmal geschrieben statt bei jeder Buchung (lib/persistence/gesammelt-speichern.ts).
    gesammeltSpeichern(save.saveId, () => {
      legeKiAngeboteImAbschluss({ saveId: save.saveId, persistence });
      fuehreAngeboteAus({ saveId: save.saveId, persistence, abschluss: true, auslandFolgt: true });
    });
    // MEHR_WECHSEL: wer leer ausging, nimmt noch im selben Fenster das naechstbeste Ziel.
    meldeAbschlussSchritt("Nachrücker und Auslandskäufe");
    gesammeltSpeichern(save.saveId, () => fuehreNachrueckRunden({ saveId: save.saveId, persistence }));
  } catch {
    // Wie oben.
  }
  // KI_BEOBACHTER (K3, lib/market/ki-nachfassen.ts): wer eine Absage bekam, legt nach, vertagt oder sagt ab. Vor der Streuung, damit dieser Klub zuerst dran ist.
  try {
    gesammeltSpeichern(save.saveId, () => fuehreKiNachfassenAus({ saveId: save.saveId, persistence }));
  } catch (error) {
    console.warn("[ki-nachfassen] beim Abschluss uebersprungen:", error);
  }
  // ANGEBOTS_STREUUNG (lib/ai/angebots-streuung.ts): ausserhalb der Fenster bietet ein Teil der KI-Klubs; gewechselt wird erst im naechsten Fenster.
  try {
    gesammeltSpeichern(save.saveId, () => fuehreStreuRunde({ saveId: save.saveId, persistence }));
  } catch (error) {
    console.warn("[angebots-streuung] Runde beim Abschluss uebersprungen:", error);
  }
  // KI_DIREKT_AUSLAND: erst NACH dem Handel in der Liga schauen die KI-Klubs ins Ausland, mit dem, was an Geld und Kaderplatz uebrig ist.
  try {
    // GEMEINSAMER_MARKT: zur Saisonmitte wartet sie, bis die Verkaeufe ans Ausland durch sind (unten).
    const stand = persistence.getSaveById(save.saveId);
    if (stand && !winterMarktGemeinsam(stand.gameState)) gesammeltSpeichern(save.saveId, () => fuehreAuslandsKaufRunde({ saveId: save.saveId, persistence }));
  } catch {
    // Wie oben.
  }
  // KI VORMERKT (19.12., lib/ai/ki-vormerken.ts, Stempel `kiVormerken`): ist KEIN Kauffenster offen, merken die KI-Teams freie Wunschziele ihrer Merkliste
  // in derselben Liste vor wie der Mensch (gedrosselt, nie beim Klick). Ausgefuehrt wird im naechsten Fenster. Ohne Regel ein No-Op.
  try {
    fuehreKiVormerkenAus({ saveId: save.saveId, persistence });
  } catch {
    // Wie oben.
  }
  meldeAbschlussSchritt("Auslandsangebote und Nachwuchs");
  // KI_NACHWUCHS (22.12., lib/ai/ai-nachwuchs-service.ts, Stempel `kiNachwuchs`): KI-Klubs holen junge Vereinslose, mit dem Geld und dem Kaderplatz, die nach dem Handel uebrig sind.
  // Ohne Regel ein No-Op; ein Fehlschlag kippt den bereits persistierten Spieltagswechsel nicht.
  try {
    gesammeltSpeichern(save.saveId, () => fuehreKiNachwuchsAus({ saveId: save.saveId, persistence }));
  } catch {
    // Wie oben.
  }
  // AUSLANDSANGEBOTE (T5 bis T7, 19.12., lib/schatten/auslands-angebote.ts, Stempel `auslandsAngebote`): Frist, neue Welle (KI antwortet sofort,
  // Menschen im Postfach), angenommene Angebote im offenen Fenster vollziehen; vor dem KI-Lauf, damit der Platz im Kader dort schon fehlt.
  // Ohne Regel oder Welt ein No-Op; ein Fehler kippt den bereits persistierten Spieltagswechsel nicht.
  try {
    fuehreAuslandsAngeboteAus({ saveId: save.saveId, persistence });
  } catch {
    // Wie oben.
  }
  meldeAbschlussSchritt("Verträge und Transferliste");
  // GEMEINSAMER_MARKT (28.12., lib/ai/ki-ausland-runde.ts, Stempel `gemeinsamerMarkt`): zur Saisonmitte kaufen die KI-Klubs erst jetzt, mit dem Geld und den
  // Plaetzen aus den Verkaeufen ans Ausland, Liga und Ausland in einer Rechnung. Ohne Regel oder Fenster ein No-Op.
  try {
    gesammeltSpeichern(save.saveId, () => fuehreWinterMarktRunde({ saveId: save.saveId, persistence }));
  } catch (error) {
    console.warn("[gemeinsamer-markt] Winterrunde beim Abschluss uebersprungen:", error);
  }
  // VERTRAGS_MITTE (Stempel `vertragsMitte`): letzter Ausweg Spielervermittler fuer Nicht-Verlaengerte, erst NACH allen Angeboten aus Liga und Ausland.
  // Ohne Regel oder ausserhalb der Saisonmitte ein No-Op; ein Fehler kippt den bereits persistierten Spieltagswechsel nicht.
  // Steht fuer einen Menschen die Winterpause an, kommt der letzte Ausweg erst an ihrem Ende (lib/season/winterpause-wirkung.ts).
  try {
    if (!kalenderSperrtSpieltag(finalGameState)) fuehreVertragsMitteAbgabenAus({ saveId: save.saveId, persistence });
  } catch (error) {
    console.warn("[vertrags-mitte] letzter Ausweg beim Abschluss uebersprungen:", error);
  }
  // FESTE VERKÄUFE und KADER_AM_WECHSEL (22.12.): jetzt sind alle Abgaenge des Fensters gebucht; Einigungen, die auf einen angenommenen Verkauf
  // oder auf einen Platz im Kader gewartet haben, kommen noch dran.
  try {
    const nachlauf = fuehreAngeboteAus({ saveId: save.saveId, persistence, abschluss: false, nurAusfuehren: true });
    fuehreKaufVormerkungenAus({ saveId: save.saveId, persistence });
    // Gibt ein Auslandsklub erst im Nachlauf ab, kommt seine Kader-Sicherung noch einmal.
    if (nachlauf.some((e) => e.ergebnis === "ausgefuehrt")) fuehreAuslandsKaderSicherungAus({ saveId: save.saveId, persistence });
  } catch {
    // Wie oben.
  }
  // TRANSFER_GELD_SOFORT (22.12., Stempel `transferGeldSofort`): nach allen Transferschritten fliesst das Geld fuer neu geeinigte Wechsel; was geplatzt ist, geht zurueck.
  gleicheTransferGeldAbUndSpeichere({ saveId: save.saveId, persistence });
  // LEIHE (KM6): „bis zum Winter“ endet mit der Hinrunde; Leihen einer alten Saison sind vorbei.
  try {
    const stand = persistence.getSaveById(save.saveId);
    const zurueck = stand ? beendeFaelligeLeihen(stand.gameState) : null;
    if (stand && zurueck && zurueck !== stand.gameState) persistence.saveSingleplayerState(save.saveId, zurueck, { status: stand.status });
  } catch (error) {
    console.warn("[leihe] Rueckgabe beim Abschluss uebersprungen:", error);
  }
  // FENSTER ZUR SAISONMITTE, KI-SEITE: Kaufen und Verkaufen der KI-Teams laeuft im Hintergrund an, sobald das Fenster offen ist.
  try {
    // Dynamisch und losgeloest: der KI-Lauf haengt am schweren Markt-Stack und dauert Minuten; der Spieltagswechsel wartet nicht.
    // Aus dem Rechen-Thread nie (er schreibt nicht): dann startet ihn `abschluss-nebenlauf.ts` nach dem Schreiben.
    if (!istNurImSpeicher()) void import("@/lib/ai/ai-preseason-background-service")
      .then((modul) => modul.starteKiMittelFensterLaufImHintergrund({ saveId: save.saveId, persistence, logPrefix: "[matchday-advance]" }))
      .catch(() => undefined);
  } catch {
    // Wie oben.
  }

  return finalGameState.seasonState.matchdayAdvanceLogs?.[(finalGameState.seasonState.matchdayAdvanceLogs?.length ?? 0) - 1] ?? null;
}

export async function previewMatchdayAdvance(
  params: MatchdayProgressParams,
  persistence: PersistenceService = createPersistenceService(),
): Promise<MatchdayProgressResult> {
  const prepared = await prepareMatchdayProgress(params, persistence);
  return buildResult(prepared, { applied: false, auditLogId: prepared.existingAuditLog?.id ?? null });
}

export async function executeMatchdayAdvance(
  params: MatchdayProgressParams,
  persistence: PersistenceService = createPersistenceService(),
): Promise<MatchdayProgressResult> {
  const prepared = await prepareMatchdayProgress(
    {
      ...params,
      execute: true,
      dryRun: false,
    },
    persistence,
  );

  if (prepared.source === "prisma") {
    return buildResult(prepared, { applied: false, auditLogId: null });
  }

  if (prepared.blockingReasons.length > 0) {
    return buildResult(prepared, { applied: false, auditLogId: prepared.existingAuditLog?.id ?? null });
  }

  if (params.confirm !== ADVANCE_MATCHDAY_CONFIRM_TOKEN) {
    return {
      ...buildResult(prepared, { applied: false, auditLogId: null }),
      ok: false,
      canApply: false,
      blockingReasons: ["Missing explicit confirm token for execute."],
    };
  }

  // TEMPO (22.12.): der ganze Abschluss rechnet Gleiches nur einmal (`rechen-merker.ts`) und schreibt den Spielstand einmal statt nach jedem
  // Schritt (`gesammelt-speichern.ts`). Beides setzt voraus, dass `writeLocalMatchdayAdvance` synchron bleibt.
  const auditLog = gesammeltSpeichern(prepared.saveId, () => mitRechenMerker(() => writeLocalMatchdayAdvance(prepared, persistence)));

  return {
    ...buildResult(prepared, { applied: true, auditLogId: auditLog?.id ?? null }),
    ok: true,
    dryRun: false,
    canApply: true,
    blockingReasons: [],
  };
}
