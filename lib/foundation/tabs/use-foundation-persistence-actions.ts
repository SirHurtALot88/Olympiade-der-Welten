"use client";

import { setzeStandSchutz, uebernimmServerVersion, versionFuerWartendesSpeichern } from "@/lib/foundation/server-version";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { ligaDraftLaeuft } from "@/lib/draft/liga-draft-modell";
import { applyCompactSeasonArchiveSentinelIfNeeded } from "@/lib/foundation/apply-compact-season-archive-sentinel";
import { invalidatePlayerAttributeSheetCache } from "@/lib/foundation/hydrate-player-attribute-sheet";
import { invalidatePlayerProfileSessionCache } from "@/lib/foundation/player-profile-session-cache";
import { invalidateTeamProfileSessionCache } from "@/lib/foundation/team-profile-session-cache";
import {
  buildAutoPersistContentSignature,
  merkeAutoPersistSignatur,
  type AutoPersistSignatur,
  buildFoundationPersistPutBody,
  putFoundationGameState,
} from "@/lib/foundation/tabs/use-foundation-persist";
import {
  normalizeFoundationSaveMode,
  type FoundationSaveMode,
} from "@/lib/persistence/foundation-save-mode";
import type { SaveSummary } from "@/lib/persistence/types";
import { erzeugeUebernahmeMerker, ladeMitZweitemVersuch, ladeStandAntwort, standGrundlageKennung } from "@/lib/persistence/stand-delta/client";
import { describeRoomWriteError, isStaleSaveVersionError } from "@/lib/room/parse-room-write-context";
import { readFoundationRoomContextFromLocation, type FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import { mitAltenListen } from "@/lib/foundation/teil-speichern";
import {
  sendeTeilAenderung,
  teamFuerTeil,
  TEIL_SPEICHERN_VERZOEGERUNG_MS,
  TeilSpeicherStand,
  teilWartezeitMs,
} from "@/lib/foundation/teil-speichern-client";
import { merkeListenUnveraendert } from "@/lib/foundation/nachlade-version";
import { resolveScopedNewGameFlow } from "@/lib/game/new-game-flow-scope";
import type {
  FoundationReadMeta,
  FoundationReadSource,
  FoundationView,
  SaveActionRequest,
} from "@/lib/foundation/tabs/foundation-page-types";
import { TRANSFER_MARKET_INITIAL_RENDER_LIMIT } from "@/lib/foundation/tabs/foundation-page-types";
import type { ActiveManagerTeamSource } from "@/lib/foundation/tabs/foundation-page-types";
import {
  normalizeLoadedFoundationGameState,
  persistFoundationManagerTeamId,
  persistFoundationSaveMode,
  resolveFoundationTeamId,
  readStoredFoundationManagerTeamId,
  resolvePreferredFoundationTeamContext,
  syncFoundationSaveIdInUrl,
  syncFoundationTeamIdInUrl,
  withNormalizedLocalTeamSettings,
  type syncFoundationViewInUrl,
} from "@/lib/foundation/tabs/foundation-page-module-helpers";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import type { TrainingClassDraft, TrainingModeDraft } from "@/lib/foundation/tabs/foundation-page-types";
import { foundationFetchWithRetry } from "@/lib/foundation/foundation-fetch-with-retry";
import { ohneUeberlappung } from "@/lib/foundation/ohne-ueberlappung";
import { darfSeiteNeuLaden, SpeicherWiederholung } from "@/lib/foundation/speicher-wiederholung";
import { istStandAbgleichPausiert, sollStandNachladen, STAND_ABGLEICH_TAKT_MS } from "@/lib/foundation/stand-abgleich";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { FoundationPanelId } from "@/lib/foundation/foundation-navigation-history";
import type {
  FacilityUpgradeSummary,
  FoundationAiLineupBatchApplyResponse,
  FoundationAiMarketPlanApplyResponse,
  FoundationAiMarketPlanPreviewResponse,
  FoundationAiNeedsPicksCompareResponse,
  FoundationAiPickAuditResetResponse,
  FoundationAiPreseasonAutomationResponse,
  FoundationAiSellPreviewResponse,
  FoundationAiTransferPreviewResponse,
  FoundationApplySummary,
  FoundationAutoRosterFillResponse,
  FoundationMatchdayAutoRunSummary,
  FoundationMatchdayMvpScoringResponse,
  FoundationPrizePreviewResponse,
  FoundationResolvePreviewResponse,
  FoundationSeasonManagementResponse,
  FoundationSeasonSnapshotSummary,
  FoundationSeasonStandingsOverviewResponse,
  FoundationSeasonStartResetResponse,
  FoundationStandingsPreviewResponse,
  FoundationTransferHistoryResponse,
  FoundationTransferRecapResponse,
  FoundationTransfermarktResponse,
  FoundationWholeSeasonDryRunSummary,
  PreSeasonWorkflowSummaryResponse,
  SeasonCompletionSummaryResponse,
  SeasonTransitionSummaryResponse,
  TransfermarktBuyPreviewSubject,
  TransfermarktBuyRequestContext,
  TransfermarktBuySummary,
  TransfermarktSellPreviewSubject,
  TransfermarktSellSummary,
} from "@/lib/foundation/tabs/foundation-page-types";

/** `beiUnveraendert`: hat sich seit dem letzten Laden nichts geaendert, wird nichts neu gesetzt, sondern nur das hier gerufen. */
export type LadeSaveOptionen = { compactInitial?: boolean; beiUnveraendert?: () => void };

type SpielstandAntwort = {
  save?: { saveId: string; name?: string; gameState: GameState };
  saves?: SaveSummary[];
  _meta?: FoundationReadMeta;
};

export type FoundationSaveScopedFeedSetters = {
  setMarketFeed: Dispatch<SetStateAction<FoundationTransfermarktResponse | null>>;
  setMarketRenderLimit: Dispatch<SetStateAction<number>>;
  setMarketLoadingMore: Dispatch<SetStateAction<boolean>>;
  setMarketBuyPreview: Dispatch<SetStateAction<TransfermarktBuySummary | null>>;
  setMarketBuyPreviewContext: Dispatch<SetStateAction<TransfermarktBuyRequestContext | null>>;
  setMarketBuyError: Dispatch<SetStateAction<string | null>>;
  setMarketBuySuccess: Dispatch<SetStateAction<string | null>>;
  setMarketBuySubject: Dispatch<SetStateAction<TransfermarktBuyPreviewSubject | null>>;
  setFoundationPanel: Dispatch<SetStateAction<FoundationPanelId>>;
  setMarketSellPreview: Dispatch<SetStateAction<TransfermarktSellSummary | null>>;
  setMarketSellError: Dispatch<SetStateAction<string | null>>;
  setMarketSellSuccess: Dispatch<SetStateAction<string | null>>;
  setMarketSellSubject: Dispatch<SetStateAction<TransfermarktSellPreviewSubject | null>>;
  setMarketSellRiskAcknowledged: Dispatch<SetStateAction<boolean>>;
  setMarketAiPreviewFeed: Dispatch<SetStateAction<FoundationAiTransferPreviewResponse | null>>;
  setMarketAiSellPreviewFeed: Dispatch<SetStateAction<FoundationAiSellPreviewResponse | null>>;
  setMarketAiPlanPreviewFeed: Dispatch<SetStateAction<FoundationAiMarketPlanPreviewResponse | null>>;
  setMarketAiCompareFeed: Dispatch<SetStateAction<FoundationAiNeedsPicksCompareResponse | null>>;
  setMarketAiApplyFeed: Dispatch<SetStateAction<FoundationAiMarketPlanApplyResponse | null>>;
  setRosterFillFeed: Dispatch<SetStateAction<FoundationAutoRosterFillResponse | null>>;
  setAiPreseasonFeed: Dispatch<SetStateAction<FoundationAiPreseasonAutomationResponse | null>>;
  setAiPreseasonBusy: Dispatch<SetStateAction<boolean>>;
  setAiPickAuditFeed: Dispatch<SetStateAction<FoundationAiPickAuditResetResponse | null>>;
  setSeasonStartResetFeed: Dispatch<SetStateAction<FoundationSeasonStartResetResponse | null>>;
  setHistoryFeed: Dispatch<SetStateAction<FoundationTransferHistoryResponse | null>>;
  setHistorySeasonFilter: Dispatch<SetStateAction<string>>;
  setTransferRecapFeed: Dispatch<SetStateAction<FoundationTransferRecapResponse | null>>;
  setResolvePreviewFeed: Dispatch<SetStateAction<FoundationResolvePreviewResponse | null>>;
  setCockpitAiBatchApplyFeed: Dispatch<SetStateAction<FoundationAiLineupBatchApplyResponse | null>>;
  setMatchdayMvpScoringFeed: Dispatch<SetStateAction<FoundationMatchdayMvpScoringResponse | null>>;
  setResultApplyFeed: Dispatch<SetStateAction<FoundationApplySummary | null>>;
  setStandingsPreviewFeed: Dispatch<SetStateAction<FoundationStandingsPreviewResponse | null>>;
  setStandingsApplyFeed: Dispatch<SetStateAction<FoundationApplySummary | null>>;
  setSeasonManagementFeed: Dispatch<SetStateAction<FoundationSeasonManagementResponse | null>>;
  setFacilityUpgradePreview: Dispatch<SetStateAction<FacilityUpgradeSummary | null>>;
  setFacilityUpgradeError: Dispatch<SetStateAction<string | null>>;
  setFacilityUpgradeSuccess: Dispatch<SetStateAction<string | null>>;
  setPreSeasonWorkflowFeed: Dispatch<SetStateAction<PreSeasonWorkflowSummaryResponse | null>>;
  setPreSeasonWorkflowError: Dispatch<SetStateAction<string | null>>;
  setSeasonTransitionFeed: Dispatch<SetStateAction<SeasonTransitionSummaryResponse | null>>;
  setSeasonCompletionFeed: Dispatch<SetStateAction<SeasonCompletionSummaryResponse | null>>;
  setSeasonTransitionError: Dispatch<SetStateAction<string | null>>;
  setSeasonStandingsFeed: Dispatch<SetStateAction<FoundationSeasonStandingsOverviewResponse | null>>;
  setSeasonOverviewSeasonId: Dispatch<SetStateAction<string>>;
  setPrizePreviewFeed: Dispatch<SetStateAction<FoundationPrizePreviewResponse | null>>;
  setCashApplyFeed: Dispatch<SetStateAction<FoundationApplySummary | null>>;
  setMatchdayAdvanceFeed: Dispatch<SetStateAction<FoundationApplySummary | null>>;
  setMatchdayAutoRunFeed: Dispatch<SetStateAction<FoundationMatchdayAutoRunSummary | null>>;
  setWholeSeasonDryRunFeed: Dispatch<SetStateAction<FoundationWholeSeasonDryRunSummary | null>>;
  setSeasonSnapshotFeed: Dispatch<SetStateAction<FoundationSeasonSnapshotSummary | null>>;
  setPlayerProfileData: Dispatch<SetStateAction<PlayerDetailDrawerData | null>>;
  setTeamProfileTeamId: Dispatch<SetStateAction<string | null>>;
  setFoundationActionFeedback: Dispatch<
    SetStateAction<{ tone: "warning" | "success" | "info" | "blocked" | "error"; title: string; detail: string; neuLaden?: boolean } | null>
  >;
};

export type UseFoundationPersistenceActionsInput = {
  initialPersistedSave?: { gameState?: GameState } | null;
  initialSaveId?: string | null;
  initialReadSource?: FoundationReadSource | null;
  initialSelectedTeamId?: string | null;
  gameState: GameState;
  setGameState: Dispatch<SetStateAction<GameState>>;
  gameStateRef: MutableRefObject<GameState>;
  activeSaveId: string;
  setActiveSaveId: Dispatch<SetStateAction<string>>;
  setActiveSaveName: Dispatch<SetStateAction<string>>;
  foundationSaveMode: FoundationSaveMode;
  setFoundationSaveMode: Dispatch<SetStateAction<FoundationSaveMode>>;
  setSaveSummaries: Dispatch<SetStateAction<SaveSummary[]>>;
  readMeta: FoundationReadMeta;
  setReadMeta: Dispatch<SetStateAction<FoundationReadMeta>>;
  selectedTeamId: string;
  setSelectedTeamId: Dispatch<SetStateAction<string>>;
  activeManagerTeamSource: ActiveManagerTeamSource;
  setActiveManagerTeamSource: Dispatch<SetStateAction<ActiveManagerTeamSource>>;
  setActiveManagerTeamWarning: Dispatch<SetStateAction<string | null>>;
  setMarketTeamId: Dispatch<SetStateAction<string>>;
  setIsSaveBusy: Dispatch<SetStateAction<boolean>>;
  setPersistenceError: Dispatch<SetStateAction<string | null>>;
  setBootstrapError: Dispatch<SetStateAction<string | null>>;
  setTrainingModeDraft: Dispatch<SetStateAction<Record<string, TrainingModeDraft>>>;
  setTrainingClassDraft: Dispatch<SetStateAction<Record<string, TrainingClassDraft>>>;
  setActiveView: Dispatch<SetStateAction<FoundationView>>;
  setSeasonOverviewSeasonId: Dispatch<SetStateAction<string>>;
  roomContext: FoundationRoomContext | null;
  feedSetters: FoundationSaveScopedFeedSetters;
  onSaveConflictReload: (reloaded: GameState) => Promise<void>;
  showReadOnlyNotice: () => void;
  syncFoundationViewInUrl: typeof syncFoundationViewInUrl;
  setFreshSeasonStartMessage: Dispatch<SetStateAction<string | null>>;
  onFetchSlow?: () => void;
  onFetchSlowClear?: () => void;
};

/** Ruhezeit nach der letzten Zustandsaenderung, bevor der Autosave schreibt. */
const AUTO_PERSIST_DEBOUNCE_MS = 2500;

/**
 * Wartezeit einer Wiedervorlage, wenn gerade nicht geschrieben werden darf. Bewusst deutlich
 * kuerzer als das Navigations-Ruhefenster (4000 ms, `navigation-coalescing.ts`): die Wiedervorlage
 * soll unmittelbar nach dessen Ende greifen, nicht eine weitere Sekunde spaeter.
 */
const AUTO_PERSIST_RETRY_MS = 400;

/** Ein abgewiesenes Speichern sagt, dass die Änderung fehlt: sie ist nicht auf dem Server. */
const SPEICHER_KONFLIKT_MELDUNG =
  "Der Spielstand wurde inzwischen an anderer Stelle geändert und neu geladen. Deine letzte Änderung wurde nicht gespeichert, bitte prüfen.";

export function useFoundationPersistenceActions(input: UseFoundationPersistenceActionsInput) {
  const {
    initialPersistedSave,
    initialSaveId,
    initialReadSource,
    initialSelectedTeamId,
    gameState,
    setGameState,
    gameStateRef,
    activeSaveId,
    setActiveSaveId,
    setActiveSaveName,
    foundationSaveMode,
    setFoundationSaveMode,
    setSaveSummaries,
    readMeta,
    setReadMeta,
    selectedTeamId,
    setSelectedTeamId,
    activeManagerTeamSource,
    setActiveManagerTeamSource,
    setActiveManagerTeamWarning,
    setMarketTeamId,
    setIsSaveBusy,
    setPersistenceError,
    setBootstrapError,
    setTrainingModeDraft,
    setTrainingClassDraft,
    setActiveView,
    setSeasonOverviewSeasonId,
    roomContext,
    feedSetters,
    onSaveConflictReload,
    showReadOnlyNotice,
    syncFoundationViewInUrl,
    setFreshSeasonStartMessage,
    onFetchSlow,
    onFetchSlowClear,
  } = input;

  const fetchRetryOptions = useMemo(
    () => ({
      onSlow: onFetchSlow,
    }),
    [onFetchSlow],
  );

  const hasPersistedInitialState = useRef(false);
  const hasLoadedPersistentState = useRef(Boolean(initialPersistedSave));
  const skipInitialClientBootstrapRef = useRef(Boolean(initialPersistedSave?.gameState));
  const loadSaveRequestVersion = useRef(0);
  const saveActionRequestVersion = useRef(0);
  const skipNextFullPersistCountRef = useRef(0);
  const liveSaveVersionSignatureRef = useRef<string | null>(null);
  const liveSaveRefreshInFlightRef = useRef(false);
  const autoPersistPausedRef = useRef(false);
  const autoPersistUnpauseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoPersistTimerRef = useRef<number | null>(null);
  const loadSaveInFlightRef = useRef(0);
  const autoPersistInFlightRef = useRef(false);
  const autoPersistContentSignatureRef = useRef<AutoPersistSignatur | null>(null);
  const foundationViewTransitionUntilRef = useRef(0);
  const persistRequestVersionRef = useRef(0);
  const persistSnapshotRef = useRef<{ requestVersion: number; snapshot: GameState } | null>(null);
  const loadedWithCompactInitialRef = useRef(true);
  // Umbauplan Schritt 3: welcher Server-Stand zuletzt WIRKLICH im Browser ankam (Kennung und das uebernommene Objekt).
  /** Nummer der juengsten Ladung, deren Stand ankam. Ein Fehlschlag zaehlt nur, wenn seit ihrem Start nichts Neueres ankam. */
  const geladeneNummerRef = useRef(0);
  const uebernahmeRef = useRef<ReturnType<typeof erzeugeUebernahmeMerker<GameState>> | null>(null);
  const uebernahme = (uebernahmeRef.current ??= erzeugeUebernahmeMerker(standGrundlageKennung(), gameStateRef.current));
  // Aktueller Save-Mode als Ref, damit der Bootstrap-Load-Effect ihn LESEN kann, ohne ihn als Dependency
  // zu führen. Sonst würde jedes Umsetzen von `foundationSaveMode` (z. B. beim „Neues Spiel erstellen"
  // all→custom) den Bootstrap-Effect neu feuern und einen konkurrierenden Load mit dem VERALTETEN
  // `initialSaveId` (dem vorherigen Save aus der Seiten-URL) auslösen — der den frisch erstellten aktiven
  // Save wieder auf den alten zurückwirft (Race). Mode-Wechsel laufen ohnehin über changeFoundationSaveMode.
  const foundationSaveModeRef = useRef(foundationSaveMode);
  foundationSaveModeRef.current = foundationSaveMode;
  // Serialisiert ALLE lokalen Save-PUTs (Sofort-Persist + Auto-Save), damit
  // zwei schnelle Schreibaktionen sich nicht selbst einen 409-Konflikt bauen
  // (die zweite würde sonst mit veralteter saveVersion abschicken, bevor die
  // erste die Version hochgezählt hat). `lastKnownSaveVersionRef` hält die
  // zuletzt vom Server bestätigte Version synchron vor, sodass ein in der
  // Queue wartender Write seine expectedSaveVersion auf den frischen Stand
  // heben kann. Ein echter Fremdkonflikt (Version steigt serverseitig, ohne
  // dass wir das über einen Load erfahren) führt weiterhin zu 409 + Reload.
  const saveWriteChainRef = useRef<Promise<unknown>>(Promise.resolve());
  const lastKnownSaveVersionRef = useRef(0);
  const geladeneSaveVersionRef = useRef(0);
  const abgleichLaedtRef = useRef(false);
  // TEIL-SPEICHERN (`lib/foundation/teil-speichern.ts`): Merken und kleine Klicks schicken nur ihre Änderung. `teilTakt` stößt den
  // Autosave-Effekt nach einem Sendeversuch erneut an (währenddessen Geklicktes, Wiederholung nach Fehlschlag).
  const teilStandRef = useRef<TeilSpeicherStand | null>(null);
  const teilStand = (teilStandRef.current ??= new TeilSpeicherStand());
  const [teilTakt, setTeilTakt] = useState(0);
  const stosseSpeichernAn = () => setTeilTakt((takt) => takt + 1);
  const teilFehlversucheRef = useRef(0);
  const teilNaechsterVersuchRef = useRef(0);
  // Volles Speichern ohne Antwort, Konflikte in Folge (`speicher-wiederholung.ts`).
  const wiederholungRef = useRef<SpeicherWiederholung | null>(null);
  const wiederholung = (wiederholungRef.current ??= new SpeicherWiederholung());
  const neuerVersuchRef = useRef<number | null>(null);
  const activeSaveIdRef = useRef(activeSaveId);
  activeSaveIdRef.current = activeSaveId;

  const feedSettersRef = useRef(feedSetters);
  feedSettersRef.current = feedSetters;
  const onSaveConflictReloadRef = useRef(onSaveConflictReload);
  onSaveConflictReloadRef.current = onSaveConflictReload;

  const clearSaveScopedFeeds = useCallback(() => {
    const setters = feedSettersRef.current;
    setters.setMarketFeed(null);
    setters.setMarketRenderLimit(TRANSFER_MARKET_INITIAL_RENDER_LIMIT);
    setters.setMarketLoadingMore(false);
    setters.setMarketBuyPreview(null);
    setters.setMarketBuyPreviewContext(null);
    setters.setMarketBuyError(null);
    setters.setMarketBuySuccess(null);
    setters.setMarketBuySubject(null);
    setters.setFoundationPanel(null);
    setters.setMarketSellPreview(null);
    setters.setMarketSellError(null);
    setters.setMarketSellSuccess(null);
    setters.setMarketSellSubject(null);
    setters.setMarketSellRiskAcknowledged(false);
    setters.setMarketAiPreviewFeed(null);
    setters.setMarketAiSellPreviewFeed(null);
    setters.setMarketAiPlanPreviewFeed(null);
    setters.setMarketAiCompareFeed(null);
    setters.setMarketAiApplyFeed(null);
    setters.setRosterFillFeed(null);
    setters.setAiPreseasonFeed(null);
    setters.setAiPreseasonBusy(false);
    setters.setAiPickAuditFeed(null);
    setters.setSeasonStartResetFeed(null);
    setters.setHistoryFeed(null);
    setters.setHistorySeasonFilter(gameState.season.id);
    setters.setTransferRecapFeed(null);
    setters.setResolvePreviewFeed(null);
    setters.setCockpitAiBatchApplyFeed(null);
    setters.setMatchdayMvpScoringFeed(null);
    setters.setResultApplyFeed(null);
    setters.setStandingsPreviewFeed(null);
    setters.setStandingsApplyFeed(null);
    setters.setSeasonManagementFeed(null);
    setters.setFacilityUpgradePreview(null);
    setters.setFacilityUpgradeError(null);
    setters.setFacilityUpgradeSuccess(null);
    setters.setPreSeasonWorkflowFeed(null);
    setters.setPreSeasonWorkflowError(null);
    setters.setSeasonTransitionFeed(null);
    setters.setSeasonCompletionFeed(null);
    setters.setSeasonTransitionError(null);
    setters.setSeasonStandingsFeed(null);
    setters.setSeasonOverviewSeasonId(gameState.season.id);
    setters.setPrizePreviewFeed(null);
    setters.setCashApplyFeed(null);
    setters.setMatchdayAdvanceFeed(null);
    setters.setMatchdayAutoRunFeed(null);
    setters.setWholeSeasonDryRunFeed(null);
    setters.setSeasonSnapshotFeed(null);
    setters.setPlayerProfileData(null);
    setters.setTeamProfileTeamId(null);
    setters.setFoundationActionFeedback(null);
  }, [gameState.season.id, setSeasonOverviewSeasonId]);

  function buildStateApiPath(
    saveId?: string,
    saveMode: FoundationSaveMode = foundationSaveMode,
    options?: { compactInitial?: boolean },
  ) {
    const params = new URLSearchParams();
    if (saveId) {
      params.set("saveId", saveId);
    }
    if (saveMode !== "all") {
      params.set("saveMode", saveMode);
    }
    if (initialReadSource) {
      params.set("source", initialReadSource);
    }
    if (options?.compactInitial) {
      params.set("compact", "foundation-initial");
    }

    const query = params.toString();
    return `/api/singleplayer-state${query ? `?${query}` : ""}`;
  }

  function resetOptimisticDraftsAfterSaveConflictReload() {
    setTrainingModeDraft({});
    setTrainingClassDraft({});
  }

  async function applySaveConflictReload(reloaded: GameState) {
    autoPersistPausedRef.current = true;
    autoPersistContentSignatureRef.current = merkeAutoPersistSignatur(reloaded);
    setGameState(reloaded);
    resetOptimisticDraftsAfterSaveConflictReload();
    await onSaveConflictReloadRef.current(reloaded);
    window.setTimeout(() => {
      autoPersistPausedRef.current = false;
    }, 0);
  }

  /**
   * Übernimmt einen bereits AUFBEREITETEN Spielstand (siehe `normalizeLoadedFoundationGameState`) in
   * den React-State — der zweite gemeinsame Baustein neben der Aufbereitung selbst. `loadSave` und
   * `applyGameStateFromGameplayResponse` rufen beide genau diese Funktion auf, statt Refs/Flags
   * jeweils selbst zu pflegen; sonst laufen sie bei der nächsten Änderung auseinander.
   */
  function commitFreshlyLoadedGameState(
    geladen: GameState,
    options: { compactInitial?: boolean },
    gleicherSpielstand: boolean,
    standKennung: string | null = null,
  ): GameState {
    // Noch nicht gespeicherte Listen-Klicks überleben das Neuladen: sie werden auf den frischen Stand neu angewendet und gesendet.
    let nextGameState = geladen;
    let offen = false;
    if (gleicherSpielstand) {
      ({ stand: nextGameState, offen } = teilStand.uebernimmGeladenen(geladen, gameStateRef.current));
    } else {
      teilStand.uebernimm(geladen);
    }
    hasPersistedInitialState.current = offen;
    hasLoadedPersistentState.current = true;
    // Während der Stand-Abgleich lud, hat der Spieler etwas geändert, das das Geladene nicht kennt: sagen, nicht still verwerfen.
    const eingabeVerworfen =
      abgleichLaedtRef.current && autoPersistTimerRef.current != null && teilStand.pruefe(gameStateRef.current)?.art === "ganz";
    loadedWithCompactInitialRef.current = options.compactInitial ?? true;
    autoPersistContentSignatureRef.current = merkeAutoPersistSignatur(geladen);
    uebernahme.merke(standKennung, nextGameState);
    geladeneNummerRef.current = loadSaveRequestVersion.current;
    wiederholung.geladen();
    setGameState(nextGameState);
    // Ein frischer Stand ist da: die Meldung „Anzeige nicht aktuell“ ist erledigt.
    feedSettersRef.current.setFoundationActionFeedback((current) => (current?.neuLaden ? null : current));
    // Das Geladene ist jetzt der bestätigte Stand (auch nach einem Wechsel auf einen Spielstand mit kleinerer Nummer).
    lastKnownSaveVersionRef.current = nextGameState.saveVersion ?? 0;
    geladeneSaveVersionRef.current = nextGameState.saveVersion ?? 0;
    setPersistenceError((aktuell) => (aktuell === SPEICHER_KONFLIKT_MELDUNG ? aktuell : null));
    // Ein erfolgreicher Load räumt AUCH einen evtl. hängengebliebenen
    // Bootstrap-Fehler weg (beide Pfade setzen sonst nur ihren eigenen
    // State → sonst blieb "konnte nicht geladen werden" stehen, obwohl der
    // Spielstand längst geladen ist).
    setBootstrapError(null);
    onFetchSlowClear?.();
    if (eingabeVerworfen) meldeSpeicherKonflikt();
    return nextGameState;
  }

  /**
   * Antwort-Weg: Ein Gameplay-Endpunkt (aktuell nur der Transfermarkt-Kauf) hat den resultierenden
   * Spielstand schon berechnet und in seiner Antwort mitgeschickt (kompakt, wie `compactInitial`).
   * Statt ihn wegzuwerfen und danach den GESAMTEN Spielstand nochmal über `loadSave` zu holen, läuft
   * er hier durch dieselbe Aufbereitung wie der Fetch-Weg und landet direkt im React-State.
   *
   * `noteKnownSaveVersion`/`autoPersistContentSignatureRef` werden dabei mit übernommen — der
   * mitgelieferte Zustand trägt bereits die vom Server nach dem Schreiben vergebene `saveVersion`,
   * genau wie ein frischer Load. Ohne das würde der nächste Auto-Save mit einer veralteten Version
   * antreten und sich einen unnötigen 409-Konflikt einhandeln.
   */
  function applyGameStateFromGameplayResponse(rawGameState: GameState): GameState {
    const nextGameState = normalizeLoadedFoundationGameState(rawGameState, { compactInitial: true });
    return commitFreshlyLoadedGameState(nextGameState, { compactInitial: true }, true);
  }

  async function loadSave(
    saveId?: string,
    saveMode: FoundationSaveMode = foundationSaveMode,
    options: LadeSaveOptionen = { compactInitial: true },
  ) {
    loadSaveInFlightRef.current += 1;
    try {
      // Scheitert das Nachladen des gezeigten Spielstands, stuende sonst still der alte Stand da (z. B. neuer Kassenstand nach
      // einem Kauf, alter Kader): einmal wiederholen, dann sichtbar melden.
      const { ergebnis, fehlgeschlagen } = await ladeMitZweitemVersuch(
        (meldeFehler) => ladeSave(saveId, saveMode, options, meldeFehler),
        () => hasLoadedPersistentState.current && (!saveId || saveId === activeSaveIdRef.current),
        () => new Promise<void>((weiter) => window.setTimeout(weiter, 1500)),
      );
      if (fehlgeschlagen) {
        feedSettersRef.current.setFoundationActionFeedback({
          tone: "warning",
          title: "Anzeige nicht aktuell",
          detail: "Der neue Stand kam nicht an. Bitte neu laden.",
          neuLaden: true,
        });
      }
      return ergebnis;
    } finally {
      loadSaveInFlightRef.current -= 1;
    }
  }

  async function ladeSave(
    saveId: string | undefined,
    saveMode: FoundationSaveMode,
    options: LadeSaveOptionen,
    meldeFehler: () => void,
  ) {
      const requestVersion = loadSaveRequestVersion.current + 1;
      loadSaveRequestVersion.current = requestVersion;

      if (saveId && saveId !== activeSaveId) {
        clearSaveScopedFeeds();
        if (activeSaveId && activeSaveId !== "loading-save") {
          invalidatePlayerProfileSessionCache({ saveId: activeSaveId });
          invalidateTeamProfileSessionCache({ saveId: activeSaveId });
          invalidatePlayerAttributeSheetCache({ saveId: activeSaveId });
        }
      }

      try {
        const { ergebnis: fetchResult, kennung } = await holeSpielstand(saveId, saveMode, options.compactInitial ?? true);
        if (!fetchResult.ok) {
          console.warn("Save konnte gerade nicht geladen werden.", fetchResult.error, fetchResult.cause);
          if (requestVersion > geladeneNummerRef.current) meldeFehler();
          // Nur melden, wenn tatsächlich ein ANDERER Save geladen werden sollte
          // oder noch gar kein Stand geladen wurde. Ein transienter Re-Load des
          // bereits aktiven Saves (dev slow-compile/timeout) soll die Meldung
          // nicht dauerhaft stehen lassen, obwohl der Stand angezeigt wird.
          if ((saveId && saveId !== activeSaveId) || !hasLoadedPersistentState.current) {
            setPersistenceError("Der Spielstand konnte nicht geladen werden.");
          }
          return null;
        }
        const payload = fetchResult.data;

        if (!payload.save?.gameState) {
          if (requestVersion > geladeneNummerRef.current) meldeFehler();
          // Nur melden, wenn tatsächlich ein ANDERER Save geladen werden sollte
          // oder noch gar kein Stand geladen wurde. Ein transienter Re-Load des
          // bereits aktiven Saves (dev slow-compile/timeout) soll die Meldung
          // nicht dauerhaft stehen lassen, obwohl der Stand angezeigt wird.
          if ((saveId && saveId !== activeSaveId) || !hasLoadedPersistentState.current) {
            setPersistenceError("Der Spielstand konnte nicht geladen werden.");
          }
          return null;
        }

        // Nur Aenderungen: der Server hat denselben Stand wie der Browser. Dann nichts neu zeichnen (Abfrage im Takt, Raum-Ereignis).
        if (options.beiUnveraendert && payload.save.saveId === activeSaveId && hasLoadedPersistentState.current && uebernahme.unveraendert(kennung, gameStateRef.current)) {
          geladeneNummerRef.current = requestVersion;
          options.beiUnveraendert();
          return gameStateRef.current;
        }

        // Normalisierung + Board-Zielzustände + Kompakt-Sentinel: dieselbe Aufbereitung, die auch der
        // Antwort-Weg nach einem Kauf durchläuft (siehe `applyGameStateFromGameplayResponse` weiter
        // unten) — eine Funktion für beide, damit sie nicht auseinanderlaufen.
        // sponsorOffersBefore VOR der Normalisierung nehmen: Team-Settings-Normalisierung rührt
        // `sponsorOffersByTeamId` nicht an, das Ergebnis ist identisch — aber so bleibt der Vergleich
        // unabhängig davon, was `normalizeLoadedFoundationGameState` intern tut.
        const sponsorOffersBefore = JSON.stringify(payload.save.gameState.seasonState.sponsorOffersByTeamId ?? {});
        const geladenerStand = normalizeLoadedFoundationGameState(payload.save.gameState, {
          compactInitial: options.compactInitial ?? true,
          isPrismaSource: payload._meta?.source === "prisma",
        });
        const sponsorOffersHydrated = sponsorOffersBefore !== JSON.stringify(geladenerStand.seasonState.sponsorOffersByTeamId ?? {});

        if (requestVersion !== loadSaveRequestVersion.current) {
          return null;
        }

        const nextGameState = commitFreshlyLoadedGameState(geladenerStand, options, payload.save.saveId === activeSaveId, kennung);
        if (
          sponsorOffersHydrated &&
          payload._meta?.source !== "prisma" &&
          !payload._meta?.readOnly &&
          payload.save.saveId
        ) {
          void persistLocalGameStateImmediately(nextGameState).catch((error) => {
            console.warn("Sponsor-Hydration konnte nicht persistiert werden.", error);
          });
        }
        if (payload.save.saveId !== activeSaveId) {
          invalidatePlayerProfileSessionCache({ saveId: payload.save.saveId });
          invalidateTeamProfileSessionCache({ saveId: payload.save.saveId });
          invalidatePlayerAttributeSheetCache({ saveId: payload.save.saveId });
          setSeasonOverviewSeasonId(nextGameState.season.id);
        }
        setActiveSaveId(payload.save.saveId);
        setActiveSaveName(payload.save.name ?? "Oly Save");
        setSaveSummaries(payload.saves ?? []);
        if (payload._meta?.saveMode) {
          setFoundationSaveMode(normalizeFoundationSaveMode(payload._meta.saveMode));
        }
        if (payload._meta) {
          setReadMeta(payload._meta);
        }
        const saveTeamSettingsMap = buildTeamControlSettingsMap(nextGameState.teams, nextGameState.seasonState.teamControlSettings);
        // KOOP: die EIGENE Sicht (`resolveScopedNewGameFlow`), nicht das geteilte
        // Top-Level-`selectedTeamId` — sonst kann Frankys Client beim Laden auf Chris' Team
        // aufgehen (`saveTeamSettingsMap[...]?.controlMode === "manual"` prueft nur "irgendein
        // Mensch steuert das", nicht "ICH"). Ohne Raum (`roomContext` null) unveraendert.
        const scopedNewGameFlowForLoad = resolveScopedNewGameFlow(nextGameState.seasonState.newGameFlow, roomContext?.participantId ?? null);
        const saveSelectedTeamId = resolveFoundationTeamId(nextGameState.teams, scopedNewGameFlowForLoad?.selectedTeamId);
        const saveHasOwnedTeam = nextGameState.teams.some((team) => saveTeamSettingsMap[team.teamId]?.controlMode === "manual");
        const saveSelectionIsOwned =
          saveSelectedTeamId != null && saveTeamSettingsMap[saveSelectedTeamId]?.controlMode === "manual";
        // Honor the save's own picked team directly only when it is actually a
        // human-controlled team (or the save has no owned team at all). Otherwise a
        // stale/AI newGameFlow.selectedTeamId would bypass the owned-team guard in
        // resolvePreferredFoundationTeamContext and reopen the save on a club the
        // player cannot manage.
        //
        // GEMELDET: „die Trainingsansicht setzt das aktive Team auf M-M zurueck". Im Browser
        // nachgemessen war DIESE Abkuerzung der letzte und wirksamste der drei Rueckfalle: sie
        // uebersprang den Resolver komplett — URL, laufende Auswahl und gespeicherte Wahl gleich
        // mit — und setzte bei JEDEM Save-Laden den Startklub. Da ein Ansichtswechsel den Save neu
        // laedt, war das gewaehlte Team nach einem Klick auf „Teams" wieder weg.
        //
        // Sie gilt jetzt nur noch, wenn es fuer DIESEN Spielstand keine gespeicherte Wahl gibt —
        // also beim erstmaligen Oeffnen. Danach traegt der Resolver, der die eigene Auswahl kennt
        // und den Schutz vor fremden Klubs weiterhin anwendet.
        const gespeicherteAuswahlFuerSave = readStoredFoundationManagerTeamId(nextGameState.teams, payload.save.saveId);
        const nextTeamContext =
          !gespeicherteAuswahlFuerSave && saveSelectedTeamId && (saveSelectionIsOwned || !saveHasOwnedTeam)
            ? { teamId: saveSelectedTeamId, source: "saved_preference" as const, warning: null }
            : resolvePreferredFoundationTeamContext(nextGameState.teams, {
                currentTeamId: selectedTeamId,
                currentSource: activeManagerTeamSource,
                initialTeamId: initialSelectedTeamId,
                savedTeamId: scopedNewGameFlowForLoad?.selectedTeamId ?? null,
                activeSaveId: payload.save.saveId,
                settingsMap: saveTeamSettingsMap,
              });
        setSelectedTeamId(nextTeamContext.teamId);
        setActiveManagerTeamSource(nextTeamContext.source);
        setActiveManagerTeamWarning(nextTeamContext.warning ?? null);
        if (nextTeamContext.teamId) {
          setMarketTeamId(nextTeamContext.teamId);
          persistFoundationManagerTeamId(nextTeamContext.teamId, payload.save.saveId, nextTeamContext.source);
        }

        if (payload._meta?.source !== "prisma" && payload.save.saveId) {
          void fetch(`/api/season/warmup-derivations?saveId=${encodeURIComponent(payload.save.saveId)}`, {
            method: "POST",
          }).catch(() => null);
        }

        return nextGameState;
      } catch (error) {
        console.warn("Save konnte gerade nicht geladen werden.", error);
        if (requestVersion > geladeneNummerRef.current) meldeFehler();
        if ((saveId && saveId !== activeSaveId) || !hasLoadedPersistentState.current) {
          setPersistenceError("Der Spielstand konnte nicht geladen werden.");
        }
        return null;
      }
  }

  /** Der Server-Stand; kompakt geladen kommt nur die Aenderung und wird hier zum ganzen Stand (stand-delta/client.ts). */
  function holeSpielstand(saveId: string | undefined, saveMode: FoundationSaveMode, compactInitial: boolean) {
    const hole = (pfad: string) => foundationFetchWithRetry<SpielstandAntwort>(pfad, {}, fetchRetryOptions);
    const pfad = buildStateApiPath(saveId, saveMode, { compactInitial });
    return compactInitial && initialReadSource !== "prisma"
      ? ladeStandAntwort<SpielstandAntwort, Awaited<ReturnType<typeof hole>>>(pfad, saveId, hole)
      : hole(pfad).then((ergebnis) => ({ ergebnis, kennung: null }));
  }

  // Merkt sich die zuletzt server-bestätigte saveVersion (nur aus eigenen
  // erfolgreichen Writes und aus Loads — nicht künstlich hochzählen, sonst
  // würden echte Fremdkonflikte verschluckt).
  function noteKnownSaveVersion(version: number | null | undefined) {
    if (typeof version === "number" && version > lastKnownSaveVersionRef.current) {
      lastKnownSaveVersionRef.current = version;
    }
  }

  // Hebt die expectedSaveVersion eines wartenden Writes auf den zuletzt
  // bekannten Stand — der Inhalt (kumulativer React-State) bleibt gültig.
  function withFreshSaveVersion(snapshot: GameState): GameState {
    const fresh = versionFuerWartendesSpeichern({
      stand: snapshot.saveVersion ?? 0,
      bestaetigt: lastKnownSaveVersionRef.current,
      geladen: geladeneSaveVersionRef.current,
    });
    return (snapshot.saveVersion ?? 0) === fresh ? snapshot : { ...snapshot, saveVersion: fresh };
  }

  /** 409 wegen Schreibsperre (Hintergrundlauf)? Dann ein kurzer Hinweis, kein Neuladen. */
  async function zeigeSperrHinweis(response: Response): Promise<boolean> {
    const konflikt = (await response
      .clone()
      .json()
      .catch(() => null)) as { code?: string; message?: string } | null;
    if (konflikt?.code !== "save_locked") return false;
    const meldung = `${konflikt.message ?? "Der Spielstand wird gerade im Hintergrund bearbeitet."} Die Änderung ist noch nicht gespeichert.`;
    setPersistenceError(meldung);
    // Von selbst wieder weg: nach dem Hintergrundlauf lädt die Seite neu, ohne die Meldung zu räumen.
    window.setTimeout(() => setPersistenceError((aktuell) => (aktuell === meldung ? null : aktuell)), 8000);
    return true;
  }

  /** Bleibt 15 s stehen, auch wenn gleich danach geladen oder ein Klick gespeichert wird. */
  function meldeSpeicherKonflikt() {
    setPersistenceError(SPEICHER_KONFLIKT_MELDUNG);
    window.setTimeout(() => setPersistenceError((aktuell) => (aktuell === SPEICHER_KONFLIKT_MELDUNG ? null : aktuell)), 15000);
  }

  /** Speichern kam nicht durch (Abbruch, Netz, Serverfehler, Sperre): von selbst noch einmal, sonst bliebe die Änderung liegen. */
  function versucheSpaeterErneut() {
    if (neuerVersuchRef.current != null) return;
    neuerVersuchRef.current = window.setTimeout(() => {
      neuerVersuchRef.current = null;
      stosseSpeichernAn();
    }, wiederholung.wartezeitNachFehler());
  }

  /** Zweiter Konflikt trotz Nachladen: die Seite selbst neu laden. Die Meldung zur verlorenen Änderung steht vorher da. */
  function ladeSeiteNeuBeiFolgeKonflikt() {
    if (!darfSeiteNeuLaden(window.sessionStorage)) return;
    window.setTimeout(() => window.location.reload(), 4000);
  }

  // Serialisiert einen Save-Write hinter allen bereits laufenden/wartenden.
  function enqueueSaveWrite<T>(task: () => Promise<T>): Promise<T> {
    const result = saveWriteChainRef.current.then(task, task);
    saveWriteChainRef.current = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  async function persistLocalGameStateImmediately(
    nextGameState: GameState,
    options?: { materializeSeasonDerivations?: boolean },
  ): Promise<GameState> {
    const requestVersion = ++persistRequestVersionRef.current;
    persistSnapshotRef.current = { requestVersion, snapshot: nextGameState };

    return enqueueSaveWrite(() => persistLocalGameStateImmediatelyInner(nextGameState, requestVersion, options));
  }

  async function persistLocalGameStateImmediatelyInner(
    nextGameState: GameState,
    requestVersion: number,
    options?: { materializeSeasonDerivations?: boolean },
  ): Promise<GameState> {
    const gesendet = withFreshSaveVersion(nextGameState);
    const ladungBeimSenden = geladeneNummerRef.current;
    const sendung = wiederholung.beginne();
    const response = await putFoundationGameState(
      {
        ...buildFoundationPersistPutBody({
          saveId: activeSaveId,
          gameState: gesendet,
          compactPut: loadedWithCompactInitialRef.current,
          materializeSeasonDerivations: options?.materializeSeasonDerivations,
        }),
        ...sendung,
      },
      fetchRetryOptions,
    );

    if (response.status === 409) {
      if (await zeigeSperrHinweis(response)) {
        wiederholung.abgelehnt(sendung.schreibId);
        throw new Error("Die Änderung ist noch nicht gespeichert.");
      }
      setPersistenceError(SPEICHER_KONFLIKT_MELDUNG);
      const hartnaeckig = wiederholung.konflikt(sendung.schreibId);
      const reloaded = await loadSave(activeSaveId, foundationSaveMode, { compactInitial: true });
      if (reloaded) {
        await applySaveConflictReload(reloaded);
        // Das Laden räumt die Fehlerzeile: der Hinweis auf die verlorene Änderung muss stehen bleiben.
        meldeSpeicherKonflikt();
      }
      if (hartnaeckig) ladeSeiteNeuBeiFolgeKonflikt();
      throw new Error(SPEICHER_KONFLIKT_MELDUNG);
    }

    if (!response.ok) {
      throw new Error("Lokaler Save konnte nicht aktualisiert werden.");
    }

    const payload = (await response.json()) as {
      save?: { saveId: string; name?: string; saveVersion?: number };
      saves?: SaveSummary[];
      vorherigeVersion?: number;
    };
    wiederholung.gespeichert();
    if (payload.save?.name) {
      setActiveSaveName(payload.save.name);
    }
    if (payload.saves) {
      setSaveSummaries(payload.saves);
    }
    // Kam während des Speicherns ein Laden dazwischen, stammt der Stand der Seite nicht mehr von hier: nichts übernehmen, der Abgleich lädt nach.
    if (geladeneNummerRef.current !== ladungBeimSenden) return nextGameState;
    if (payload.save?.saveVersion != null) {
      onFetchSlowClear?.();
      const newSaveVersion = uebernimmServerVersion(gesendet.saveVersion ?? 0, payload.save.saveVersion, payload.vorherigeVersion);
      noteKnownSaveVersion(newSaveVersion);
      autoPersistContentSignatureRef.current = merkeAutoPersistSignatur({
        ...nextGameState,
        saveVersion: newSaveVersion,
      });
      teilStand.uebernimm(nextGameState);
      // Auch wenn inzwischen weitergeklickt wurde: die Seite baut auf dem Gespeicherten auf und muss dessen Nummer kennen.
      setGameState((current) => ((current.saveVersion ?? 0) >= (newSaveVersion ?? 0) ? current : { ...current, saveVersion: newSaveVersion }));
    }
    return payload.save?.saveVersion != null
      ? {
          ...nextGameState,
          saveVersion: uebernimmServerVersion(gesendet.saveVersion ?? 0, payload.save.saveVersion, payload.vorherigeVersion),
        }
      : nextGameState;
  }

  async function handleStaleRoomSaveWrite(payload: unknown) {
    if (!roomContext || !isStaleSaveVersionError(payload)) {
      return false;
    }
    feedSettersRef.current.setFoundationActionFeedback({
      tone: "warning",
      title: "Save veraltet",
      detail: describeRoomWriteError(payload) ?? "Save wird neu geladen.",
    });
    await loadSave(activeSaveId);
    return true;
  }

  const runSaveAction = useCallback(
    /**
     * `stayOnCurrentSave` — fuer den manuellen Sicherungspunkt.
     *
     * Jede Save-Aktion schaltet bisher auf den neu entstandenen Spielstand um. Fuer „anlegen",
     * „duplizieren" und „aktivieren" ist das richtig. Fuer „manuell speichern" ist es das Gegenteil
     * von dem, was jemand erwartet: man will eine Sicherung ablegen und WEITERSPIELEN, nicht in die
     * Sicherung wechseln.
     *
     * GEMELDET: „ABER Problem was ich sehe S1 MD 1 speichert er den save und nicht auf dem aktuellen
     * Stand wo ich gerade war" — dort war es „Neuer Save", der ein komplett frisches Spiel anlegte
     * und darauf umschaltete. Dieser Schalter sorgt dafuer, dass der neue Knopf diesen Fehler nicht
     * wiederholt.
     */
    async (body: SaveActionRequest, options?: { stayOnCurrentSave?: boolean }) => {
      if (readMeta.readOnly) {
        showReadOnlyNotice();
        return;
      }

      setIsSaveBusy(true);
      const requestVersion = saveActionRequestVersion.current + 1;
      saveActionRequestVersion.current = requestVersion;
      if (body.action === "activate" || body.action === "clone" || body.action === "snapshot" || body.action === "fresh-season-1") {
        clearSaveScopedFeeds();
      }

      try {
        const response = await foundationFetchWithRetry<{
          save?: { saveId: string };
          saves?: SaveSummary[];
        }>(buildStateApiPath(undefined, foundationSaveMode), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }, fetchRetryOptions);

        if (!response.ok) {
          // Eine Absage mit Begruendung (z. B. "am PC kann nichts neu angelegt werden") wird gezeigt.
          const grund = response.response?.status === 409 ? ((await response.response.json().catch(() => null)) as { error?: string } | null)?.error : null;
          setPersistenceError(grund ?? "Save-Aktion fehlgeschlagen. Bitte erneut versuchen.");
          return;
        }

        const payload = response.data;

        setSaveSummaries(payload.saves ?? []);

        if (payload.save?.saveId && !options?.stayOnCurrentSave) {
          onFetchSlowClear?.();
          if (requestVersion !== saveActionRequestVersion.current) {
            return;
          }
          await loadSave(payload.save.saveId);
          if (requestVersion !== saveActionRequestVersion.current) {
            return;
          }
          // Pin the save this action just switched us to into the URL so a
          // reload / new tab deterministically loads it instead of falling
          // back to the global active save row.
          syncFoundationSaveIdInUrl(payload.save.saveId);
          if (body.action === "fresh-season-1") {
            setActiveView("season");
            syncFoundationViewInUrl("season");
            setFreshSeasonStartMessage("Neuer lokaler Season-1-Testspielstand aktiv. Saisonstand ist bereit.");
          }
        }
      } finally {
        if (requestVersion === saveActionRequestVersion.current) {
          setIsSaveBusy(false);
        }
      }
    },
    [
      clearSaveScopedFeeds,
      foundationSaveMode,
      readMeta.readOnly,
      setActiveView,
      setFreshSeasonStartMessage,
      setIsSaveBusy,
      setSaveSummaries,
      showReadOnlyNotice,
      syncFoundationViewInUrl,
    ],
  );

  const changeFoundationSaveMode = useCallback(
    (nextSaveMode: FoundationSaveMode) => {
      setFoundationSaveMode(nextSaveMode);
      clearSaveScopedFeeds();
      void loadSave(undefined, nextSaveMode);
    },
    [clearSaveScopedFeeds, loadSave, setFoundationSaveMode],
  );

  useEffect(() => {
    persistFoundationSaveMode(foundationSaveMode);
  }, [foundationSaveMode]);

  /** Schickt die offenen Listen-Klicks (nur in der Speicher-Warteschlange aufrufen). */
  async function sendeOffeneTeilAenderung() {
    const snapshot = gameStateRef.current;
    const offen = teilStand.pruefe(snapshot);
    if (offen?.art !== "teil") {
      if (offen?.art === "ganz") stosseSpeichernAn();
      return;
    }
    const teamId = teamFuerTeil(snapshot, offen.teil);
    if (!teamId) {
      teilStand.erzwingeGanz();
      stosseSpeichernAn();
      return;
    }
    const raum = roomContext ?? readFoundationRoomContextFromLocation();
    const ergebnis = await sendeTeilAenderung({ saveId: activeSaveId, teamId, teil: offen.teil, raum });
    if (activeSaveIdRef.current !== activeSaveId) return;
    if (ergebnis.art === "gespeichert") {
      teilStand.bestaetige(offen.teil);
      autoPersistContentSignatureRef.current = null;
      teilFehlversucheRef.current = 0;
      teilNaechsterVersuchRef.current = 0;
      setPersistenceError((aktuell) => (aktuell === SPEICHER_KONFLIKT_MELDUNG ? aktuell : null));
      // Die neue Version gilt nur, wenn der Server vorher auf unserem Stand war. Sonst (zweiter Tab, Mitspieler) lädt der Abgleich nach.
      const bekannt = Math.max(gameStateRef.current.saveVersion ?? 0, lastKnownSaveVersionRef.current);
      const neu = ergebnis.saveVersion;
      if (neu != null && ergebnis.vorherigeVersion === bekannt) {
        // Sterne und Vormerkungen ändern keine der geladenen Listen: nicht neu holen (nur wenn auch die Seite auf `bekannt` steht).
        if (gameStateRef.current.saveVersion === bekannt) merkeListenUnveraendert(activeSaveId, bekannt, neu);
        noteKnownSaveVersion(neu);
        setGameState((current) => (current.saveVersion === neu ? current : { ...current, saveVersion: neu }));
      }
    } else if (ergebnis.art === "spaeter") {
      teilFehlversucheRef.current += 1;
      teilNaechsterVersuchRef.current = Date.now() + teilWartezeitMs(teilFehlversucheRef.current);
      if (ergebnis.sperrMeldung) setPersistenceError(`${ergebnis.sperrMeldung} Die Änderung ist noch nicht gespeichert.`);
      else if (teilFehlversucheRef.current > 1) setPersistenceError("Auto-Save fehlgeschlagen. Neuer Versuch läuft.");
    } else if (raum && ergebnis.meldung && teilStand.bekannt) {
      // Im Raum gibt es keinen Ersatzweg: die abgelehnte Änderung zurücknehmen, sonst zeigt die Seite etwas, das nirgends steht.
      const serverListen = teilStand.bekannt;
      setGameState((current) => mitAltenListen(current, serverListen));
      setPersistenceError("Die Änderung wurde nicht gespeichert.");
    } else {
      if (ergebnis.aus) teilStand.schalteAus();
      else teilStand.erzwingeGanz();
    }
    stosseSpeichernAn();
  }

  /**
   * Eine Änderung mit eigenem Server-Weg (Postfach gelesen, Feier, Tutorial): der Autosave schickt sie nicht noch einmal als ganzen
   * Spielstand. Schlägt `senden` fehl, gilt wieder der alte Weg.
   */
  function speichereGezielt(aenderung: (stand: GameState) => GameState, senden: () => Promise<boolean>): Promise<void> {
    teilStand.vermerke(aenderung);
    return enqueueSaveWrite(senden).then((ok) => {
      if (!ok) {
        teilStand.erzwingeGanz();
        stosseSpeichernAn();
      }
    });
  }

  // Neuladen oder Schließen direkt nach einem Klick: die kleine Änderung geht noch raus (`keepalive`).
  useEffect(() => {
    const beimVerlassen = () => {
      const snapshot = gameStateRef.current;
      const offen = teilStandRef.current?.pruefe(snapshot);
      if (offen?.art !== "teil") return;
      const teamId = teamFuerTeil(snapshot, offen.teil);
      if (!teamId) return;
      const raum = roomContext ?? readFoundationRoomContextFromLocation();
      void sendeTeilAenderung({ saveId: activeSaveIdRef.current, teamId, teil: offen.teil, raum, keepalive: true });
    };
    window.addEventListener("pagehide", beimVerlassen);
    return () => window.removeEventListener("pagehide", beimVerlassen);
  }, [gameStateRef, roomContext]);

  useEffect(() => {
    if (
      skipInitialClientBootstrapRef.current &&
      gameStateRef.current.season.id !== "loading" &&
      (!initialSaveId || initialSaveId === activeSaveId)
    ) {
      skipInitialClientBootstrapRef.current = false;
      return undefined;
    }

    let cancelled = false;

    async function loadPersistentState() {
      const { ergebnis: fetchResult, kennung } = await holeSpielstand(initialSaveId ?? undefined, foundationSaveModeRef.current, true);

      if (cancelled) {
        return;
      }

      if (!fetchResult.ok) {
        console.warn("Initialer Spielstand konnte gerade nicht geladen werden.", fetchResult.error, fetchResult.cause);
        setBootstrapError("Der Spielstand konnte nicht geladen werden.");
        return;
      }

      const payload = fetchResult.data;
      if (!payload.save?.gameState) {
        setBootstrapError("Der Spielstand konnte nicht geladen werden.");
        return;
      }

      setBootstrapError(null);
      setPersistenceError(null);
      onFetchSlowClear?.();

      const nextGameState = applyCompactSeasonArchiveSentinelIfNeeded(
        payload._meta?.source === "prisma" ? payload.save.gameState : withNormalizedLocalTeamSettings(payload.save.gameState),
        { compactInitial: true },
      );

      hasPersistedInitialState.current = false;
      hasLoadedPersistentState.current = true;
      autoPersistContentSignatureRef.current = merkeAutoPersistSignatur(nextGameState);
      teilStand.uebernimm(nextGameState);
      uebernahme.merke(kennung, nextGameState);
      setGameState(nextGameState);
      noteKnownSaveVersion(nextGameState.saveVersion);
      setActiveSaveId(payload.save.saveId);
      setActiveSaveName(payload.save.name ?? "Oly Save");
      setSaveSummaries(payload.saves ?? []);
      if (payload._meta?.saveMode) {
        setFoundationSaveMode(normalizeFoundationSaveMode(payload._meta.saveMode));
      }
      if (payload._meta) {
        setReadMeta(payload._meta);
      }
      const saveTeamSettingsMap = buildTeamControlSettingsMap(nextGameState.teams, nextGameState.seasonState.teamControlSettings);
      // KOOP: siehe Kommentar am ersten Vorkommen dieses Musters weiter oben in dieser Datei.
      const scopedNewGameFlowForLoad = resolveScopedNewGameFlow(nextGameState.seasonState.newGameFlow, roomContext?.participantId ?? null);
      const saveSelectedTeamId = resolveFoundationTeamId(nextGameState.teams, scopedNewGameFlowForLoad?.selectedTeamId);
      const saveHasOwnedTeam = nextGameState.teams.some((team) => saveTeamSettingsMap[team.teamId]?.controlMode === "manual");
      const saveSelectionIsOwned =
        saveSelectedTeamId != null && saveTeamSettingsMap[saveSelectedTeamId]?.controlMode === "manual";
      // Honor the save's own picked team directly only when it is actually a
      // human-controlled team (or the save has no owned team at all). Otherwise a
      // stale/AI newGameFlow.selectedTeamId would bypass the owned-team guard in
      // resolvePreferredFoundationTeamContext and reopen the save on a club the
      // player cannot manage.
      //
      // GEMELDET: „die Trainingsansicht setzt das aktive Team auf M-M zurueck". Im Browser
      // nachgemessen war DIESE Abkuerzung der letzte und wirksamste der drei Rueckfalle: sie
      // uebersprang den Resolver komplett — URL, laufende Auswahl und gespeicherte Wahl gleich
      // mit — und setzte bei JEDEM Save-Laden den Startklub. Da ein Ansichtswechsel den Save neu
      // laedt, war das gewaehlte Team nach einem Klick auf „Teams" wieder weg.
      //
      // Sie gilt jetzt nur noch, wenn es fuer DIESEN Spielstand keine gespeicherte Wahl gibt —
      // also beim erstmaligen Oeffnen. Danach traegt der Resolver, der die eigene Auswahl kennt
      // und den Schutz vor fremden Klubs weiterhin anwendet.
      const gespeicherteAuswahlFuerSave = readStoredFoundationManagerTeamId(nextGameState.teams, payload.save.saveId);
      const nextTeamContext =
        !gespeicherteAuswahlFuerSave && saveSelectedTeamId && (saveSelectionIsOwned || !saveHasOwnedTeam)
          ? { teamId: saveSelectedTeamId, source: "saved_preference" as const, warning: null }
          : resolvePreferredFoundationTeamContext(nextGameState.teams, {
              currentTeamId: selectedTeamId,
              currentSource: activeManagerTeamSource,
              initialTeamId: initialSelectedTeamId,
              savedTeamId: scopedNewGameFlowForLoad?.selectedTeamId ?? null,
              activeSaveId: payload.save.saveId,
              settingsMap: saveTeamSettingsMap,
            });
      setSelectedTeamId(nextTeamContext.teamId);
      setActiveManagerTeamSource(nextTeamContext.source);
      setActiveManagerTeamWarning(nextTeamContext.warning ?? null);
      if (nextTeamContext.teamId && nextTeamContext.teamId !== "loading-team") {
        setMarketTeamId(nextTeamContext.teamId);
        persistFoundationManagerTeamId(nextTeamContext.teamId, payload.save.saveId, nextTeamContext.source);
        syncFoundationTeamIdInUrl(nextTeamContext.teamId);
      }
    }

    void loadPersistentState();

    return () => {
      cancelled = true;
    };
    // ACHTUNG: `foundationSaveMode` bewusst NICHT in den Deps — der Bootstrap-Load soll nur auf Mount /
    // Wechsel von `initialSaveId` laufen. Ein Re-Fire bei Save-Mode-Änderung würde mit dem veralteten
    // `initialSaveId` konkurrierend laden und den frisch erstellten New-Game-Save zurück auf den alten
    // werfen (Team-Auswahl startet dann nie). Der aktuelle Mode wird über `foundationSaveModeRef` gelesen;
    // echte Mode-Wechsel laufen über changeFoundationSaveMode (eigener loadSave).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSaveId]);

  useEffect(() => {
    if (!hasLoadedPersistentState.current) {
      return;
    }

    if (readMeta.readOnly) {
      return;
    }

    if (!hasPersistedInitialState.current) {
      hasPersistedInitialState.current = true;
      autoPersistContentSignatureRef.current = merkeAutoPersistSignatur(gameState);
      if (!teilStand.bekannt) teilStand.uebernimm(gameState);
      return;
    }

    // Nur Merken und Co. geändert (oder gar nichts, was der Server nicht kennt): kein Spielstand-Text, keine 15 MB.
    const teilErgebnis = teilStand.pruefe(gameState);
    if (teilErgebnis && teilErgebnis.art !== "ganz") {
      // Die Änderung, für die übersprungen werden sollte, ist damit erledigt.
      if (skipNextFullPersistCountRef.current > 0) skipNextFullPersistCountRef.current -= 1;
      if (teilErgebnis.art === "nichts") return;
      const planeTeil = (verzoegerung: number) => {
        if (autoPersistTimerRef.current != null) window.clearTimeout(autoPersistTimerRef.current);
        autoPersistTimerRef.current = window.setTimeout(() => {
          autoPersistTimerRef.current = null;
          if (autoPersistPausedRef.current || liveSaveRefreshInFlightRef.current || autoPersistInFlightRef.current) {
            planeTeil(AUTO_PERSIST_RETRY_MS);
            return;
          }
          autoPersistInFlightRef.current = true;
          void enqueueSaveWrite(sendeOffeneTeilAenderung)
            .catch((error) => console.warn("Änderung konnte gerade nicht gespeichert werden.", error))
            .finally(() => {
              autoPersistInFlightRef.current = false;
            });
        }, verzoegerung);
      };
      planeTeil(Math.max(TEIL_SPEICHERN_VERZOEGERUNG_MS, teilNaechsterVersuchRef.current - Date.now()));
      return () => {
        if (autoPersistTimerRef.current != null) {
          window.clearTimeout(autoPersistTimerRef.current);
          autoPersistTimerRef.current = null;
        }
      };
    }

    const nextPersistSignature = buildAutoPersistContentSignature(gameState);
    if (autoPersistContentSignatureRef.current?.text() === nextPersistSignature) {
      return;
    }

    if (skipNextFullPersistCountRef.current > 0) {
      skipNextFullPersistCountRef.current -= 1;
      // In einem Raum wird nie der ganze Stand geschrieben (Server: 409). Ohne diese Zeile gilt die gerade gezielt
      // gespeicherte Aenderung beim naechsten Durchlauf als ungespeichert → 409 → „Save-Konflikt“ und Neuladen.
      if (roomContext ?? readFoundationRoomContextFromLocation()) {
        autoPersistContentSignatureRef.current = merkeAutoPersistSignatur(gameState);
        teilStand.uebernimmOhneListen(gameState);
        stosseSpeichernAn();
      }
      return;
    }

    // EIN BLOCKIERTER SCHREIBVERSUCH DARF NICHT VERFALLEN — er wird wiedervorgelegt.
    //
    // GEMELDET (Chris): „die wunschliste leert sich immer mit der zeit wenn ich durch die spieler
    // scrolle das ist nicht so angedacht."
    //
    // DIE URSACHE war nicht die Wunschliste, sondern dieser Autosave. Beide Wachen (Pause waehrend
    // Navigation, und das Ruhefenster aus `navigation-coalescing.ts`) haben frueher schlicht
    // `return` gemacht. Damit war der Schreibversuch WEG: der Effekt haengt an `gameState`, laeuft
    // also erst wieder, wenn sich der Zustand erneut aendert. Wer eine Aenderung macht und danach
    // blaettert, hat sie nie geschrieben — und der naechste Reload (Saison-Archiv, KI-Poller,
    // Live-Sync, 409-Konflikt) ersetzt den lokalen Zustand und setzt dabei die Inhaltssignatur auf
    // den geladenen Stand. Die Aenderung gilt damit als gespeichert und ist still verschwunden.
    //
    // Blaettern ist der schlimmste Fall, weil JEDER Ansichtswechsel das Ruhefenster neu setzt: die
    // Wache trifft dann nicht einmal, sondern dauernd. Genau deshalb faellt es bei der Wunschliste
    // auf und sonst kaum — sie ist das, was man WAEHREND des Blaetterns anfasst.
    //
    // Der Timer wird jetzt IMMER gestellt; ob geschrieben werden darf, entscheidet allein der
    // Rueckruf — und wenn er es nicht darf, legt er sich selbst wieder vor.
    const planeAutoSave = (verzoegerung: number) => {
      if (autoPersistTimerRef.current != null) {
        window.clearTimeout(autoPersistTimerRef.current);
      }
      autoPersistTimerRef.current = window.setTimeout(versucheAutoSave, Math.max(0, verzoegerung));
    };

    function versucheAutoSave() {
      autoPersistTimerRef.current = null;

      // Pausiert oder ein anderer Schreibvorgang laeuft: kurz warten und erneut versuchen.
      if (autoPersistPausedRef.current || liveSaveRefreshInFlightRef.current || autoPersistInFlightRef.current) {
        planeAutoSave(AUTO_PERSIST_RETRY_MS);
        return;
      }

      // Im Ruhefenster: GENAU bis zu dessen Ende warten, nicht laenger.
      if (Date.now() < foundationViewTransitionUntilRef.current) {
        planeAutoSave(foundationViewTransitionUntilRef.current - Date.now() + AUTO_PERSIST_RETRY_MS);
        return;
      }

      const snapshot = gameStateRef.current;
      const persistSignature = buildAutoPersistContentSignature(snapshot);
      if (autoPersistContentSignatureRef.current?.text() === persistSignature) {
        return;
      }

      autoPersistInFlightRef.current = true;
      // Das GANZE Response-Handling (inkl. json() + noteKnownSaveVersion + der
      // 409-Reload) läuft INNERHALB der Queue-Task — sonst könnte ein danach
      // eingereihter Write sein withFreshSaveVersion berechnen, bevor diese
      // Version notiert ist, und sich erneut selbst einen 409 bauen.
      void enqueueSaveWrite(async () => {
        // Inzwischen kennt der Server alles Nötige (eigener Weg lief vorher in der Schlange): nichts mehr zu schreiben.
        if (teilStand.pruefe(snapshot)?.art === "nichts") return null;
        const gesendet = withFreshSaveVersion(snapshot);
        const ladungBeimSenden = geladeneNummerRef.current;
        const sendung = wiederholung.beginne();
        const response = await putFoundationGameState({
          ...buildFoundationPersistPutBody({
            saveId: activeSaveId,
            gameState: gesendet,
            compactPut: loadedWithCompactInitialRef.current,
          }),
          ...sendung,
        });
        if (response.status === 409) {
          // Gesperrt, weil ein Hintergrundlauf auf dem Stand rechnet: nichts neu laden, nur ein kurzer Hinweis.
          if (await zeigeSperrHinweis(response)) {
            wiederholung.abgelehnt(sendung.schreibId);
            versucheSpaeterErneut();
            return null;
          }
          const hartnaeckig = wiederholung.konflikt(sendung.schreibId);
          // Im laufenden Draft bucht der Server staendig selbst (KI-Picks): der Konflikt ist der Normalfall und wird still nachgeladen.
          const reloaded = await loadSave(activeSaveId, foundationSaveMode, { compactInitial: true });
          if (reloaded) {
            await applySaveConflictReload(reloaded);
          }
          if (!ligaDraftLaeuft(snapshot)) {
            if (reloaded) meldeSpeicherKonflikt();
            else setPersistenceError("Die Änderung ist nicht gespeichert. Bitte die Seite neu laden.");
            if (hartnaeckig) ladeSeiteNeuBeiFolgeKonflikt();
          }
          return null;
        }
        if (!response.ok) {
          setPersistenceError("Auto-Save fehlgeschlagen.");
          versucheSpaeterErneut();
          return null;
        }
        setPersistenceError(null);
        const payload = (await response.json()) as {
          save?: { saveId: string; name?: string; saveVersion?: number };
          saves?: SaveSummary[];
          vorherigeVersion?: number;
        };
        wiederholung.gespeichert();
        if (geladeneNummerRef.current !== ladungBeimSenden) return null;
        if (payload.save?.saveVersion != null) {
          payload.save.saveVersion = uebernimmServerVersion(gesendet.saveVersion ?? 0, payload.save.saveVersion, payload.vorherigeVersion);
        }
        noteKnownSaveVersion(payload.save?.saveVersion);
        teilStand.uebernimm(snapshot);
        return payload;
      })
        .then((payload) => {
          if (!payload) {
            return;
          }

          autoPersistContentSignatureRef.current = merkeAutoPersistSignatur(snapshot);

          if (payload.save?.name) {
            setActiveSaveName(payload.save.name);
          }
          if (payload.saves) {
            setSaveSummaries(payload.saves);
          }
          if (payload.save?.saveVersion != null) {
            setGameState((current) => {
              const saveVersion = uebernimmServerVersion(current.saveVersion, payload.save?.saveVersion, payload.vorherigeVersion);
              return current.saveVersion === saveVersion ? current : { ...current, saveVersion };
            });
          }
        })
        .catch((error) => {
          console.warn("Auto-Save konnte gerade nicht gespeichert werden.", error);
          setPersistenceError("Auto-Save fehlgeschlagen. Neuer Versuch läuft.");
          versucheSpaeterErneut();
        })
        .finally(() => {
          autoPersistInFlightRef.current = false;
        });
    }

    planeAutoSave(AUTO_PERSIST_DEBOUNCE_MS);

    return () => {
      if (autoPersistTimerRef.current != null) {
        window.clearTimeout(autoPersistTimerRef.current);
        autoPersistTimerRef.current = null;
      }
    };
  }, [activeSaveId, foundationSaveMode, gameState, readMeta.readOnly, teilTakt, setActiveSaveName, setGameState, setSaveSummaries, setPersistenceError]);

  // STAND-ABGLEICH (lib/foundation/stand-abgleich.ts): eine Stelle fuer alle Seiten. Raeume haben ihren eigenen Takt
  // (use-foundation-live-sync).
  const loadSaveRef = useRef(loadSave);
  loadSaveRef.current = loadSave;
  useEffect(() => {
    if (roomContext || readMeta.source !== "sqlite" || !activeSaveId || activeSaveId === "loading-save") {
      return undefined;
    }
    let cancelled = false;
    let vorherServerVersion: number | null = null;
    let nachgeladenFuer: number | null = null;

    const beschaeftigt = () =>
      !hasLoadedPersistentState.current ||
      loadSaveInFlightRef.current > 0 ||
      autoPersistPausedRef.current ||
      autoPersistInFlightRef.current ||
      autoPersistTimerRef.current != null ||
      neuerVersuchRef.current != null ||
      istStandAbgleichPausiert() ||
      document.visibilityState === "hidden";

    const abgleichen = async () => {
      if (beschaeftigt()) return;
      const params = new URLSearchParams({ saveId: activeSaveId });
      const response = await fetch(`/api/singleplayer-state/version?${params.toString()}`, { cache: "no-store" });
      const payload = (await response.json()) as { ok?: boolean; saveVersion?: number; wocheRechnet?: boolean; standSchutz?: string };
      setzeStandSchutz(payload.standSchutz !== "aus");
      // `wocheRechnet`: die neue Woche ist erst halb fertig, sie kommt mit den Antworten der Klubs in einem Stück.
      if (cancelled || !response.ok || !payload.ok || payload.wocheRechnet || typeof payload.saveVersion !== "number") return;
      const laden = sollStandNachladen({
        serverVersion: payload.saveVersion,
        clientVersion: gameStateRef.current.saveVersion ?? 0,
        vorherServerVersion,
        nachgeladenFuer,
        beschaeftigt: beschaeftigt(),
      });
      vorherServerVersion = payload.saveVersion;
      if (!laden) return;
      nachgeladenFuer = payload.saveVersion;
      abgleichLaedtRef.current = true;
      try {
        await loadSaveRef.current(activeSaveId);
      } finally {
        abgleichLaedtRef.current = false;
      }
    };

    const intervalId = window.setInterval(ohneUeberlappung(abgleichen), STAND_ABGLEICH_TAKT_MS);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [activeSaveId, readMeta.source, roomContext]);

  return {
    loadSave,
    applyGameStateFromGameplayResponse,
    persistLocalGameStateImmediately,
    handleStaleRoomSaveWrite,
    runSaveAction,
    changeFoundationSaveMode,
    clearSaveScopedFeeds,
    skipNextFullPersistCountRef,
    speichereGezielt,
    vermerkeGespeichert: (aenderung: (stand: GameState) => GameState) => teilStand.vermerke(aenderung),
    hasPersistedInitialState,
    hasLoadedPersistentState,
    foundationViewTransitionUntilRef,
    autoPersistPausedRef,
    autoPersistUnpauseTimeoutRef,
    autoPersistInFlightRef,
    liveSaveRefreshInFlightRef,
    liveSaveVersionSignatureRef,
  };
}
