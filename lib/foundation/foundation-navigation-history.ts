import type { FoundationViewId } from "@/lib/foundation/foundation-view-routing";
import { normalizeFoundationViewParam } from "@/lib/foundation/foundation-view-routing";
import { sichereSeitenStand } from "@/lib/foundation/seiten-stand";
import { leseTiefe, naechsterEintrag } from "@/lib/foundation/zurueck-ziel";

export type FoundationPanelId = "offer" | "sell" | "briefing" | "facility" | null;

export type FoundationUrlState = {
  view: FoundationViewId;
  tab?: string | null;
  playerId?: string | null;
  team?: string | null;
  panel?: FoundationPanelId;
  facilityId?: string | null;
  facilityAction?: string | null;
  /**
   * Pins the Foundation shell to a specific save. When present, a fresh
   * navigation (reload, new tab, deep link) to this URL loads exactly this
   * save instead of falling back to the single global "active" save row.
   */
  saveId?: string | null;
};

export type FoundationRoomUrlParams = {
  roomCode: string;
  participantId: string;
  userId: string;
  seatToken: string;
  saveId: string;
  /** Wem im Raum die Teams gehören. Ohne ihn zeigte die Arena nach Seitenwechsel plus Neuladen ein fremdes (KI-)Team. */
  ownerId?: string;
};

const HISTORY_STATE_KEY = "foundationNav";


/**
 * Liest den in localStorage hinterlegten Seat-Token (gleicher Schluessel wie
 * lib/room/foundation-room-context-client.ts). Der Token ist ein Geheimnis und
 * lebt bevorzugt in localStorage, nicht dauerhaft in der URL.
 */
function readSeatTokenFromStorage(roomCode: string): string {
  if (!roomCode || typeof window === "undefined") {
    return "";
  }
  try {
    return window.localStorage.getItem(`oly-seat:${roomCode.toUpperCase()}`)?.trim() ?? "";
  } catch {
    return "";
  }
}

export function readFoundationRoomParamsFromSearchParams(source: URLSearchParams): FoundationRoomUrlParams | null {
  const roomCode = source.get("roomCode")?.trim().toUpperCase() ?? "";
  const participantId = source.get("participantId")?.trim() ?? "";
  const userId = source.get("userId")?.trim() ?? "";
  // Seat-Token: erst URL, dann localStorage-Fallback (spiegelt
  // readFoundationRoomContextFromLocation). Ohne diesen Fallback lieferte die
  // Preserve-Logik null, sobald der Token nicht in der URL stand -- dann wurden
  // beim naechsten View-Wechsel ALLE Room-Params aus der URL entfernt und ein
  // Reload verlor die Raum-/Teilnehmer-Identitaet.
  const seatToken = (source.get("seatToken")?.trim() ?? "") || readSeatTokenFromStorage(roomCode);
  const saveId = source.get("saveId")?.trim() ?? "";

  if (!roomCode || !participantId || !userId || !seatToken || !saveId) {
    return null;
  }

  const ownerId = source.get("ownerId")?.trim() ?? "";
  return { roomCode, participantId, userId, seatToken, saveId, ...(ownerId ? { ownerId } : {}) };
}

export function appendFoundationRoomParamsToSearchParams(
  params: URLSearchParams,
  roomParams: FoundationRoomUrlParams | null,
) {
  if (!roomParams) {
    return params;
  }

  params.set("roomCode", roomParams.roomCode);
  params.set("participantId", roomParams.participantId);
  params.set("userId", roomParams.userId);
  params.set("seatToken", roomParams.seatToken);
  params.set("saveId", roomParams.saveId);
  if (roomParams.ownerId) params.set("ownerId", roomParams.ownerId);
  return params;
}

export function parseFoundationPanelFromUrl(): FoundationPanelId {
  if (typeof window === "undefined") return null;
  const panel = new URL(window.location.href).searchParams.get("panel");
  if (panel === "offer" || panel === "sell" || panel === "briefing" || panel === "facility") {
    return panel;
  }
  return null;
}

export function parseFoundationSaveIdFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  return new URL(window.location.href).searchParams.get("saveId");
}

export function parseFoundationUrlStateFromLocation(): FoundationUrlState {
  if (typeof window === "undefined") {
    return {
      view: "homeV2",
      tab: null,
      playerId: null,
      team: null,
      panel: null,
      facilityId: null,
      facilityAction: null,
      saveId: null,
    };
  }

  const url = new URL(window.location.href);
  const facility = parseFoundationFacilityFromUrl();

  return {
    view: normalizeFoundationViewParam(url.searchParams.get("view")) ?? "homeV2",
    tab: url.searchParams.get("tab"),
    playerId: url.searchParams.get("playerId"),
    team: url.searchParams.get("team"),
    panel: parseFoundationPanelFromUrl(),
    facilityId: facility.facilityId,
    facilityAction: facility.facilityAction,
    saveId: url.searchParams.get("saveId"),
  };
}

/**
 * `team=` beim Ansichtswechsel mitnehmen? Auf dem Teamprofil steht dort das BETRACHTETE (oft fremde) Team; beim Verlassen darf es nicht
 * in der Adresse der Folgeseiten stehen bleiben (Sichtung 22.12., K8).
 */
export function teamParamBeimWechsel(aktuell: URLSearchParams | null | undefined, zielView: string): string | null {
  if (!aktuell) return null;
  if (aktuell.get("view") === "teamProfile" && zielView !== "teamProfile") return null;
  return aktuell.get("team");
}

export function mergeFoundationHistoryReplaceState(nextUrl: string, extraState: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;

  const foundationNav = readFoundationHistoryState();
  const previousState =
    window.history.state && typeof window.history.state === "object" ? window.history.state : {};

  window.history.replaceState(
    {
      ...previousState,
      ...extraState,
      ...(foundationNav ? { [HISTORY_STATE_KEY]: foundationNav } : {}),
    },
    "",
    nextUrl,
  );
}
export function parseFoundationFacilityFromUrl(): { facilityId: string | null; facilityAction: string | null } {
  if (typeof window === "undefined") {
    return { facilityId: null, facilityAction: null };
  }
  const url = new URL(window.location.href);
  return {
    facilityId: url.searchParams.get("facilityId"),
    facilityAction: url.searchParams.get("facilityAction"),
  };
}

export function buildFoundationSearchParams(
  state: FoundationUrlState,
  options?: { roomParams?: FoundationRoomUrlParams | null; preserveRoomParamsFrom?: URLSearchParams | null },
): URLSearchParams {
  const params = new URLSearchParams();
  params.set("view", state.view);

  if (state.tab) params.set("tab", state.tab);
  if (state.playerId) params.set("playerId", state.playerId);
  if (state.team) params.set("team", state.team);
  if (state.panel) params.set("panel", state.panel);
  if (state.facilityId) params.set("facilityId", state.facilityId);
  if (state.facilityAction) params.set("facilityAction", state.facilityAction);
  if (state.saveId) params.set("saveId", state.saveId);

  const roomParams =
    options?.roomParams ??
    (options?.preserveRoomParamsFrom ? readFoundationRoomParamsFromSearchParams(options.preserveRoomParamsFrom) : null);
  appendFoundationRoomParamsToSearchParams(params, roomParams);

  return params;
}

export function buildFoundationHref(
  state: FoundationUrlState,
  basePath = "/foundation",
  options?: { roomParams?: FoundationRoomUrlParams | null; preserveRoomParamsFrom?: URLSearchParams | null },
): string {
  const params = buildFoundationSearchParams(state, options);
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export function readFoundationHistoryState(): FoundationUrlState | null {
  if (typeof window === "undefined") return null;
  const raw = window.history.state?.[HISTORY_STATE_KEY];
  if (!raw || typeof raw !== "object" || typeof raw.view !== "string") {
    return null;
  }
  return raw as FoundationUrlState;
}

export function writeFoundationUrlState(state: FoundationUrlState, mode: "push" | "replace" = "replace") {
  if (typeof window === "undefined") return;

  const currentSearch = new URL(window.location.href).searchParams;
  const href = buildFoundationHref(state, "/foundation", { preserveRoomParamsFrom: currentSearch });
  // Ersetzen betrifft denselben Eintrag: seine Unterzustaende (Draft-Profil, Reiter …, history-unterzustand.ts) bleiben erhalten.
  const rest: Record<string, unknown> = {};
  if (mode === "replace" && window.history.state && typeof window.history.state === "object") {
    for (const [name, wert] of Object.entries(window.history.state as Record<string, unknown>)) {
      if (name.startsWith("olySub:")) rest[name] = wert;
    }
  }
  const historyState = { ...rest, [HISTORY_STATE_KEY]: state };

  if (mode === "push") {
    sichereSeitenStand(); // Reiter, Blatt, Auswahl, Scrollstellen des verlassenen Eintrags (Chris 22.12.)
    window.history.pushState({ ...historyState, ...naechsterEintrag(readFoundationHistoryState()) }, "", href);
  } else {
    window.history.replaceState(historyState, "", href);
  }
}

export function foundationNavigateBack() {
  if (typeof window === "undefined") return;
  window.history.back();
}

export function canFoundationNavigateBack() {
  if (typeof window === "undefined") return false;
  // Nicht history.length: die zählt auch Seiten vor dem Spiel (Lobby, Anmeldung).
  return leseTiefe() > 0;
}
