import {
  menschIstDran,
  SAISONSTART_SCHRITT_ID,
  SAISONSTART_SCHRITT_TITEL,
  SAISONSTART_WAHLEN,
  saisonstartStand,
  saisonstartSchrittStand,
  type SaisonstartSchritt,
} from "@/lib/foundation/saisonstart-wahlen";
import { sponsorWartetAufDraft } from "@/lib/resolve/sponsor-nach-draft";
import type { GamePhase, GameState, NewGameFlowStepId, NewGameFlowStepStatus } from "@/lib/data/olyDataTypes";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { getTransferWindowStatus } from "@/lib/market/transfer-window-policy";
import { GAME_LANGUAGE } from "@/lib/ui/game-language";
import {
  activeTeamHasFormCardPool,
  activeTeamTransfersFinalized,
  getFormCardFlowStatus,
  offenePflichtplaetzeNachDraft,
} from "@/lib/foundation/form-card-flow";
import {
  getTeamMatchdayLineupDraft,
  isTeamMatchdayLineupOperationallyReady,
  isTeamMatchdayLineupSubmitted,
} from "@/lib/foundation/matchday-lineup-readiness";
import { getTeamBoardFlowSignals } from "@/lib/board/team-season-objectives-service";
import { FACILITY_CATALOG } from "@/lib/facilities/facility-catalog";
import { facilityLevelDefinitionFuer, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";
import { hasPersistedTeamCaptain } from "@/lib/morale/team-captain-service";
import { findPlayersWithoutTrainingMode, isTeamTrainingComplete } from "@/lib/foundation/team-training-status";
import { isMatchdayResultFullyCommitted } from "@/lib/season/season-discipline-schedule";
import { isLegacySeasonCompletedFlagSet } from "@/lib/season/season-completion-state";
import { playoffLage, type PlayoffLage } from "@/lib/season/playoff-lage";
import { POST_TRANSFER_FACILITIES_STEP_ID, POST_TRANSFER_TRAINING_STEP_ID } from "@/lib/foundation/resolve-game-flow-action-step";
import { kalenderFuer } from "@/lib/season/saison-kalender";

export type GameFlowPhase =
  | "preseason"
  | "season_active"
  | "matchday_prep"
  | "matchday_ready"
  | "matchday_reveal"
  | "matchday_result"
  | "season_review"
  | "season_end"
  | "season_transition";

export type GameFlowStepStatus = "ready" | "blocked" | "optional" | "completed" | "applying" | "warning";

export type GameFlowView =
  | "home"
  | "hq"
  | "season"
  | "seasonV2"
  | "cockpit"
  | "lineup"
  | "matchdayArena"
  | "teams"
  | "training"
  | "trainingCompact"
  | "trainingV2"
  | "prize"
  | "finances"
  | "marketing"
  | "market"
  | "scoutingCenterV2"
  | "admin";

export type GameFlowStep = {
  stepId: string;
  label: string;
  cta: string;
  status: GameFlowStepStatus;
  targetView: GameFlowView;
  targetPanel?: string | null;
  teamId?: string | null;
  blockers: string[];
  warnings: string[];
  optional?: boolean;
  /** Offene Arbeit trotz „Anschau"-Kennung: „Weiter" darf den Schritt nicht als gesehen abhaken. */
  nichtQuittierbar?: boolean;
};

export type GameFlowState = {
  phase: GameFlowPhase;
  activeTeamId: string | null;
  activeSeasonId: string;
  activeMatchday: number | null;
  currentStepId: string;
  nextStepId: string | null;
  completedSteps: string[];
  blockedSteps: string[];
  warnings: string[];
  steps: GameFlowStep[];
  currentStep: GameFlowStep;
  nextStep: GameFlowStep | null;
};

function uniq(values: Array<string | null | undefined>) {
  return Array.from(new Set(values.filter((value): value is string => typeof value === "string" && value.trim().length > 0)));
}

function step(input: Omit<GameFlowStep, "blockers" | "warnings"> & { blockers?: string[]; warnings?: string[] }): GameFlowStep {
  return {
    ...input,
    targetPanel: input.targetPanel ?? null,
    blockers: uniq(input.blockers ?? []),
    warnings: uniq(input.warnings ?? []),
  };
}

function derivePreseasonPhase(gameState: GameState): GameFlowPhase | null {
  const gamePhase = gameState.gamePhase ?? "season_active";
  if (gamePhase === "season_completed" || gamePhase === "season_review") return "season_review";
  if (gamePhase === "season_rewards" || gamePhase === "player_development" || gamePhase === "karriereenden") return "season_end";
  if (
    gamePhase === "season_end_management" ||
    gamePhase === "transfer_sell_phase" ||
    gamePhase === "transfer_buy_phase" ||
    gamePhase === "lineup_setup" ||
    gamePhase === "next_season_ready"
  ) {
    return "preseason";
  }
  return null;
}

function hasCurrentMatchdayResult(gameState: GameState) {
  return (gameState.seasonState.matchdayResults ?? []).some(
    (result) => result.seasonId === gameState.season.id && result.matchdayId === gameState.matchdayState.matchdayId,
  );
}

function getActiveTeamRosterPlayerIds(gameState: GameState, activeTeamId: string | null) {
  if (!activeTeamId) return [];
  return gameState.rosters.filter((entry) => entry.teamId === activeTeamId).map((entry) => entry.playerId);
}

function getActiveTeamLineup(gameState: GameState, activeTeamId: string | null) {
  if (!activeTeamId) return null;
  return getTeamMatchdayLineupDraft(gameState, activeTeamId);
}

function isCurrentMatchdayLineupComplete(gameState: GameState, lineup: ReturnType<typeof getActiveTeamLineup>) {
  if (!lineup) return false;
  return isTeamMatchdayLineupOperationallyReady(gameState, lineup.teamId, lineup);
}


function activeTeamTrainingComplete(gameState: GameState, activeTeamId: string | null) {
  // Einheitliche Quelle der Wahrheit (siehe team-training-status).
  return isTeamTrainingComplete(gameState, activeTeamId);
}

// Minimum spielfähiger Kader (entspricht dem dokumentierten Matchday-Minimum von
// 7 aktiven Spielern). Ab hier gilt der Kauf-Schritt als erledigt, damit der Flow
// weiterläuft und nicht ewig auf "Spieler kaufen" stehen bleibt — Zukäufe darüber
// hinaus bleiben über den Markt jederzeit möglich.
const PRESEASON_BUY_MINIMUM_ROSTER = 7;

function buildPreseasonSteps(gameState: GameState, activeTeamId: string | null): GameFlowStep[] {
  const seasonId = gameState.season.id;
  const gamePhase = gameState.gamePhase ?? "season_active";
  const cashApplied = (gameState.seasonState.cashPrizeApplyLogs ?? []).some((log) => log.seasonId === seasonId);
  const completedTransitionSteps = new Set(gameState.seasonTransition?.completedSteps ?? []);
  const hasSeasonHistory = (gameState.seasonState.seasonSnapshots ?? []).length > 0;
  const hasActiveTeam = activeTeamId != null && gameState.teams.some((team) => team.teamId === activeTeamId);
  const activeRosterCount = getActiveTeamRosterPlayerIds(gameState, activeTeamId).length;
  const storedNewGameFlow = gameState.seasonState.newGameFlow ?? null;
  const seasonIntroStep = storedNewGameFlow?.steps?.find((entry) => entry.stepId === "season_intro");
  const hasStoredNewGameFlow = Boolean(storedNewGameFlow);
  const seasonIntroOpen =
    Boolean(storedNewGameFlow?.active && !storedNewGameFlow.dismissed) &&
    seasonIntroStep?.status !== "completed" &&
    seasonIntroStep?.status !== "skipped" &&
    // Wie im Onboarding: eine schon gespielte Saison hat ihr Briefing hinter sich (Saisonende-Kette).
    !isSeasonUnderway(gameState);
  const isFirstSeason = /season[-_\s]*1\b/i.test(`${gameState.season.id} ${gameState.season.name}`);
  const isSeasonReviewPhase = gamePhase === "season_completed" || gamePhase === "season_review";
  const playerDevelopmentDone = completedTransitionSteps.has("player_development");
  const preseasonManagementReady =
    gamePhase === "next_season_ready" ||
    (hasSeasonHistory && cashApplied && playerDevelopmentDone && gamePhase === "lineup_setup");

  // Sicherheitsnetz: Ist die Saison schon abgeschlossen, das Playoff aber noch offen (Stand von vor diesem Ablauf),
  // führt „Weiter“ zuerst ins Playoff und erst dann in den Saisonrückblick.
  const playoff = isSeasonReviewPhase && !kalenderFuer(gameState) ? playoffLage(gameState, activeTeamId) : null;

  return [
    ...(playoff && playoff.art !== "ergebnis" ? buildPlayoffSteps(playoff, activeTeamId) : []),
    step({
      stepId: "season_intro",
      label: "Saisonbriefing lesen",
      cta: "Weiter: Saisonbriefing",
      status: !isSeasonReviewPhase && (seasonIntroOpen || (!hasStoredNewGameFlow && isFirstSeason && !isSeasonUnderway(gameState))) ? "ready" : "completed",
      targetView: "home",
      targetPanel: "season-briefing",
      teamId: activeTeamId,
    }),
    step({
      stepId: "review_previous_season",
      label: "Saisonrückblick prüfen",
      cta: "Weiter: Saisonrückblick",
      status: gamePhase === "season_completed" || gamePhase === "season_review" || hasSeasonHistory ? "ready" : "completed",
      // Der Rueckblick lebt jetzt im Saisonstand als eigene Abschluss-Ansicht. Vorher
      // zeigte er auf das Cockpit — einen Werkzeugkasten mit "Blocker pruefen" und
      // "salary_explosion", in dem ein Spieler nichts verloren hat.
      targetView: "seasonV2",
      targetPanel: "season-finale",
      teamId: activeTeamId,
      // Kein Warnhinweis ohne Vorsaison-Archiv: nach dem letzten Spieltag der ersten Saison ist das der Normalfall (stand als
      // „season source missing“ auf der Startseite, Rundgang 3, W5).
      warnings: [],
    }),
    step({
      stepId: "apply_rewards",
      // Der Schritt fuehrt zur Saisonabrechnung — Sponsorgeld abzueglich Gehaelter, Apron, Gebaeude,
      // Kreditraten, Vorstandsziele. Preisgeld ist davon KEIN Teil: die Tabelle ist ein
      // Vergleichswert (`CASH_PRIZE_BENCHMARK_ONLY`) und wird nicht ausgezahlt. Der alte Name
      // versprach eine Zahlung, die es nie gab.
      label: "Saisonabrechnung",
      cta: "Weiter: Saisonabrechnung",
      status: !hasSeasonHistory && isFirstSeason ? "completed" : cashApplied ? "completed" : "ready",
      // STABILITAET 07.12. (docs/design/stabilitaet-07-12.md, Befund A1): gebucht wird im Saisonabschluss des Saisonstands
      // („Abrechnung buchen", FoundationSeasonFinalePanel). Die Sponsoren-Seite, auf die der Schritt vorher zeigte, hat
      // keinen Buchungsknopf: Weiter/Leertaste landete dort immer wieder, der Saisonwechsel kam über den Taktgeber nie weiter.
      targetView: "seasonV2",
      targetPanel: "season-finale",
      teamId: activeTeamId,
      warnings: !cashApplied && hasSeasonHistory ? ["prize_money_not_applied"] : [],
    }),
    step({
      stepId: "facilities",
      label: "Gebäude prüfen",
      cta: "Weiter: Gebäude prüfen",
      status: !hasActiveTeam
        ? "blocked"
        : teamHasAffordableFacilityUpgrade(gameState, activeTeamId)
          ? "optional"
          : "completed",
      targetView: "trainingV2",
      targetPanel: "facilities",
      teamId: activeTeamId,
      optional: teamHasAffordableFacilityUpgrade(gameState, activeTeamId),
    }),
    step({
      stepId: "player_development",
      label: "Spieler entwickeln",
      cta: "Weiter: Spielerentwicklung",
      status: !hasSeasonHistory && isFirstSeason ? "completed" : playerDevelopmentDone ? "completed" : "ready",
      targetView: "trainingCompact",
      targetPanel: "season-end-development",
      teamId: activeTeamId,
      warnings: hasSeasonHistory && !playerDevelopmentDone ? ["player_development_pending"] : [],
    }),
    step({
      // Verkaufen ist opportunistisch (eigene transfer_sell_phase + Inbox-Aufgaben
      // bei Cash-Druck) und darf NIE die geführte "Weiter"-Aktion überschreiben —
      // sonst schlägt der Flow direkt nach einem Kauf fälschlich "Spieler verkaufen"
      // vor. Als optional markiert wählt chooseCurrentStep bevorzugt die echten
      // Schritte (kaufen → training → Season vorbereiten). Der Verkauf bleibt als
      // optionaler Schritt verfügbar.
      stepId: "sell_players",
      label: "Spieler verkaufen",
      cta: "Optional: Spieler verkaufen",
      status: !hasActiveTeam ? "blocked" : activeRosterCount === 0 ? "completed" : "optional",
      optional: hasActiveTeam && activeRosterCount > 0,
      targetView: "teams",
      targetPanel: "roster",
      teamId: activeTeamId,
      blockers: !hasActiveTeam
        ? ["no_active_team"]
        : buildTransferStepGate(gameState, "sell_players").blockers,
      warnings: buildTransferStepGate(gameState, "sell_players").warnings,
    }),
    step({
      stepId: "buy_players",
      label: "Spieler kaufen",
      cta: "Weiter: Spieler kaufen",
      // Ab Minimum-Kader gilt der Schritt als erledigt → Leertaste führt weiter,
      // statt für immer auf "Spieler kaufen" zu hängen.
      status: !hasActiveTeam
        ? "blocked"
        : activeRosterCount >= PRESEASON_BUY_MINIMUM_ROSTER
          ? "completed"
          : buildTransferStepGate(gameState, "buy_players").allowed
            ? "ready"
            : "blocked",
      targetView: "market",
      teamId: activeTeamId,
      blockers:
        !hasActiveTeam
          ? ["no_active_team"]
          : activeRosterCount >= PRESEASON_BUY_MINIMUM_ROSTER
            ? []
            : buildTransferStepGate(gameState, "buy_players").blockers,
      warnings: buildTransferStepGate(gameState, "buy_players").warnings,
    }),
    step({
      stepId: "set_training",
      label: "Training setzen",
      cta: "Weiter: Training prüfen",
      status: activeTeamTrainingComplete(gameState, activeTeamId) ? "completed" : "ready",
      targetView: "trainingCompact",
      targetPanel: "training-plan",
      teamId: activeTeamId,
    }),
    step({
      stepId: "prepare_season",
      label: "Saison vorbereiten",
      cta: "Weiter: Saison vorbereiten",
      status: gamePhase === "next_season_ready" || gamePhase === "season_active" ? "completed" : preseasonManagementReady ? "warning" : "ready",
      // Ziel ist die Saisonabschluss-Ansicht, nicht das Cockpit: dort steht der Schritt
      // "Neue Saison starten" mit demselben Handler, aber in Spielersprache.
      targetView: "seasonV2",
      targetPanel: "season-finale",
      teamId: activeTeamId,
      /**
       * NUR NOCH DAS, WAS MAN AUCH ERLEDIGEN KANN.
       *
       * Der Knopf beschriftet sich aus `warnings[0]` (FoundationShellRouterBody:1885).
       * Hier standen vorher auch die Board-Signale — darunter `board_objectives_failed`.
       * Ein verfehltes Saisonziel ist aber eine Tatsache ueber eine ABGESCHLOSSENE Saison:
       * es kann nie wieder erfuellt werden, verschwindet also nie. Der Weiter-Knopf hiess
       * dadurch dauerhaft "Board-Ziel verfehlt", ohne dass es etwas zu tun gab — der
       * Spieler haengt sichtbar fest, obwohl der Schritt bereit ist.
       *
       * Der Board-Zustand bleibt sichtbar, nur eben dort, wo er hingehoert: als
       * Board-Ziele auf der Startseite und als eigener Posteingang-Eintrag
       * (game-inbox-service: "Board-Ziel verfehlt"). Gefaehrdete Ziele (`at_risk`,
       * `high_board_pressure`) sind laufende Saison und ebenfalls kein Grund, den
       * Saisonwechsel zu beschriften.
       */
      warnings: uniq([
        hasSeasonHistory && !cashApplied ? "prize_money_not_applied" : null,
        hasSeasonHistory && !playerDevelopmentDone ? "player_development_pending" : null,
      ]),
    }),
    step({
      stepId: "start_matchday_1",
      label: "Ersten Spieltag starten",
      cta: "Weiter: Taktik vorbereiten",
      status: gamePhase === "season_active" ? "completed" : "ready",
      targetView: "lineup",
      teamId: activeTeamId,
    }),
  ];
}

function getOnboardingTargetRosterCount(gameState: GameState, activeTeamId: string | null) {
  const team = activeTeamId ? gameState.teams.find((entry) => entry.teamId === activeTeamId) : null;
  return Math.max(10, Math.min(12, team?.rosterLimit ?? 12));
}

function teamHasSeasonTransferActivity(gameState: GameState, teamId: string | null, seasonId: string) {
  if (!teamId) {
    return false;
  }
  return gameState.transferHistory.some(
    (transfer) =>
      transfer.seasonId === seasonId && (transfer.toTeamId === teamId || transfer.fromTeamId === teamId),
  );
}

function resolveOnboardingStepStatus(
  flow: NonNullable<GameState["seasonState"]["newGameFlow"]> | null | undefined,
  stepId: NewGameFlowStepId,
  gameState: GameState,
  activeTeamId: string | null,
): GameFlowStepStatus {
  const entry = flow?.steps?.find((step) => step.stepId === stepId);
  if (!flow?.active || flow.dismissed || !entry) {
    return "completed";
  }
  if (entry.status === "completed" || entry.status === "skipped") {
    return "completed";
  }

  const rosterCount = getActiveTeamRosterPlayerIds(gameState, activeTeamId).length;
  const targetRosterCount = getOnboardingTargetRosterCount(gameState, activeTeamId);
  const hasTransfers = teamHasSeasonTransferActivity(gameState, activeTeamId, gameState.season.id);

  if (stepId === "team_confirm") {
    return activeTeamId ? "completed" : "ready";
  }
  if (stepId === "roster_review") {
    // Reine Sichtprüfung — sie darf den Flow nie blockieren. Die Bedingung war
    // `rosterCount > 0`, aber Spieler kommen ausschliesslich ueber die SPAETEREN
    // Schritte (`first_transfers` / `fill_roster`) ins Team. Seit der eigene
    // Kader beim Wizard-Start bewusst leer bleibt (der Setup-Draft ueberspringt
    // Menschen-Teams), war die Bedingung in S1 nie erfuellbar: `buildGameFlow`
    // waehlt den ersten nicht abgeschlossenen Schritt als aktuellen, also blieb
    // der Flow dauerhaft auf "Weiter: Kader prüfen" stehen, statt zum
    // Transfermarkt zu fuehren. Ein leerer Kader heisst schlicht "noch nichts zu
    // pruefen" — der naechste sinnvolle Schritt ist der Markt.
    return "completed";
  }
  if (stepId === "appoint_captain") {
    if (!activeTeamId) {
      return "ready";
    }
    const team = gameState.teams.find((entry) => entry.teamId === activeTeamId);
    if (!team?.humanControlled || isBereichDelegiert(gameState.seasonState.teamControlSettings?.[activeTeamId], "kapitaen")) {
      return "completed";
    }
    return hasPersistedTeamCaptain(gameState, activeTeamId) ? "completed" : "ready";
  }
  // SAISONKALENDER: ab Preseason Woche 3 ist der Transferblock vorbei. Ein Kauf ist nie Pflicht.
  const woche = kalenderFuer(gameState)?.aktuell;
  if (stepId === "first_transfers") {
    return hasTransfers || (woche && (woche.art !== "preseason" || woche.imBlock >= 3)) ? "completed" : "ready";
  }
  if (stepId === "fill_roster") {
    // Mit Kalender ist in Spieltag-Wochen das Kauffenster zu: kein Schritt, den niemand erledigen kann. Den Mindestkader
    // prueft vorher „Fertig“ in Preseason Woche 3 (`kalender-halt.ts`).
    if (woche?.art === "spieltag") return "completed";
    // Ab Minimum-Kader (spielfähig) gilt der Schritt als erledigt — konsistent mit `buy_players`
    // und der Absicht "Leertaste führt weiter". Vorher wurde der volle Optimal-Kader
    // (`targetRosterCount`, z. B. 14) verlangt, sodass "Kader auffüllen" auch bei bereits
    // spielfähigem Kader (z. B. 9/14) für immer als offener nächster Schritt hängen blieb.
    return rosterCount >= Math.min(PRESEASON_BUY_MINIMUM_ROSTER, targetRosterCount) ? "completed" : "ready";
  }
  if (stepId === "training_facilities") {
    return activeTeamTrainingComplete(gameState, activeTeamId) ? "completed" : "ready";
  }
  if (stepId === "choose_sponsor") {
    return activeTeamId && getTeamSponsorContract(gameState, activeTeamId) ? "completed" : "ready";
  }
  if (stepId === "set_lineup") {
    const lineup = getActiveTeamLineup(gameState, activeTeamId);
    return isCurrentMatchdayLineupComplete(gameState, lineup) ? "completed" : "ready";
  }

  return "ready";
}

function buildTransferStepGate(gameState: GameState, action: "buy_players" | "sell_players") {
  const gate = evaluateGamePhaseAction(gameState, action);
  return {
    allowed: gate.allowed,
    blockers: gate.allowed || !gate.reason ? [] : [gate.reason],
    warnings: gate.warnings,
  };
}

function teamHasAffordableFacilityUpgrade(gameState: GameState, teamId: string | null) {
  if (!teamId) {
    return false;
  }
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  if (!team) {
    return false;
  }
  const facilities = getTeamFacilityState(gameState, teamId);
  return FACILITY_CATALOG.some((facility) => {
    const current = facilities.facilities[facility.facilityId]?.level ?? 0;
    const next = facilityLevelDefinitionFuer(facilities, facility.facilityId, current + 1);
    return next != null && team.cash >= next.upgradeCost;
  });
}

/**
 * Laeuft die Saison schon? Sobald ein Spieltag gewertet ist, Punkte in der Tabelle
 * stehen oder der Spielplan ueber Spieltag 1 hinaus ist, ist die Einstiegsphase
 * vorbei — egal was `newGameFlow` behauptet.
 */
function isSeasonUnderway(gameState: GameState) {
  const seasonId = gameState.season.id;
  if ((gameState.season.currentMatchday ?? 1) > 1) return true;
  if ((gameState.seasonState.matchdayResults ?? []).some((result) => result.seasonId === seasonId)) return true;
  if (Object.values(gameState.seasonState.standings ?? {}).some((entry) => (entry.points ?? 0) > 0)) return true;
  return false;
}

/**
 * SAISONSTART-WAHLEN (25.12., `saisonstart-wahlen.ts`): „Verein“ nach dem Sponsor, „Mannschaft“ nach den Transfers. Der Schritt fehlt, wenn es
 * fuer dieses Team keine einzige Wahl gibt; solange eine offen ist, ist er Pflicht („ready“, nicht wegdrueckbar) und fuehrt „Weiter“.
 */
/** Was im Schritt „Verein“ noch offen ist, in Worten („Verein festlegen“ sagte nicht, dass es ums Werbegeld geht). */
function vereinWahlText(gameState: GameState, teamId: string | null): string {
  const offen = SAISONSTART_WAHLEN.verein.filter((art) => saisonstartStand(gameState, teamId, art) === "offen");
  const namen = (offen.length > 0 ? offen : SAISONSTART_WAHLEN.verein).map((art) => (art === "dauerkarten" ? "Dauerkarten" : "Werbegeld"));
  return `${namen.join(" und ")} wählen`;
}

function buildSaisonstartSteps(gameState: GameState, teamId: string | null, schritt: SaisonstartSchritt): GameFlowStep[] {
  const stand = saisonstartSchrittStand(gameState, teamId, schritt);
  if (stand === "entfaellt") return [];
  const titel = SAISONSTART_SCHRITT_TITEL[schritt];
  return [
    step({
      stepId: SAISONSTART_SCHRITT_ID[schritt],
      label: `${titel} festlegen`,
      cta: schritt === "verein" ? `Weiter: ${vereinWahlText(gameState, teamId)}` : `Weiter: ${titel} festlegen`,
      status: stand === "offen" ? "ready" : "completed",
      nichtQuittierbar: stand === "offen",
      targetView: "home",
      targetPanel: `saisonstart-${schritt}`,
      teamId,
    }),
  ];
}

function buildOnboardingFlowSteps(gameState: GameState, activeTeamId: string | null): GameFlowStep[] {
  const flow = gameState.seasonState.newGameFlow;
  if (!flow?.active || flow.dismissed) {
    return [];
  }
  // Der Neues-Spiel-Einstieg gehoert vor den ersten Spieltag. `newGameFlow.active`
  // allein reicht als Bedingung nicht: Der Schreiber im Shell-Scope setzt bei JEDEM
  // Schritt wieder `active: true, dismissed: false`, das Flag geht also nie aus. Ohne
  // diese Klammer bekam der Spieler die komplette Einstiegskette noch in Spieltag 5
  // vorgesetzt — inklusive „Season-Briefing lesen", das nie abgehakt wurde und den
  // Flow damit jeden Spieltag von vorn beginnen liess.
  if (isSeasonUnderway(gameState)) {
    return [];
  }

  const teamId = activeTeamId ?? flow.selectedTeamId ?? null;
  return [
    step({
      stepId: "team_confirm",
      label: "Team bestätigen",
      cta: "Weiter: Team bestätigen",
      status: resolveOnboardingStepStatus(flow, "team_confirm", gameState, teamId),
      targetView: "home",
      teamId,
    }),
    step({
      stepId: "roster_review",
      label: "Kader prüfen",
      cta: "Weiter: Kader prüfen",
      status: resolveOnboardingStepStatus(flow, "roster_review", gameState, teamId),
      targetView: "teams",
      targetPanel: "roster",
      teamId,
    }),
    // ZUERST der Sponsor, DANN einkaufen. Gemeldet von Chris: "nachdem man beim Saisonstart-Fenster
    // auf erledigt klickt, sollte man erstmal bei den Sponsoren landen, weil man dann besser
    // abschaetzen kann, wie hoch das eigene Budget fuer Gehaelter ist."
    //
    // Vorher stand dieser Schritt GANZ AM ENDE — hinter beiden Kaufschritten. Man verpflichtete also
    // Spieler samt Gehalt, bevor man wusste, was der Sponsor einbringt. Die Reihenfolge hier ist
    // nicht kosmetisch: `chooseCurrentStep` nimmt den ERSTEN offenen Schritt, sie bestimmt also,
    // wo der "Weiter"-Knopf landet.
    step({
      stepId: "choose_sponsor",
      label: "Sponsor wählen",
      cta: "Weiter: Sponsor wählen",
      // SPONSOR_NACH_DRAFT (24.12.): solange die Angebote auf den Draft warten, ist der Schritt weder faellig noch eine Warnung.
      status:
        !teamId
          ? "blocked"
          : getTeamSponsorContract(gameState, teamId)
            ? "completed"
            : sponsorWartetAufDraft(gameState)
              ? "optional"
              : resolveOnboardingStepStatus(flow, "choose_sponsor", gameState, teamId),
      // NICHT "teams": der Sponsor-Vertrag wird im Sponsoren-Reiter (`prize`) gewaehlt.
      targetView: "prize",
      targetPanel: "sponsor-choice",
      teamId,
      blockers: teamId ? [] : ["no_active_team"],
      warnings: teamId && !getTeamSponsorContract(gameState, teamId) && !sponsorWartetAufDraft(gameState) ? ["sponsor_choice_required"] : [],
    }),
    ...buildSaisonstartSteps(gameState, teamId, "verein"),
    step({
      stepId: "first_transfers",
      label: "Erste Transfers",
      cta: "Weiter: Transfermarkt",
      status: resolveOnboardingStepStatus(flow, "first_transfers", gameState, teamId),
      targetView: "market",
      teamId,
      ...(() => {
        const gate = buildTransferStepGate(gameState, "buy_players");
        return {
          blockers: gate.allowed ? [] : gate.blockers,
          warnings: gate.warnings,
        };
      })(),
    }),
    step({
      stepId: "fill_roster",
      label: "Kader auffüllen",
      cta: "Weiter: Transfermarkt",
      status: resolveOnboardingStepStatus(flow, "fill_roster", gameState, teamId),
      targetView: "market",
      teamId,
      ...(() => {
        const gate = buildTransferStepGate(gameState, "buy_players");
        return {
          blockers: gate.allowed ? [] : gate.blockers,
          warnings: gate.warnings,
        };
      })(),
    }),
    step({
      // CTA muss dorthin führen, wo die Abschlussbedingung (Trainingsmodus je Spieler,
      // s. `isTeamTrainingComplete`) erfüllt wird. Das ist der Training-Tab
      // `trainingCompact` — NICHT `trainingV2`: diese ID heisst laut
      // `foundation-nav-config` "Gebäude" (Facilities/Upgrades) und landete damit
      // sichtbar auf der falschen Seite. Dieselbe Verwechslung ist in
      // `game-inbox-service` bereits kommentiert.
      stepId: "training_facilities",
      label: "Training setzen",
      cta: "Weiter: Training setzen",
      status: resolveOnboardingStepStatus(flow, "training_facilities", gameState, teamId),
      targetView: "trainingCompact",
      targetPanel: "training-plan",
      teamId,
    }),
    // Kapitän erst NACH dem finalen Kader (Käufe) + Training ernennen. Wer ihn selbst wählt, tut das seit dem 25.12. im Sammelschritt
    // „Mannschaft“ (nach den Transfers); dann entfaellt dieser Einzelschritt, damit niemand zweimal gefragt wird.
    ...(menschIstDran(gameState, teamId, "kapitaen")
      ? []
      : [
          step({
            stepId: "appoint_captain",
            label: "Kapitän ernennen",
            cta: "Weiter: Kapitän wählen",
            status: resolveOnboardingStepStatus(flow, "appoint_captain", gameState, teamId),
            targetView: "teams",
            targetPanel: "captain-picker",
            teamId,
            blockers: teamId ? [] : ["no_active_team"],
          }),
        ]),
  ];
}

function mergeOnboardingFlowSteps(steps: GameFlowStep[], gameState: GameState, activeTeamId: string | null) {
  const onboardingSteps = buildOnboardingFlowSteps(gameState, activeTeamId);
  if (onboardingSteps.length === 0) {
    return steps;
  }
  const onboardingIds = new Set(onboardingSteps.map((entry) => entry.stepId));
  return [...onboardingSteps, ...steps.filter((entry) => !onboardingIds.has(entry.stepId))];
}

/**
 * GEBAEUDE UND TRAINING NACH DEN TRANSFERS (Chris, 07.12.: „im flow nach den transfers wenn sie
 * finalisiert sind fehlt der step zu den gebaeuden zu gehen, und training").
 *
 * Vorher sprang der Ablauf von „Transfers finalisieren" direkt auf „Taktik setzen". Jetzt folgen
 * zwei EMPFOHLENE Schritte (Status `optional`, nie blockierend, nie Pflicht fuer die Aufstellung):
 *
 *   Transfers finalisiert -> Gebaeude pruefen -> Training planen -> Taktik setzen
 *
 * Wann sie erscheinen (Entscheidung 07.12., damit der Spieltag-Ablauf nicht laenger wird):
 * - Gebaeude: nur nach einer Transferphase (Transferfenster offen: Saisonstart bzw. ein kuenftiges
 *   Halbzeitfenster). An gewoehnlichen Spieltagen ohne Transfers bleibt der Ablauf unveraendert.
 * - Training: ebenfalls nur nach einer Transferphase (neue Spieler brauchen einen Plan). Ein
 *   leerer/ungueltiger Plan (Spieler ohne Trainingsmodus) ist schon `check_training`
 *   („ready", vor der Taktik) und braucht deshalb keinen zweiten Schritt.
 * - Delegierte Bereiche (`isBereichDelegiert`, Bereich `gebaeude` bzw. `training`) entfallen ganz:
 *   die KI erledigt sie, der Mensch wird nicht aufgehalten.
 * - Nur fuer ein menschlich gefuehrtes aktives Team; sobald die Aufstellung steht oder ein
 *   Ergebnis vorliegt, sind beide Schritte erledigt.
 *
 * „Erledigt" je Team/Manager: die Quittierung (Klick/Leertaste auf „Weiter") lebt je Flow-Zyklus
 * `Saison:Spieltag:Phase:Team` im Hook `use-foundation-cross-tab-game-flow`, nie global und nie
 * hart ein Team. Ein abwesender Mensch haelt keinen Spieltag auf: beide Schritte sind `optional`,
 * die KI/der Spieltag laeuft ohne sie.
 */
function buildPostTransferSteps(
  gameState: GameState,
  activeTeamId: string | null,
  input: { transfersFinalized: boolean; hasLineup: boolean; hasResults: boolean },
): GameFlowStep[] {
  const team = activeTeamId ? gameState.teams.find((entry) => entry.teamId === activeTeamId) ?? null : null;
  const rosterCount = getActiveTeamRosterPlayerIds(gameState, activeTeamId).length;
  const einstellung = activeTeamId
    ? buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[activeTeamId]
    : undefined;
  const nachTransfer =
    Boolean(team?.humanControlled) &&
    rosterCount > 0 &&
    input.transfersFinalized &&
    !input.hasLineup &&
    !input.hasResults &&
    getTransferWindowStatus(gameState).open;
  const gebaeudeOffen = nachTransfer && !isBereichDelegiert(einstellung, "gebaeude");
  const trainingOffen = nachTransfer && !isBereichDelegiert(einstellung, "training");
  return [
    step({
      stepId: POST_TRANSFER_FACILITIES_STEP_ID,
      label: "Gebäude prüfen",
      cta: "Weiter: Gebäude prüfen",
      status: gebaeudeOffen ? "optional" : "completed",
      targetView: "trainingV2",
      targetPanel: "facilities",
      teamId: activeTeamId,
      optional: gebaeudeOffen,
    }),
    step({
      stepId: POST_TRANSFER_TRAINING_STEP_ID,
      label: "Training planen",
      cta: "Weiter: Training planen",
      status: trainingOffen ? "optional" : "completed",
      targetView: "trainingCompact",
      targetPanel: "training-plan",
      teamId: activeTeamId,
      optional: trainingOffen,
    }),
  ];
}

/**
 * Der erste empfohlene Schritt NACH dem Finalisieren (oder `null`). Die Oberflaeche fragt das im
 * Moment des Finalisierens, wo der Spielstand noch den Zustand davor traegt: Finalisiert wird
 * angenommen, Aufstellung/Ergebnis kommen aus dem echten Stand.
 */
export function ersterSchrittNachTransfers(gameState: GameState, activeTeamId: string | null): GameFlowStep | null {
  const hasResults = hasCurrentMatchdayResult(gameState) || gameState.matchdayState.status === "resolved";
  const hasLineup = isCurrentMatchdayLineupComplete(gameState, getActiveTeamLineup(gameState, activeTeamId));
  return (
    buildPostTransferSteps(gameState, activeTeamId, { transfersFinalized: true, hasLineup, hasResults }).find(
      (entry) => entry.status === "optional",
    ) ?? null
  );
}

function buildMatchdaySteps(gameState: GameState, activeTeamId: string | null): GameFlowStep[] {
  const hasActiveTeam = activeTeamId != null && gameState.teams.some((team) => team.teamId === activeTeamId);
  const activeRosterCount = getActiveTeamRosterPlayerIds(gameState, activeTeamId).length;
  const activeLineup = getActiveTeamLineup(gameState, activeTeamId);
  const hasLineup = isCurrentMatchdayLineupComplete(gameState, activeLineup);
  const lineupConfirmed = isTeamMatchdayLineupSubmitted(activeLineup);
  const formCardFlow = getFormCardFlowStatus(gameState, activeTeamId);
  const hasFormCardSelections = formCardFlow.hasSelections;
  const hasFormCardPool = activeTeamHasFormCardPool(gameState, activeTeamId);
  // "Transfers finalisieren": explicit confirm gate that fires the fixed
  // form-card pool distribution before the active team may field a lineup.
  // Reuses hasFormCardPool as the completion signal (see form-card-flow.ts).
  const transfersFinalized = activeTeamTransfersFinalized(gameState, activeTeamId);
  const offenePflichtplaetze = offenePflichtplaetzeNachDraft(gameState, activeTeamId);
  const hasResults = hasCurrentMatchdayResult(gameState) || gameState.matchdayState.status === "resolved";
  // Fuer den Spieltagswechsel reicht "irgendein Ergebnis existiert" NICHT: die Arena bucht
  // D1 und D2 einzeln (commitThroughSide), ein D1-Teil-Commit legt aber schon eine
  // `matchdayResults`-Zeile an. `hasResults` allein wuerde "Zum naechsten Spieltag" also
  // schon nach D1 freigeben -- und D2 laesst sich nach dem Wechsel nicht mehr nachholen. Jeder
  // Spieler, der in D2 stand, fehlt dann dauerhaft in diesem Spieltag (sichtbar als zu
  // niedriger `appearances`-Wert in Moral/Forderungen). Nur DIESER Schritt braucht die
  // strengere Pruefung; die anderen "es gibt etwas zu sehen"-Schritte (Arena/Reveal/Ergebnis)
  // duerfen nach D1 weiter "fertig" wirken.
  const hasFullMatchdayResult =
    gameState.matchdayState.status === "resolved" ||
    isMatchdayResultFullyCommitted(gameState, gameState.matchdayState.matchdayId);
  // Genau der Fall, den der Spieltagswechsel jetzt zusaetzlich blockiert: D1 ist gebucht
  // (hasResults), D2 fehlt noch (!hasFullMatchdayResult). Der Weg raus MUSS sichtbar bleiben —
  // #224 hing der Spieltag schon einmal fest, weil der Ersatz-Knopf nur im Cockpit lag und dort
  // nicht auffindbar war (siehe tests/arena-finish-matchday-reachable.test.ts). Der
  // "advance_to_next_matchday"-Schritt zeigt deshalb in GENAU diesem Blockfall zurueck auf die
  // Arena statt aufs Cockpit — unabhaengig davon, ob `review_matchday_results`/
  // `open_season_standings` (die ebenfalls auf die Arena zeigen) im jeweiligen Aufrufer schon
  // quittiert und damit aus der Schritt-Auswahl gefallen sind.
  const advanceBlockedByMissingD2 = hasResults && !hasFullMatchdayResult;
  const formCardsRequired = hasLineup && !hasResults;
  const arenaPreparationReady = hasLineup;
  const matchdayArenaReady = arenaPreparationReady && lineupConfirmed;
  const openArenaBlockers = matchdayArenaReady
    ? []
    : !hasLineup
      ? activeLineup?.entries?.length
        ? ["incomplete_lineup"]
        : ["missing_lineup"]
      : !lineupConfirmed
        ? ["lineup_not_submitted"]
        : ["missing_lineup"];
  // EINE Ableitung fuer beides: der Ja/Nein-Status UND die Namen der Fehlenden. Zwei Aufrufe
  // waeren zwei Wahrheiten ueber denselben Kader.
  const trainingGap = findPlayersWithoutTrainingMode(gameState, activeTeamId);
  const trainingComplete = trainingGap.status === "complete";
  // Am letzten Spieltag beendet "advance" die Saison (gamePhase → season_completed),
  // führt also nicht zu einem nächsten Spieltag — Label/CTA müssen das signalisieren.
  const totalMatchdays = gameState.season.matchdayIds?.length ?? 0;
  const currentMatchdayNo = gameState.season.currentMatchday ?? 1;
  const isFinalMatchday = totalMatchdays > 0 && currentMatchdayNo >= totalMatchdays;
  // Weicher Kapitän-Reminder vor der ersten Disziplin für menschliche Teams:
  // die Onboarding-Ernennung ist die eigentliche Pflicht, aber falls der Kapitän
  // mitten in der Saison wegfällt, erinnert die Arena-Stufe hier (blockiert nicht).
  const activeTeam = activeTeamId ? gameState.teams.find((team) => team.teamId === activeTeamId) ?? null : null;
  const humanTeamMissingCaptain =
    activeTeamId != null && Boolean(activeTeam?.humanControlled) && !hasPersistedTeamCaptain(gameState, activeTeamId);
  const storedNewGameFlow = gameState.seasonState.newGameFlow ?? null;
  const seasonIntroStep = storedNewGameFlow?.steps?.find((entry) => entry.stepId === "season_intro");
  const trainingFacilitiesStep = storedNewGameFlow?.steps?.find((entry) => entry.stepId === "training_facilities");
  const seasonIntroHandled = seasonIntroStep?.status === "completed" || seasonIntroStep?.status === "skipped";
  // Das Season-Briefing gehoert an den Saisonstart. Sobald die Saison laeuft, ist es
  // erledigt — auch wenn `newGameFlow` noch aktiv steht und der Schritt nie abgehakt
  // wurde. Genau das liess den Flow bis Spieltag 5 jedes Mal mit „Season-Briefing
  // lesen" beginnen: Das Wegklicken des Briefings landet in der lokalen
  // Dismiss-Ablage, nicht im Schritt-Status, der Schritt blieb also ewig offen.
  const seasonIntroOpen = Boolean(
    storedNewGameFlow?.active &&
      !storedNewGameFlow.dismissed &&
      !seasonIntroHandled &&
      !isSeasonUnderway(gameState),
  );
  const trainingFacilitiesHandled = trainingFacilitiesStep?.status === "completed" || trainingFacilitiesStep?.status === "skipped";
  const hasSponsorContract = activeTeamId ? getTeamSponsorContract(gameState, activeTeamId) != null : true;
  const vereinSchritt = buildSaisonstartSteps(gameState, activeTeamId, "verein");
  // Reihenfolge Sponsor, dann Verein: solange der Vereins-Schritt offen ist, ist auch ein offener Sponsor faellig (sonst ueberholte der spaetere Schritt).
  const sponsorVorVerein =
    vereinSchritt.some((entry) => entry.status === "ready") &&
    !sponsorWartetAufDraft(gameState) &&
    sponsorWahlVorSpieltagEinsOffen(gameState, activeTeamId) &&
    getTeamSponsorOffers(gameState, activeTeamId!).length > 0;
  const boardSignals = getTeamBoardFlowSignals(gameState, activeTeamId);
  const boardFlowWarnings = uniq([...boardSignals.blockers, ...boardSignals.warnings]);

  // Auf-/Abstiegs-Playoff (22.12.): ein Extra-Spieltag nach dem letzten. Erst danach „Saison abschließen“.
  // Mit Saisonkalender ist das Playoff die erste Woche der Postseason: der letzte Spieltag läuft weiter, ohne es abzuwarten.
  const playoff = hasFullMatchdayResult && !kalenderFuer(gameState) ? playoffLage(gameState, activeTeamId) : null;
  const playoffOffen = playoff != null && playoff.art !== "ergebnis";

  return [
    step({
      stepId: "season_intro",
      label: "Saisonbriefing lesen",
      cta: "Weiter: Saisonbriefing",
      status: seasonIntroOpen ? "ready" : "completed",
      targetView: "home",
      targetPanel: "season-briefing",
      teamId: activeTeamId,
      warnings: activeRosterCount === 0 ? ["empty_roster"] : [],
    }),
    step({
      stepId: "scouting_facilities",
      label: "Scouting prüfen",
      cta: "Weiter: Scouting Hub",
      status: !hasActiveTeam ? "blocked" : activeRosterCount === 0 && !trainingFacilitiesHandled ? "ready" : "completed",
      targetView: "scoutingCenterV2",
      teamId: activeTeamId,
      blockers: hasActiveTeam ? [] : ["no_active_team"],
    }),
    step({
      stepId: "buy_players",
      label: "Kader aufbauen",
      cta: "Weiter: Transfermarkt",
      status: !hasActiveTeam
        ? "blocked"
        : activeRosterCount === 0
          ? buildTransferStepGate(gameState, "buy_players").allowed
            ? "ready"
            : "blocked"
          : "completed",
      targetView: "market",
      teamId: activeTeamId,
      blockers: !hasActiveTeam
        ? ["no_active_team"]
        : activeRosterCount === 0
          ? buildTransferStepGate(gameState, "buy_players").blockers
          : [],
      warnings:
        activeRosterCount === 0
          ? ["empty_roster", ...buildTransferStepGate(gameState, "buy_players").warnings]
          : buildTransferStepGate(gameState, "buy_players").warnings.filter((warning) => warning === "transfer_window_closed"),
    }),
    step({
      stepId: "choose_sponsor",
      label: "Sponsor wählen",
      cta: "Weiter: Sponsor wählen",
      // Sponsor ist PFLICHT vor Saisonabschluss (der harte Gate sitzt in der Season-Completion, nicht
      // hier — sonst würde der Schritt jeden Spieltag die Flow-Führung an sich reißen). Hier bleibt er
      // ein optionaler Führungs-Schritt, meldet aber `sponsor_choice_required` als Warnung, damit
      // Playability-Gate/Smoke und UI das fehlende Pflicht-Sponsoring anzeigen. Das menschliche Team muss
      // wählen; KI/passiv signieren automatisch (chooseSponsorOfferForAiTeams).
      //
      // NICHT nach vorn ziehen und NICHT auf "ready" stellen: das ist der SPIELTAGS-Flow, nicht der
      // Saisonstart. Beides zusammen wuerde den Schritt bis zur Unterschrift an jedem Spieltag zum
      // aktuellen machen. Chris' Wunsch "erst Sponsoren, dann einkaufen" gehoert an den Saisonstart
      // und ist dort umgesetzt (buildOnboardingFlowSteps).
      status: !hasActiveTeam ? "blocked" : hasSponsorContract ? "completed" : sponsorVorVerein ? "ready" : "optional",
      targetView: "prize",
      targetPanel: "sponsor-choice",
      teamId: activeTeamId,
      optional: !hasSponsorContract && !sponsorVorVerein,
      blockers: hasActiveTeam ? [] : ["no_active_team"],
      // Vor Spieltag 1 meldet der Schritt ein eigenes, sichtbares Gelb (Taktgeber zeigt ihn dann trotz „optional“); danach ist die
      // Wahl gesperrt. Delegiert (`sponsor: "ki"`) wählt die KI zum ersten Spieltag, dann keine Warnung an den Menschen.
      warnings:
        hasActiveTeam && !hasSponsorContract && !sponsorWartetAufDraft(gameState)
          ? [sponsorWahlVorSpieltagEinsOffen(gameState, activeTeamId) ? "sponsor_choice_open_before_matchday_1" : "sponsor_choice_required"]
          : [],
    }),
    ...vereinSchritt,
    step({
      stepId: "review_last_matchday",
      label: "Letzten Spieltag prüfen",
      cta: "Weiter: Saisonstand prüfen",
      status: "optional",
      targetView: "season",
      teamId: activeTeamId,
    }),
    step({
      stepId: "check_training",
      label: "Training prüfen",
      cta: "Weiter: Training prüfen",
      status: !hasActiveTeam ? "blocked" : activeRosterCount === 0 ? "blocked" : trainingComplete ? "completed" : "ready",
      targetView: "trainingCompact",
      teamId: activeTeamId,
      blockers: !hasActiveTeam ? ["no_active_team"] : activeRosterCount === 0 ? ["empty_roster"] : [],
      // SAGT, AN WEM ES HAENGT (Meldung `j53iox`: „hängt bei Training prüfen fest - weiß nicht
      // warum"). Ein blankes „offen" ist bei einem einzigen Spieler ohne Trainingsmodus nicht
      // aufloesbar — man sieht dreissig gesetzte Zeilen und keinen Hinweis auf die eine fehlende.
      warnings: [
        ...boardFlowWarnings,
        ...(trainingGap.status === "incomplete"
          ? [
              `training_mode_missing:${trainingGap.missingCount}:${trainingGap.missingPlayerNames.join(", ")}${
                trainingGap.missingCount > trainingGap.missingPlayerNames.length ? " …" : ""
              }`,
            ]
          : []),
      ],
    }),
    step({
      stepId: "finalize_transfers",
      label: GAME_LANGUAGE.flow.finalizeTransfersLabel,
      cta: GAME_LANGUAGE.flow.finalizeTransfersCta,
      status: !hasActiveTeam
        ? "blocked"
        : activeRosterCount === 0
          ? "blocked"
          : transfersFinalized
            ? "completed"
            : "ready",
      targetView: "home",
      targetPanel: "finalize-transfers",
      teamId: activeTeamId,
      blockers: !hasActiveTeam
        ? ["no_active_team"]
        : activeRosterCount === 0
          ? ["empty_roster"]
          : [],
      warnings:
        hasActiveTeam && activeRosterCount > 0 && !transfersFinalized
          ? [offenePflichtplaetze > 0 ? `transfers_pflichtplaetze_offen:${offenePflichtplaetze}` : "transfers_finalize_pending"]
          : [],
    }),
    ...buildPostTransferSteps(gameState, activeTeamId, { transfersFinalized, hasLineup, hasResults }),
    ...buildSaisonstartSteps(gameState, activeTeamId, "mannschaft"),
    step({
      stepId: "set_lineup",
      label: GAME_LANGUAGE.flow.setLineupLabel,
      cta: GAME_LANGUAGE.flow.setLineupCta,
      status: !hasActiveTeam
        ? "blocked"
        : activeRosterCount === 0
          ? "blocked"
          : hasLineup
            ? "completed"
            : !transfersFinalized
              ? "blocked"
              : trainingComplete
                ? "ready"
                : "warning",
      targetView: "lineup",
      teamId: activeTeamId,
      blockers: !hasActiveTeam
        ? ["no_active_team"]
        : activeRosterCount === 0
          ? ["empty_roster"]
          : !hasLineup && !transfersFinalized
            ? ["transfers_not_finalized"]
            : [],
      warnings: uniq([
        ...(!trainingComplete && !hasLineup ? ["training_missing"] : []),
        ...boardFlowWarnings,
      ]),
    }),
    step({
      stepId: "assign_formcards",
      label: GAME_LANGUAGE.flow.formCardPoolLabel,
      cta: GAME_LANGUAGE.flow.formCardPoolCta,
      status: !hasActiveTeam
        ? "blocked"
        : !formCardsRequired
          ? "completed"
          : !hasFormCardPool
            ? "blocked"
            : hasFormCardSelections
              ? "completed"
              : lineupConfirmed
                ? "completed"
                : hasLineup
                  ? "optional"
                  : "warning",
      targetView: "lineup",
      teamId: activeTeamId,
      optional: formCardsRequired && hasFormCardPool && !hasFormCardSelections,
      blockers: !hasActiveTeam
        ? ["no_active_team"]
        : formCardsRequired && !hasFormCardPool
          ? ["missing_formcard_pool"]
          : [],
      warnings:
        formCardsRequired && hasFormCardPool && !hasFormCardSelections && hasLineup && !lineupConfirmed
          ? ["formcards_assignment_optional"]
          : [],
    }),
    step({
      stepId: "confirm_lineup",
      label: GAME_LANGUAGE.flow.confirmLineupLabel,
      cta: GAME_LANGUAGE.flow.confirmLineupCta,
      status: !hasActiveTeam ? "blocked" : lineupConfirmed ? "completed" : hasLineup ? "ready" : "blocked",
      targetView: "lineup",
      teamId: activeTeamId,
      blockers: !hasActiveTeam ? ["no_active_team"] : hasLineup ? [] : ["missing_lineup"],
    }),
    step({
      stepId: "open_arena",
      label: "Arena starten",
      cta: "Weiter: Arena starten",
      status: hasResults ? "completed" : matchdayArenaReady ? "ready" : "blocked",
      targetView: "matchdayArena",
      teamId: activeTeamId,
      blockers: openArenaBlockers,
      warnings: humanTeamMissingCaptain && !hasResults ? [...boardFlowWarnings, "captain_recommended"] : boardFlowWarnings,
    }),
    step({
      stepId: "run_reveal",
      label: "Spieltag auswerten lassen",
      cta: "Weiter: Auswertung ansehen",
      status: hasResults ? "completed" : matchdayArenaReady ? "ready" : "blocked",
      targetView: "matchdayArena",
      teamId: activeTeamId,
      blockers: openArenaBlockers,
    }),
    step({
      stepId: "review_matchday_results",
      // Halber Spieltag (D1 gebucht, D2 offen): der nächste Schritt ist nicht das
      // Anschauen eines fertigen Ergebnisses, sondern Disziplin 2 in der Arena —
      // das Ziel des Schritts ist ohnehin die Arena. Der Header-CTA erzählte sonst
      // die Fertig-Geschichte („Spieltagsergebnis anschauen"), während der
      // Spielplan korrekt „läuft" sagte.
      label: advanceBlockedByMissingD2 ? "Disziplin 2 spielen" : "Spieltagsergebnis anschauen",
      cta: advanceBlockedByMissingD2 ? "Weiter: Disziplin 2 spielen" : "Weiter: Ergebnis anschauen",
      status: hasResults ? "ready" : "blocked",
      targetView: "matchdayArena",
      // Die "Spieltagsergebnis"-Sektion ist entfernt — sie wiederholte, was Arena und
      // Saisonstand ohnehin zeigen. Das Ergebnis steht jetzt in der Arena selbst
      // (Spieltags-Wertung unter der Buehne), also fuehrt der Schritt dorthin.
      targetPanel: "foundation-matchday-arena",
      teamId: activeTeamId,
      blockers: hasResults ? [] : ["missing_results"],
      // Solange Disziplin 2 fehlt, ist das kein Anschau-Schritt, sondern offene Arbeit: ein Druck auf
      // „Weiter" darf ihn nicht abhaken (sonst sprang der Kopf auf „Saisonstand prüfen", Spieltest 22.12.).
      nichtQuittierbar: advanceBlockedByMissingD2,
    }),
    step({
      stepId: "open_season_standings",
      label: "Saisonstand prüfen",
      cta: "Weiter: Saisonstand prüfen",
      status: hasResults ? "ready" : "optional",
      targetView: "season",
      teamId: activeTeamId,
    }),
    step({
      stepId: "matchday_facilities",
      label: "Gebäude prüfen (optional)",
      cta: "Optional: Gebäude prüfen",
      status: !hasActiveTeam
        ? "blocked"
        : !hasResults
          ? "blocked"
          : teamHasAffordableFacilityUpgrade(gameState, activeTeamId)
            ? "optional"
            : "completed",
      targetView: "trainingV2",
      targetPanel: "facilities",
      teamId: activeTeamId,
      optional: hasResults && teamHasAffordableFacilityUpgrade(gameState, activeTeamId),
      warnings: teamHasAffordableFacilityUpgrade(gameState, activeTeamId) ? ["facility_upgrade_optional"] : [],
    }),
    ...buildPlayoffSteps(playoff, activeTeamId),
    step({
      stepId: "advance_to_next_matchday",
      label: isFinalMatchday ? "Saison abschließen" : "Zum nächsten Spieltag",
      cta: isFinalMatchday ? "Weiter: Zur Saison-Auswertung" : "Weiter: Nächster Spieltag",
      status: hasFullMatchdayResult && !playoffOffen ? (boardSignals.blockers.length > 0 ? "warning" : "ready") : "blocked",
      targetView: advanceBlockedByMissingD2 ? "matchdayArena" : "cockpit",
      targetPanel: advanceBlockedByMissingD2 ? "foundation-matchday-arena" : null,
      teamId: activeTeamId,
      blockers: playoffOffen ? ["playoff_offen"] : hasFullMatchdayResult ? [] : !hasResults ? ["missing_results"] : ["result_incomplete_missing_d2"],
      warnings: boardFlowWarnings,
    }),
  ];
}

/** Die Schritte des Extra-Spieltags: aufstellen, spielen, Ergebnis (bzw. warten, wenn ein Mitspieler dran ist). */
function buildPlayoffSteps(lage: PlayoffLage | null, teamId: string | null): GameFlowStep[] {
  if (!lage) return [];
  if (lage.art === "aufstellen") {
    const entscheidung = lage.runde === 2;
    return [step({ stepId: "playoff_aufstellung", label: entscheidung ? "Playoff: Entscheidungsspiel aufstellen" : "Playoff aufstellen", cta: entscheidung ? "Weiter: Entscheidung aufstellen" : "Weiter: Playoff aufstellen", status: "ready", targetView: "lineup", teamId })];
  }
  if (lage.art === "spielen") {
    return [step({ stepId: "playoff_spiel", label: "Playoff spielen", cta: "Weiter: Playoff in der Arena", status: "ready", targetView: "matchdayArena", targetPanel: "playoff", teamId })];
  }
  if (lage.art === "wartet") {
    return [step({ stepId: "playoff_wartet", label: "Playoff: auf Mitspieler warten", cta: "Playoff läuft noch", status: "blocked", targetView: "season", teamId, blockers: ["playoff_wartet_auf_mitspieler"] })];
  }
  return [step({ stepId: "playoff_ergebnis", label: "Playoff-Ergebnis", cta: "Weiter: Playoff-Ergebnis", status: "ready", targetView: "matchdayArena", targetPanel: "playoff", teamId })];
}

function chooseCurrentStep(steps: GameFlowStep[]) {
  return (
    steps.find((entry) => entry.status === "ready" || entry.status === "warning" || entry.status === "blocked") ??
    steps.find((entry) => entry.status === "optional") ??
    steps[steps.length - 1]!
  );
}

function derivePhase(gameState: GameState, activeTeamId: string | null): GameFlowPhase {
  const preseasonPhase = derivePreseasonPhase(gameState);
  if (preseasonPhase) return preseasonPhase;
  if (hasCurrentMatchdayResult(gameState) || gameState.matchdayState.status === "resolved") return "matchday_result";
  const activeLineup = getActiveTeamLineup(gameState, activeTeamId);
  if (isTeamMatchdayLineupSubmitted(activeLineup)) {
    return "matchday_ready";
  }
  if (activeLineup && activeLineup.entries.length > 0) return "matchday_prep";
  return "season_active";
}

export function isActiveMatchdayPreparation(gameState: GameState) {
  if (derivePreseasonPhase(gameState)) {
    return false;
  }
  if (hasCurrentMatchdayResult(gameState) || gameState.matchdayState.status === "resolved") {
    return false;
  }
  return (gameState.gamePhase ?? "season_active") === "season_active";
}

const SEASON_BRIEFING_END_GAME_PHASES = new Set<GamePhase>([
  "season_completed",
  "season_review",
  "season_rewards",
  "player_development",
  "karriereenden",
]);

const SEASON_BRIEFING_PRESEASON_GAME_PHASES = new Set<GamePhase>([
  "season_end_management",
  "transfer_sell_phase",
  "transfer_buy_phase",
  "lineup_setup",
  "next_season_ready",
]);

export function shouldAutoOpenSeasonBriefing(
  gameState: GameState,
  seasonIntroStepStatus: NewGameFlowStepStatus | null | undefined,
): boolean {
  if (seasonIntroStepStatus !== "open") {
    return false;
  }

  if (isLegacySeasonCompletedFlagSet(gameState)) {
    return false;
  }

  // Der Einstieg gehoert an den Beginn einer NEUEN Saison. Das Saisonende („Verträge öffnen“) laeuft in Phasen wie
  // `season_end_management`, die unten als Vorsaison zaehlen — die Saison dort ist aber schon gespielt.
  if (isSeasonUnderway(gameState)) {
    return false;
  }

  const gamePhase = gameState.gamePhase ?? "season_active";
  if (SEASON_BRIEFING_END_GAME_PHASES.has(gamePhase)) {
    return false;
  }

  return gamePhase === "season_active" || SEASON_BRIEFING_PRESEASON_GAME_PHASES.has(gamePhase);
}

export function getGameFlowTransferWindowHint(gameState: GameState) {
  return getTransferWindowStatus(gameState);
}

/** Menschliches Team, Sponsorbereich nicht delegiert, in dieser Saison noch kein Spieltag gewertet: die Wahl ist jetzt noch frei. */
export function sponsorWahlVorSpieltagEinsOffen(gameState: GameState, teamId: string | null): boolean {
  if (!teamId || getTeamSponsorContract(gameState, teamId)) return false;
  const gespielt = (gameState.seasonState.matchdayResults ?? []).some(
    (result) => result.seasonId === gameState.season.id && result.status === "preview_applied",
  );
  if (gespielt) return false;
  const einstellung = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  return einstellung?.controlMode === "manual" && !isBereichDelegiert(einstellung, "sponsor");
}

export function buildGameFlowState(input: { gameState: GameState; activeTeamId?: string | null }): GameFlowState {
  const activeTeamId = input.activeTeamId ?? null;
  const phase = derivePhase(input.gameState, activeTeamId);
  const rawSteps =
    phase === "preseason" || phase === "season_review" || phase === "season_end" || phase === "season_transition"
      ? buildPreseasonSteps(input.gameState, activeTeamId)
      : buildMatchdaySteps(input.gameState, activeTeamId);
  const steps =
    phase === "preseason" || phase === "season_review" || phase === "season_end" || phase === "season_transition"
      ? rawSteps
      : mergeOnboardingFlowSteps(rawSteps, input.gameState, activeTeamId);
  const currentStep = chooseCurrentStep(steps);
  const currentStepIndex = Math.max(0, steps.findIndex((entry) => entry.stepId === currentStep.stepId));
  const nextStep =
    steps.slice(currentStepIndex + 1).find((entry) => entry.status === "ready" || entry.status === "warning" || entry.status === "optional") ??
    null;

  return {
    phase,
    activeTeamId,
    activeSeasonId: input.gameState.season.id,
    activeMatchday: input.gameState.season.currentMatchday ?? null,
    currentStepId: currentStep.stepId,
    nextStepId: nextStep?.stepId ?? null,
    completedSteps: steps.filter((entry) => entry.status === "completed").map((entry) => entry.stepId),
    blockedSteps: steps.filter((entry) => entry.status === "blocked").map((entry) => entry.stepId),
    warnings: uniq(steps.flatMap((entry) => entry.warnings)),
    steps,
    currentStep,
    nextStep,
  };
}
