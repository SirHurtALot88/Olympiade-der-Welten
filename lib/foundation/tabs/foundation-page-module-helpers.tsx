"use client";

/**
 * Foundation shell module-scope helpers (Phase 5.4 — module-scope extraction).
 *
 * Pure helper functions + small static config objects that used to live at
 * module scope inside `FoundationPageClient.tsx`: table-preference
 * (de)serialization, view/URL/localStorage sync helpers, player-portrait
 * rendering, owner/team-identity/strategy normalization, and the static
 * nav-view/training-mode config lists. None of this closes over component
 * state, so it is safe to import from the parent or any extracted tab host.
 */
import { useState } from "react";
import type { CSSProperties } from "react";

import type { GameInboxItem, GameState, Player, Team, TeamControlSettings, TeamIdentity, TeamStrategyProfile } from "@/lib/data/olyDataTypes";
import { AI_PRESEASON_RUN_STALE_MS } from "@/lib/ai/ai-preseason-run-timing";
import { getPlayerPortraitInitials, getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import {
  AI_OWNER_ID,
  DEFAULT_ACTIVE_OWNER_ID,
  withNormalizedTeamControlSettings,
  type TeamControlFilter,
} from "@/lib/foundation/team-control-settings";
import { withNormalizedTeamGeneralManagers } from "@/lib/foundation/team-general-managers";
import { withNormalizedTeamIdentityOverrides } from "@/lib/foundation/team-identity-settings";
import { withNormalizedTeamStrategyProfiles } from "@/lib/foundation/team-strategy-profiles";
import { refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import { applyCompactSeasonArchiveSentinelIfNeeded } from "@/lib/foundation/apply-compact-season-archive-sentinel";
import type { FoundationSaveMode } from "@/lib/persistence/foundation-save-mode";
import { normalizeFoundationSaveMode } from "@/lib/persistence/foundation-save-mode";
import type { FoundationTableColumn } from "@/lib/foundation/foundation-table-ui-types";
import {
  FOUNDATION_VIEW_IDS,
  getDefaultFoundationViewTarget,
  istAlterSpieltagsergebnisLink,
  normalizeFoundationViewParam,
  type FoundationViewId,
} from "@/lib/foundation/foundation-view-routing";
import type { GameFlowView } from "@/lib/foundation/game-flow-controller";
import {
  mergeFoundationHistoryReplaceState,
  parseFoundationFacilityFromUrl,
  parseFoundationPanelFromUrl,
  readFoundationHistoryState,
  teamParamBeimWechsel,
  type FoundationPanelId,
} from "@/lib/foundation/foundation-navigation-history";
import {
  parseFoundationPlayerIdFromUrl,
  parseFoundationSaveIdFromUrl,
  parseFoundationTabFromUrl,
  syncFoundationUrlState,
} from "@/lib/foundation/foundation-url-state";
import {
  getDefaultGlobalTableWidths,
  normalizeGlobalTablePreferenceEntry,
  uniqueGlobalColumnIds,
} from "@/lib/ui/global-table-layout";
import { PLAYER_PROGRESSION_XP_CONSTANTS } from "@/lib/training/player-progression-forecast";
import type {
  ActiveManagerTeamContext,
  ActiveManagerTeamSource,
  FoundationAiPreseasonAutomationRun,
  FoundationView,
  PersistedFoundationTablePreferenceEntry,
  PersistedFoundationTablePreferences,
  TrainingModeDraft,
} from "@/lib/foundation/tabs/foundation-page-types";
import {
  FOUNDATION_ACTIVE_OWNER_STORAGE_KEY,
  FOUNDATION_MANAGER_TEAM_STORAGE_KEY,
  FOUNDATION_SAVE_MODE_STORAGE_KEY,
  FOUNDATION_TABLE_PREFERENCES_STORAGE_KEY,
  FOUNDATION_TEAM_FILTER_STORAGE_KEY,
} from "@/lib/foundation/tabs/foundation-page-types";
import { readFoundationRoomContextFromLocation } from "@/lib/room/foundation-room-context-client";

export function loadFoundationTablePreferences(): PersistedFoundationTablePreferences {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const raw = window.localStorage.getItem(FOUNDATION_TABLE_PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw) as PersistedFoundationTablePreferences;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function normalizeFoundationTablePreferenceEntry(
  entry?: PersistedFoundationTablePreferenceEntry,
): PersistedFoundationTablePreferenceEntry {
  const normalized = normalizeGlobalTablePreferenceEntry(entry);
  const activePreset =
    normalized.activePreset === "retool_default" ||
    normalized.activePreset === "compact" ||
    normalized.activePreset === "finance" ||
    normalized.activePreset === "performance" ||
    normalized.activePreset === "custom"
      ? normalized.activePreset
      : null;
  return {
    ...normalized,
    activePreset,
  };
}

export function getDefaultTableWidths(columns: FoundationTableColumn[]) {
  return getDefaultGlobalTableWidths(columns);
}

export function uniqueColumnIds(columnIds: string[]) {
  return uniqueGlobalColumnIds(columnIds);
}

export function applyStoredColumnOrder(
  columns: FoundationTableColumn[],
  columnOrder?: string[],
  pinnedLeft?: string[],
  pinnedRight?: string[],
) {
  const orderIndex = new Map((columnOrder ?? []).map((columnId, index) => [columnId, index]));
  const baseColumns = [...columns].sort((left, right) => {
    const leftIndex = orderIndex.get(left.id);
    const rightIndex = orderIndex.get(right.id);

    if (leftIndex == null && rightIndex == null) {
      return columns.findIndex((column) => column.id === left.id) - columns.findIndex((column) => column.id === right.id);
    }
    if (leftIndex == null) {
      return 1;
    }
    if (rightIndex == null) {
      return -1;
    }
    return leftIndex - rightIndex;
  });

  const columnById = new Map(baseColumns.map((column) => [column.id, column]));
  const leftPinnedColumns = uniqueColumnIds(pinnedLeft ?? [])
    .map((columnId) => columnById.get(columnId))
    .filter((column): column is FoundationTableColumn => Boolean(column));
  const rightPinnedColumns = uniqueColumnIds(pinnedRight ?? [])
    .map((columnId) => columnById.get(columnId))
    .filter((column): column is FoundationTableColumn => Boolean(column));
  const handled = new Set([...leftPinnedColumns, ...rightPinnedColumns].map((column) => column.id));
  const middleColumns = baseColumns.filter((column) => !handled.has(column.id));

  return [...leftPinnedColumns, ...middleColumns, ...rightPinnedColumns];
}

export const foundationPrimaryViews: Array<{ id: FoundationView; label: string; tooltip: string }> = [
  { id: "home", label: "Start", tooltip: "Manager-Zentrale: nächste Schritte, wichtigste Spieler, Liga-Lage und To-dos." },
  { id: "season", label: "Saisonstand", tooltip: "Tabelle, Manager, Teamstärken und Punkteentwicklung." },
  { id: "lineup", label: "Taktik", tooltip: "Spieler in Slots setzen, Team-Boost wählen und Spieltag vorbereiten." },
  { id: "matchdayArena", label: "Arena", tooltip: "Spieltag als Reveal/Event ansehen und Ergebnis verstehen." },
  { id: "teams", label: "Team", tooltip: "Kader, Depth Chart, Verträge, Value, Achsenprofil und Teamdetails prüfen." },
  { id: "trainingCompact", label: "Training", tooltip: "Kompakte Trainingssteuerung: Modus, Klasse, Forecast und Risiko pro Spieler." },
  { id: "trainingV2", label: "Gebäude", tooltip: "Facilities V2: Upgrade, Wartung, Unterhalt und Wirkung am aktiven Spielstand." },
  { id: "players", label: "Spieler", tooltip: "Spieler suchen, vergleichen und Profil/Training/Markt öffnen." },
  { id: "ranks", label: "Ränge", tooltip: "Team- und Disziplinränge nach Gesamtstärke und Achsen." },
  { id: "diszis", label: "Diszis", tooltip: "Disziplinen, Mutatoren und Gewichtungen prüfen." },
  { id: "prize", label: "Sponsoren", tooltip: "Sponsor-Vertrag wählen und Saisonfinanzen prüfen." },
  { id: "market", label: "Transfermarkt", tooltip: "Kaufen, verkaufen, Value prüfen und Budgets absichern." },
  { id: "history", label: "Transferhistorie", tooltip: "Vergangene Deals, Gewinne, Risiken und Kaderbewegungen." },
];

export const foundationAdminViews: Array<{ id: FoundationView; label: string; tooltip: string }> = [
	  { id: "cockpit", label: "Spieltag", tooltip: "Spieltag steuern, Status prüfen und nächste Phase vorbereiten." },
	  { id: "homeV2", label: "Home v2", tooltip: "Velo-Victory-artiges Manager-Dashboard mit Top-Spielern und KPIs (Preview)." },
	  { id: "facilitiesOverviewV2", label: "Facilities v2", tooltip: "Legacy-Overview — öffnet jetzt die volle Gebäude-V2 mit Save-Anbindung." },
	  { id: "scoutingCenterV2", label: "Scouting Hub", tooltip: "Scouting-Zusammenfassung und Handoff in den Transfermarkt — kein separates Center (Preview)." },
	  { id: "generator", label: "Player Generator", tooltip: "Spieler generieren und Draftwerte prüfen." },
  { id: "teamSettings", label: "Team Settings", tooltip: "Teamnamen, Manager, Identität und Steuerung konfigurieren." },
  { id: "admin", label: "Admin", tooltip: "Technische Steuerung, Import, Simulationen und Debug-Hilfen." },
];

export const foundationSecondaryViews: Array<{ id: FoundationView; label: string; tooltip: string }> = [
  { id: "seasonPreview", label: "Saisonstand Preview", tooltip: "Preview-Tabelle vor dem finalen Schreiben." },
  { id: "debug", label: "Debug", tooltip: "Nur technische Analyse und Rohsignale." },
];

export const foundationInternalViews: Array<{ id: FoundationView; label: string }> = [
  { id: "nachDemSpieltag", label: "Nach dem Spieltag" },
  { id: "homeV2", label: "Home v2" },
  { id: "facilitiesOverviewV2", label: "Facilities Overview v2" },
  { id: "scoutingCenterV2", label: "Scouting Hub v2" },
  { id: "seasonV2", label: "Saisonstand v2" },
  { id: "historyV2", label: "Transferhistorie v2" },
  { id: "encyclopedia", label: "Lexikon" },
];

export const homeTaskLabelContract = [
  "Spieler verkaufen",
  "Spieler kaufen",
  "Training prüfen",
  // XP-System abgeschafft: Home-Task „XP verteilen" entfernt.
  "Gebäude-Ausbau möglich",
  "Formkarten setzen",
  "Arena starten",
  "Ergebnis ansehen",
] as const;

export const foundationViews = [...foundationPrimaryViews, ...foundationAdminViews, ...foundationSecondaryViews, ...foundationInternalViews];

export function normalizeInboxTargetView(view: string | null | undefined): FoundationView {
  // Validate against the full canonical view-id registry (FOUNDATION_VIEW_IDS),
  // not the narrower `foundationViews` nav-menu/tooltip list. `foundationViews`
  // only enumerates views that appear in a menu (e.g. "market") and omits
  // several canonical resolved-target ids such as "marketV2" — an inbox item
  // whose `targetView` is already the resolved id (as several producers use,
  // e.g. flow-blocker-routing.ts / season-readiness-checklist.ts) would fail
  // that membership check and silently fall back to "home" instead of
  // resolving to the intended view (e.g. the Transfermarkt).
  if (istAlterSpieltagsergebnisLink(view)) return "nachDemSpieltag";
  return (FOUNDATION_VIEW_IDS as readonly string[]).includes(view ?? "")
    ? resolveFoundationViewTarget(view as FoundationView)
    : "home";
}

export function getFoundationViewScrollTarget(view: FoundationView | GameFlowView | string | null | undefined) {
  switch (view) {
    case "home":
      return "foundation-home";
    case "homeV2":
      return "foundation-home-v2";
    case "facilitiesOverviewV2":
      return "foundation-facilities-v2";
    case "scoutingCenterV2":
      return "foundation-scouting-hub-v2";
    case "inboxV2":
      return "foundation-inbox-v2";
    case "inbox":
      return "foundation-inbox-v2";
    case "hq":
      return "foundation-hq";
    case "encyclopedia":
      return "foundation-encyclopedia";
    case "lineup":
    case "lineupV2":
      return "foundation-lineup-v2";
    case "matchdayArena":
      return "foundation-matchday-arena";
    case "nachDemSpieltag":
      return "foundation-nach-dem-spieltag";
    case "season":
      return "team-table";
    case "seasonV2":
      return "foundation-season-v2";
    case "seasonPreview":
      return "standings-preview";
    case "players":
      return "players-table";
    case "teams":
      return "team-focus-roster";
    case "training":
      return "foundation-training-compact";
    case "trainingCompact":
      return "foundation-training-compact";
    case "trainingV2":
      return "foundation-facilities-v2";
    case "market":
      return "transfer-market";
    case "marketV2":
      return "transfer-market";
    case "history":
      return "transfer-history";
    case "historyV2":
      return "transfer-history";
    case "teamSettings":
      return "foundation-team-settings";
    case "admin":
      return "foundation-admin";
    case "generator":
      return "foundation-generator";
    case "cockpit":
      return "foundation-cockpit";
    case "prize":
      return "prize-money";
    case "ranks":
      return "discipline-ranks";
    case "diszis":
      return "foundation-diszis";
    case "zeitung":
      return "foundation-zeitung";
    case "leagueLeaders":
    case "recordsLegends":
      return "league-leaders";
    case "allTimeTable":
      return "all-time-table";
    default:
      return null;
  }
}

export function resolveFoundationPanelScrollTarget(input: {
  targetView: FoundationView | GameFlowView | string;
  panel?: string | null;
}) {
  if (input.panel === "sponsor-choice") {
    return "sponsor-choice";
  }
  if (input.panel === "board-objectives") {
    return "team-board-objectives";
  }
  if (input.panel === "captain-picker") {
    return "foundation-teams-captain-picker";
  }
  if (input.panel === "contracts" || input.panel === "roster") {
    return "team-focus-roster";
  }
  if (input.panel === "formcards") {
    // Das Aufstellungs-Panel traegt `data-testid="foundation-lineup"`, aber `id="foundation-lineup-v2"`
    // (FoundationLineupPanel.tsx:27-31). Hier stand der Testid-Name — `getElementById` fand also nie
    // etwas, und der Sprung fiel still aus. Genau die Verwechslung, die der Kommentar weiter unten
    // fuer "season-review" und "team-sponsor-choice" schon beschreibt.
    return "foundation-lineup-v2";
  }
  if (input.panel === "training-plan") {
    // Der Trainingsplan lebt im Training-Tab (trainingCompact), nicht im
    // Gebäude-Tab — daher auf den Training-Compact-Anker scrollen.
    return "foundation-training-compact";
  }
  if (input.panel === "season-end-development") {
    return "foundation-training-compact";
  }
  /**
   * DIE SPRUENGE DER SAISON-CHECKLISTE.
   *
   * `scrollToFoundationTarget` macht ein `getElementById` und bricht bei `null` STILL ab —
   * die Ansicht wechselt, sonst passiert nichts. Von aussen nicht von einem kaputten Knopf
   * zu unterscheiden ("der Button bringt gar nichts und bringt mich auch nicht weiter").
   *
   * Von den sieben Zielen der Checkliste trafen nur zwei ein Element. Die uebrigen hatten
   * ihren Namen zwar als `data-testid` oder Klasse, aber nicht als `id` — oder das Element
   * hiess schlicht anders. `tests/season-checklist-jump-targets.test.ts` prueft jetzt jedes
   * Ziel gegen die tatsaechlich vergebenen `id`s.
   */
  if (input.panel === "season-review") {
    // Cockpit-Block heisst `season-review-preview`.
    return "season-review-preview";
  }
  if (input.panel === "team-sponsor-choice") {
    // Die Sponsoren-Sektion traegt `id="sponsor-choice"`; der Testid-Name ist laenger.
    return "sponsor-choice";
  }
  if (input.panel === "facilities") {
    // Es gibt kein Element namens "facilities" — gemeint ist die Gebaeude-Ansicht.
    return "foundation-facilities-v2";
  }
  if (input.panel === "arena-result-summary") {
    // Die "Spieltagsergebnis"-Sektion ist entfernt (sie wiederholte Arena und
    // Saisonstand). Bestehende Postfach-Links tragen den alten Panel-Namen weiter —
    // die Zuordnung leitet sie in die Arena um, wo das Ergebnis jetzt steht. So
    // muessen die Link-Erzeuger in game-inbox-service nicht angefasst werden und
    // aeltere Spielstaende mit gespeicherten Links laufen nicht ins Leere.
    return "foundation-matchday-arena";
  }
  /*
   * DER RUECKFALL MUSS EXISTIEREN, sonst ist er keiner.
   *
   * Hier stand "foundation-home". Ein Element dieses Namens gibt es nicht — die Startseite traegt
   * `id="foundation-home-v2"` (HomeModern.tsx, FoundationHomeV2Panel.tsx:35). Jeder Sprung
   * ohne eigene Zuordnung landete damit bei `getElementById(null)` und fiel still aus.
   */
  return input.panel ?? getFoundationViewScrollTarget(input.targetView) ?? "foundation-home-v2";
}

/**
 * WIE LANGE AUF DAS SPRUNGZIEL GEWARTET WIRD.
 *
 * Hier stand eine feste Wartezeit von 90 ms, und genau daran ist der Sprung des Weiter-Knopfes
 * am Saisonende gescheitert. GEMESSEN am echten Spielstand (Season 1, Spieltag 10):
 *
 *   Scroller feuert bei          90 ms
 *   `#season-finale` vorhanden   nein
 *   Element erstmals im DOM      2972 ms
 *   Scrollposition danach        0
 *
 * `getElementById` lieferte `null`, die Funktion brach STILL ab, und das Ziel kam knapp drei
 * Sekunden spaeter an. Von aussen sah das aus wie ein toter Knopf: der Spieler drueckt Weiter,
 * die Ansicht wechselt, sonst passiert nichts — und weil der Knopf danach unveraendert
 * "Season vorbereiten" sagt, drueckt er noch einmal. Und noch einmal.
 *
 * WARUM NICHT EINFACH 90 AUF 3000 HOCHDREHEN: das waere dieselbe Wette auf eine Zahl, nur mit
 * anderem Einsatz. Eine schwerere Ansicht, ein langsamerer Rechner, ein groesserer Spielstand —
 * und der Sprung ist wieder still tot. Gewartet wird deshalb auf das ELEMENT, nicht auf die Uhr;
 * die Frist ist nur die Reissleine.
 */
export const FOUNDATION_JUMP_DEADLINE_MS = 4000;

/** Wie oft nachgesehen wird, solange das Ziel fehlt. Ein Frame-Takt reicht und kostet nichts. */
export const FOUNDATION_JUMP_POLL_MS = 60;

export type FoundationJumpErgebnis<T> = { gefunden: T } | { gefunden: null; verstrichenMs: number };

/**
 * SUCHT EIN SPRUNGZIEL, BIS ES DA IST — ohne DOM pruefbar.
 *
 * Absichtlich von `scrollToFoundationTarget` getrennt: die Wartelogik ist der Teil, der kaputt
 * war, und mit `document`/`window` fest verdrahtet waere sie in der Node-Testumgebung dieses
 * Projekts nicht nachstellbar. Ein Fehler, den man nicht rot bekommt, kommt wieder.
 */
export function warteAufSprungziel<T>(input: {
  suche: () => T | null;
  jetzt: () => number;
  planeErneut: (rueckruf: () => void, verzoegerungMs: number) => void;
  fertig: (ergebnis: FoundationJumpErgebnis<T>) => void;
  abgebrochen?: () => boolean;
  fristMs?: number;
  taktMs?: number;
}) {
  const frist = input.fristMs ?? FOUNDATION_JUMP_DEADLINE_MS;
  const takt = input.taktMs ?? FOUNDATION_JUMP_POLL_MS;
  const start = input.jetzt();

  const versuch = () => {
    if (input.abgebrochen?.()) {
      return;
    }
    const treffer = input.suche();
    if (treffer) {
      input.fertig({ gefunden: treffer });
      return;
    }
    const verstrichenMs = input.jetzt() - start;
    if (verstrichenMs >= frist) {
      input.fertig({ gefunden: null, verstrichenMs });
      return;
    }
    input.planeErneut(versuch, takt);
  };

  versuch();
}

/**
 * Laeuft ein Sprung noch, wenn der naechste ausgeloest wird, wuerde der alte den neuen
 * ueberschreiben, sobald sein Ziel auftaucht. Der Zaehler macht jeden Sprung eindeutig.
 */
let laufenderSprung = 0;

export function scrollToFoundationTarget(targetId: string | null | undefined) {
  if (!targetId || typeof window === "undefined") {
    return;
  }
  laufenderSprung += 1;
  const meiner = laufenderSprung;

  warteAufSprungziel<HTMLElement>({
    suche: () => document.getElementById(targetId),
    jetzt: () => Date.now(),
    planeErneut: (rueckruf, verzoegerungMs) => window.setTimeout(rueckruf, verzoegerungMs),
    abgebrochen: () => meiner !== laufenderSprung,
    fertig: (ergebnis) => {
      if (!ergebnis.gefunden) {
        /*
         * Ein Ziel, das nach der Frist nicht existiert, ist ein Verdrahtungsfehler — kein
         * Zustand, den der Spieler herbeifuehren kann. Vorher verschwand er spurlos; jetzt
         * steht er wenigstens in der Konsole, wenn er das naechste Mal auftritt.
         */
        console.warn(
          `[foundation] Sprungziel "${targetId}" ist nach ${ergebnis.verstrichenMs} ms nicht im DOM — der Sprung faellt aus.`,
        );
        return;
      }
      const target = ergebnis.gefunden;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      target.classList.remove("foundation-jump-target");
      window.requestAnimationFrame(() => {
        target.classList.add("foundation-jump-target");
        window.setTimeout(() => target.classList.remove("foundation-jump-target"), 1400);
      });
    },
  });
}

export function buildPlayerProfileHydrationSuccessKey(seasonId: string, playerId: string) {
  return `${seasonId}:${playerId}`;
}

export function buildPlayerProfileHydrationFailureKey(seasonId: string, playerId: string, playersLoaded: number) {
  return `${seasonId}:${playerId}:fail:${playersLoaded}`;
}

export function buildPlayerProfileHydrationLoadingKey(seasonId: string, playerId: string) {
  return `${seasonId}:${playerId}:loading`;
}

export function buildSeasonBriefingDismissKey(saveId: string, seasonId: string) {
  return `${saveId}:${seasonId}`;
}

export function seasonBriefingDismissStorageKey(saveId: string, seasonId: string) {
  return `oly:season-briefing-dismissed:${buildSeasonBriefingDismissKey(saveId, seasonId)}`;
}

export function readSeasonBriefingDismissedFromStorage(saveId: string, seasonId: string) {
  if (typeof window === "undefined") {
    return false;
  }

  return window.sessionStorage.getItem(seasonBriefingDismissStorageKey(saveId, seasonId)) === "1";
}

export function writeSeasonBriefingDismissedToStorage(saveId: string, seasonId: string) {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.setItem(seasonBriefingDismissStorageKey(saveId, seasonId), "1");
}

export function clearSeasonBriefingDismissedFromStorage(saveId: string, seasonId: string) {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.removeItem(seasonBriefingDismissStorageKey(saveId, seasonId));
}

export function parseFoundationViewFromUrl() {
  if (typeof window === "undefined") {
    return null;
  }

  return normalizeFoundationViewParam(new URL(window.location.href).searchParams.get("view"));
}

export function syncFoundationViewInUrl(
  view: FoundationView,
  tab?: string | null,
  playerId?: string | null,
  options?: {
    panel?: FoundationPanelId;
    push?: boolean;
    facilityId?: string | null;
    facilityAction?: string | null;
    team?: string | null;
    saveId?: string | null;
  },
) {
  if (typeof window === "undefined") {
    return;
  }

  const team = options?.team ?? teamParamBeimWechsel(new URL(window.location.href).searchParams, view);
  // Preserve whatever save the URL is currently pinned to unless the caller
  // is explicitly switching saves -- otherwise every in-app navigation would
  // silently drop the saveId param and fall back to the global active save.
  const saveId = options?.saveId ?? parseFoundationSaveIdFromUrl();

  syncFoundationUrlState(
    {
      view: view as FoundationViewId,
      tab: tab ?? null,
      playerId: playerId ?? null,
      team,
      panel: options?.panel ?? null,
      facilityId: options?.facilityId ?? null,
      facilityAction: options?.facilityAction ?? null,
      saveId,
    },
    { mode: options?.push ? "push" : "replace" },
  );
}

export function resolveFoundationViewTarget(view: FoundationView): FoundationView {
  return getDefaultFoundationViewTarget(view as FoundationViewId) as FoundationView;
}

export function resolveFoundationTeamId(teams: Team[], value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const normalized = value.trim().toLowerCase();
  const match =
    teams.find((team) => team.teamId.toLowerCase() === normalized) ??
    teams.find((team) => team.shortCode.toLowerCase() === normalized);

  return match?.teamId ?? null;
}

export function parseFoundationTeamIdFromUrl(teams: Team[]) {
  if (typeof window === "undefined") {
    return null;
  }

  const team = new URL(window.location.href).searchParams.get("team");
  if (!team || team === "loading-team") {
    return null;
  }
  return resolveFoundationTeamId(teams, team);
}

export function getRawFoundationTeamParam() {
  if (typeof window === "undefined") {
    return null;
  }

  return new URL(window.location.href).searchParams.get("team");
}

export function readStoredFoundationManagerTeamId(teams: Team[], activeSaveId?: string | null) {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(FOUNDATION_MANAGER_TEAM_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as { teamId?: string | null; saveId?: string | null };
    // Save-scope the preference. It is written together with the save it belongs
    // to (see persistFoundationManagerTeamId), but was previously read back for
    // ANY save. Because every save shares the same 32-team league, a teamId
    // remembered from a different save still validates here -- that is how
    // starting fresh with team P-S ended up opening on M-M (the active team of a
    // previously played save). Only honor the stored team for the save we are
    // actually loading. When no saveId is supplied (legacy callers) keep the old
    // permissive behavior.
    if (activeSaveId != null && parsed.saveId !== activeSaveId) {
      return null;
    }
    return resolveFoundationTeamId(teams, parsed.teamId);
  } catch {
    return null;
  }
}

export function persistFoundationManagerTeamId(teamId: string, saveId: string | null, source: ActiveManagerTeamSource) {
  if (typeof window === "undefined" || !teamId) {
    return;
  }

  window.localStorage.setItem(
    FOUNDATION_MANAGER_TEAM_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      activeManagerTeamId: teamId,
      teamId,
      saveId,
      source,
      updatedAt: new Date().toISOString(),
    }),
  );
}

export function readStoredFoundationActiveOwnerId() {
  if (typeof window === "undefined") {
    return DEFAULT_ACTIVE_OWNER_ID;
  }

  try {
    const raw = window.localStorage.getItem(FOUNDATION_ACTIVE_OWNER_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_ACTIVE_OWNER_ID;
    }

    const parsed = JSON.parse(raw) as { ownerId?: string | null };
    // „ai“ ist kein Mensch: ein früher gespeicherter Wert machte jedes Spiel zu „Nur Ansicht“ (22.12.).
    return parsed.ownerId && parsed.ownerId !== AI_OWNER_ID ? parsed.ownerId : DEFAULT_ACTIVE_OWNER_ID;
  } catch {
    return DEFAULT_ACTIVE_OWNER_ID;
  }
}

/**
 * BEFUND (Auftrag: "in Frankys Browser haelt sich die Oberflaeche fuer Chris"): der `useState`-
 * Initializer fuer `activeOwnerId` (use-foundation-page-state.ts) fragte bislang NUR
 * `initialActiveOwnerId` (die Sitzung — ohne Login immer leer, Login ist standardmaessig AUS,
 * siehe CLAUDE.md/docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md „Entscheidungen") und danach direkt den
 * lokalen Speicher, der ohne eigenen Eintrag auf `DEFAULT_ACTIVE_OWNER_ID` ("Chris") faellt. Ein
 * per `/room/CODE` beigetretener Franky bekam so IMMER Chris' Owner-ID — der Raum-Kontext wurde
 * nie befragt.
 *
 * RANGFOLGE HIER: Sitzung (Login an) → Raum-Kontext (`ownerId` aus der URL, von
 * `RoomPageClient.tsx` aus der Sitzrolle abgeleitet — siehe `resolveRoomParticipantActiveOwnerId`,
 * lib/room/online-room-model.ts) → lokaler Speicher → Standard. Der Raum-Kontext steht bewusst VOR
 * dem lokalen Speicher: ein alter Wert aus einer frueheren Sitzung in DIESEM Browser darf einen
 * frisch aufgeloesten Raum-Wert nicht ueberschreiben, sonst haengt Franky im naechsten Raum wieder
 * an Chris' altem Eintrag fest.
 *
 * NUR ANZEIGE, NIE BERECHTIGUNG: siehe die Kommentare an `FoundationRoomContext.ownerId`
 * (foundation-room-context-client.ts) und `resolveRoomParticipantActiveOwnerId`. Die URL ist vom
 * Nutzer editierbar; ein manipulierter Wert kann die Oberflaeche bestenfalls grosszuegiger ODER
 * enger zeigen als sie sein sollte, nie tatsaechlichen Zugriff verschaffen — der Server bleibt
 * ueber das Sitz-Token bzw. (ausserhalb eines Raums) die Sitzung die einzige Autoritaet
 * (`authorizeServerRoomWrite`, `resolveAuthoritativeWriteOwnerId`).
 */
export function resolveInitialFoundationActiveOwnerId(sessionOwnerId: string | null | undefined): string {
  const trimmedSession = sessionOwnerId?.trim();
  if (trimmedSession) {
    return trimmedSession;
  }

  const roomOwnerId = readFoundationRoomContextFromLocation()?.ownerId?.trim();
  if (roomOwnerId) {
    return roomOwnerId;
  }

  return readStoredFoundationActiveOwnerId();
}

export function persistFoundationActiveOwnerId(ownerId: string) {
  // Ein Stand ohne Menschen-Team liefert „ai“ als Besitzer: nie speichern, sonst bleibt der Browser dabei.
  if (typeof window === "undefined" || !ownerId || ownerId === AI_OWNER_ID) {
    return;
  }

  window.localStorage.setItem(
    FOUNDATION_ACTIVE_OWNER_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      ownerId,
      updatedAt: new Date().toISOString(),
    }),
  );
}

export function readStoredFoundationTeamFilter(): TeamControlFilter {
  if (typeof window === "undefined") {
    return "my_teams";
  }

  try {
    const raw = window.localStorage.getItem(FOUNDATION_TEAM_FILTER_STORAGE_KEY);
    if (!raw) {
      return "my_teams";
    }

    const parsed = JSON.parse(raw) as { filter?: TeamControlFilter | null };
    return parsed.filter ?? "my_teams";
  } catch {
    return "my_teams";
  }
}

export function persistFoundationTeamFilter(filter: TeamControlFilter) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    FOUNDATION_TEAM_FILTER_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      filter,
      updatedAt: new Date().toISOString(),
    }),
  );
}

export function readStoredFoundationSaveMode(): FoundationSaveMode {
  if (typeof window === "undefined") {
    return "all";
  }

  try {
    const urlMode = new URL(window.location.href).searchParams.get("saveMode");
    if (urlMode) {
      return normalizeFoundationSaveMode(urlMode);
    }

    const raw = window.localStorage.getItem(FOUNDATION_SAVE_MODE_STORAGE_KEY);
    if (!raw) {
      return "all";
    }

    const parsed = JSON.parse(raw) as { saveMode?: string | null };
    return normalizeFoundationSaveMode(parsed.saveMode);
  } catch {
    return "all";
  }
}

export function persistFoundationSaveMode(saveMode: FoundationSaveMode) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    FOUNDATION_SAVE_MODE_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      saveMode,
      updatedAt: new Date().toISOString(),
    }),
  );

  const nextUrl = new URL(window.location.href);
  if (saveMode === "all") {
    nextUrl.searchParams.delete("saveMode");
  } else {
    nextUrl.searchParams.set("saveMode", saveMode);
  }
  mergeFoundationHistoryReplaceState(nextUrl.toString());
}

export function resolveDefaultManagerTeamId(teams: Team[], settingsMap?: Record<string, TeamControlSettings> | null) {
  if (settingsMap) {
    const userTeams = teams
      .filter((team) => settingsMap[team.teamId]?.controlMode === "manual" && settingsMap[team.teamId]?.ownerId === DEFAULT_ACTIVE_OWNER_ID)
      .sort((left, right) => String(settingsMap[left.teamId]?.ownerSlot ?? "").localeCompare(String(settingsMap[right.teamId]?.ownerSlot ?? "")));
    if (userTeams[0]) {
      return userTeams[0].teamId;
    }
  }
  return teams.find((team) => team.humanControlled)?.teamId ?? teams[0]?.teamId ?? "";
}

export function resolvePreferredFoundationTeamContext(
  teams: Team[],
  options?: {
    currentTeamId?: string | null;
    currentSource?: ActiveManagerTeamSource;
    initialTeamId?: string | null;
    settingsMap?: Record<string, TeamControlSettings> | null;
    ignoreStoredPreference?: boolean;
    // The team the human picked for THIS save (persisted in the save itself,
    // typically newGameFlow.selectedTeamId). Outranks the browser-global
    // localStorage preference so loading a save always restores its own
    // controlled team instead of a team remembered from a different save.
    savedTeamId?: string | null;
    // Scopes the localStorage manager-team preference to a specific save.
    activeSaveId?: string | null;
  },
): ActiveManagerTeamContext {
  // A selection coming from the URL/route/prop/localStorage/save is only honored
  // when it points at a team the human can actually control. When the save has an
  // owned (human-controlled) team but the candidate points at an AI team -- e.g. a
  // stale `team=R-C` URL param carried over from a previous save/session -- snap to
  // the owned team so LOADING never strands the player on a club they cannot manage.
  // Owned-team order (via resolveDefaultManagerTeamId): primary user/Chris team ->
  // first human-controlled team -> teams[0]. Saves without any owned team (AI-only
  // dev/admin states) keep the candidate unchanged, preserving existing behavior.
  const settingsMap = options?.settingsMap ?? null;
  const teamById = new Map(teams.map((team) => [team.teamId, team] as const));
  const isTeamManaged = (teamId: string | null | undefined) => {
    if (!teamId) {
      return false;
    }
    const settings = settingsMap?.[teamId];
    if (settings) {
      return settings.controlMode === "manual";
    }
    return teamById.get(teamId)?.humanControlled === true;
  };
  const hasOwnedTeam = teams.some((team) => isTeamManaged(team.teamId));
  const ownedDefaultTeamId = resolveDefaultManagerTeamId(teams, settingsMap ?? undefined);
  /**
   * GEMELDET: „die Trainingsansicht setzt das aktive Team auf M-M zurueck" — reproduzierbar ueber
   * drei Teams.
   *
   * Im Browser nachgemessen war es nicht die Trainingsansicht: JEDER Ansichtswechsel und jeder
   * Ladevorgang warf die Auswahl weg. `?team=A-A` direkt aufgerufen landete auf M-M, und ein im
   * Picker gewaehltes B-B ueberlebte den Klick auf „Teams" nicht — die URL wurde dabei auf
   * `team=M-M` zurueckgeschrieben.
   *
   * Der Grund war dieser Schutz, und zwar ohne Ausnahme: er schnappte JEDEN Kandidaten auf das
   * eigene Team zurueck, der nicht manuell gesteuert ist. Das widerspricht dem Team-Picker, der
   * seit dem Umbau BEWUSST alle 32 Teams listet (siehe use-foundation-cross-tab-team-control:
   * „Schreibaktionen bleiben unabhaengig davon gesperrt … nicht die Sichtbarkeit im Picker").
   * Ansehen sollte gehen, schreiben nicht — der Schutz verhinderte beides.
   *
   * Was der Schutz WIRKLICH abfangen soll, steht in seiner eigenen Begruendung: ein VERALTETER
   * `team=`-Parameter aus einem anderen Save/einer anderen Sitzung. Genau daran wird jetzt
   * unterschieden: eine Auswahl, die fuer DIESEN Save gespeichert ist, ist eine bewusste
   * Entscheidung und bleibt stehen. Alles andere (Route-Prop, fremder URL-Parameter, Fallback)
   * faellt weiter auf das eigene Team zurueck.
   */
  const gespeicherteAuswahl = options?.ignoreStoredPreference
    ? null
    : readStoredFoundationManagerTeamId(teams, options?.activeSaveId);
  const istBewussteAuswahl = (teamId: string | null | undefined) =>
    Boolean(teamId && gespeicherteAuswahl && teamId === gespeicherteAuswahl);
  const withOwnedTeamGuard = (
    context: ActiveManagerTeamContext,
    optionen?: { bewusst?: boolean },
  ): ActiveManagerTeamContext => {
    if (!hasOwnedTeam || isTeamManaged(context.teamId) || optionen?.bewusst) {
      return context;
    }
    return { teamId: ownedDefaultTeamId, source: "default_human_team", warning: context.warning ?? null };
  };

  const requestedFromUrl = parseFoundationTeamIdFromUrl(teams);
  if (requestedFromUrl) {
    return withOwnedTeamGuard(
      { teamId: requestedFromUrl, source: "route" },
      { bewusst: istBewussteAuswahl(requestedFromUrl) },
    );
  }

  const rawTeamParam = getRawFoundationTeamParam();
  const invalidRouteWarning =
    rawTeamParam && rawTeamParam.trim()
      ? `Team ${rawTeamParam} ist in diesem Save nicht vorhanden. Fallback auf Manager-Team.`
      : null;

  const requestedFromInitial = resolveFoundationTeamId(teams, options?.initialTeamId);
  if (requestedFromInitial) {
    // Dieselbe Quelle wie der URL-Zweig oben, nur serverseitig gelesen (`page.tsx` reicht den
    // `team`-Parameter durch) — also gilt hier dieselbe Unterscheidung.
    return withOwnedTeamGuard(
      { teamId: requestedFromInitial, source: "route", warning: invalidRouteWarning },
      { bewusst: istBewussteAuswahl(requestedFromInitial) },
    );
  }

  const currentTeamId = options?.currentTeamId ?? null;
  if (currentTeamId && teams.some((team) => team.teamId === currentTeamId)) {
    // Das in DIESER Sitzung bereits aktive Team ist per Definition die aktuelle Auswahl — es kann
    // nicht aus einem anderen Save stammen. Der Schutz gilt hier nicht.
    return withOwnedTeamGuard(
      { teamId: currentTeamId, source: options?.currentSource ?? "manual_select", warning: invalidRouteWarning },
      { bewusst: true },
    );
  }

  /**
   * REIHENFOLGE: zuletzt gewaehlt schlaegt Startklub.
   *
   * Der Startklub des Spielstands (`newGameFlow.selectedTeamId`) stand hier frueher VOR der
   * gespeicherten Auswahl, mit der Begruendung, er schlage die „browser-globale"
   * localStorage-Praeferenz. Global ist die aber nicht mehr — `readStoredFoundationManagerTeamId`
   * prueft seit dem Save-Scoping die saveId, liest also nur die Wahl fuer genau diesen
   * Spielstand. Uebrig blieb ein Vorrang ohne Grund, und er hat gekostet:
   *
   * Im Browser gemessen war das die eigentliche Ursache des gemeldeten „Team springt auf M-M
   * zurueck". Ein Ansichtswechsel navigiert ohne `team=`-Parameter; beim Neuaufbau fielen URL-
   * und Route-Zweig aus, und der Startklub setzte sich gegen das gerade gewaehlte Team durch.
   * Drei Ansichten, dreimal derselbe Rueckfall.
   */
  if (gespeicherteAuswahl) {
    return withOwnedTeamGuard(
      { teamId: gespeicherteAuswahl, source: "saved_preference", warning: invalidRouteWarning },
      { bewusst: true },
    );
  }

  // Ohne gespeicherte Wahl (frischer Browser, erster Start) traegt der Startklub — genau dafuer
  // ist er da.
  const requestedFromSave = resolveFoundationTeamId(teams, options?.savedTeamId);
  if (requestedFromSave) {
    return withOwnedTeamGuard({ teamId: requestedFromSave, source: "saved_preference", warning: invalidRouteWarning });
  }

  return { teamId: ownedDefaultTeamId, source: "default_human_team", warning: invalidRouteWarning };
}

export function resolvePreferredFoundationTeamId(
  teams: Team[],
  options?: {
    currentTeamId?: string | null;
    initialTeamId?: string | null;
  },
) {
  return resolvePreferredFoundationTeamContext(teams, options).teamId;
}

export function syncFoundationTeamIdInUrl(teamId: string) {
  if (typeof window === "undefined") {
    return;
  }

  const current = readFoundationHistoryState();
  syncFoundationUrlState({
    view: (current?.view ?? parseFoundationViewFromUrl() ?? "homeV2") as FoundationViewId,
    tab: current?.tab ?? parseFoundationTabFromUrl(),
    playerId: current?.playerId ?? parseFoundationPlayerIdFromUrl(),
    team: teamId,
    panel: current?.panel ?? parseFoundationPanelFromUrl(),
    facilityId: current?.facilityId ?? parseFoundationFacilityFromUrl().facilityId,
    facilityAction: current?.facilityAction ?? parseFoundationFacilityFromUrl().facilityAction,
    saveId: current?.saveId ?? parseFoundationSaveIdFromUrl(),
  });
}

/**
 * Pins the given saveId into the Foundation URL so a reload / new tab of
 * this URL deterministically loads this exact save instead of falling back
 * to the single global "active" save row. Preserves all other URL state
 * (view/tab/player/team/panel/facility) the same way syncFoundationTeamIdInUrl
 * does.
 */
export function syncFoundationSaveIdInUrl(saveId: string) {
  if (typeof window === "undefined") {
    return;
  }

  const current = readFoundationHistoryState();
  syncFoundationUrlState({
    view: (current?.view ?? parseFoundationViewFromUrl() ?? "homeV2") as FoundationViewId,
    tab: current?.tab ?? parseFoundationTabFromUrl(),
    playerId: current?.playerId ?? parseFoundationPlayerIdFromUrl(),
    team: current?.team ?? getRawFoundationTeamParam(),
    panel: current?.panel ?? parseFoundationPanelFromUrl(),
    facilityId: current?.facilityId ?? parseFoundationFacilityFromUrl().facilityId,
    facilityAction: current?.facilityAction ?? parseFoundationFacilityFromUrl().facilityAction,
    saveId,
  });
}

export function compareSortValues(left: string | number, right: string | number) {
  if (typeof left === "number" && typeof right === "number") {
    return left - right;
  }

  return String(left).localeCompare(String(right), "de", { numeric: true, sensitivity: "base" });
}

export function clampValue(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export const trainingModeConfigs: Record<
  TrainingModeDraft,
  {
    label: string;
    baseXp: number;
    fatigueRisk: "niedrig" | "mittel" | "hoch";
    note: string;
  }
> = {
  leicht: {
    label: "Leicht",
    baseXp: PLAYER_PROGRESSION_XP_CONSTANTS.trainingByMode.leicht,
    fatigueRisk: "niedrig",
    note: "Schonend, weniger Setpoints, bessere Regeneration.",
  },
  mittel: {
    label: "Mittel",
    baseXp: PLAYER_PROGRESSION_XP_CONSTANTS.trainingByMode.mittel,
    fatigueRisk: "mittel",
    note: "Standardfokus für stabile Entwicklung und normale Erholung.",
  },
  hart: {
    label: "Hart",
    baseXp: PLAYER_PROGRESSION_XP_CONSTANTS.trainingByMode.hart,
    fatigueRisk: "hoch",
    note: "Mehr Setpoints, aber spürbar schlechtere Regeneration.",
  },
};

export function getPlayerPortraitModel(player: Pick<Player, "id" | "name" | "portraitUrl" | "portraitPath">) {
  return getPlayerPortraitMediaModel(player);
}

// Dasselbe Kuerzel wie im Portrait-Modell, fuer die Faelle OHNE Spieler-Objekt (eine Zeile
// kennt nur einen Namen). Nur durchgereicht — es gibt genau eine Regel, in `mediaAssets.ts`.
export { getPlayerPortraitInitials };

export const TEAM_ROSTER_PORTRAIT_LOADING = {
  loading: "lazy",
  fetchPriority: "auto",
} as const;

export function PlayerPortrait({
  src,
  initials,
  alt,
  className,
  style,
  loading = "lazy",
  fetchPriority = "auto",
}: {
  src: string | null;
  initials: string;
  alt: string;
  className: string;
  style?: CSSProperties;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className={`${className} transfermarkt-portrait-placeholder`} aria-label={`${alt} Platzhalter`} style={style}>
        {initials}
      </span>
    );
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      style={style}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      onError={() => setFailed(true)}
    />
  );
}


export function joinClassNames(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function isAbortError(error: unknown) {
  return error instanceof DOMException
    ? error.name === "AbortError"
    : error instanceof Error && error.name === "AbortError";
}

export function getOwnerTeamHighlightClass(settings: TeamControlSettings | null | undefined) {
  if (settings?.controlMode !== "manual") {
    return "";
  }
  if (settings.ownerId === DEFAULT_ACTIVE_OWNER_ID) {
    return "is-owner-user-team";
  }
  if (settings.ownerId === "franky_remote_placeholder") {
    return "is-owner-franky-team";
  }
  return "";
}


export function getRanksMetricToneClass(columnId: string, scope: "head" | "cell") {
  const prefix = scope === "head" ? "ranks-head-metric" : "ranks-metric-cell";
  if (columnId === "totalRank") return `${prefix} ${prefix}-total ranks-summary-block-start`;
  if (columnId === "powRank") return `${prefix} ${prefix}-pow`;
  if (columnId === "speRank") return `${prefix} ${prefix}-spe`;
  if (columnId === "menRank") return `${prefix} ${prefix}-men`;
  if (columnId === "socRank") return `${prefix} ${prefix}-soc ranks-summary-block-end`;
  return "";
}



export function getResponsiveTableImageSize(width: number) {
  return Math.max(40, Math.min(160, width - 24));
}

export function isStaleAiPreseasonRun(run: FoundationAiPreseasonAutomationRun | null | undefined) {
  if (run?.status !== "running") {
    return false;
  }
  const startedAt = Date.parse(run.startedAt);
  if (!Number.isFinite(startedAt)) {
    return true;
  }
  return Date.now() - startedAt > AI_PRESEASON_RUN_STALE_MS;
}

export function normalizeAiPreseasonRun(run: FoundationAiPreseasonAutomationRun | null | undefined) {
  if (!run || !isStaleAiPreseasonRun(run)) {
    return run ?? null;
  }
  return {
    ...run,
    status: "failed" as const,
    completedAt: run.completedAt ?? new Date().toISOString(),
    blockingReasons: Array.from(new Set([...(run.blockingReasons ?? []), "ai_preseason_run_stale"])),
  };
}



export function isInboxItemOwnedByTeam(item: GameInboxItem, teamId: string | null | undefined) {
  if (!teamId) {
    return false;
  }
  if (item.teamId === teamId) {
    return true;
  }
  const targetTeam =
    typeof item.targetParams.team === "string"
      ? item.targetParams.team
      : typeof item.targetParams.teamId === "string"
        ? item.targetParams.teamId
        : null;
  return targetTeam === teamId;
}



export const initialGameState: GameState = {
  season: {
    id: "loading",
    name: "Foundation lädt",
    year: 0,
    currentMatchday: 1,
    matchdayIds: [],
  },
  seasonState: {
    seasonId: "loading",
    schedule: [],
    standings: {},
    teamControlSettings: {},
    teamStrategyProfiles: {},
  },
  matchdayState: {
    matchdayId: "loading",
    status: "planning",
    pendingTeamIds: [],
    resolvedFixtureIds: [],
  },
  teams: [
    {
      teamId: "loading-team",
      shortCode: "LOAD",
      name: "Foundation lädt",
      logoPath: null,
      budget: 0,
      cash: 0,
      identityId: "loading-team",
      humanControlled: true,
      rosterLimit: 0,
      rosterMinTarget: 0,
      rosterOptTarget: 0,
    },
  ],
  teamIdentities: [
    {
      teamId: "loading-team",
      playerType: null,
      pow: 0,
      spe: 0,
      men: 0,
      soc: 0,
      ambition: 0,
      finances: 0,
      boardConfidence: 0,
      harmony: 0,
      manners: 0,
      popularity: 0,
      cooperation: 0,
      playerMin: 0,
      playerOpt: 0,
      sourceNote: "loading",
    },
  ],
  players: [],
  disciplines: [],
  rosters: [],
  contracts: [],
  transferListings: [],
  transferHistory: [],
  logs: [],
  mappingReport: {
    mappingSource: "loading",
    teamSource: "loading",
    generatedAt: new Date(0).toISOString(),
    processedMappingRows: 0,
    importedPlayerCount: 0,
    matchedRosterCount: 0,
    teamCount: 0,
    unmappedPlayers: [],
    teamsWithoutPlayers: [],
    mappingRowsWithoutPlayerMatch: [],
    duplicateMappedPlayers: [],
    unknownTeamCodes: [],
    duplicateTeamCodes: [],
    warnings: [],
  },
};

export function withNormalizedLocalTeamSettings(gameState: GameState): GameState {
  return withNormalizedTeamStrategyProfiles(
    withNormalizedTeamControlSettings(
      withNormalizedTeamGeneralManagers(withNormalizedTeamIdentityOverrides(gameState)),
    ),
  );
}

/**
 * Die Aufbereitung, die jeder frisch von SERVER erhaltene Foundation-Spielstand durchläuft, bevor er
 * in `setGameState` landet — egal ob er über einen vollen State-Fetch (`loadSave`) oder als
 * mitgelieferter `gameStateAfter` einer Gameplay-Antwort (z. B. Transfermarkt-Kauf) hereinkommt. Eine
 * Kopie dieser drei Schritte an einer zweiten Stelle war schon mehrfach die Ursache für auseinander-
 * laufendes Verhalten zwischen den beiden Wegen — deshalb genau eine Funktion für beide.
 *
 * - `withNormalizedLocalTeamSettings`: Team-Identität/GM/Steuerung/Strategie-Profile auf ihre
 *   normalisierte Form bringen (Prisma-Quelle liefert das schon serverseitig normalisiert, siehe
 *   `isPrismaSource`).
 * - `refreshTeamObjectiveState`: Board-Zielzustände für die aktuelle Season neu ableiten.
 * - `applyCompactSeasonArchiveSentinelIfNeeded`: bei einem kompakten Payload das serverseitig
 *   gestrippte Saisonarchiv durch ein leeres Sentinel-Array ersetzen, statt `undefined` stehen zu
 *   lassen (siehe `apply-compact-season-archive-sentinel.ts`).
 *
 * DER VORSTANDSWERT BLEIBT BEI EINEM KOMPAKTEN PAYLOAD STEHEN, WIE ER GELIEFERT WURDE.
 *
 * `refreshTeamObjectiveState` rechnet zweierlei: die ZIELE und die `boardConfidence`. Die Ziele
 * stimmen auch auf dem gekürzten Payload (am Live-Abbild gemessen: 216 == 216 bzw. 441 == 441
 * Einträge, null Inhalts- und null Statusabweichung). Die `boardConfidence` nicht — sie hängt über
 * `captainDamp = leadership / 40` an `selectTeamCaptain`, und dessen `leadershipScore` liest
 * `attributeSheetStats`, die der kompakte Payload für alle fremden Teams streicht. Ohne Block fällt
 * die Rechnung still auf `player.coreStats` zurück (`?? player.coreStats.soc`) und liefert deshalb
 * IMMER eine Zahl, nie ein „weiß ich nicht". Gemessen: 31 von 32 Teams bekamen im Browser einen
 * anderen Kapitän oder Wert (M-M 73,2 -> 58,3), einzig das MENSCHLICHE Team blieb richtig, weil
 * dessen Blöcke mitfahren. Die gefühlte Pressure lag dadurch für 22 bis 31 von 32 Teams um 0,2 bis
 * 0,6 zu hoch — und beim nächsten Speichern wäre das in den Spielstand gefahren, wo
 * `getBoardReplacementProbability` (GM-Entlassung), `gm-pressure-behavior` (KI-Panik) und die
 * Slate-Größe der nächsten Zielrunde es lesen. Der Server rechnet den Vorstand auf VOLLEN Daten;
 * der gespeicherte Stand stimmte deshalb bisher exakt (Σ|gespeichert − voll| = 0,00).
 */
/**
 * NEBEL-KASSE: fuer Teams, deren Kassen der Server genebelt hat (`nebelKasse.teamIds`), rechnet der Browser Vorstandsziele und -vertrauen NICHT neu
 * (er kennt dort nur Stufenzahlen); es gelten die Werte des Servers. Ohne Marker unveraendert.
 */
function behalteFremdeVorstandsStaende(refreshed: GameState, geladen: GameState): GameState {
  const fremd = new Set(geladen.nebelKasse?.teamIds ?? []);
  if (fremd.size === 0) return refreshed;
  const seasonId = geladen.season.id;
  const alte = geladen.seasonState.teamSeasonObjectives ?? [];
  const neue = refreshed.seasonState.teamSeasonObjectives ?? [];
  const objectives = [
    ...neue.filter((o) => !(o.seasonId === seasonId && fremd.has(o.teamId))),
    ...alte.filter((o) => o.seasonId === seasonId && fremd.has(o.teamId)),
  ];
  const boardConfidence = { ...(refreshed.seasonState.boardConfidence ?? {}) };
  for (const teamId of fremd) {
    const vorher = geladen.seasonState.boardConfidence?.[teamId];
    if (vorher === undefined) delete boardConfidence[teamId];
    else boardConfidence[teamId] = vorher;
  }
  return { ...refreshed, seasonState: { ...refreshed.seasonState, teamSeasonObjectives: objectives, boardConfidence } };
}

export function normalizeLoadedFoundationGameState(
  gameState: GameState,
  options: { compactInitial?: boolean; isPrismaSource?: boolean } = {},
): GameState {
  const compactInitial = options.compactInitial ?? true;
  const normalizedGameState = options.isPrismaSource ? gameState : withNormalizedLocalTeamSettings(gameState);
  const refreshedGameState = behalteFremdeVorstandsStaende(refreshTeamObjectiveState(normalizedGameState), normalizedGameState);
  const withServerBoardConfidence = compactInitial
    ? {
        ...refreshedGameState,
        seasonState: {
          ...refreshedGameState.seasonState,
          boardConfidence: normalizedGameState.seasonState.boardConfidence,
        },
      }
    : refreshedGameState;
  return applyCompactSeasonArchiveSentinelIfNeeded(withServerBoardConfidence, { compactInitial });
}

export function buildTeamIdentityDraftMap(teams: Team[], teamIdentities: TeamIdentity[]) {
  const byTeamId = new Map(teamIdentities.map((identity) => [identity.teamId, identity] as const));
  return Object.fromEntries(
    teams.flatMap((team) => {
      const identity = byTeamId.get(team.teamId);
      return identity ? [[team.teamId, identity] as const] : [];
    }),
  );
}

export function clampIdentityValue(value: number, key: keyof TeamIdentity) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  const rounded = Math.round(value * 10) / 10;
  if (key === "playerMin" || key === "playerOpt") {
    return Math.max(0, Math.min(32, Math.round(rounded)));
  }

  return Math.max(0, Math.min(20, rounded));
}


export function clampBiasValue(value: number) {
  if (!Number.isFinite(value)) {
    return 5;
  }
  return Math.max(1, Math.min(10, Math.round(value)));
}

export function normalizeTeamStrategyLevel(value: string): "low" | "medium" | "high" {
  return value === "low" || value === "high" ? value : "medium";
}

export function withSynchronizedStrategyAliases(current: TeamStrategyProfile, patch: Partial<TeamStrategyProfile>): TeamStrategyProfile {
  const next = {
    ...current,
    ...patch,
  };

  if (patch.dislikedArchetypes) {
    next.avoidedArchetypes = patch.dislikedArchetypes;
  }
  if (patch.dislikedRaces) {
    next.avoidedRaces = patch.dislikedRaces;
  }
  if (patch.dislikedClasses) {
    next.avoidedClasses = patch.dislikedClasses;
  }
  if (patch.lockedNoGos) {
    next.hardNoGos = patch.lockedNoGos;
  }

  return next;
}

export function WarningList({
  title,
  warnings,
}: {
  title: string;
  warnings: string[];
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>{title}</h2>
      </div>
      {warnings.length > 0 ? (
        <ul className="warning-list">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">Aktuell keine offenen Punkte.</p>
      )}
    </section>
  );
}

