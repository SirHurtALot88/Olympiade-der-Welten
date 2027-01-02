import { gebaeudeWerte, kurzmeldung } from "@/lib/text/kurzmeldung";
import { kalenderHaltStand } from "@/lib/season/kalender-halt";
import { sponsorWartetAufDraft } from "@/lib/resolve/sponsor-nach-draft";
import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { verletzungsQuoteWirksam } from "@/lib/resolve/verletzungs-quote";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { meldungZahl } from "@/lib/foundation/inbox-meldungstext";
import { istSponsorPlatzhalterZiel } from "@/lib/sponsors/sponsor-platzhalter-ziel";
import { pronomen } from "@/lib/text/pronomen";
import { berechneZielKurs, kursZuStatus } from "@/lib/board/ziel-kurs";
import { vertragLaeuftAus } from "@/lib/contracts/vertragslaufzeit";
import { istJeSpieltagSaison, ungebuchterAnteil } from "@/lib/finance/finanzen-je-spieltag";
import type { GameFlowState, GameFlowStep } from "@/lib/foundation/game-flow-controller";
import { buildTeamPlayerTrainingLoadPlans, type AiTeamTrainingIntensity } from "@/lib/ai/ai-player-training-load-service";
import type {
  GameInboxItem,
  GameInboxSeverity,
  GameInboxStatus,
  GameState,
  Player,
  RosterEntry,
  Team,
  TeamControlSettings,
} from "@/lib/data/olyDataTypes";
import { baueSaisonpauseBericht, formatSaisonpauseBericht } from "@/lib/fatigue/saisonpause-bericht";
import { buildSeasonRecap } from "@/lib/foundation/season-recap-service";
import { leseSaisonSchnappschuesse } from "@/lib/persistence/foundation-season-history-projection";
import { getInjuryRiskPercent, getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { buildTeamControlSettingsMap, DEFAULT_ACTIVE_OWNER_ID, getTeamOwner } from "@/lib/foundation/team-control-settings";
import { DELEGATION_BEREICH_LABEL, isBereichDelegiert, resolveTeamDelegation } from "@/lib/foundation/team-delegation";
import type { DelegationBereich } from "@/lib/data/olyDataTypes";
import { FACILITY_CATALOG } from "@/lib/facilities/facility-catalog";
import { berechneVorstandBudgetStand, gebaeudeVomVorstandFreigegeben } from "@/lib/finance/vorstand-budgetfreigabe";
import { calculateFacilityIncome, calculateFacilityUpkeep, facilityLevelDefinitionFuer, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { FACILITY_CONDITION_WARNING, getFacilityConditionStatus } from "@/lib/facilities/facility-condition";
import { computeTeamBeliebtheitFromGameState } from "@/lib/economy/team-beliebtheit";
import { buildTeamObjectiveOverview } from "@/lib/board/team-season-objectives-service";
import { buildMatchdaySummary } from "@/lib/foundation/matchday-summary";
import { formatCockpitReason } from "@/lib/foundation/tabs/cockpit-ui-helpers";
import { formatLocalePoints } from "@/lib/foundation/tabs/home-v2-ui-helpers";
import { getFormCardFlowStatus } from "@/lib/foundation/form-card-flow";
import { minuskartenFristFuer, minuskartenPflichtText } from "@/lib/lineups/minuskarten-frist";
import { kaderLage } from "@/lib/market/vorvertrag-abgaenge";
import { isTeamMatchdayLineupComplete, isTeamMatchdayLineupSubmitted } from "@/lib/foundation/matchday-lineup-readiness";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { listOpenSponsorEvents } from "@/lib/sponsor/sponsor-event-service";
import { sterneKurzstand } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { buildSponsorTerminMeldungen } from "@/lib/foundation/inbox-sponsor-termin";
import { getTransferWindowStatus } from "@/lib/market/transfer-window-policy";
import { buildCaptainCandidateProfiles, hasPersistedTeamCaptain } from "@/lib/morale/team-captain-service";
import { botschafterWeg } from "@/lib/marketing/marketing-aushaengeschild";
import { werbeklauselAktiv } from "@/lib/marketing/marketing-regel";
import { kapitaensPostfach } from "@/lib/morale/kapitaens-postfach";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import { buildContractDissolutionOffers, buildTeamMoraleMap } from "@/lib/morale/contract-dissolution-service";
import { isSeasonEndRosterPhase } from "@/lib/season/season-end-roster-window";
import type { FoundationViewId } from "@/lib/foundation/foundation-view-routing";
import { FACILITY_CATALOG_BY_ID } from "@/lib/facilities/facility-catalog";
import { formatGamePhaseLabel } from "@/lib/foundation/tabs/foundation-format-render-helpers";
import {
  MATCHDAY_PREP_BUNDLE_PREFIX,
  PLAYER_HEALTH_BUNDLE_PREFIX,
  bundleInboxItems,
} from "@/lib/foundation/inbox-bundling";
import { buildAusfallPflichtMeldungen } from "@/lib/foundation/inbox-ausfall-pflicht";
import { SPORTINVALIDE_TEXT, istSportinvalide } from "@/lib/alter/karriere-aus-lesen";
import { buildKlassenMeldungen } from "@/lib/training/klassen-meldungen";
import { buildLeidenMeldungen } from "@/lib/leiden/leiden-meldungen";
import { buildVerletzungsSchadenMeldungen } from "@/lib/verletzung/verletzungs-schaden-meldungen";
import { buildEreignisMeldungen } from "@/lib/ereignisse/meldungen";
import { buildGmBerichtMeldungen } from "@/lib/foundation/gm-bericht";
import { buildMarketingAktionMeldungen } from "@/lib/marketing/marketing-aktionen-meldung";
import { buildScoutFertigMeldungen } from "@/lib/foundation/inbox-scout-fertig";
import { buildNeueMeldungenFuerTeam } from "@/lib/foundation/inbox-neue-meldungen";
import { transferBilanzenDesTeams } from "@/lib/board/transfer-bilanz-ziel";
import { meldungTexte } from "@/lib/board/transfer-bilanz-texte";
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";

/**
 * Fruehere Fassung war eine EIGENE, handgepflegte Liste — und darum falsch: sie enthielt den
 * Alt-Bezeichner `training` (kein Reiter, kein Render-Zweig, Ziel fuehrte ins Leere) und kannte
 * `trainingCompact`/`trainingV2` gar nicht. Weil `GameInboxItem.targetView` als `string`
 * deklariert ist, hat der Compiler dazu nie etwas gesagt.
 *
 * Jetzt gilt die Liste der wirklich existierenden Views. Durchgesetzt wird sie in `createItem`
 * (s.u.) — dort meckert der Compiler bei jedem Ziel, das es nicht gibt.
 */
export type GameInboxTargetView = FoundationViewId;

export type BuildGameInboxInput = {
  gameState: GameState;
  saveId: string;
  activeTeamId?: string | null;
  activeOwnerId?: string | null;
  hostMode?: boolean;
  gameFlowState?: GameFlowState | null;
  now?: string;
};

export type GameInboxFilter = {
  teamId?: string | "ALL" | null;
  category?: string | "ALL" | null;
  includeDone?: boolean;
  includeDismissed?: boolean;
};

type OptionalRoomFlowState = {
  step?: string;
  requiredParticipantIds?: string[];
  completedParticipantIds?: string[];
};

/** Prozentzahl in Meldungstexten: höchstens eine Nachkommastelle, mit Komma. */
function prozentText(wert: number) {
  return wert.toLocaleString("de-DE", { maximumFractionDigits: 1 });
}

function normalizeStatus(value: string | null | undefined): GameInboxStatus {
  return value === "done" || value === "dismissed" ? value : "open";
}

function severityRank(severity: GameInboxSeverity) {
  if (severity === "critical") return 0;
  if (severity === "warning") return 1;
  return 2;
}

function formatInboxDetail(value: string | null | undefined) {
  if (!value) {
    return "—";
  }
  return formatCockpitReason(value);
}

const SPONSOR_PHASE_WORT: Record<string, string> = { base_first: "1. Grundrate", base_second: "2. Grundrate", season_end: "Saisonende" };

const INBOX_CHRONICLE_ONLY_SOURCES = new Set([
  "facility_events",
  "cash_prize_apply_logs",
  // "matchday_results" ist hier bewusst NICHT mehr aufgefuehrt: die Quelle erzeugt seit dem
  // Streichen von `matchday_result_available` keine Eintraege mehr (s. buildGlobalTasks). Der
  // Spieltag steht jetzt einmal als Recap in der Chronik, nicht zweimal.
  "season_snapshots",
  "transfer_history",
]);

export function isGameInboxChronicleOnlySource(source: string) {
  return INBOX_CHRONICLE_ONLY_SOURCES.has(source) || source.startsWith("story:");
}

/** Was ein verfehltes Vorstandsziel am Saisonende bucht (dieselbe Zahl, die das Office zeigt). */
function zielFolge(delta: number | null | undefined): string {
  return delta != null && delta < 0 ? `Folge: Vorstandsvertrauen ${String(delta).replace("-", "−").replace(".", ",")}.` : "Folge: kostet kein Vertrauen.";
}

/** Deutsche Schreibweise in Meldungstexten: „152,0“ statt „152.0“ (nur Dezimalpunkte zwischen Ziffern). */
function mitKomma(wert: unknown): string {
  return String(wert).replace(/(\d)\.(\d)/g, "$1,$2");
}

export function groupInboxItemsForDisplay(items: GameInboxItem[]) {
  const groupedFacilities = new Map<string, GameInboxItem[]>();
  const passthrough: GameInboxItem[] = [];

  for (const item of items) {
    if (item.source === "facility_events") {
      const key = `${item.teamId ?? "global"}:${item.seasonId ?? "season"}`;
      const bucket = groupedFacilities.get(key) ?? [];
      bucket.push(item);
      groupedFacilities.set(key, bucket);
      continue;
    }
    passthrough.push(item);
  }

  const result = [...passthrough];

  for (const [key, group] of groupedFacilities) {
    if (group.length === 1) {
      result.push(group[0]!);
      continue;
    }
    const template = [...group].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))[0]!;
    const facilityLabels = group
      .map((item) => item.title.replace(/ (fertiggestellt|ausgebaut|zurückgestuft)$/, ""))
      .slice(0, 3)
      .join(" · ");
    result.push({
      ...template,
      itemId: `grouped:facility_events:${key}`,
      title: `${group.length} Gebäude-Meldungen`,
      description: `${group.length} Änderungen: ${facilityLabels}${group.length > 3 ? " · …" : ""}.`,
      createdAt: template.createdAt,
    });
  }

  const sorted = result.sort((left, right) => {
    const statusDelta = (left.status === "open" ? 0 : 1) - (right.status === "open" ? 0 : 1);
    if (statusDelta !== 0) return statusDelta;
    const severityDelta = severityRank(left.severity) - severityRank(right.severity);
    if (severityDelta !== 0) return severityDelta;
    return Date.parse(right.createdAt) - Date.parse(left.createdAt);
  });

  // Zuletzt zusammenfassen, was zusammengehoert (Aufstellungs-Schritte, Belastung je Spieler,
  // Scouting je Team). NACH dem Sortieren, damit die gebuendelte Karte den Platz ihrer lautesten
  // Einzelkarte einnimmt statt ans Ende zu rutschen.
  return bundleInboxItems(sorted);
}

function getStoredStatusMap(gameState: GameState) {
  return new Map((gameState.gameInboxItems ?? []).map((item) => [item.itemId, normalizeStatus(item.status)] as const));
}

// --- #43 Auto-Resolve: Bedingungs-Items ------------------------------
// Ein Teil der Inbox-"Aufgaben" ist in Wahrheit eine reine Bedingung, die
// der Spielstand selbst beantworten kann ("ist ein Lineup gesetzt?", "hat
// das Team einen Kapitän?", ...). Für diese Items wird `status`
// AUSSCHLIESSLICH live aus dem Spielstand abgeleitet (siehe die jeweiligen
// `createItem(...)`-Aufrufe unten, die `status: bedingungErfuellt ? "done"
// : "open"` setzen) — persistierter Status aus `gameState.gameInboxItems`
// wird für diese Item-Praefixe bewusst ignoriert. Ohne diese Sperre könnte
// ein alter "done"/"dismissed"-Eintrag (z.B. durch einen frueheren Klick auf
// "Erledigt", der die Bedingung NICHT tatsaechlich erfüllt) einen weiterhin
// unerfuellten Zustand verstecken — genau der Bug, den #43 behebt. Die Liste
// ist bewusst auf Items beschraenkt, deren Erfuellung 1:1 aus vorhandenen
// Spielstand-Feldern lesbar ist; Items, die eine echte Nutzer-ENTSCHEIDUNG
// brauchen (z.B. welchen Spieler man verkauft, ob man jetzt Facility X
// upgradet), bleiben aussen vor und behalten den bisherigen Mechanismus.
const AUTO_RESOLVING_INBOX_ITEM_PREFIXES = new Set<string>([
  // Die gebuendelte Spieltags-Karte fasst drei Bedingungs-Items zusammen und ist damit selbst eine
  // Bedingung: sie loest sich auf, sobald alle drei Schritte erfuellt sind. Ohne diesen Eintrag
  // stuenden auf ihr "Erledigt"/"Ausblenden" — Knoepfe, die einen unerfuellten Zustand verstecken
  // koennten, genau der Fehler aus #43.
  MATCHDAY_PREP_BUNDLE_PREFIX,
  "lineup_missing",
  "lineup_not_submitted",
  "formcards_open",
  "formcards_negative_open",
  "captain_missing",
  "botschafter_missing",
  "sponsor_choice_missing",
  "training_missing",
  "preseason_step_open",
  "room_waiting",
  "flow",
  "board_objective_at_risk",
  "board_objective_failed",
  // KI-Kreditanfrage (18.12.): offen, bis der Mensch antwortet oder der Spieltag schliesst; der Stand steht im Spielstand.
  "ki_kredit_anfrage",
  // Ereignis-Briefe (22.12.): der Stand steht im Ereignisbuch, die Seite beantwortet sie.
  "ereignis",
  // Auslandsangebot (T5 bis T7, 19.12.): offen, bis der Mensch antwortet oder das Fenster vorbei ist; der Stand steht im Spielstand.
  "auslands_angebot",
  // Kasse im Minus (22.12.): offen, solange die Kasse im Minus ist.
  "kasse_minus",
]);

function getInboxItemIdPrefix(itemId: string): string {
  const separatorIndex = itemId.indexOf(":");
  return separatorIndex === -1 ? itemId : itemId.slice(0, separatorIndex);
}

/** True für Items, deren `status` live aus dem Spielstand abgeleitet wird (siehe oben). */
export function isAutoResolvingInboxItemId(itemId: string): boolean {
  return AUTO_RESOLVING_INBOX_ITEM_PREFIXES.has(getInboxItemIdPrefix(itemId));
}

// --- #44 Wiederkehrend vs. einmalig -----------------------------------
// Rein informatives Tagging für die UI (kein Save-Feld, nur aus dem
// itemId-Praefix abgeleitet): wiederkehrende Reminder (tauchen jeden
// Spieltag/immer wieder auf) vs. einmalige Setup-Aufgaben pro Saison.
const RECURRING_INBOX_ITEM_PREFIXES = new Set<string>([
  MATCHDAY_PREP_BUNDLE_PREFIX,
  PLAYER_HEALTH_BUNDLE_PREFIX,
  "lineup_missing",
  "lineup_not_submitted",
  "training_missing",
  "xp_available",
  "contracts_expiring",
  "transfer_candidate",
  "transfer_buy_candidate",
  "facility_condition_low",
  "facility_upkeep_risk",
  "facility_upgrade_possible",
  "player_injured",
  "player_fatigue_risk",
  "player_lineup_rest",
  "player_training_load",
  "player_training_wish",
  "board_objective_at_risk",
  "board_objective_failed",
  "scout_milestone",
  "room_waiting",
  "formcards_negative_open",
]);

const ONE_TIME_INBOX_ITEM_PREFIXES = new Set<string>([
  "captain_missing",
  "sponsor_choice_missing",
  "formcards_open",
  "preseason_step_open",
]);

export type InboxItemCadence = "recurring" | "once" | null;

/** "recurring" (taucht regelmäßig wieder auf), "once" (Setup-Aufgabe pro Saison) oder null (kein Tag). */
export function getInboxItemCadence(itemId: string): InboxItemCadence {
  const prefix = getInboxItemIdPrefix(itemId);
  if (RECURRING_INBOX_ITEM_PREFIXES.has(prefix)) return "recurring";
  if (ONE_TIME_INBOX_ITEM_PREFIXES.has(prefix)) return "once";
  return null;
}

function withStoredStatus(item: GameInboxItem, storedStatusById: Map<string, GameInboxStatus>): GameInboxItem {
  if (isAutoResolvingInboxItemId(item.itemId)) {
    return item;
  }
  return {
    ...item,
    status: storedStatusById.get(item.itemId) ?? item.status,
  };
}

function resolvePlayerDisplayName(gameState: GameState, playerId: string) {
  return gameState.players.find((player) => player.id === playerId)?.name ?? playerId;
}

/**
 * GEMELDET: „matchday-10: +3 Plätze" — der rohe Bezeichner stand im Nachrichtentext.
 *
 * Der Spieler kennt „Spieltag 10". Die Nummer ist die Position im Saison-Spielplan, dieselbe
 * Rechnung wie in `player-injury-history.ts`. Ist der Spieltag nicht im Plan (Altstand, fremde
 * Saison), bleibt der Bezeichner stehen — falsch nummerieren waere schlimmer als gar nicht.
 */
function resolveMatchdayDisplayLabel(gameState: GameState, matchdayId: string | null | undefined) {
  if (!matchdayId) return null;
  const index = gameState.season.matchdayIds?.findIndex((entry) => entry === matchdayId) ?? -1;
  return index >= 0 ? `Spieltag ${index + 1}` : matchdayId;
}

/** Anzeigename eines Gebaeudes; ohne ihn stand „fan_shop" in der Nachricht. */
function resolveFacilityDisplayName(facilityId: string) {
  return FACILITY_CATALOG_BY_ID[facilityId as keyof typeof FACILITY_CATALOG_BY_ID]?.label ?? facilityId;
}

function createItem(
  input: Omit<GameInboxItem, "saveId" | "seasonId" | "createdAt" | "status"> & {
    saveId: string;
    seasonId: string;
    createdAt: string;
    status?: GameInboxStatus;
    // Engt das `string`-Feld aus `GameInboxItem` auf existierende Views ein. Der Typ am Datensatz
    // bleibt `string` (dort haengt zu viel dran); die Einengung wirkt genau an der Stelle, an der
    // Ziele entstehen — und nur hier sind sie je falsch gewesen.
    targetView: GameInboxTargetView;
  },
): GameInboxItem {
  return {
    ...input,
    status: input.status ?? "open",
  };
}

function getVisibleTeamIds(input: BuildGameInboxInput, settingsMap: Record<string, TeamControlSettings>) {
  if (input.hostMode) {
    return new Set(input.gameState.teams.map((team) => team.teamId));
  }

  const activeOwnerId = input.activeOwnerId ?? DEFAULT_ACTIVE_OWNER_ID;
  const scenarioOwnership = input.gameState.scenarioMeta?.teamOwnership ?? [];
  if (scenarioOwnership.length > 0) {
    const ownedByScenario = scenarioOwnership
      .filter((ownership) => {
        if (activeOwnerId === DEFAULT_ACTIVE_OWNER_ID) {
          return ownership.userId === "user_chris" || ownership.ownerDisplayName === "Chris";
        }
        if (activeOwnerId === "franky_remote_placeholder") {
          return ownership.userId === "user_franky" || ownership.ownerDisplayName === "Franky";
        }
        if (activeOwnerId === "ai") {
          return ownership.controllerType === "ai";
        }
        return ownership.userId === activeOwnerId || ownership.participantId === activeOwnerId;
      })
      .map((ownership) => ownership.teamId);
    if (ownedByScenario.length > 0) {
      return new Set(ownedByScenario);
    }
  }

  return new Set(
    input.gameState.teams
      .filter((team) => getTeamOwner(settingsMap[team.teamId]) === activeOwnerId)
      .map((team) => team.teamId),
  );
}

function getTeamRosterPlayerIds(gameState: GameState, teamId: string) {
  return gameState.rosters.filter((entry) => entry.teamId === teamId).map((entry) => entry.playerId);
}

function getPlayerName(gameState: GameState, playerId: string) {
  return gameState.players.find((player) => player.id === playerId)?.name ?? playerId;
}


function teamTrainingMissingCount(gameState: GameState, teamId: string) {
  const playersById = new Map(gameState.players.map((player) => [player.id, player] as const));
  return getTeamRosterPlayerIds(gameState, teamId).filter((playerId) => playersById.get(playerId)?.trainingMode == null).length;
}

function resolveTeamTrainingBaselineIntensity(gameState: GameState, teamId: string): AiTeamTrainingIntensity {
  const settings = gameState.seasonState.aiManagerTrainingSettings?.[teamId];
  if (settings?.trainingIntensity === "light") return "light";
  if (settings?.trainingIntensity === "hard") return "hard";
  return "normal";
}

/**
 * Spieler, die dem Team anbieten, ihren Vertrag aufzuloesen.
 *
 * Ohne diesen Hinweis sah man die Angebote nur, wenn man am Saisonende zufaellig in den
 * Kader schaute — bei einer Entscheidung mit Frist (wer nichts tut, behaelt den Spieler
 * samt seiner Unzufriedenheit) zu wenig.
 *
 * EIN Eintrag je Team, nicht einer je Spieler: die Entscheidungen stehen ohnehin
 * gesammelt im Kader, und drei unzufriedene Spieler sollen die Inbox nicht fluten.
 */
function buildContractDissolutionInboxTasks(input: {
  saveId: string;
  gameState: GameState;
  team: Team;
  roster: RosterEntry[];
  controlMode: string;
  createdAt: string;
}): GameInboxItem[] {
  // Nur fuer gesteuerte Teams und nur im Saisonende-Fenster — davor gibt es keine
  // Angebote, und die AI entscheidet ohne Inbox.
  if (input.controlMode !== "manual" || !isSeasonEndRosterPhase(input.gameState)) {
    return [];
  }

  const seasonId = input.gameState.season.id;
  // Moral aus derselben Quelle wie Profil und Kader-Ansicht — `buildContractDissolutionOffers`
  // leitet sie bewusst nicht selbst ab, damit die Zahlen nicht auseinanderlaufen. Die Bruecke
  // steht neben der Angebots-Funktion (`buildTeamMoraleMap`), damit Inbox, API-Route und
  // KI-Entscheidung nicht drei Kopien derselben Schleife pflegen.
  const offers = buildContractDissolutionOffers({
    gameState: input.gameState,
    teamId: input.team.teamId,
    seasonId,
    saveId: input.saveId,
    moraleByPlayerId: buildTeamMoraleMap(input.gameState, input.team.teamId),
  });
  if (offers.length === 0) {
    return [];
  }

  const names = offers.map((offer) => offer.playerName);
  const shown = names.slice(0, 3).join(", ");
  const rest = names.length > 3 ? ` und ${names.length - 3} weitere` : "";

  return [
    createItem({
      itemId: `contract_dissolution_offer:${input.saveId}:${seasonId}:${input.team.teamId}`,
      saveId: input.saveId,
      seasonId,
      teamId: input.team.teamId,
      // Nur bei genau einem Angebot laesst sich der Eintrag einem Spieler zuordnen.
      playerId: offers.length === 1 ? offers[0].playerId : null,
      category: "warning",
      severity: "warning",
      title: offers.length === 1 ? `${pronomen(input.gameState.players.find((p) => p.id === offers[0].playerId)).nomen} will ${pronomen(input.gameState.players.find((p) => p.id === offers[0].playerId)).sein("en")} Vertrag auflösen` : `${offers.length} Spieler wollen ihren Vertrag auflösen`,
      description: offers[0].verzichtSatz
        ? `${shown}${rest}. Wer gehen will, verzichtet auf einen Teil der Abfindung. Den Betrag siehst du im Kader.`
        : offers[0].ohneMarktwert
        ? `${shown}${rest}. Annehmen bringt keinen Erlös und kostet den nicht erlassenen Rest (zusammen ${offers.reduce((summe, offer) => summe + offer.payableBuyout, 0).toFixed(1).replace(".", ",")} C).${offers.some((offer) => offer.moralSinkt) ? " Ablehnen kostet Moral." : ""}`
        : `${shown}${rest}. Annehmen bringt den vollen Verkaufspreis und spart den Buyout; ablehnen kostet den Spieler weiter Moral.`,
      targetView: "teams",
      targetParams: { team: input.team.teamId },
      ctaLabel: "Im Kader entscheiden",
      source: "contract_dissolution_offer",
      createdAt: input.createdAt,
    }),
  ];
}

/**
 * EINE Verletzung, EINE Meldung (23.12.): zur neuen Verletzung gibt es die rote Pflicht-Meldung. Die Karte „Verletzter Spieler“ entfällt,
 * solange diese ungelesen ist, und danach auch, außer der Verletzte steht noch in der Einsatzliste (dann muss er ersetzt werden).
 */
function ohneDoppelteVerletzung(
  karten: GameInboxItem[],
  pflicht: GameInboxItem[],
  lineupDraft: Parameters<typeof buildPlayerHealthInboxTasks>[0]["lineupDraft"],
): GameInboxItem[] {
  return karten.filter((karte) => {
    if (karte.source !== "player_health_injury") return true;
    const neu = pflicht.find((item) => item.playerId === karte.playerId && item.itemId.startsWith("ausfall_verletzung:"));
    if (!neu) return true;
    const stehtNochDrin = lineupDraft?.entries.some((e) => e.playerId === karte.playerId || e.activePlayerId === karte.playerId) ?? false;
    return neu.severity !== "critical" && stehtNochDrin;
  });
}

function buildPlayerHealthInboxTasks(input: {
  saveId: string;
  gameState: GameState;
  team: Team;
  roster: RosterEntry[];
  playerById: Map<string, Player>;
  controlMode: string;
  createdAt: string;
  /** Einsatzliste des kommenden Spieltags (oder null, solange keine besteht). */
  lineupDraft?: GameState["seasonState"]["lineupDrafts"] extends (infer D)[] | undefined ? D | null : never;
}) {
  if (input.controlMode !== "manual") {
    return [] as GameInboxItem[];
  }

  const items: GameInboxItem[] = [];
  const matchdayId = input.gameState.matchdayState.matchdayId;
  const seasonId = input.gameState.season.id;
  const teamBaselineIntensity = resolveTeamTrainingBaselineIntensity(input.gameState, input.team.teamId);
  const trainingPlans = buildTeamPlayerTrainingLoadPlans({
    gameState: input.gameState,
    teamId: input.team.teamId,
    teamBaselineIntensity,
  });
  const lineupRestPlayerIds = new Set<string>();

  for (const entry of input.roster) {
    const player = input.playerById.get(entry.playerId);
    if (!player) continue;

    const availability = getPlayerAvailabilityView(
      input.gameState,
      entry.playerId,
      input.team.teamId,
      matchdayId,
    );

    if (availability.isUnavailable && availability.injuryStatus === "injured") {
      // Ursache der Verletzung mitliefern (Feature-Request "man kann nicht sehn von wem man
      // verletzt wurde"): Es gibt keinen Verursacher — der persistierte Wurf (Fatigue beim
      // Wurf + Risikoprozent) IST die ganze Erklaerung. Ohne diesen Zusatz wirkte gerade der
      // Niedrig-Risiko-Fall (~2 %, Ruhetag davor) wie ein Fehler statt wie Pech.
      const lastRoll = availability.injuryRiskLastRoll;
      const diagnose = verletzungsAngabeFuer(input.gameState, entry.playerId);
      // Die Ueberlastungs-Erklaerung gehoert nur zur Ausdauerverletzung; eine Einsatzverletzung nennt ihre Ursache schon selbst.
      const causeDetail =
        diagnose?.ursache !== "einsatz" && diagnose?.ursache !== "training" && lastRoll && lastRoll.result === "injured"
          ? ` Überlastung ohne Fremdeinwirkung: Der Einsatz würfelte bei Erschöpfung ${Math.round(lastRoll.fatigueBefore)} mit ${prozentText(lastRoll.riskPercent)} % Verletzungsrisiko.`
          : "";
      // Rot nur, wenn der Verletzte in der Einsatzliste steht (16.12.): dort muss er ersetzt werden. Sonst Info; die neue Verletzung meldet die
      // rote Pflicht-Meldung (`inbox-ausfall-pflicht.ts`). Ohne Einsatzliste steht er nicht drin (01.01.): die fehlende Liste meldet `lineup_missing`,
      // ein zweiter roter Punkt ohne Bestätigung sah nach Sackgasse aus.
      // Ist Disziplin 1 schon gewertet, steht die Aufstellung fest: kein Halt, den niemand aufloesen kann.
      const festgelegt = (input.gameState.seasonState.matchdayResults ?? []).some(
        (r) => r.seasonId === seasonId && r.matchdayId === matchdayId,
      );
      // EINE VERLETZUNG, EINE MELDUNG (Chris, 02.01.): die Kennung haengt an der Verletzung, nicht am Spieltag. Gelesen bleibt gelesen,
      // bis sich etwas aendert (neue Verletzung, er steht in der Einsatzliste, Rueckkehr).
      const verletztAm = availability.injuredAtMatchdayId ?? matchdayId;
      const imAufstellung =
        !festgelegt &&
        (input.lineupDraft?.entries.some((e) => e.playerId === entry.playerId || e.activePlayerId === entry.playerId) ?? false);
      const karriereAus = istSportinvalide(input.gameState, entry.playerId);
      items.push(
        createItem({
          itemId: `player_injured:${input.saveId}:${availability.injuredAtSeasonId ?? seasonId}:${verletztAm}:${input.team.teamId}:${entry.playerId}`,
          saveId: input.saveId,
          seasonId,
          matchday: matchdayId,
          teamId: input.team.teamId,
          playerId: entry.playerId,
          category: "warning",
          severity: imAufstellung ? "critical" : "info",
          title: karriereAus
            ? `Karriereende: ${getPlayerName(input.gameState, entry.playerId)}`
            : diagnose ? `Verletzter Spieler: ${diagnose.diagnose}` : "Verletzter Spieler",
          // `injuryUntilMatchday` ist ein Bezeichner („matchday-9"), kein Text fuer Menschen.
          description: karriereAus
            ? `${getPlayerName(input.gameState, entry.playerId)}${diagnose ? `: ${diagnose.diagnose} (${diagnose.schwereName}, ${diagnose.ursacheText})` : " hat sich schwer verletzt"}. ${SPORTINVALIDE_TEXT}`
            : `${kurzmeldung("verletzt", `verletzt:${seasonId}:${matchdayId}:${entry.playerId}`, {
            name: getPlayerName(input.gameState, entry.playerId),
            mit: diagnose ? ` mit ${diagnose.diagnose} (${diagnose.schwereName}, ${diagnose.ursacheText})` : "",
            // Benannt: nur die Spanne („noch 8 bis 14 Spieltage“); unbenannt (alter Regelstand) dauert immer einen Spieltag.
            bis: diagnose ? ` (${diagnose.restText})` : availability.injuryUntilMatchday ? ` bis ${resolveMatchdayDisplayLabel(input.gameState, availability.injuryUntilMatchday)}` : "",
          })}${causeDetail}`,
          targetView: "lineup",
          targetParams: { team: input.team.teamId, player: entry.playerId },
          ctaLabel: "Aufstellung prüfen",
          source: "player_health_injury",
          createdAt: input.createdAt,
        }),
      );
      continue;
    }

    const fatigue = player.fatigue ?? availability.fatigue ?? 0;
    // Ausloeser an der ALTEN Kurve (also an der Erschoepfung), damit die hoehere Quote das Postfach nicht frueher fuellt; gezeigt wird die Zahl, mit der gewuerfelt wird.
    const ausloeser = getInjuryRiskPercent(fatigue);
    const riskPercent = getInjuryRiskPercent(fatigue, verletzungsQuoteWirksam(input.gameState, input.gameState.matchdayState.matchdayId));
    if (fatigue >= 70 || ausloeser >= 15) {
      items.push(
        createItem({
          itemId: `player_fatigue_risk:${input.saveId}:${seasonId}:${input.team.teamId}:${entry.playerId}`,
          saveId: input.saveId,
          seasonId,
          matchday: matchdayId,
          teamId: input.team.teamId,
          playerId: entry.playerId,
          category: "training",
          severity: fatigue >= 80 || ausloeser >= 25 ? "critical" : "warning",
          title: fatigue >= 80 || ausloeser >= 25 ? "Hohes Verletzungsrisiko" : "Ermüdung beobachten",
          description: `${getPlayerName(input.gameState, entry.playerId)}: Erschöpfung ${Math.round(fatigue)}, Verletzungsrisiko ${prozentText(riskPercent)} %.`,
          // Trainingslast/Ermuedung steuert man im Training-Tab (trainingCompact).
          // "training" ist ein Alt-Bezeichner OHNE Navigationseintrag — das Ziel war unerreichbar.
          targetView: "trainingCompact",
          targetParams: { team: input.team.teamId, player: entry.playerId },
          ctaLabel: "Training prüfen",
          source: "player_health_fatigue_risk",
          createdAt: input.createdAt,
        }),
      );
    }
  }

  // Ohne nächsten Spieltag (Saisonende, Preseason) gibt es nichts zu pausieren.
  const spieltagSteht = (input.gameState.gamePhase ?? "season_active") === "season_active";
  for (const plan of trainingPlans) {
    if (spieltagSteht && plan.needsLineupRest && !lineupRestPlayerIds.has(plan.playerId)) {
      lineupRestPlayerIds.add(plan.playerId);
      items.push(
        createItem({
          itemId: `player_lineup_rest:${input.saveId}:${seasonId}:${matchdayId}:${input.team.teamId}:${plan.playerId}`,
          saveId: input.saveId,
          seasonId,
          matchday: matchdayId,
          teamId: input.team.teamId,
          playerId: plan.playerId,
          category: "warning",
          severity: "warning",
          title: "Spielpause empfohlen",
          description: kurzmeldung("pause", `pause:${seasonId}:${matchdayId}:${plan.playerId}`, { name: plan.playerName }),
          targetView: "lineup",
          targetParams: { team: input.team.teamId, player: plan.playerId },
          ctaLabel: "Aufstellung prüfen",
          source: "player_health_lineup_rest",
          createdAt: input.createdAt,
        }),
      );
    }

    if (
      plan.trainingDemandPreferred === "hart" &&
      (plan.currentFatigue >= 55 || plan.currentInjuryRiskPercent >= 10)
    ) {
      items.push(
        createItem({
          itemId: `player_training_load:${input.saveId}:${seasonId}:${input.team.teamId}:${plan.playerId}`,
          saveId: input.saveId,
          seasonId,
          matchday: matchdayId,
          teamId: input.team.teamId,
          playerId: plan.playerId,
          category: "training",
          severity: plan.projectedInjuryRiskPercent >= 20 ? "warning" : "info",
          title: "Hartes Training oder Erholung",
          description: `${plan.playerName}: will hart trainieren, ist aber belastet (Erschöpfung ${Math.round(plan.currentFatigue)}, eingestellt ${plan.selectedMode}).`,
          // Trainingslast/Ermuedung steuert man im Training-Tab (trainingCompact).
          // "training" ist ein Alt-Bezeichner OHNE Navigationseintrag — das Ziel war unerreichbar.
          targetView: "trainingCompact",
          targetParams: { team: input.team.teamId, player: plan.playerId },
          ctaLabel: "Training steuern",
          source: "player_health_training_load",
          createdAt: input.createdAt,
        }),
      );
    }

    // Trainingswunsch (Chris 21.11.): „X wünscht leichtes Training" soll im Postfach stehen, solange der
    // Wunsch offen ist. Gleiche Quelle wie die Moral (`buildTrainingModeDemand`); erfüllt der Spieler den
    // Wunsch, entsteht die Meldung nicht mehr.
    const wunschModus = plan.trainingDemandPreferred;
    const aktuellerModus = input.playerById.get(plan.playerId)?.trainingMode ?? "mittel";
    if (wunschModus && wunschModus !== aktuellerModus) {
      items.push(
        createItem({
          // Der Wunsch steckt in der Kennung: eine abgelehnte oder erfüllte Meldung verdeckt keinen späteren, anderen Wunsch.
          itemId: `player_training_wish:${input.saveId}:${seasonId}:${input.team.teamId}:${plan.playerId}:${wunschModus}`,
          saveId: input.saveId,
          seasonId,
          matchday: matchdayId,
          teamId: input.team.teamId,
          playerId: plan.playerId,
          category: "training",
          severity: "info",
          title: `Trainingswunsch: ${wunschModus}`,
          description: kurzmeldung(`wunsch_${wunschModus}`, `wunsch:${seasonId}:${plan.playerId}:${wunschModus}`, { name: plan.playerName, aktuell: aktuellerModus }),
          targetView: "trainingCompact",
          targetParams: { team: input.team.teamId, player: plan.playerId, wunsch: wunschModus, aktuell: aktuellerModus },
          ctaLabel: "Training steuern",
          source: "player_training_wish",
          createdAt: input.createdAt,
        }),
      );
    }
  }

  return items;
}

function buildFlowItem(input: BuildGameInboxInput, createdAt: string): GameInboxItem | null {
  const step = input.gameFlowState?.currentStep;
  if (!step) return null;
  return createItem({
    itemId: `flow:${input.saveId}:${input.gameState.season.id}:${step.stepId}:${step.teamId ?? "global"}`,
    saveId: input.saveId,
    seasonId: input.gameState.season.id,
    matchday: input.gameState.matchdayState.matchdayId,
    teamId: step.teamId ?? input.activeTeamId ?? null,
    category: step.status === "blocked" ? "warning" : "task",
    severity: step.status === "blocked" ? "critical" : step.status === "warning" ? "warning" : "info",
    title: step.label,
    description: formatInboxDetail(step.blockers[0] ?? step.warnings[0] ?? step.cta),
    targetView: step.targetView,
    targetParams: {
      team: step.teamId ?? input.activeTeamId ?? null,
      panel: step.targetPanel ?? null,
    },
    // Ohne Knopf stand unter „Handeln“ nur „Hier ist nichts zu entscheiden“.
    ctaLabel: step.status === "completed" ? null : step.cta.replace(/^Weiter: /, ""),
    source: "game_flow_controller",
    createdAt,
  });
}

function buildTeamTasks(input: BuildGameInboxInput, visibleTeamIds: Set<string>, createdAt: string) {
  const items: GameInboxItem[] = [];
  const settingsMap = buildTeamControlSettingsMap(input.gameState.teams, input.gameState.seasonState.teamControlSettings);
  const playerById = new Map(input.gameState.players.map((player) => [player.id, player] as const));

  for (const team of input.gameState.teams) {
    if (!visibleTeamIds.has(team.teamId)) continue;

    const controlMode = settingsMap[team.teamId]?.controlMode ?? (team.humanControlled ? "manual" : "ai");
    const roster = input.gameState.rosters.filter((entry) => entry.teamId === team.teamId);
    const rosterCount = roster.length;
    const rosterOptTarget = team.rosterOptTarget ?? team.rosterLimit ?? 12;
    const rosterMinTarget = team.rosterMinTarget ?? Math.max(10, rosterOptTarget - 2);
    const lineupDraft =
      (input.gameState.seasonState.lineupDrafts ?? []).find(
        (draft) =>
          draft.seasonId === input.gameState.season.id &&
          draft.matchdayId === input.gameState.matchdayState.matchdayId &&
          draft.teamId === team.teamId,
      ) ?? null;
    const lineupStatus = {
      hasLineup: isTeamMatchdayLineupComplete(input.gameState, team.teamId, lineupDraft),
      isSubmitted: isTeamMatchdayLineupSubmitted(lineupDraft),
    };
    // In Winterpause und Postseason steht kein Spieltag an: keine Aufstellung anmahnen.
    const halt = kalenderHaltStand(input.gameState, null);
    const ohneSpiel = halt != null && halt.woche.art !== "preseason";
    if (rosterCount > 0 && controlMode === "manual" && !ohneSpiel) {
      const lineupSet = lineupStatus.hasLineup;
      items.push(
        createItem({
          itemId: `lineup_missing:${input.saveId}:${input.gameState.season.id}:${input.gameState.matchdayState.matchdayId}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          matchday: input.gameState.matchdayState.matchdayId,
          teamId: team.teamId,
          category: "task",
          severity: lineupSet ? "info" : team.teamId === input.activeTeamId ? "critical" : "warning",
          status: lineupSet ? "done" : "open",
          title: lineupSet ? "Aufstellung gesetzt" : "Aufstellung fehlt",
          // Anzeigename statt rohem Bezeichner („season-2-matchday-1") — gleiche Regel wie bei
          // den Ergebnis-Meldungen (`resolveMatchdayDisplayLabel`).
          description: lineupSet
            ? `${team.name}: Taktik für ${resolveMatchdayDisplayLabel(input.gameState, input.gameState.matchdayState.matchdayId)} ist gesetzt.`
            : lineupDraft?.entries?.length
              ? `${team.name}: In der Taktik sind noch Plätze frei.`
              : `${team.name}: Taktik ist noch leer.`,
          targetView: "lineup",
          targetParams: { team: team.teamId },
          ctaLabel: "Taktik öffnen",
          source: "lineup_drafts",
          createdAt,
        }),
      );
    }

    const lineupComplete = lineupStatus.hasLineup;
    if (rosterCount > 0 && lineupComplete && controlMode === "manual" && !ohneSpiel) {
      const lineupSubmitted = lineupStatus.isSubmitted;
      items.push(
        createItem({
          itemId: `lineup_not_submitted:${input.saveId}:${input.gameState.season.id}:${input.gameState.matchdayState.matchdayId}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          matchday: input.gameState.matchdayState.matchdayId,
          teamId: team.teamId,
          category: "task",
          severity: lineupSubmitted ? "info" : team.teamId === input.activeTeamId ? "critical" : "warning",
          status: lineupSubmitted ? "done" : "open",
          title: lineupSubmitted ? "Aufstellung bestätigt" : "Aufstellung bestätigen",
          description: lineupSubmitted
            ? `${team.name}: Taktik ist bestätigt.`
            : `${team.name}: Taktik ist voll, aber noch nicht bestätigt.`,
          targetView: "lineup",
          targetParams: { team: team.teamId },
          ctaLabel: "Aufstellung bestätigen",
          source: "lineup_drafts",
          createdAt,
        }),
      );
    }
    const formCardFlow = getFormCardFlowStatus(input.gameState, team.teamId);
    if (rosterCount > 0 && lineupComplete && controlMode === "manual" && !ohneSpiel) {
      const formCardsReady = formCardFlow.hasPool;
      items.push(
        createItem({
          itemId: `formcards_open:${input.saveId}:${input.gameState.season.id}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          matchday: input.gameState.matchdayState.matchdayId,
          teamId: team.teamId,
          category: "task",
          severity: formCardsReady ? "info" : "warning",
          status: formCardsReady ? "done" : "open",
          title: formCardsReady ? "Formkarten-Pool erstellt" : "Formkarten-Pool fehlt",
          description: formCardsReady
            ? `${team.name}: Formkarten für diese Saison sind erzeugt.`
            : `${team.name}: Formkarten für diese Saison müssen noch in der Taktik erzeugt werden.`,
          targetView: "lineup",
          targetParams: { team: team.teamId, panel: "formcards" },
          ctaLabel: "Formkarten erzeugen",
          source: "season_formcards",
          createdAt,
        }),
      );
    }

    // Markenbotschafter weg (25.12.): Aufgabe zur Neuwahl; delegiert wählt die KI ohne Frage.
    if (controlMode === "manual" && werbeklauselAktiv(input.gameState) && botschafterWeg(input.gameState, team.teamId) && !isBereichDelegiert(input.gameState.seasonState.teamControlSettings?.[team.teamId], "sponsor")) {
      items.push(
        createItem({
          itemId: `botschafter_missing:${input.saveId}:${input.gameState.season.id}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId: team.teamId,
          category: "task",
          severity: team.teamId === input.activeTeamId ? "warning" : "info",
          status: "open",
          title: "Markenbotschafter neu wählen",
          description: `${team.name}: Dein Markenbotschafter hat den Klub verlassen. Wähle einen neuen.`,
          targetView: "marketing",
          targetParams: { team: team.teamId, panel: "botschafter" },
          ctaLabel: "Botschafter wählen",
          source: "botschafter_missing",
          createdAt,
        }),
      );
    }

    // Kapitän-Aufgabe schon anbieten, sobald der Kader das Ziel erreicht — die
    // Flow-Reihenfolge fragt den Kapitän vor dem Lineup, also nicht mehr erst
    // nach vollständigem Lineup nudgen (vorher: && lineupComplete).
    if (controlMode === "manual" && rosterCount >= rosterMinTarget && kapitaensProfilAktiv(input.gameState)) {
      items.push(...kapitaensPostfach({ gameState: input.gameState, saveId: input.saveId, teamId: team.teamId, shortCode: team.shortCode, aktiv: team.teamId === input.activeTeamId, createdAt }).map((x) => createItem(x)));
    } else if (controlMode === "manual" && rosterCount >= rosterMinTarget) {
      const captainRecord = (input.gameState.teamCaptains ?? []).find((c) => c.seasonId === input.gameState.season.id && c.teamId === team.teamId);
      const captainWeg = Boolean(captainRecord) && !input.gameState.rosters.some((r) => r.teamId === team.teamId && r.playerId === captainRecord!.playerId);
      const captainSet = hasPersistedTeamCaptain(input.gameState, team.teamId) && !captainWeg;
      items.push(
        createItem({
          itemId: `captain_missing:${input.saveId}:${input.gameState.season.id}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId: team.teamId,
          category: "task",
          severity: captainSet ? "info" : team.teamId === input.activeTeamId ? "warning" : "info",
          status: captainSet ? "done" : "open",
          title: captainSet ? "Kapitän ernannt" : captainWeg ? "Kapitän neu wählen" : "Kapitän ernennen",
          description: captainSet
            ? `${team.name}: Saison-Kapitän ist gewählt.`
            : captainWeg
              ? `${team.name}: ${captainRecord!.playerName} hat den Klub verlassen. Wähle einen neuen Kapitän.`
              : `${team.name}: Kader ist vollständig — wähle einen Saison-Kapitän für Moral-Bonus.`,
          targetView: "teams",
          targetParams: { team: team.teamId, panel: "captain-picker" },
          ctaLabel: "Kapitän wählen",
          source: "team_captain_missing",
          createdAt,
        }),
      );

      // Hinweis "besserer Kapitän verfügbar": nur wenn bereits ein Kapitän gesetzt ist und
      // ein Kader-Spieler rein von den Werten deutlich stärker führen würde (Delta ≥ 8).
      if (captainSet) {
        const currentCaptain = (input.gameState.teamCaptains ?? []).find(
          (entry) => entry.seasonId === input.gameState.season.id && entry.teamId === team.teamId,
        );
        const bestCandidate = buildCaptainCandidateProfiles(input.gameState, team.teamId)[0] ?? null;
        if (
          currentCaptain &&
          bestCandidate &&
          bestCandidate.playerId !== currentCaptain.playerId &&
          bestCandidate.leadershipScore - currentCaptain.leadershipScore >= 8
        ) {
          items.push(
            createItem({
              itemId: `captain_upgrade:${input.saveId}:${input.gameState.season.id}:${team.teamId}`,
              saveId: input.saveId,
              seasonId: input.gameState.season.id,
              teamId: team.teamId,
              category: "task",
              severity: "info",
              status: "open",
              title: "Stärkerer Kapitän verfügbar",
              description: `${team.name}: ${bestCandidate.playerName} hätte als Kapitän stärkere Führungswerte als ${currentCaptain.playerName}.`,
              targetView: "teams",
              targetParams: { team: team.teamId, panel: "captain-picker" },
              ctaLabel: "Kapitän prüfen",
              source: "team_captain_upgrade",
              createdAt,
            }),
          );
        }
      }
    }

    // Minuskarten (Chris, 22.12.): erst melden, wenn heute eine gelegt werden muss; vorher nur der Hinweis in der Einsatzliste.
    const minusPflicht = controlMode === "manual" ? minuskartenPflichtText(minuskartenFristFuer(input.gameState, team.teamId)) : null;
    if (minusPflicht) {
      items.push(
        createItem({
          itemId: `formcards_negative_open:${input.saveId}:${input.gameState.season.id}:${input.gameState.matchdayState.matchdayId}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          matchday: input.gameState.matchdayState.matchdayId,
          teamId: team.teamId,
          category: "task",
          severity: "warning",
          title: minusPflicht.titel,
          description: `${team.name}: ${minusPflicht.satz}`,
          targetView: "lineup",
          targetParams: { team: team.teamId, panel: "formcards" },
          ctaLabel: "Karten legen",
          source: "season_formcards",
          createdAt,
        }),
      );
    }

    // SPONSOR_NACH_DRAFT (24.12.): die Sponsorwahl meldet sich erst, wenn der Draft vorbei ist.
    if (controlMode === "manual" && !sponsorWartetAufDraft(input.gameState)) {
      const sponsorChosen = Boolean(getTeamSponsorContract(input.gameState, team.teamId));
      items.push(
        createItem({
          itemId: `sponsor_choice_missing:${input.saveId}:${input.gameState.season.id}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId: team.teamId,
          category: "sponsor",
          severity: sponsorChosen ? "info" : "warning",
          status: sponsorChosen ? "done" : "open",
          title: sponsorChosen ? "Sponsor gewählt" : "Sponsor wählen",
          description: sponsorChosen
            ? `${team.name}: Sponsor-Vertrag für die Saison ist gewählt.`
            : `${team.name}: Wähle einen von drei Sponsor-Verträgen für die Saison.`,
          targetView: "prize",
          targetParams: { team: team.teamId, panel: "sponsor-choice" },
          ctaLabel: "Sponsor wählen",
          source: "sponsor_v2_choice_pending",
          createdAt,
        }),
      );
    }

    for (const event of listOpenSponsorEvents(input.gameState, team.teamId)) {
      if (controlMode !== "manual") {
        continue;
      }
      items.push(
        createItem({
          itemId: event.eventId,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId: team.teamId,
          category: "sponsor",
          severity: event.cashDelta >= 0 ? "info" : "warning",
          title: event.eventType === "activation_bonus" ? "Sponsor-Aktion" : "Sponsorentermin",
          description: event.message,
          targetView: "prize",
          targetParams: { team: team.teamId, panel: "sponsor-choice", sponsorEventId: event.eventId },
          ctaLabel: event.cashDelta >= 0 ? "Bonus annehmen" : "Ereignis prüfen",
          source: `sponsor_event:${event.eventType}`,
          createdAt: event.createdAt,
        }),
      );
    }

    // SPONSOR-TOPF (24.11.): wer bis zum Stichtag nicht unterschrieben hat, bekommt den Leistungsvertrag des Angebots mit der besten Passung
    // (Laufzeit 1, KI-Farben). Der Hinweis steht NUR im Postfach dieses Teams. Dazu offene Sponsorentermine des Teams.
    if (controlMode === "manual") {
      const auto = getTeamSponsorContract(input.gameState, team.teamId);
      // Ein Mehrjahresvertrag traegt `gewaehltVon: "auto"` auch in den Folgejahren. Gemeldet wird nur im Jahr der Unterschrift
      // (noch keine Saison abgelaufen: Restlaufzeit = Laufzeit).
      const neuUnterschrieben = auto != null && (auto.seasonsRemaining ?? auto.termSeasons ?? 1) >= (auto.termSeasons ?? 1);
      if (auto?.sponsorTopf?.gewaehltVon === "auto" && neuUnterschrieben) {
        items.push(
          createItem({
            itemId: `sponsor_auto_signed:${input.saveId}:${input.gameState.season.id}:${team.teamId}`,
            saveId: input.saveId,
            seasonId: input.gameState.season.id,
            teamId: team.teamId,
            category: "sponsor",
            severity: "warning",
            title: "Sponsor automatisch unterschrieben",
            description: auto.sponsorTopf.sterne
              ? `${team.name}: Zum Stichtag lag keine Wahl vor. Die KI hat nach denselben Regeln wie für KI-Teams ${auto.name} (${auto.sponsorTopf.sterne.sterne} Sterne, ${auto.sponsorTopf.vertragsart === "praemie" ? "Prämie" : auto.sponsorTopf.vertragsart === "fest" ? "Fest" : "Leistung"}, ${auto.sponsorTopf.laufzeit} Saison${auto.sponsorTopf.laufzeit > 1 ? "s" : ""}, Farben ${auto.sponsorTopf.farben.map((f) => f.toUpperCase()).join(" + ")}) unterschrieben.`
              : `${team.name}: Zum Stichtag lag keine Wahl vor. ${auto.name} wurde als Leistungsvertrag (1 Saison, Farben ${auto.sponsorTopf.farben.map((f) => f.toUpperCase()).join(" + ")}) unterschrieben.`,
            targetView: "prize",
            targetParams: { team: team.teamId, panel: "sponsor-choice" },
            ctaLabel: "Vertrag ansehen",
            source: "sponsor_topf_auto_signed",
            createdAt,
          }),
        );
      }
      // STERNE (07.12., Konzept 6.4): Meldung bei 50 %, bei Erfuellung und bei Gefahr (Prognose unter 50 % ab Spieltag 5). Dieselbe Rechnung wie die
      // Sponsorenseite (`sterneKurzstand`); die Meldung steht nur im Postfach des eigenen Teams.
      const kurz = sterneKurzstand(input.gameState, team.teamId);
      const z = kurz?.ziel;
      if (kurz && z && !z.vorlaeufig) {
        const gebuchtTage = z.verlauf.length;
        const stufe = z.erfuellung >= 1 ? "erfuellt" : z.erfuellung >= 0.5 ? "haelfte" : gebuchtTage >= 5 && z.erfuellungPrognose < 0.5 ? "gefahr" : null;
        if (stufe) {
          const standText = z.kleinerBesser ? `Platz ${z.stand}` : `${z.stand}`;
          items.push(
            createItem({
              itemId: `sponsor_ziel:${input.saveId}:${input.gameState.season.id}:${team.teamId}:${stufe}`,
              saveId: input.saveId,
              seasonId: input.gameState.season.id,
              teamId: team.teamId,
              category: "sponsor",
              severity: stufe === "gefahr" ? "warning" : "info",
              title: stufe === "erfuellt" ? `${kurz.markeName}: Sponsorziel erfüllt` : stufe === "haelfte" ? `${kurz.markeName}: Halbzeit beim Sponsorziel` : `${kurz.markeName}: Sponsorziel in Gefahr`,
              description: `${z.aufgabe} Stand ${mitKomma(standText)} (${z.einheit}), Prognose ${z.kleinerBesser ? `Platz ${z.prognose}` : mitKomma(z.prognose)}; bei Abrechnung heute +${z.bonusHeute.toFixed(1).replace(".", ",")} C von ${mitKomma(z.zielMax)} C.`,
              targetView: "prize",
              targetParams: { team: team.teamId, panel: "sponsor-choice" },
              ctaLabel: "Ziel ansehen",
              source: `sponsor_sterne_ziel:${stufe}`,
              createdAt,
            }),
          );
        }
      }
      items.push(...buildSponsorTerminMeldungen({ saveId: input.saveId, gameState: input.gameState, teamId: team.teamId, teamName: team.name, createdAt }));
    }

    const missingTraining = teamTrainingMissingCount(input.gameState, team.teamId);
    if (rosterCount > 0 && controlMode === "manual") {
      const trainingSet = missingTraining === 0;
      items.push(
        createItem({
          itemId: `training_missing:${input.saveId}:${input.gameState.season.id}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId: team.teamId,
          category: "training",
          severity: trainingSet ? "info" : "warning",
          status: trainingSet ? "done" : "open",
          title: trainingSet ? "Training gesetzt" : "Training nicht gesetzt",
          description: trainingSet
            ? `${team.name}: Alle Spieler haben einen Trainingsmodus.`
            : `${team.name}: ${missingTraining} Spieler ohne Trainingsmodus.`,
          // Trainingsmodus wird im Training-Tab (trainingCompact) gesetzt, nicht im
          // Gebäude-Tab (trainingV2) — sonst öffnet "Training öffnen" die Facilities.
          targetView: "trainingCompact",
          targetParams: { team: team.teamId, panel: "training-plan" },
          ctaLabel: "Training öffnen",
          source: "player_training_mode",
          createdAt,
        }),
      );
    }

    // XP-System abgeschafft: Der Inbox-Hinweis „XP verfügbar / XP ausgeben"
    // (gegated auf player.currentXP > 0) entfällt — Entwicklung läuft organisch.

    /**
     * WER BRAUCHT WIRKLICH EINE ENTSCHEIDUNG.
     *
     * Entschieden von Chris: „nach MD10 muss sie auf 0 LZ sinken!! und das bedeutet laeuft aus.
     * Nach verlaengern ist sie auf 1 und das ist nicht auslaufend."
     *
     * `<= 1` fiel hier gleich doppelt auf die Nase: es zog jeden Spieler mit einer vollen
     * Restsaison herein, UND der gespeicherte Status `expiring` stammt teils aus alten
     * Verlaengerungen, die ihn bei Laufzeit 1 setzten. Xelara trug so beides — Laufzeit 1 und das
     * Etikett „auslaufend" — und stand im Postfach, obwohl ihr Vertrag bis Ende Saison 2 laeuft.
     *
     * `renewal_pending` und `out_of_contract` bleiben: die beschreiben eine offene Entscheidung,
     * keine Restlaufzeit. `expiring` ist raus, weil es genau die Zweideutigkeit trug.
     */
    const brauchtEntscheidung = (entry: (typeof roster)[number]) =>
      vertragLaeuftAus(entry.contractLength) ||
      entry.contractStatus === "renewal_pending" ||
      entry.contractStatus === "out_of_contract";

    const expiring = roster.filter(brauchtEntscheidung);
    if (expiring.length > 0) {
      items.push(
        createItem({
          itemId: `contracts_expiring:${input.saveId}:${input.gameState.season.id}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId: team.teamId,
          category: "contract",
          severity: "warning",
          title: "Verträge laufen aus",
          description: `${team.name}: ${expiring.length} Vertrag(e) brauchen Entscheidung.`,
          targetView: "teams",
          targetParams: { team: team.teamId, panel: "contracts" },
          ctaLabel: "Kader verwalten",
          source: "roster_contracts",
          createdAt,
        }),
      );
    }

    const transferWindowOpen = getTransferWindowStatus(input.gameState).open;
    const sellCandidates: Array<{ entry: typeof roster[number]; player: NonNullable<ReturnType<typeof playerById.get>>; profit: number; isExpiring: boolean }> = [];
    for (const entry of roster) {
        const player = playerById.get(entry.playerId);
        if (!player || istUnverkaeuflich(input.gameState, player.id) || istFrischVerlaengert(input.gameState, player.id)) continue;
        const purchase = entry.purchasePrice ?? player?.marketValue ?? 0;
        const current = entry.currentValue ?? player?.displayMarketValue ?? player?.marketValue ?? 0;
        const profit = current - purchase;
        const isExpiring = brauchtEntscheidung(entry);
        const pressureScore = (team.cash < 0 ? 2 : 0) + (profit >= 8 || current >= purchase * 1.2 ? 1 : 0) + (isExpiring ? 1 : 0);
        if (pressureScore >= 2) {
          sellCandidates.push({ entry, player, profit, isExpiring });
        }
    }
    const sellCandidate = sellCandidates.sort((left, right) => right.profit - left.profit)[0];
    if (transferWindowOpen && sellCandidate) {
      items.push(
        createItem({
          itemId: `transfer_candidate:${input.saveId}:${input.gameState.season.id}:${team.teamId}:${sellCandidate.entry.playerId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId: team.teamId,
          playerId: sellCandidate.entry.playerId,
          category: "transfer",
          severity: team.cash < 0 ? "critical" : "warning",
          title: "Spieler verkaufen",
          description: `${sellCandidate.player.name}: ${sellCandidate.profit >= 0 ? "+" : ""}${mitKomma(sellCandidate.profit.toFixed(1))} MW-Puffer${sellCandidate.isExpiring ? ", Vertrag läuft aus" : ""}.`,
          targetView: "teams",
          targetParams: { team: team.teamId, player: sellCandidate.entry.playerId, panel: "roster" },
          ctaLabel: "Spieler prüfen",
          source: "roster_value_contract_cash",
          createdAt,
        }),
      );
    }

    // Unter dem Kader-Minimum sagt es die eigene Meldung deutlicher (`inbox-kader-lage`).
    const lageKader = controlMode === "manual" ? kaderLage(input.gameState, team.teamId) : null;
    const unterMinimum = Boolean(lageKader && lageKader.sicher < lageKader.minimum);
    if (transferWindowOpen && rosterCount > 0 && !unterMinimum && rosterCount < rosterOptTarget && team.cash >= 8) {
      items.push(
        createItem({
          itemId: `transfer_buy_candidate:${input.saveId}:${input.gameState.season.id}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId: team.teamId,
          category: "transfer",
          severity: rosterCount < rosterMinTarget ? "warning" : "info",
          title: "Spieler kaufen",
          description: `${team.name}: Kader ${rosterCount}/${team.rosterLimit} (Ziel ${rosterOptTarget}), Kasse ${mitKomma(team.cash.toFixed(1))} C — Transfermarkt prüfen.`,
          targetView: "market",
          targetParams: { team: team.teamId },
          ctaLabel: "Transfermarkt öffnen",
          source: "roster_cash_transfer_window",
          createdAt,
        }),
      );
    }

    const facilities = getTeamFacilityState(input.gameState, team.teamId);
    const wornFacility = FACILITY_CATALOG.map((facility) => {
      const state = facilities.facilities[facility.facilityId];
      return {
        facility,
        conditionPct: state?.conditionPct ?? 0,
        level: state?.level ?? 0,
      };
    }).find((entry) => entry.level > 0 && entry.conditionPct < FACILITY_CONDITION_WARNING);
    if (wornFacility) {
      const status = getFacilityConditionStatus(wornFacility.conditionPct);
      items.push(
        createItem({
          itemId: `facility_condition_low:${input.saveId}:${input.gameState.season.id}:${team.teamId}:${wornFacility.facility.facilityId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId: team.teamId,
          category: "facility",
          severity: status === "critical" || status === "broken" ? "critical" : "warning",
          title: "Gebäude-Zustand kritisch",
          description: `${team.name}: ${wornFacility.facility.label} ist bei ${wornFacility.conditionPct}% und verliert Leistung.`,
          targetView: "trainingV2",
          targetParams: { team: team.teamId, panel: "facilities" },
          ctaLabel: "Gebäude prüfen",
          source: "facility_condition_forecast",
          createdAt,
        }),
      );
    }
    const upkeep = calculateFacilityUpkeep(facilities);
    // Beliebtheit skaliert die Arena-Einnahme in der Cash-Risiko-Vorschau. Wir
    // nutzen bewusst computeTeamBeliebtheitFromGameState (bevorzugt den
    // persistierten, mean-revertenden seasonState.beliebtheitByTeamId-KPI), damit
    // die Warnung denselben arenaPopularityFactor sieht wie die echte
    // Season-End-Gutschrift (previewFacilitySeasonEndFinance) und die
    // Finanzansicht — sonst würde die Warnung ab Saison 2 mit einem anderen
    // Faktor rechnen und fälschlich (nicht) auslösen.
    const income = calculateFacilityIncome(facilities, {
      arenaPopularityFactor: computeTeamBeliebtheitFromGameState(input.gameState, team.teamId).value,
    });
    // Finanzen je Spieltag (22.11.): ein Teil von Einnahme und Unterhalt ist schon je Spieltag gebucht und steckt in der Kasse.
    const gebaeudeRestAnteil = istJeSpieltagSaison(input.gameState) ? ungebuchterAnteil(input.gameState, team.teamId) : 1;
    const kasseNachGebaeuden = gebaeudeRestAnteil >= 1 ? team.cash + income - upkeep : team.cash + (income - upkeep) * gebaeudeRestAnteil;
    if (upkeep > 0 && kasseNachGebaeuden < 0) {
      items.push(
        createItem({
          itemId: `facility_upkeep_risk:${input.saveId}:${input.gameState.season.id}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId: team.teamId,
          category: "facility",
          severity: "critical",
          title: "Gebäude-Unterhalt gefährdet",
          description: `${team.name}: Die Kasse reicht nach Kosten und Einnahmen der Gebäude voraussichtlich nicht.`,
          targetView: "trainingV2",
          targetParams: { team: team.teamId, panel: "facilities" },
          ctaLabel: "Gebäude prüfen",
          source: "facility_finance_forecast",
          createdAt,
        }),
      );
    }

    const vorstandStand = berechneVorstandBudgetStand(input.gameState, team.teamId);
    const hasAffordableUpgrade = FACILITY_CATALOG.some((facility) => {
      const current = facilities.facilities[facility.facilityId]?.level ?? 0;
      const next = facilityLevelDefinitionFuer(facilities, facility.facilityId, current + 1);
      // Nur melden, was wirklich bezahlbar ist: Kasse UND Freigabe des Vorstands (sonst steht auf der Gebäude-Seite „0,0 C frei“).
      return next != null && team.cash >= next.upgradeCost && gebaeudeVomVorstandFreigegeben(vorstandStand, next.upgradeCost);
    });
    if (hasAffordableUpgrade) {
      items.push(
        createItem({
          itemId: `facility_upgrade_possible:${input.saveId}:${input.gameState.season.id}:${team.teamId}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId: team.teamId,
          category: "facility",
          severity: "info",
          title: "Gebäude-Ausbau möglich",
          description: `${team.name}: Mindestens ein Gebäude kann geprüft werden.`,
          targetView: "trainingV2",
          targetParams: { team: team.teamId, panel: "facilities" },
          ctaLabel: "Gebäude ausbauen",
          source: "facility_catalog_cash_check",
          createdAt,
        }),
      );
    }

    const ausfallMeldungen = buildAusfallPflichtMeldungen({
      saveId: input.saveId,
      gameState: input.gameState,
      team,
      roster,
      playerById,
      controlMode,
      createdAt,
    });

    items.push(
      ...ohneDoppelteVerletzung(
        buildPlayerHealthInboxTasks({
          saveId: input.saveId,
          gameState: input.gameState,
          team,
          roster,
          playerById,
          controlMode,
          createdAt,
          lineupDraft,
        }),
        ausfallMeldungen,
        lineupDraft,
      ),
      ...buildContractDissolutionInboxTasks({
        saveId: input.saveId,
        gameState: input.gameState,
        team,
        roster,
        controlMode,
        createdAt,
      }),
      // Rote Pflicht-Meldungen (16.12.): neue Verletzung und Sperre, ungelesen kritisch (Leertaste führt ins Postfach).
      ...ausfallMeldungen,
      // EREIGNISSE (22.12.): die Briefe des Teams aus dem Ereignisbuch; Pflicht-Briefe sind kritisch.
      ...buildEreignisMeldungen({ saveId: input.saveId, gameState: input.gameState, teamId: team.teamId, createdAt }),
      // GM-BERICHT (31.12.): was der eigene GM in abgegebenen Bereichen entschieden hat. Nur Information.
      ...(controlMode === "manual" ? buildGmBerichtMeldungen({ saveId: input.saveId, gameState: input.gameState, teamId: team.teamId, createdAt }) : []),
      // MARKETING-AKTION (26.12.): Hinweis, solange noch nicht gewaehlt; sperrt nie.
      ...buildMarketingAktionMeldungen({ saveId: input.saveId, gameState: input.gameState, teamId: team.teamId, controlMode, createdAt }),
      // LEIDEN (23.12.): neu, Besserung, ausgeheilt. Nur Information.
      ...buildLeidenMeldungen({ saveId: input.saveId, gameState: input.gameState, teamId: team.teamId, createdAt }),
      // FOLGESCHADEN (V4): Verletzung kostet Werte, Erholung abgeschlossen. Nur Information.
      ...buildVerletzungsSchadenMeldungen({ saveId: input.saveId, gameState: input.gameState, teamId: team.teamId, createdAt }),
      // KLASSEN-AUSGLEICH (29.12.): wer zum Saisonstart die Klasse gewechselt hat. Nur Information.
      ...buildKlassenMeldungen({ saveId: input.saveId, gameState: input.gameState, teamId: team.teamId, createdAt }),
      // SCOUT-KRAFT (22.12.): fertige Suchprofile, ungelesen rot.
      ...buildScoutFertigMeldungen({ saveId: input.saveId, gameState: input.gameState, team, controlMode, createdAt }),
      // Postfach 21.11.: Wieder einsetzbar, Moral gekippt, Vorstand-Freigabe.
      ...buildNeueMeldungenFuerTeam({
        saveId: input.saveId,
        gameState: input.gameState,
        team,
        roster,
        playerById,
        controlMode,
        createdAt,
      }),
    );
  }

  const objectiveOverview = buildTeamObjectiveOverview(input.gameState);
  for (const objective of objectiveOverview.objectives) {
    if (!visibleTeamIds.has(objective.teamId)) continue;
    // Anzeige-Kurs (Review 22.11.): mitten in der Saison "verfehlt" erst, wenn das Ziel rechnerisch
    // nicht mehr erreichbar ist; sonst "gefährdet". Der gespeicherte Status bleibt unberührt.
    const kurs = berechneZielKurs(input.gameState, objective);
    const zielStatus = kursZuStatus(kurs.kurs);
    if (zielStatus !== "at_risk" && zielStatus !== "failed") continue;
    // „Ruecklage angezapft" ist ein Kostenvermerk (Vertrauensabzug bei der naechsten Festlegung), kein verfehltes Ziel: keine Meldung.
    if (objective.objectiveId === "vorstand-ruecklage-angezapft") continue;
    // Die Transfer-Bilanz ist kein Ziel, das man verfehlt (siehe lib/board/transfer-bilanz-ziel.ts): ihre Meldung ist die eigene Bilanz-Meldung.
    if (objective.objectiveId === "vorstand-transfer-bilanz") continue;
    // „Endrang Top 1" der Sterne-Verträge ist ein Platzhalter ohne Geld, kein Ziel: keine Meldung (Sichtung 22.12.).
    if (istSponsorPlatzhalterZiel(input.gameState, objective)) continue;
    const zielArt = objective.category === "sponsor" ? "Sponsor-Ziel" : "Vorstandsziel";
    items.push(
      createItem({
        itemId: `board_objective_${zielStatus}:${input.saveId}:${objective.seasonId}:${objective.teamId}:${objective.objectiveId}`,
        saveId: input.saveId,
        seasonId: objective.seasonId,
        teamId: objective.teamId,
        category: "task",
        severity: zielStatus === "failed" ? "critical" : "warning",
        // Das Ziel gehoert in den Titel: bei mehreren Board-Zielen entstanden sonst mehrere Karten
        // mit WORTGLEICHEM Titel, und was gemeint war, stand nur in der Kleinzeile.
        // Sponsor-Ziele sind keine Board-Ziele: eigenes Wort im Titel (Sichtung 20.12.).
        title:
          zielStatus === "failed"
            ? `${zielArt} verfehlt: ${objective.label}`
            : `${zielArt} gefährdet: ${objective.label}`,
        /*
         * DER TITEL TAUGT NICHT FUER EINEN KNOPF. Er ist absichtlich lang (siehe darueber) und
         * beschreibt einen ZUSTAND. Auf der Weiter-Leiste stand er deshalb abgeschnitten:
         * „Weiter Board-Ziel verfehlt: For…" — gemessen 74 Zeichen, der Median aller
         * Knopf-Beschriftungen liegt bei 15.
         *
         * `ctaLabel` sagt stattdessen, was der Druck TUT. Zwei Formulierungen, weil ein
         * verfehltes Ziel nichts mehr zu retten hat und ein gefaehrdetes schon.
         */
        ctaLabel:
          objective.category === "sponsor"
            ? zielStatus === "failed"
              ? "Sponsor-Ziele ansehen"
              : "Sponsor-Ziel retten"
            : zielStatus === "failed"
              ? "Vorstandsziele ansehen"
              : "Vorstandsziel retten",
        description: `Aktuell ${zielWert(objective.currentValue)} · Ziel ${objective.targetValue === "erreicht" ? "100 %" : zielWert(objective.targetValue)} · ${kurs.begruendung}${
          zielStatus === "failed" && zielArt === "Vorstandsziel" ? ` ${zielFolge(objective.boardConfidenceDelta)}` : ""
        }`,
        targetView: "teams",
        targetParams: { team: objective.teamId, panel: "board-objectives", vertrauen: objective.boardConfidenceDelta ?? 0 },
        source: "team_season_objectives",
        createdAt,
      }),
    );
  }

  for (const teamId of visibleTeamIds) {
    const intelEntries = (input.gameState.seasonState.scoutIntelByTeamId?.[teamId] ?? []).filter(
      (entry) => entry.seasonId === input.gameState.season.id,
    );
    for (const entry of intelEntries) {
      const milestone = entry.certainty >= 75 ? 75 : entry.certainty >= 50 ? 50 : entry.certainty >= 25 ? 25 : null;
      if (milestone == null) continue;
      items.push(
        createItem({
          itemId: `scout_milestone:${input.saveId}:${input.gameState.season.id}:${teamId}:${entry.playerId}:${milestone}`,
          saveId: input.saveId,
          seasonId: input.gameState.season.id,
          teamId,
          playerId: entry.playerId,
          category: "transfer",
          severity: "info",
          title: "Scouting-Fortschritt",
          description: kurzmeldung("wissen", `wissen:${entry.playerId}:${milestone}`, {
            name: resolvePlayerDisplayName(input.gameState, entry.playerId),
            wissen: entry.certainty,
          }),
          targetView: "market",
          targetParams: { team: teamId, player: entry.playerId },
          source: "scout_intel_pipeline",
          createdAt,
        }),
      );
    }
  }

  return entschaerfeDelegierteAufgaben(items, settingsMap);
}

/**
 * Welcher Delegations-Bereich hinter einer Team-Aufgabe steht (Praefix der `itemId`).
 * Nur die Aufgaben, die die delegierte KI wirklich selbst erledigt.
 */
const DELEGIERTE_AUFGABEN: ReadonlyArray<{ praefix: string; bereich: DelegationBereich }> = [
  { praefix: "lineup_missing:", bereich: "einsatzliste" },
  { praefix: "lineup_not_submitted:", bereich: "einsatzliste" },
  { praefix: "formcards_open:", bereich: "einsatzliste" },
  { praefix: "formcards_negative_open:", bereich: "einsatzliste" },
  { praefix: "sponsor_choice_missing:", bereich: "sponsor" },
  { praefix: "training_missing:", bereich: "training" },
  // 31.12.: auch die neueren Aufgaben halten einen abgegebenen Bereich nicht mehr auf.
  { praefix: "ausfall_verletzung:", bereich: "einsatzliste" },
  { praefix: "ausfall_sperre:", bereich: "einsatzliste" },
  { praefix: "player_injured:", bereich: "einsatzliste" },
  { praefix: "player_fatigue_risk:", bereich: "training" },
  { praefix: "facility_condition_low:", bereich: "gebaeude" },
  { praefix: "scout_fertig:", bereich: "transfers" },
  { praefix: "transfer_candidate:", bereich: "transfers" },
  { praefix: "contract_dissolution_offer:", bereich: "transfers" },
];

/**
 * KEINE BLOCKADE DURCH DELEGIERTE BEREICHE (Chris, 18.11.): „Kritische Punkte bei Ramonas Teams
 * blockieren Chris' Leertaste nicht. Gilt ihr Bereich als delegiert, löst ihn die KI.“ Eine offene
 * Aufgabe in einem delegierten Bereich bleibt sichtbar (wer das Team gezielt auswaehlt, soll sehen,
 * was ansteht), aber nur als Hinweis: die KI erledigt sie vor dem Spieltag (Einsatzliste: Batch mit
 * Lueckenfuellung, Training: Neubewertung je Spieltag). Der Taktgeber zaehlt nur `critical` als
 * kritisch — damit haelt sie auch die Leertaste nicht mehr an.
 */
function entschaerfeDelegierteAufgaben(items: GameInboxItem[], settingsMap: Record<string, TeamControlSettings>) {
  return items.map((item) => {
    if (item.status !== "open" || item.severity === "info" || !item.teamId) return item;
    const treffer = DELEGIERTE_AUFGABEN.find((eintrag) => item.itemId.startsWith(eintrag.praefix));
    if (!treffer || !isBereichDelegiert(settingsMap[item.teamId], treffer.bereich)) return item;
    // Mensch ueberschreibt: ein selbst trainierter Spieler bleibt Sache des Menschen.
    if (treffer.bereich === "training" && item.playerId && resolveTeamDelegation(settingsMap[item.teamId]).trainingSelbstSpielerIds.includes(item.playerId)) return item;
    return {
      ...item,
      severity: "info" as const,
      description: `${item.description} Die KI übernimmt (${DELEGATION_BEREICH_LABEL[treffer.bereich]} delegiert).`,
    };
  });
}

function buildGlobalTasks(input: BuildGameInboxInput, createdAt: string) {
  const items: GameInboxItem[] = [];
  const seasonId = input.gameState.season.id;
  const matchdayId = input.gameState.matchdayState.matchdayId;

  /**
   * HIER STAND `matchday_result_available` („Spieltagsergebnis verfügbar") — samt der Suche nach
   * dem passenden `matchdayResult`, die nur diese eine Karte gefuettert hat.
   *
   * Ersatzlos gestrichen: derselbe Spieltag wurde ZWEIMAL gemeldet — einmal hier als „kann
   * angesehen werden" und einmal weiter unten als `matchday_recap`, der dasselbe Ziel oeffnet und
   * zusaetzlich sagt, WAS passiert ist (Rang, MVP, Verletzungen). Eine Karte, die nur ankuendigt,
   * dass es eine andere Karte gibt, ist kein Inhalt.
   */
  if (input.gameState.gamePhase === "season_completed" || input.gameState.gamePhase === "season_review") {
    items.push(
      createItem({
        itemId: `season_review_available:${input.saveId}:${seasonId}`,
        saveId: input.saveId,
        seasonId,
        category: "result",
        severity: "critical",
        title: "Saisonrückblick verfügbar",
        description: `${seasonId} ist abgeschlossen. Saisonrückblick prüfen.`,
        targetView: "cockpit",
        targetParams: { panel: "season-review" },
        source: "game_phase",
        createdAt,
      }),
    );
  }

  if (input.gameState.gamePhase && input.gameState.gamePhase !== "season_active") {
    items.push(
      createItem({
        itemId: `preseason_step_open:${input.saveId}:${seasonId}:${input.gameState.gamePhase}`,
        saveId: input.saveId,
        seasonId,
        category: "task",
        severity: "warning",
        title: "Saisonvorbereitung: Schritt offen",
        /* Ohne diesen Handlungstext trug die Weiter-Leiste den Zustand statt der Handlung. */
        ctaLabel: "Saisonvorbereitung öffnen",
        // GEMELDET: „Aktuelle Phase: preseason_management." — der rohe Phasen-Bezeichner. Den
        // Klartextnamen gibt es laengst (`formatGamePhaseLabel`), er wurde hier nur nicht benutzt.
        description: `Aktuelle Phase: ${formatGamePhaseLabel(input.gameState.gamePhase)}.`,
        targetView: "cockpit",
        targetParams: { phase: input.gameState.gamePhase },
        source: "game_phase",
        createdAt,
      }),
    );
  }

  const flow = (input.gameFlowState as (GameFlowState & { roomFlowState?: OptionalRoomFlowState }) | null | undefined)?.roomFlowState;
  const requiredParticipantIds = flow?.requiredParticipantIds ?? [];
  const completedParticipantIds = flow?.completedParticipantIds ?? [];
  if (flow && requiredParticipantIds.length > completedParticipantIds.length) {
    const missing = requiredParticipantIds.filter((id) => !completedParticipantIds.includes(id));
    items.push(
      createItem({
        itemId: `room_waiting:${input.saveId}:${seasonId}:${flow.step ?? "unknown"}:${missing.join("-")}`,
        saveId: input.saveId,
        seasonId,
        matchday: matchdayId,
        category: "task",
        severity: "warning",
        title: "Mitspieler noch nicht bereit",
        ctaLabel: "Runde prüfen",
        description: `Beim aktuellen Schritt ${missing.length === 1 ? "fehlt noch 1 Mitspieler" : `fehlen noch ${missing.length} Mitspieler`}.`,
        targetView: "cockpit",
        targetParams: { step: flow.step ?? "unknown" },
        source: "room_flow_state",
        createdAt,
      }),
    );
  }

	  for (const log of input.gameState.seasonState.preSeasonWorkflowLogs ?? []) {
	    const workflowText = [...log.errors, ...log.warnings, ...log.affectedEntities].join(" ");
	    if (/blocked|timeout|failed|error/i.test(log.status ?? "") || /blocked|timeout|failed|error/i.test(workflowText)) {
	      items.push(
	        createItem({
	          itemId: `ai_blocker:${input.saveId}:${log.logId}`,
	          saveId: input.saveId,
	          seasonId: log.toSeasonId ?? seasonId,
	          category: "warning",
	          severity: "critical",
	          title: "KI-Ablauf blockiert",
	          ctaLabel: "Blockade ansehen",
	          description: `${log.stepId}: ${log.errors[0] ?? log.warnings[0] ?? log.status}`,
	          targetView: "cockpit",
	          targetParams: { step: log.stepId },
	          source: "preseason_workflow_logs",
	          createdAt: log.timestamp ?? createdAt,
	        }),
	      );
	    }
  }

  return items;
}

function buildNews(input: BuildGameInboxInput, visibleTeamIds: Set<string>, createdAt: string) {
  const items: GameInboxItem[] = [];
  const seasonId = input.gameState.season.id;
  const teamVisible = (teamId: string | null | undefined) => !teamId || visibleTeamIds.has(teamId) || input.hostMode;

  for (const transfer of input.gameState.transferHistory.slice(-12)) {
    const teamId = transfer.toTeamId ?? transfer.fromTeamId ?? null;
    if (!teamVisible(teamId)) continue;
    items.push(
      createItem({
        itemId: `transfer_news:${input.saveId}:${transfer.id}`,
        saveId: input.saveId,
        seasonId: transfer.seasonId ?? seasonId,
        matchday: transfer.matchdayId ?? null,
        teamId,
        playerId: transfer.playerId,
        category: "transfer",
        severity: "info",
        title: transfer.transferType === "buy" ? "Transfer gekauft" : "Transfer verkauft",
        description: kurzmeldung(transfer.transferType === "buy" ? "transfer_kauf" : "transfer_verkauf", `transfer_news:${transfer.id}`, {
          name: getPlayerName(input.gameState, transfer.playerId),
          abloese: meldungZahl(transfer.fee),
          gehalt: meldungZahl(transfer.salary),
        }),
        targetView: "history",
        targetParams: { team: teamId, player: transfer.playerId },
        source: "transfer_history",
        createdAt: transfer.happenedAt ?? createdAt,
      }),
    );
  }

  // Saisonpause nach Spieltag 10: ein Bericht je sichtbarem Team, solange die Pause in DIESER Saison gebucht ist.
  // Reine Anzeige der gebuchten Zahlen; Info, hält keinen Spieltag auf.
  for (const team of input.gameState.teams) {
    if (!teamVisible(team.teamId)) continue;
    const bericht = baueSaisonpauseBericht(input.gameState, team.teamId);
    if (!bericht) continue;
    items.push(
      createItem({
        itemId: `saisonpause:${input.saveId}:${seasonId}:${team.teamId}`,
        saveId: input.saveId,
        seasonId,
        matchday: input.gameState.seasonState.belastungsPause?.nachMatchdayId ?? null,
        teamId: team.teamId,
        category: "news",
        severity: "info",
        title: "Saisonpause: alle Spieler erholen sich",
        description: formatSaisonpauseBericht(bericht),
        ctaLabel: "Zur Taktik",
        targetView: "lineup",
        targetParams: { team: team.teamId },
        source: "saisonpause",
        createdAt,
      }),
    );
  }

  // Transfer-Bilanz des Vorstands (07.12.): je sichtbarem Team und Anlass (Halbzeit, Ende) eine Meldung aus dem gebuchten Datensatz.
  // Reine Anzeige, Info, haelt keinen Spieltag auf. Ohne Neuzugang keine Meldung.
  for (const team of input.gameState.teams) {
    if (!teamVisible(team.teamId)) continue;
    for (const bilanz of transferBilanzenDesTeams(input.gameState, team.teamId)) {
      if (bilanz.zeilen.length === 0) continue;
      const texte = meldungTexte(bilanz);
      items.push(
        createItem({
          itemId: `transfer_bilanz:${input.saveId}:${bilanz.seasonId}:${team.teamId}:${bilanz.anlass}`,
          saveId: input.saveId,
          seasonId: bilanz.seasonId,
          matchday: bilanz.matchdayId,
          teamId: team.teamId,
          category: "news",
          severity: "info",
          title: texte.titel,
          description: texte.text,
          ctaLabel: "Zur Transfer-Bilanz",
          targetView: "homeV2",
          targetParams: { team: team.teamId, panel: "transfer-bilanz" },
          source: "transfer_bilanz",
          createdAt,
        }),
      );
    }
  }

  for (const event of input.gameState.seasonState.facilityEvents ?? []) {
    if (!teamVisible(event.teamId)) continue;
    // GEMELDET: „fan_shop: Level 1 → 1." Ein Ereignis ohne Stufenwechsel ist kein Ereignis —
    // es wurde bisher trotzdem gemeldet, weil hier nie geprueft wurde, ob sich etwas aendert.
    if (event.previousLevel === event.nextLevel) continue;
    const facilityName = resolveFacilityDisplayName(event.facilityId);
    items.push(
      createItem({
        itemId: `facility_news:${input.saveId}:${event.eventId}`,
        saveId: input.saveId,
        seasonId: event.seasonId ?? seasonId,
        teamId: event.teamId,
        category: "facility",
        severity: "info",
        title: `${facilityName} ${event.source === "facility_build_completed" ? "fertiggestellt" : event.nextLevel > event.previousLevel ? "ausgebaut" : "zurückgestuft"}`,
        description: kurzmeldung(
          event.source === "facility_build_completed" ? "gebaeude_fertig" : event.nextLevel > event.previousLevel ? "gebaeude_ausgebaut" : "gebaeude_zurueck",
          `facility_news:${event.eventId}`,
          { ...gebaeudeWerte(facilityName), alt: event.previousLevel, neu: event.nextLevel },
        ),
        targetView: "trainingV2",
        targetParams: { team: event.teamId, panel: "facilities" },
        source: "facility_events",
        createdAt: event.timestamp ?? createdAt,
      }),
    );
  }

  /**
   * ÜBER `leseSaisonSchnappschuesse`, NICHT ÜBER `seasonSnapshots ?? []`.
   *
   * Die Inbox läuft im Browser (`useFoundationGameInboxItems`), und dort ist `seasonSnapshots`
   * hinter dem Sentinel IMMER eine leere Liste — `?? []` greift daran nicht. Die Champion-Karte
   * konnte deshalb nie entstehen. Nachgeladen wird das volle Archiv nur in ausgewählten Ansichten
   * (`use-season-archive-load`), und Home/Cockpit — wo die Inbox sitzt — gehören nicht dazu.
   * Am Live-Abbild gemessen: voll 261 Inbox-Karten, im Browser 224; es fehlten genau die eine
   * `champion_news` und 36 `story:season_recap`.
   */
  const latestCompletedSnapshot = [...leseSaisonSchnappschuesse(input.gameState)]
    .reverse()
    .find((snapshot) => snapshot.status === "completed");
  const champion = latestCompletedSnapshot?.finalStandings?.find((row) => row.rank === 1);
  if (latestCompletedSnapshot && champion) {
    items.push(
      createItem({
        itemId: `champion_news:${input.saveId}:${latestCompletedSnapshot.seasonId}`,
        saveId: input.saveId,
        seasonId: latestCompletedSnapshot.seasonId,
        teamId: champion.teamId,
        category: "news",
        severity: "info",
        title: "Champion gekürt",
        description: `${champion.teamName ?? champion.teamId} gewinnt ${latestCompletedSnapshot.seasonName}.`,
        targetView: "cockpit",
        targetParams: { season: latestCompletedSnapshot.seasonId, panel: "season-review" },
        source: "season_snapshots",
        createdAt: latestCompletedSnapshot.archivedAt ?? createdAt,
      }),
    );
  }

  /**
   * SAISONENDE-RÜCKBLICK (`season-recap-service.ts`) — max. 6 Karten über die letzte abgeschlossene
   * Saison, im Bericht-Raum der Inbox.
   *
   * `source: "story:season_recap"` sorgt dafür, dass sie über `isGameInboxChronicleItem` automatisch
   * im dritten Raum landen („Berichte & Momente — Was ist passiert?") und nie im Handeln-Raum:
   * ein Rückblick ist nie eine Aufgabe.
   *
   * `teamId: null` bei den Liga-Karten ist nicht kosmetisch — `filterGameInboxItems` würde eine
   * Karte mit fremder `teamId` beim aktiven Team-Filter wegfiltern. Nur die persönliche
   * Zeugnis-Karte trägt eine, und die ist ohnehin für genau dieses Team gedacht.
   *
   * `createdAt` ist der Archivierungszeitpunkt des Snapshots, damit die Karten in der Sortierung
   * dorthin fallen, wo das Ereignis war, statt sich beim jedem Inbox-Aufbau nach oben zu schieben.
   */
  const recap = buildSeasonRecap({ gameState: input.gameState, eigeneTeamIds: visibleTeamIds });
  if (recap) {
    for (const entry of recap.entries) {
      if (entry.teamId && !teamVisible(entry.teamId)) continue;
      items.push(
        createItem({
          itemId: `season_recap:${input.saveId}:${recap.seasonId}:${entry.slot}:${entry.teamId ?? "liga"}`,
          saveId: input.saveId,
          seasonId: recap.seasonId,
          teamId: entry.teamId,
          category: "news",
          severity: "info",
          title: entry.title,
          description: entry.description,
          targetView: entry.targetView,
          targetParams: entry.targetParams,
          source: "story:season_recap",
          createdAt: recap.archivedAt,
        }),
      );
    }
  }

  for (const log of input.gameState.seasonState.cashPrizeApplyLogs ?? []) {
    // GEMELDET: „Preisgeld angewendet: — Teams, — Preisgeld." Ohne Payload hat die Karte nichts zu
    // sagen; sie zeigte nur ihre eigenen Platzhalter. Dann lieber gar keine Nachricht.
    const appliedTeams = log.payload?.appliedTeams;
    const totalPrizeMoney = log.payload?.totalPrizeMoney;
    if (appliedTeams == null && totalPrizeMoney == null) continue;
    const prizeMatchdayLabel = resolveMatchdayDisplayLabel(input.gameState, log.matchdayId);
    items.push(
      createItem({
        itemId: `prize_news:${input.saveId}:${log.id}`,
        saveId: input.saveId,
        seasonId: log.seasonId ?? seasonId,
        matchday: log.matchdayId ?? null,
        category: "finance",
        severity: "info",
        // GEMELDET VON CHRIS: „Preisgeld soll nicht ausgezahlt werden hab ich auch nie gesagt."
        // Die Karte hiess „Preisgeld ausgezahlt" und meldete damit eine Zahlung, die es nicht gibt:
        // die Preisgeld-Tabelle ist ein Vergleichswert (`CASH_PRIZE_BENCHMARK_ONLY`), Team-Cash
        // bleibt davon unberuehrt. Gebucht wird an dieser Stelle die Saisonabrechnung — Sponsorgeld
        // abzueglich Gehaelter, Apron, Gebaeude, Kreditraten und Vorstandsziele.
        title: prizeMatchdayLabel ? `Saisonabrechnung gebucht — ${prizeMatchdayLabel}` : "Saisonabrechnung gebucht",
        description: [
          appliedTeams != null ? `${appliedTeams} Teams` : null,
          totalPrizeMoney != null ? `Preisgeld-Vergleichswert ${totalPrizeMoney} (nicht ausgezahlt)` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        targetView: "prize",
        targetParams: { season: log.seasonId },
        source: "cash_prize_apply_logs",
        createdAt: log.createdAt ?? createdAt,
      }),
    );
  }

  const latestResult = [...(input.gameState.seasonState.matchdayResults ?? [])]
    .reverse()
    .find((result) => result.status === "preview_applied" && result.seasonId === seasonId);
  if (latestResult) {
    const summary = buildMatchdaySummary(input.gameState, { seasonId, matchdayId: latestResult.matchdayId });
    const recapMatchdayLabel =
      resolveMatchdayDisplayLabel(input.gameState, latestResult.matchdayId) ?? "Spieltag-Recap";
    const injuryEvents = (input.gameState.seasonState.injuryEvents ?? []).filter(
      (event) => event.seasonId === seasonId && event.matchdayId === latestResult.matchdayId && event.result === "injured",
    );

    for (const teamRow of summary.teamRows.filter((row) => teamVisible(row.teamId))) {
      const topPlayer = summary.topPlayers.find((player) => player.teamId === teamRow.teamId && player.rankInDiscipline === 1);
      const teamInjuries = injuryEvents.filter((event) => event.teamId === teamRow.teamId);
      const rankDetail =
        teamRow.rankDelta != null && teamRow.rankDelta !== 0
          ? `${teamRow.rankDelta > 0 ? "+" : ""}${teamRow.rankDelta} Platz${Math.abs(teamRow.rankDelta) === 1 ? "" : "e"}`
          : "Rang unverändert";
      const mvpDetail = topPlayer ? `MVP: ${topPlayer.playerName} (${topPlayer.disciplineName})` : "Kein MVP-Signal";
      const injuryDetail =
        teamInjuries.length > 0
          ? `${teamInjuries.length} Verletzung(en) nach Belastung`
          : "Keine neuen Verletzungen";

      items.push(
        createItem({
          itemId: `matchday_recap:${input.saveId}:${latestResult.id}:${teamRow.teamId}`,
          saveId: input.saveId,
          seasonId,
          matchday: latestResult.matchdayId,
          teamId: teamRow.teamId,
          category: "result",
          severity: teamInjuries.length > 0 ? "warning" : "info",
          // GEMELDET: „matchday-10: +3 Plätze" — der Bezeichner gehoert nicht in den Text.
          title: `${recapMatchdayLabel} — ${teamRow.teamShortCode}`,
          description: `${rankDetail} · ${mvpDetail} · ${injuryDetail}.`,
          targetView: "matchdayArena",
          targetParams: { team: teamRow.teamId, matchday: latestResult.matchdayId, panel: "arena-result-summary" },
          source: "story:matchday_recap",
          createdAt: latestResult.updatedAt ?? createdAt,
        }),
      );
    }

    const mutatorBonusByTeam = new Map<string, number>();
    for (const perf of input.gameState.seasonState.playerDisciplinePerformances ?? []) {
      if (perf.matchdayResultId !== latestResult.id) continue;
      mutatorBonusByTeam.set(perf.teamId, (mutatorBonusByTeam.get(perf.teamId) ?? 0) + (perf.mutatorScoreBonus ?? 0));
    }
    const mutatorSwing = summary.teamRows
      .filter((row) => (row.rankDelta ?? 0) > 0 && (mutatorBonusByTeam.get(row.teamId) ?? 0) > 0 && teamVisible(row.teamId))
      .sort((left, right) => (right.rankDelta ?? 0) - (left.rankDelta ?? 0))[0];
    if (mutatorSwing) {
      items.push(
        createItem({
          itemId: `story_mutator_rank_swing:${input.saveId}:${latestResult.id}:${mutatorSwing.teamId}`,
          saveId: input.saveId,
          seasonId,
          matchday: latestResult.matchdayId,
          teamId: mutatorSwing.teamId,
          category: "news",
          severity: "info",
          title: "Schlagzeile: Mutator kippt den Spieltag",
          description: `${mutatorSwing.teamShortCode} gewinnt dank Mutator-Bonus ${mutatorSwing.rankDelta} Platz/Plätze.`,
          targetView: "matchdayArena",
          targetParams: { team: mutatorSwing.teamId, matchday: latestResult.matchdayId, panel: "arena-result-summary" },
          source: "story:matchday_summary_mutator_bonus",
          createdAt: latestResult.updatedAt ?? createdAt,
        }),
      );
    }

    const fencingWinner = (input.gameState.seasonState.disciplineResults ?? []).find((row) => {
      const disciplineName = input.gameState.disciplines.find((discipline) => discipline.id === row.disciplineId)?.name ?? row.disciplineId;
      return row.matchdayResultId === latestResult.id && row.rank === 1 && row.teamId === "C-S" && /fecht|fenc/i.test(disciplineName);
    });
    if (fencingWinner && teamVisible("C-S")) {
      items.push(
        createItem({
          itemId: `story_cold_steel_fencing:${input.saveId}:${latestResult.id}`,
          saveId: input.saveId,
          seasonId,
          matchday: latestResult.matchdayId,
          teamId: "C-S",
          category: "news",
          severity: "info",
          title: "Schlagzeile: Cold Steel Präzision",
          description: `C-S dominiert ${input.gameState.disciplines.find((discipline) => discipline.id === fencingWinner.disciplineId)?.name ?? fencingWinner.disciplineId} mit Rang 1.`,
          targetView: "matchdayArena",
          targetParams: { team: "C-S", matchday: latestResult.matchdayId, panel: "arena-result-summary" },
          source: "story:discipline_result_rank_1",
          createdAt: latestResult.updatedAt ?? createdAt,
        }),
      );
    }
  }

  const latestSnapshotRows = latestCompletedSnapshot?.finalStandings ?? [];
  const ccRow = latestSnapshotRows.find((row) => row.teamId === "C-C");
  if (latestCompletedSnapshot && ccRow && teamVisible("C-C")) {
    const sortedCash = [...latestSnapshotRows].map((row) => row.cashEnd ?? Number.NEGATIVE_INFINITY).sort((left, right) => right - left);
    const cashTopQuartile = sortedCash[Math.max(0, Math.floor(sortedCash.length / 4) - 1)] ?? Number.POSITIVE_INFINITY;
    if ((ccRow.cashEnd ?? 0) >= cashTopQuartile && (ccRow.rank ?? 99) <= 16) {
      items.push(
        createItem({
          itemId: `story_cash_creators_value:${input.saveId}:${latestCompletedSnapshot.seasonId}`,
          saveId: input.saveId,
          seasonId: latestCompletedSnapshot.seasonId,
          teamId: "C-C",
          category: "news",
          severity: "info",
          title: "Schlagzeile: Cash Creators effizient",
          description: `C-C bleibt reich und sportlich stabil: Rang ${ccRow.rank ?? "—"}, Kasse ${mitKomma(ccRow.cashEnd ?? "—")}.`,
          targetView: "season",
          targetParams: { team: "C-C", season: latestCompletedSnapshot.seasonId },
          source: "story:season_snapshot_cash_rank",
          createdAt: latestCompletedSnapshot.archivedAt ?? createdAt,
        }),
      );
    }
  }

  const aaRow = latestSnapshotRows.find((row) => row.teamId === "A-A");
  if (latestCompletedSnapshot && aaRow && teamVisible("A-A") && (aaRow.rank ?? 99) <= 27 && (aaRow.cashEnd ?? 0) >= 0) {
    items.push(
      createItem({
        itemId: `story_armageddon_survival:${input.saveId}:${latestCompletedSnapshot.seasonId}`,
        saveId: input.saveId,
        seasonId: latestCompletedSnapshot.seasonId,
        teamId: "A-A",
        category: "news",
        severity: "info",
        title: "Schlagzeile: Überleben geschafft",
        description: `A-A überlebt trotz engem Budget: Rang ${aaRow.rank ?? "—"}, Kasse ${mitKomma(aaRow.cashEnd ?? "—")}.`,
        targetView: "season",
        targetParams: { team: "A-A", season: latestCompletedSnapshot.seasonId },
        source: "story:season_snapshot_survival",
        createdAt: latestCompletedSnapshot.archivedAt ?? createdAt,
      }),
    );
  }

  for (const event of (input.gameState.playerProgressionEvents ?? []).slice(-12)) {
    if (!teamVisible(event.teamId)) continue;
    const before = event.progressionSnapshotBefore?.disciplineRatings ?? {};
    const after = event.progressionSnapshotAfter?.disciplineRatings ?? {};
    const improvedCount = Object.entries(after).filter(([disciplineId, value]) => value > (before[disciplineId] ?? value)).length;
    if (improvedCount >= 3) {
      items.push(
        createItem({
          itemId: `story_xp_three_diszis:${input.saveId}:${event.eventId}`,
          saveId: input.saveId,
          seasonId: event.seasonId ?? seasonId,
          teamId: event.teamId,
          playerId: event.playerId,
          category: "news",
          severity: "info",
          title: "Schlagzeile: Entwicklung zeigt Wirkung",
          description: `${getPlayerName(input.gameState, event.playerId)} verbessert ${improvedCount} Disziplinen durch Training.`,
          // "season-end-development" loest auf den Anker foundation-training-compact auf, das Panel
          // lebt also im Training-Tab (trainingCompact) — NICHT im Gebaeude-Tab (trainingV2).
          targetView: "trainingCompact",
          targetParams: { team: event.teamId, player: event.playerId, panel: "season-end-development" },
          source: "story:player_progression_discipline_delta",
          createdAt: event.timestamp ?? createdAt,
        }),
      );
    }
  }

  // --- Story Card: enges Rennen in der Live-Tabelle -----------------
  // Zwei benachbarte Ränge mit knappem Punktabstand — reale Standings-Daten
  // (`seasonState.standings`), kein erfundener Zustand. Nur der engste Fall
  // liga-weit wird als Karte erzeugt, damit nicht jeder Spieltag mehrere
  // Rivalitäts-Karten gleichzeitig zeigt.
  const standings = input.gameState.seasonState.standings ?? {};
  const rankedStandings = input.gameState.teams
    .map((team) => {
      const record = standings[team.teamId];
      if (!record || record.rank == null || !Number.isFinite(record.rank)) return null;
      return { team, rank: record.rank, points: record.points ?? 0 };
    })
    .filter((entry): entry is { team: Team; rank: number; points: number } => entry != null)
    .sort((left, right) => left.rank - right.rank);

  let closestRivalry: { left: (typeof rankedStandings)[number]; right: (typeof rankedStandings)[number]; gap: number } | null = null;
  for (let i = 0; i < rankedStandings.length - 1; i += 1) {
    const left = rankedStandings[i]!;
    const right = rankedStandings[i + 1]!;
    if (!teamVisible(left.team.teamId) && !teamVisible(right.team.teamId)) continue;
    const gap = Math.abs(left.points - right.points);
    if (gap > 3) continue;
    if (!closestRivalry || gap < closestRivalry.gap) {
      closestRivalry = { left, right, gap };
    }
  }
  if (closestRivalry) {
    const { left, right, gap } = closestRivalry;
    const [teamA, teamB] = [left.team.teamId, right.team.teamId].sort();
    items.push(
      createItem({
        itemId: `story_rivalry_close_standings:${input.saveId}:${seasonId}:${teamA}:${teamB}`,
        saveId: input.saveId,
        seasonId,
        teamId: left.team.teamId,
        category: "news",
        severity: "info",
        title: "Schlagzeile: Enges Rennen",
        description: `${left.team.shortCode} (Rang ${left.rank}, ${left.points} Pkt.) vs. ${right.team.shortCode} (Rang ${right.rank}, ${right.points} Pkt.) — nur ${gap} Punkt(e) trennen die Teams.`,
        targetView: "season",
        targetParams: { team: left.team.teamId },
        source: "story:standings_rivalry_gap",
        createdAt,
      }),
    );
  }

  // --- Story Card: Board unter Hochspannung --------------------------
  // Nutzt dieselbe `buildTeamObjectiveOverview`-Ableitung wie die
  // Board-Ziel-Tasks oben (gecached pro gameState-Objekt) statt eigene
  // Board-Logik zu duplizieren. Schwelle (`high_board_pressure`) ist die
  // bestehende Warnung aus dem Board-Confidence-Modell.
  const boardOverview = buildTeamObjectiveOverview(input.gameState);
  for (const teamId of visibleTeamIds) {
    const board = boardOverview.boardConfidence[teamId];
    if (!board || !board.warnings.includes("high_board_pressure")) continue;
    const team = input.gameState.teams.find((entry) => entry.teamId === teamId);
    if (!team) continue;
    items.push(
      createItem({
        itemId: `story_board_pressure_high:${input.saveId}:${seasonId}:${teamId}`,
        saveId: input.saveId,
        seasonId,
        teamId,
        category: "news",
        severity: "warning",
        title: "Schlagzeile: Vorstand unter Hochspannung",
        // Formatfix (Durchklick): Druck/Vertrauen sind 1-Nachkommastellen-Größen — roh
        // interpoliert stand hier „8.4/10" (JS-Punkt statt Hauskomma).
        description: `${team.name}: Vorstandsdruck bei ${formatLocalePoints(board.pressure, 1)}/10 — Vertrauen nur ${formatLocalePoints(board.value, 1)}/10.`,
        targetView: "teams",
        targetParams: { team: teamId, panel: "board-objectives" },
        source: "story:board_confidence_high_pressure",
        createdAt,
      }),
    );
  }

  // --- Story Card: Sponsor-Meilenstein -------------------------------
  // Reale Auszahlungs-Logs (`sponsorPayoutLogs`), bislang von keiner
  // anderen Inbox-Quelle konsumiert.
  for (const log of (input.gameState.seasonState.sponsorPayoutLogs ?? []).slice(-12)) {
    if (!teamVisible(log.teamId)) continue;
    const team = input.gameState.teams.find((entry) => entry.teamId === log.teamId);
    items.push(
      createItem({
        itemId: `story_sponsor_milestone:${input.saveId}:${log.id}`,
        saveId: input.saveId,
        seasonId: log.seasonId ?? seasonId,
        teamId: log.teamId,
        category: "news",
        severity: "info",
        title: "Schlagzeile: Sponsor-Meilenstein",
        description: `${team?.shortCode ?? log.teamId}: Sponsor-Auszahlung ${log.cashDelta >= 0 ? "+" : ""}${log.cashDelta} (${SPONSOR_PHASE_WORT[log.phase] ?? log.phase}).`,
        targetView: "prize",
        targetParams: { team: log.teamId, panel: "sponsor-choice" },
        source: "story:sponsor_payout_log",
        createdAt: log.createdAt ?? createdAt,
      }),
    );
  }

  // --- Story Card: Durchbruch-Spieler --------------------------------
  // Andere Kennzahl als die bestehende "Entwicklung zeigt Wirkung"-Karte oben
  // (summiertes Attribut-Delta statt Anzahl verbesserter Diszis) und ein
  // eigener `story:`-Source. Gate auf OVR-Delta wurde entfernt: dieser Sprung
  // ist strukturell 0 gewesen (die Karte feuerte nie), weshalb hier die real
  // vorhandene Attribut-Differenz aus dem Progressions-Snapshot (before/after)
  // genutzt wird — Schwelle 5 Attributpunkte für einen spürbaren Saison-Sprung.
  const BREAKOUT_ATTRIBUTE_DELTA_THRESHOLD = 5;
  for (const event of (input.gameState.playerProgressionEvents ?? []).slice(-12)) {
    if (!teamVisible(event.teamId)) continue;
    const beforeAttrs = event.progressionSnapshotBefore?.attributes;
    const afterAttrs = event.progressionSnapshotAfter?.attributes;
    if (!beforeAttrs || !afterAttrs) continue;
    let attributeDelta = 0;
    for (const [key, afterValue] of Object.entries(afterAttrs)) {
      const beforeValue = beforeAttrs[key as keyof typeof beforeAttrs];
      if (typeof afterValue === "number" && typeof beforeValue === "number") {
        attributeDelta += afterValue - beforeValue;
      }
    }
    if (attributeDelta < BREAKOUT_ATTRIBUTE_DELTA_THRESHOLD) continue;
    items.push(
      createItem({
        itemId: `story_breakout_player_attr:${input.saveId}:${event.eventId}`,
        saveId: input.saveId,
        seasonId: event.seasonId ?? seasonId,
        teamId: event.teamId,
        playerId: event.playerId,
        category: "news",
        severity: "info",
        title: "Schlagzeile: Durchbruch-Spieler",
        description: `${getPlayerName(input.gameState, event.playerId)} legt in einer Saison um +${attributeDelta.toFixed(0)} Attributpunkte zu.`,
        // Siehe oben: das Panel lebt im Training-Tab, nicht im Gebaeude-Tab.
        targetView: "trainingCompact",
        targetParams: { team: event.teamId, player: event.playerId, panel: "season-end-development" },
        source: "story:player_breakout_attribute_delta",
        createdAt: event.timestamp ?? createdAt,
      }),
    );
  }

  return items;
}

export function buildGameInboxItems(input: BuildGameInboxInput) {
  const createdAt = input.now ?? new Date().toISOString();
  const settingsMap = buildTeamControlSettingsMap(input.gameState.teams, input.gameState.seasonState.teamControlSettings);
  const visibleTeamIds = getVisibleTeamIds(input, settingsMap);
  const storedStatusById = getStoredStatusMap(input.gameState);
  const flowItem = buildFlowItem(input, createdAt);
  const items = [
    ...(flowItem ? [flowItem] : []),
    ...buildTeamTasks(input, visibleTeamIds, createdAt),
    ...buildGlobalTasks(input, createdAt),
    ...buildNews(input, visibleTeamIds, createdAt),
  ].map((item) => withStoredStatus(item, storedStatusById));

  const deduped = Array.from(new Map(items.map((item) => [item.itemId, item])).values());
  return deduped.sort((left, right) => {
    const statusDelta = (left.status === "open" ? 0 : 1) - (right.status === "open" ? 0 : 1);
    if (statusDelta !== 0) return statusDelta;
    const severityDelta = severityRank(left.severity) - severityRank(right.severity);
    if (severityDelta !== 0) return severityDelta;
    return Date.parse(right.createdAt) - Date.parse(left.createdAt);
  });
}

export function filterGameInboxItems(items: GameInboxItem[], filter: GameInboxFilter) {
  return items.filter((item) => {
    const matchesTeam = !filter.teamId || filter.teamId === "ALL" || item.teamId === filter.teamId || item.teamId == null;
    const matchesCategory = !filter.category || filter.category === "ALL" || item.category === filter.category;
    const matchesDone = filter.includeDone || item.status !== "done";
    const matchesDismissed = filter.includeDismissed || item.status !== "dismissed";
    return matchesTeam && matchesCategory && matchesDone && matchesDismissed;
  });
}

/**
 * KANN DIESER EINTRAG AUF DIE WEITER-LEISTE?
 *
 * Herausgeloest aus `getPrimaryInboxTask`, weil die Bedingung nicht nur dort gebraucht wird: an
 * ihr haengt, fuer welche Eintraege ein `ctaLabel` PFLICHT ist. Ohne eigenen Namen musste jeder,
 * der das wissen wollte, den Filter abschreiben — und eine abgeschriebene Bedingung ist eine
 * Bedingung, die auseinanderlaeuft.
 *
 * Geprueft wird sie in `tests/weiter-leiste-beschriftung.test.ts`.
 */
/**
 * BEOBACHTUNGEN, DIE DEN WEITER-KNOPF NICHT BELEGEN DUERFEN.
 *
 * GEMELDET VON CHRIS (19.08.): „der Flow haengt bei Training pruefen fest - weiss nicht warum
 * dabei muesste er auf die Einsatzliste verweisen, training ist erledigt".
 *
 * NACHGEMESSEN an seinem Spielstand: `isTeamTrainingComplete` war `true`, der Flow-Schritt
 * `check_training` stand auf `completed`. „Training pruefen" kam gar nicht vom Flow, sondern war
 * der Handlungstext des Postfach-Eintrags `player_health_fatigue_risk` — und der hat die hoechste
 * Quellen-Prioritaet, bei Fatigue >= 80 dazu die Dringlichkeit `critical`.
 *
 * DAS PROBLEM IST NICHT DIE WARNUNG, SONDERN IHR PLATZ. Erhoehte Ermuedung mitten im Spieltag ist
 * eine Tatsache, die sich durch Draufdruecken nicht aendert: der Knopf schickt einen ins Training,
 * dort steht dasselbe, und beim naechsten Blick belegt er den Knopf wieder. Der Weiter-Knopf hoert
 * damit auf, „weiter" zu bedeuten.
 *
 * DIESELBE LEHRE GAB ES HIER SCHON EINMAL: `game-flow-controller.ts` nahm
 * `board_objectives_failed` aus denselben Gruenden aus den Warnungen — „es kann nie wieder
 * erfuellt werden, verschwindet also nie. Der Weiter-Knopf hiess dadurch dauerhaft
 * 'Board-Ziel verfehlt'."
 *
 * WAS BLEIBT: die Eintraege selbst. Sie stehen unveraendert im Postfach, mit Dringlichkeit und
 * Begruendung — nur fuehren sie nicht mehr den Spielfluss. Handlungsfaehige Gesundheits-Eintraege
 * sind ausdruecklich NICHT betroffen: `player_health_injury` bleibt vorn, denn ein verletzter
 * Spieler in der Aufstellung will wirklich ersetzt werden.
 */
const NUR_BEOBACHTUNG_QUELLEN = new Set([
  "player_health_fatigue_risk",
  "player_health_training_load",
  "player_health_lineup_rest",
]);

/** Ist- bzw. Zielwert eines Ziels im Meldungstext: Zahlen mit Komma. */
function zielWert(wert: string | number | boolean | null | undefined): string {
  return typeof wert === "number" ? wert.toLocaleString("de-DE", { maximumFractionDigits: 2 }) : String(wert ?? "—");
}

/**
 * VORSTANDS- UND SPONSORZIELE SIND MELDUNGEN, KEINE PFLICHT (22.12.): ein verfehltes oder gefährdetes Ziel lässt sich nicht
 * wegklicken (der Eintrag folgt dem Spielstand). Führte es den Weiter-Knopf oder galt es als kritisch, sprang „Weiter“ und die
 * Leertaste jedes Mal zur Teamseite und der Spieltag ließ sich nicht mehr spielen.
 */
export function istZielMeldung(item: Pick<GameInboxItem, "source">): boolean {
  return item.source === "team_season_objectives";
}

/** Schwere, mit der eine Meldung in den Weiter-Ablauf eingeht: ein Ziel ist höchstens gelb, nie ein Halt. */
export function schwereFuerWeiter(item: Pick<GameInboxItem, "source" | "severity">): GameInboxItem["severity"] {
  return istZielMeldung(item) && item.severity === "critical" ? "warning" : item.severity;
}

export function isPrimaryInboxCandidate(
  item: GameInboxItem,
  options?: { focusMatchdayLoop?: boolean },
): boolean {
  if (item.status !== "open") {
    return false;
  }
  // Ereignis-Briefe mit Frist halten „Weiter“ nie auf; nur Pflicht-Briefe (kritisch) sind Aufgaben.
  if (item.source === "ereignis" && item.severity !== "critical") {
    return false;
  }
  if (NUR_BEOBACHTUNG_QUELLEN.has(item.source) || istZielMeldung(item)) {
    return false;
  }
  return (
    item.category === "task" ||
    item.category === "warning" ||
    item.category === "sponsor" ||
    item.category === "training" ||
    (item.category === "transfer" && (item.severity === "warning" || item.severity === "critical")) ||
    (item.category === "facility" && (item.severity === "warning" || item.severity === "critical")) ||
    (!options?.focusMatchdayLoop && item.category === "contract") ||
    item.severity === "critical"
  );
}

export function getPrimaryInboxTask(items: GameInboxItem[], options?: { focusMatchdayLoop?: boolean }) {
  const severityRank: Record<GameInboxItem["severity"], number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };
  const sourcePriority: Record<string, number> = {
    player_health_injury: 0,
    player_health_fatigue_risk: 1,
    player_health_lineup_rest: 2,
    player_health_training_load: 3,
    lineup_drafts: 4,
    game_flow_controller: 5,
    team_season_objectives: 6,
    roster_value_contract_cash: 7,
    roster_cash_transfer_window: 8,
    facility_condition_forecast: 9,
    facility_finance_forecast: 10,
  };

  const candidates = items.filter((item) => isPrimaryInboxCandidate(item, options));

  if (candidates.length === 0) {
    return null;
  }

  return [...candidates].sort((left, right) => {
    const severityDiff = severityRank[left.severity] - severityRank[right.severity];
    if (severityDiff !== 0) {
      return severityDiff;
    }
    const sourceDiff = (sourcePriority[left.source] ?? 50) - (sourcePriority[right.source] ?? 50);
    if (sourceDiff !== 0) {
      return sourceDiff;
    }
    return left.title.localeCompare(right.title, "de");
  })[0];
}

export function mapInboxItemToFlowStep(item: GameInboxItem): Pick<GameFlowStep, "label" | "cta" | "status" | "targetView" | "targetPanel" | "teamId" | "blockers" | "warnings"> {
  const isCritical = item.severity === "critical";
  return {
    label: item.title,
    cta: `Weiter: ${item.title}`,
    status: isCritical ? "warning" : "ready",
    targetView: item.targetView as GameFlowStep["targetView"],
    targetPanel: typeof item.targetParams.panel === "string" ? item.targetParams.panel : null,
    teamId: item.teamId ?? null,
    blockers: isCritical ? [item.description] : [],
    warnings: isCritical ? [] : [item.description],
  };
}

export const INBOX_DECISION_CATEGORIES = [
  "task",
  "warning",
  "transfer",
  "finance",
  "contract",
  "training",
  "facility",
  "sponsor",
] as const;

export const INBOX_CHRONICLE_CATEGORIES = ["news", "result"] as const;

/** Reine Information (Postfach 21.11.): zählt nicht als offene Aufgabe, steht in der Info-Bahn. */
const INBOX_INFO_ONLY_SOURCES = new Set(["vorstand_freigabe", "baufreigabe", "moral_gekippt", "player_return", "ki_interesse", "player_leiden", "player_verletzungsschaden", "klassen_wechsel"]);

export function isGameInboxDecisionItem(item: GameInboxItem) {
  if (isGameInboxChronicleOnlySource(item.source) || INBOX_INFO_ONLY_SOURCES.has(item.source)) {
    return false;
  }
  if (item.source.startsWith("player_health_")) {
    return true;
  }
  if ((INBOX_DECISION_CATEGORIES as readonly string[]).includes(item.category)) {
    if (item.category === "transfer" && item.source === "transfer_history") {
      return false;
    }
    // #44: Scouting-Fortschritt ("Certainty 50% — Intel wird schärfer") ist
    // eine reine Beobachtung ohne Entscheidung/Handlung — gehört ins
    // Chronik/News-Bild, nicht in den Aktionen-Aktionsraum.
    if (item.category === "transfer" && item.source === "scout_intel_pipeline") {
      return false;
    }
    return true;
  }
  return false;
}

export function isGameInboxChronicleItem(item: GameInboxItem) {
  if ((INBOX_CHRONICLE_CATEGORIES as readonly string[]).includes(item.category)) {
    return true;
  }
  if (item.source.startsWith("story:")) {
    return true;
  }
  if (item.source === "story:matchday_recap") {
    return true;
  }
  if (item.source === "season_snapshots" || item.source === "transfer_history") {
    return true;
  }
  if (item.source === "facility_events") {
    return true;
  }
  if (item.source === "cash_prize_apply_logs") {
    return true;
  }
  if (item.category === "finance" && item.source === "cash_prize_apply_logs") {
    return true;
  }
  if (item.category === "transfer" && item.source === "transfer_history") {
    return true;
  }
  if (item.category === "transfer" && item.source === "scout_intel_pipeline") {
    return true;
  }
  if (item.category === "facility" && item.source === "facility_events") {
    return true;
  }
  return false;
}

export function filterInboxItemsByMode(items: GameInboxItem[], mode: "decisions" | "chronicle") {
  return items.filter((item) => (mode === "decisions" ? isGameInboxDecisionItem(item) : isGameInboxChronicleItem(item)));
}
