"use client";

import { nachArenaBild } from "@/lib/foundation/arena-bild-vorrang";
import { hoereZuschauen, leseZuschauen, schautZu, setzeZuschauen } from "@/lib/room/zuschauen";
import { useEffect, useRef, useState } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { FoundationSaveMode } from "@/lib/persistence/foundation-save-mode";
import type { FoundationReadMeta, FoundationView } from "@/lib/foundation/tabs/foundation-page-types";
import { isFoundationNavigationQuiet, markFoundationNavigationQuiet } from "@/lib/foundation/navigation-coalescing";
import { shouldRefreshSeasonOverviewOnReload } from "@/lib/foundation/tabs/use-standings-preview-feed";
import { getClientSocket } from "@/lib/socket/client";
import { getRoomFlowStep, mapRoomFlowViewToFoundationViewId } from "@/lib/room/room-flow-controller";
import { istStandAbgleichPausiert } from "@/lib/foundation/stand-abgleich";
import { mitspielerAktionText, mitspielerBereicheText } from "@/lib/room/mitspieler-hinweis";
import type { OlyRoomState, RoomRealtimeEvent } from "@/types/game";
import type { FoundationViewId } from "@/lib/foundation/foundation-view-routing";

type LiveSeasonReloadReason = "manual_apply" | "room_event" | "local_save_version";

export type FoundationSeasonFeedReloaders = {
  reloadSeasonStandingsOverview: (seasonIdOverride?: string) => Promise<unknown>;
  reloadStandingsPreviewFeed: (signal?: AbortSignal) => Promise<unknown>;
  reloadPrizePreviewFeed: () => Promise<unknown>;
  reloadSeasonManagementOverview: () => Promise<unknown>;
  reloadResolvePreview: (signal?: AbortSignal) => Promise<unknown>;
};

export type FoundationMarketFeedReloaders = {
  reloadMarketFeed: (teamIdOverride?: string, signal?: AbortSignal, options?: { append?: boolean; offset?: number }) => Promise<unknown>;
  reloadHistoryFeed: (signal?: AbortSignal, options?: { append?: boolean; offset?: number }) => Promise<unknown>;
  reloadTransferRecapFeed: (signal?: AbortSignal) => Promise<unknown>;
};

export type UseFoundationLiveSyncInput = {
  gameState: GameState;
  setGameState: Dispatch<SetStateAction<GameState>>;
  activeSaveId: string;
  foundationSaveMode: FoundationSaveMode;
  readMeta: FoundationReadMeta;
  activeView: FoundationView;
  seasonOverviewSeasonId: string;
  setSeasonOverviewSeasonId: Dispatch<SetStateAction<string>>;
  roomContext: unknown;
  roomLiveState: OlyRoomState | null;
  /**
   * Wird genau einmal je Arena-Sitzung aufgerufen, wenn der HOST die Arena dieses Spieltags
   * gestartet hat und dieser Client noch woanders steht. Der Consumer navigiert damit in die
   * Arena, sodass die Clients dem Host folgen und sehen, was er macht.
   */
  onHostStartedArena?: (() => void) | null;
  /**
   * Wird aufgerufen, wenn sich `roomLiveState.roomFlowState.step` tatsaechlich AENDERT (nicht
   * bei jedem `roomState`-Broadcast — der kommt bei jedem Ready-Klick jedes Mitspielers) und
   * die Shell in die zum neuen Schritt gehoerende View wechseln soll (`RoomFlowView` →
   * `FoundationViewId`, siehe `mapRoomFlowViewToFoundationViewId`).
   */
  onRoomFlowStepChanged?: ((view: FoundationViewId) => void) | null;
  setRoomActivityNotice: Dispatch<
    SetStateAction<{ title: string; detail: string } | null>
  >;
  setSaveSyncError: Dispatch<SetStateAction<string | null>>;
  setFoundationActionFeedback: Dispatch<
    SetStateAction<{ tone: "success" | "warning" | "info" | "blocked" | "error"; title: string; detail: string } | null>
  >;
  setMarketReloadToken: Dispatch<SetStateAction<number>>;
  shouldLoadStandingsPreviewFeed: boolean;
  shouldLoadPrizePreviewFeed: boolean;
  shouldLoadSeasonManagementFeed: boolean;
  loadSave: (
    saveId?: string,
    saveMode?: FoundationSaveMode,
    options?: { compactInitial?: boolean; beiUnveraendert?: () => void },
  ) => Promise<GameState | null>;
  marketFeedReloadersRef: MutableRefObject<FoundationMarketFeedReloaders>;
  seasonFeedReloadersRef: MutableRefObject<FoundationSeasonFeedReloaders>;
  autoPersistPausedRef: MutableRefObject<boolean>;
  autoPersistUnpauseTimeoutRef: MutableRefObject<ReturnType<typeof setTimeout> | null>;
  autoPersistInFlightRef: MutableRefObject<boolean>;
  liveSaveRefreshInFlightRef: MutableRefObject<boolean>;
  liveSaveVersionSignatureRef: MutableRefObject<string | null>;
  foundationViewTransitionUntilRef: MutableRefObject<number>;
  hasLoadedPersistentState: MutableRefObject<boolean>;
};

export function useFoundationLiveSync(input: UseFoundationLiveSyncInput) {
  const [liveSyncStatus, setLiveSyncStatus] = useState<"connected" | "syncing" | "reconnecting" | "disconnected" | "idle">("idle");
  // Merkt sich, für welche Arena-Sitzung dieser Client dem Host schon gefolgt ist.
  const followedArenaSessionKeyRef = useRef<string | null>(null);
  // Merkt sich den zuletzt GESEHENEN Room-Flow-Schritt — Guard fuer den Auto-Navigations-Effekt
  // weiter unten, damit er nur bei einem tatsaechlichen Wechsel feuert.
  const lastRoomFlowStepRef = useRef<string | null>(null);
  const {
    gameState,
    setGameState,
    activeSaveId,
    foundationSaveMode,
    readMeta,
    activeView,
    seasonOverviewSeasonId,
    setSeasonOverviewSeasonId,
    roomContext,
    roomLiveState,
    onHostStartedArena,
    onRoomFlowStepChanged,
    setRoomActivityNotice,
    setSaveSyncError,
    setFoundationActionFeedback,
    setMarketReloadToken,
    shouldLoadStandingsPreviewFeed,
    shouldLoadPrizePreviewFeed,
    shouldLoadSeasonManagementFeed,
    loadSave,
    marketFeedReloadersRef,
    seasonFeedReloadersRef,
    autoPersistPausedRef,
    autoPersistUnpauseTimeoutRef,
    autoPersistInFlightRef,
    liveSaveRefreshInFlightRef,
    liveSaveVersionSignatureRef,
    foundationViewTransitionUntilRef,
    hasLoadedPersistentState,
  } = input;

  const nachholenRef = useRef(false);

  async function reloadLiveSeasonState(
    reason: LiveSeasonReloadReason = "local_save_version",
    options: {
      skipGameStateReload?: boolean;
      reloadFullGameState?: boolean;
      compactReload?: boolean;
      /** Schon geladener Stand (bei `skipGameStateReload`), damit die Saison-Uebersicht die richtige Saison zeigt. */
      geladeneSaisonId?: string;
    } = {},
  ): Promise<boolean> {
    // Mein Spiel laeuft noch (28.12.): es bleibt beim Stand davor, nachgeladen wird danach (Effekt unten).
    if (schautZu((roomContext as { roomCode?: string } | null)?.roomCode)) {
      nachholenRef.current = true;
      return false;
    }
    if (
      reason === "local_save_version" &&
      isFoundationNavigationQuiet(input.foundationViewTransitionUntilRef)
    ) {
      return false;
    }
    const shouldReloadGameState =
      options.compactReload ||
      options.reloadFullGameState ||
      (options.skipGameStateReload !== true && reason !== "local_save_version");
    let unveraendert = false;
    const nextGameState = shouldReloadGameState
      ? await loadSave(activeSaveId, foundationSaveMode, {
          compactInitial: options.reloadFullGameState ? false : true,
          // Takt-Abfrage: derselbe Stand wie im Browser muss nicht neu gezeichnet werden.
          ...(reason === "local_save_version" ? { beiUnveraendert: () => void (unveraendert = true) } : {}),
        })
      : null;
    if (nextGameState && !unveraendert) {
      autoPersistPausedRef.current = true;
      setGameState(nextGameState);
      window.setTimeout(() => {
        autoPersistPausedRef.current = false;
      }, 0);
    }
    const nextSeasonId = nextGameState?.season.id ?? options.geladeneSaisonId ?? gameState.season.id;
    if (nextSeasonId && seasonOverviewSeasonId !== nextSeasonId) {
      setSeasonOverviewSeasonId(nextSeasonId);
    }

    // Die Listen zum neuen Stand holt die Seite erst, wenn das Arena-Bild steht.
    await nachArenaBild();
    const seasonReloaders = seasonFeedReloadersRef.current;
    const marketReloaders = marketFeedReloadersRef.current;
    const refreshes: Array<Promise<unknown>> = [];
    const shouldRefreshSeasonOverview = shouldRefreshSeasonOverviewOnReload(activeView as FoundationViewId);

    if (shouldRefreshSeasonOverview) {
      refreshes.push(seasonReloaders.reloadSeasonStandingsOverview(nextSeasonId));
    }
    if (shouldLoadStandingsPreviewFeed) {
      refreshes.push(seasonReloaders.reloadStandingsPreviewFeed());
    }
    if (shouldLoadPrizePreviewFeed) {
      refreshes.push(seasonReloaders.reloadPrizePreviewFeed());
    }
    if (shouldLoadSeasonManagementFeed) {
      refreshes.push(seasonReloaders.reloadSeasonManagementOverview());
    }
    if (activeView === "historyV2") {
      refreshes.push(marketReloaders.reloadHistoryFeed(), marketReloaders.reloadTransferRecapFeed());
    }
    if (refreshes.length > 0) {
      await Promise.all(refreshes);
    }
    return true;
  }

  useEffect(() => {
    if (!roomContext) {
      setLiveSyncStatus("idle");
      return undefined;
    }

    const socket = getClientSocket();
    function handleConnect() {
      setLiveSyncStatus("connected");
    }
    function handleDisconnect() {
      setLiveSyncStatus("disconnected");
    }
    function handleReconnectAttempt() {
      setLiveSyncStatus("reconnecting");
    }
    function handleReconnect() {
      setLiveSyncStatus("syncing");
      void reloadLiveSeasonState("room_event", { compactReload: true }).finally(() => {
        setLiveSyncStatus("connected");
      });
    }

    setLiveSyncStatus(socket.connected ? "connected" : "reconnecting");
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.io.on("reconnect_attempt", handleReconnectAttempt);
    socket.io.on("reconnect", handleReconnect);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.io.off("reconnect_attempt", handleReconnectAttempt);
      socket.io.off("reconnect", handleReconnect);
    };
  }, [roomContext]);

  useEffect(() => {
    if (!roomContext) {
      return undefined;
    }

    const currentRoomContext = roomContext as { participantId: string };
    const socket = getClientSocket();
    function handleRoomGameplayEvent(event: RoomRealtimeEvent) {
      if (event.saveId !== activeSaveId) {
        return;
      }
      const actorParticipantId = typeof event.payload?.participantId === "string" ? event.payload.participantId : null;
      if (actorParticipantId === currentRoomContext.participantId) {
        return;
      }
      const affectedViews = Array.isArray(event.payload?.affectedViews)
        ? event.payload.affectedViews.filter((view): view is string => typeof view === "string")
        : [];
      const actorName =
        roomLiveState?.roomParticipants.find((participant) => participant.participantId === actorParticipantId)?.displayName ??
        "Ein anderer Coach";
      setRoomActivityNotice({
        title: `${actorName}: ${mitspielerAktionText(event.type, affectedViews)}`,
        detail: mitspielerBereicheText(affectedViews),
      });

      // LAUFENDER DRAFT (31.12.): die Draft-Seite fragt ihren Stand selbst alle 3 s ab und hat den Abgleich deshalb ausgesetzt. Den ganzen
      // Spielstand samt Marktlisten nach jedem Pick des Mitspielers zu holen, bremste den Server für beide. Nach dem Draft holt der
      // Versions-Abgleich alles nach.
      if (istStandAbgleichPausiert()) return;

      if (schautZu((roomContext as { roomCode?: string } | null)?.roomCode)) {
        nachholenRef.current = true;
        const laufend = leseZuschauen();
        if (event.type === "season_advanced" && laufend) setzeZuschauen({ ...laufend, spieltagWeiter: true });
        return;
      }

      void (async () => {
        const marketReloaders = marketFeedReloadersRef.current;
        // EIN Nachladen je Ereignis (Umbauplan Schritt 3): der Saison-Zweig unten laedt nicht noch einmal.
        const geladen = await loadSave(activeSaveId, undefined, { compactInitial: true, beiUnveraendert: () => {} });
        if (affectedViews.some((view) => ["market", "team", "contracts"].includes(view))) {
          await Promise.all([
            marketReloaders.reloadMarketFeed(),
            marketReloaders.reloadHistoryFeed(),
            marketReloaders.reloadTransferRecapFeed(),
          ]);
        }
        if (affectedViews.some((view) => ["season", "standings", "matchday", "arena", "lineup"].includes(view))) {
          const seasonReloaders = seasonFeedReloadersRef.current;
          await Promise.all([
            seasonReloaders.reloadResolvePreview(),
            reloadLiveSeasonState("room_event", geladen ? { skipGameStateReload: true, geladeneSaisonId: geladen.season.id } : {}),
          ]);
        }
        setMarketReloadToken((current) => current + 1);
      })();
    }

    socket.on("roomGameplayEvent", handleRoomGameplayEvent);
    return () => {
      socket.off("roomGameplayEvent", handleRoomGameplayEvent);
    };
  }, [activeSaveId, roomContext, roomLiveState, readMeta.source]);

  /**
   * "Der Host geht in die Arena → die Clients kommen mit."
   *
   * Der Host startet die Arena erst, wenn alle Teams bereit sind (Gate in
   * `DisciplineStageArena`). Sein `startRoomArena` schreibt den Raum-Arena-State auf einen
   * Nicht-idle-Status — genau dieses Signal ziehen wir hier ab und schicken jeden Client, der
   * noch woanders steht, in die Arena. Bewusst KEIN eigenes Socket-Event: der Arena-State ist
   * bereits die Wahrheit darüber, ob der Reveal für diesen Spieltag läuft.
   *
   * Nur einmal je Arena-Sitzung (`saveId|seasonId|matchdayId`), damit ein Client, der bewusst
   * aus der Arena heraus navigiert, nicht dauerhaft zurückgezogen wird.
   */
  const arenaSync = roomLiveState?.arenaSyncState ?? null;
  const arenaSessionKey =
    arenaSync && arenaSync.status !== "idle"
      ? `${arenaSync.saveId}|${arenaSync.seasonId ?? ""}|${arenaSync.matchdayId ?? ""}`
      : null;
  useEffect(() => {
    if (!roomContext || !onHostStartedArena || !arenaSessionKey) {
      return;
    }
    if (arenaSync && arenaSync.saveId !== activeSaveId) {
      return;
    }
    if (followedArenaSessionKeyRef.current === arenaSessionKey) {
      return;
    }
    followedArenaSessionKeyRef.current = arenaSessionKey;
    if (activeView === "matchdayArena") {
      return;
    }
    onHostStartedArena();
    // `activeView` bewusst NICHT in den Deps: sonst würde ein späterer View-Wechsel den Effekt
    // erneut auslösen. Der Ref-Guard oben ist die eigentliche Einmal-Semantik.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomContext, onHostStartedArena, arenaSessionKey, activeSaveId]);

  /**
   * "Der Room-Flow-Schritt wechselt → die Shell folgt in die passende View."
   *
   * Bewusst NUR bei einem echten Schrittwechsel (Ref-Vergleich alt/neu), NICHT bei jedem
   * `roomState`-Broadcast — der kommt bei jedem Ready-Klick JEDES Mitspielers, und wuerde sonst
   * bei unveraendertem Schritt staendig die aktuelle Ansicht wegreissen. Der erste bekannte
   * Schritt nach einem (Neu-)Join wird nur gemerkt, NICHT navigiert: ein Deep-Link mitten im
   * Spiel (z.B. "Diszis ansehen") soll beim Laden nicht sofort ueberschrieben werden — anders
   * als der Arena-Sync oben, der bewusst auch beim ersten Join folgt, weil dort das Signal
   * ("Host hat die Arena gestartet") ein echtes Ereignis ist und kein blosser Ausgangszustand.
   *
   * Ueberschneidung mit `onHostStartedArena`: der Schritt "arena" bildet ebenfalls auf
   * `matchdayArena` ab, feuert hier aber ueber einen ANDEREN Trigger (Schrittwechsel statt
   * `arenaSyncState`). Beide setzen im Zweifel dieselbe View — kein Widerspruch, nur doppelte
   * (idempotente) Arbeit, die der `activeView`-Vergleich unten meist ohnehin vermeidet.
   */
  const roomFlowStep = roomLiveState?.roomFlowState.step ?? null;
  useEffect(() => {
    if (!roomContext) {
      // Raum verlassen/gewechselt: naechster Join soll wieder frisch "nur merken, nicht
      // navigieren" starten statt den Schritt des VORHERIGEN Raums als Referenz zu behalten.
      lastRoomFlowStepRef.current = null;
      return;
    }
    if (!onRoomFlowStepChanged || !roomFlowStep || schautZu((roomContext as { roomCode?: string }).roomCode)) {
      return;
    }
    const previousStep = lastRoomFlowStepRef.current;
    lastRoomFlowStepRef.current = roomFlowStep;
    if (previousStep === null || previousStep === roomFlowStep) {
      return;
    }
    const targetView = mapRoomFlowViewToFoundationViewId(getRoomFlowStep(roomFlowStep).targetView);
    if (activeView === targetView) {
      return;
    }
    onRoomFlowStepChanged(targetView);
  }, [roomContext, onRoomFlowStepChanged, roomFlowStep, activeView]);

  // Spiel zu Ende oder „Trotzdem anzeigen“: das Zurueckgehaltene jetzt holen.
  const nachladenRef = useRef(reloadLiveSeasonState);
  nachladenRef.current = reloadLiveSeasonState;
  useEffect(
    () =>
      hoereZuschauen(() => {
        if (leseZuschauen() || !nachholenRef.current) return;
        nachholenRef.current = false;
        void seasonFeedReloadersRef.current.reloadResolvePreview();
        void nachladenRef.current("room_event", { compactReload: true });
        setMarketReloadToken((current) => current + 1);
      }),
    [seasonFeedReloadersRef, setMarketReloadToken],
  );

  useEffect(() => {
    if (readMeta.source !== "sqlite" || !activeSaveId || !hasLoadedPersistentState.current) {
      return undefined;
    }

    let cancelled = false;
    liveSaveVersionSignatureRef.current = null;

    async function pollLocalSaveVersion() {
      if (cancelled || liveSaveRefreshInFlightRef.current) {
        return;
      }

      // Never let a version-check reload race a local write: `autoPersistPausedRef` is held
      // while a just-applied reload is settling, and `autoPersistInFlightRef` is held for the
      // duration of an outgoing autosave PUT. Skipping here just means the next trigger (the
      // room-poll interval a few seconds later, or the next tab refocus) retries.
      if (autoPersistPausedRef.current || autoPersistInFlightRef.current) {
        return;
      }

      if (Date.now() < foundationViewTransitionUntilRef.current) {
        return;
      }

      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }

      try {
        const params = new URLSearchParams({ saveId: activeSaveId });
        const response = await fetch(`/api/singleplayer-state/version?${params.toString()}`, { cache: "no-store" });
        const payload = (await response.json()) as { ok?: boolean; signature?: string; contentSignature?: string; wocheRechnet?: boolean };
        const nextSignature = payload.contentSignature ?? payload.signature;
        if (!response.ok || !payload.ok || !nextSignature) {
          return;
        }
        // Der Server antwortet wieder: der Hinweis „Save-Sync fehlgeschlagen“ nach einem Netzaussetzer gilt nicht mehr.
        setSaveSyncError(null);
        // Halbfertige neue Woche nicht zeigen: die alte bleibt mit ihrer Warteanzeige stehen, bis die Klubs geantwortet haben.
        if (payload.wocheRechnet) {
          return;
        }

        const previousSignature = liveSaveVersionSignatureRef.current;
        if (!previousSignature) {
          liveSaveVersionSignatureRef.current = nextSignature;
          return;
        }
        if (previousSignature === nextSignature) {
          return;
        }

        liveSaveRefreshInFlightRef.current = true;
        setLiveSyncStatus("syncing");
        try {
          const reloaded = await reloadLiveSeasonState("local_save_version", { compactReload: true });
          if (!reloaded) {
            return;
          }
          liveSaveVersionSignatureRef.current = nextSignature;
          setSaveSyncError(null);
          if (roomContext) {
            setFoundationActionFeedback({
              tone: "warning",
              title: "Save aktualisiert",
              detail: "Der Spielstand wurde extern geändert und neu geladen.",
            });
          }
        } finally {
          liveSaveRefreshInFlightRef.current = false;
          setLiveSyncStatus(roomContext ? "connected" : "idle");
        }
      } catch {
        liveSaveRefreshInFlightRef.current = false;
        setSaveSyncError("Save-Sync fehlgeschlagen. Bitte Seite neu laden oder kurz warten.");
      }
    }

    void pollLocalSaveVersion();

    // Continuous co-op sync: while a Room is active, keep polling for external changes on an
    // interval instead of relying solely on mount + tab-refocus. This is the only place this
    // hook starts a recurring timer — it is intentionally gated on `roomContext` so solo /
    // no-room saves keep the exact previous behaviour (mount-once + refocus-once, no interval).
    let roomPollIntervalId: ReturnType<typeof setInterval> | null = null;
    function stopRoomPollInterval() {
      if (roomPollIntervalId != null) {
        clearInterval(roomPollIntervalId);
        roomPollIntervalId = null;
      }
    }
    function startRoomPollInterval() {
      if (!roomContext || roomPollIntervalId != null || cancelled) {
        return;
      }
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      roomPollIntervalId = setInterval(() => {
        void pollLocalSaveVersion();
      }, 4000);
    }
    startRoomPollInterval();

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void pollLocalSaveVersion();
        startRoomPollInterval();
      } else {
        stopRoomPollInterval();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      stopRoomPollInterval();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [activeSaveId, readMeta.source, roomContext]);

  useEffect(() => {
    markFoundationNavigationQuiet(foundationViewTransitionUntilRef, undefined, {
      autoPersistPausedRef,
      autoPersistUnpauseTimeoutRef,
    });
  }, [activeView, autoPersistPausedRef, autoPersistUnpauseTimeoutRef, foundationViewTransitionUntilRef]);

  return {
    reloadLiveSeasonState,
    liveSyncStatus,
  };
}
