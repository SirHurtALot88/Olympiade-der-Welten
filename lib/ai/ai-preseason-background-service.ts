import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { buildAiLeagueManagementPreviewMitLuft, type AiLeagueManagementPreview } from "@/lib/ai/ai-team-management-preview-service";
import { KI_HAEPPCHEN_MS, kiLuftHolen } from "@/lib/ai/ki-atempause";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import {
  MAX_VERSUCHE,
  merkeFortschritt,
  mitFertigerPhase,
  mitFertigerRunde,
  mitMittelRunde,
  mitNaechstemStand,
  mittelRunde,
  mittelRundeOffen,
  teamsMitVerkaufInDieserRunde,
} from "@/lib/ai/ki-mittelrunde";
import { meldeSaisonstartSchritt } from "@/lib/ai/ki-saisonstart-fortschritt";
import { fuehreNachholRunden } from "@/lib/season/nachhol-runden";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { vertrauenErstAmEnde } from "@/lib/board/vertrauen-abgleich";
import { allesOderNichts, gesammeltSpeichern, istNurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { rechneMittelRundeImNebenlauf } from "@/lib/season/mittelrunde-nebenlauf";
import { sichereKiZahlungsfaehigkeit } from "@/lib/finance/saison-kredit";
import { fuelleKiNotkader } from "@/lib/ai/ai-notkader-service";
import { kaderSicherungAktivFuer } from "@/lib/resolve/kader-sicherung";
import { AI_MARKET_APPLY_CONFIRM_TOKEN } from "@/lib/ai/ai-market-plan-apply-contract";
import { applyAiMarketPlanLocally } from "@/lib/ai/ai-market-plan-apply-service";
import { applyAiManagerPlan, type AiManagerAction, type AiManagerActionType } from "@/lib/ai/ai-manager-apply-service";
import { applyAiInjuryDepthTopup } from "@/lib/ai/ai-injury-depth-topup-service";
import { applyAiMindestkader } from "@/lib/ai/ai-mindestkader-service";
import { buildAiActionBreakdown } from "@/lib/ai/ai-action-breakdown";
import { AI_PRESEASON_RUN_STALE_MS } from "@/lib/ai/ai-preseason-run-timing";
import { AI_PICKS_RUN_CONFIRM_TOKEN } from "@/lib/ai/ai-picks-run-contract";
import { runAiPicksExecutePreview } from "@/lib/ai/ai-picks-run-service";
import { patchCompletedSeasonSnapshotAfterPreseasonBuy } from "@/lib/season/season-snapshot-service";
import { resolveAiLoanDecision } from "@/lib/ai/ai-loan-decision-service";
import { pruefeKiKreditAnfrage } from "@/lib/ai/ki-kredit-anfrage";
import { applyInsolvencyBackstop, buildLoanOffers, originateLoan } from "@/lib/finance/loan-service";
import { runTransferWindowSession } from "@/lib/ai/ai-transfer-window-session-service";
import { fuehreKiKassensturzAus } from "@/lib/ai/ki-kassensturz";
import { istFensterAufOpt, istTransferfensterGemeinsam } from "@/lib/market/transferfenster-gemeinsam";
import type { AiPreseasonAutomationRunRecord, GameState, KiMittelRundenPhase } from "@/lib/data/olyDataTypes";
import {
  allowsAiPreseasonManualTeamOverride,
  getProtectedHumanTeamIds,
  protectManualPlayerTeams,
} from "@/lib/ai/ai-preseason-manual-team-guard";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { LOCAL_TRANSFER_WINDOW_PHASE, getTransferWindowStatus } from "@/lib/market/transfer-window-policy";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { resolveAiBulkTeamWriteScope, type AiBulkTeamWriteScopeInput } from "@/lib/room/ai-bulk-team-write-scope";
import { stempleDraftPicksS1 } from "@/lib/contracts/draft-pick-markierung";
import { ermittleDelegierteTransferTeamIds } from "@/lib/ai/ki-delegierte-transfers";
import { istEinzelschrittDraftAktiv, ligaDraftDieserSaison, ligaDraftLaeuft } from "@/lib/draft/liga-draft-modell";
import { KI_WARTET_GRUND, kiWartetMitKaeufen } from "@/lib/season/preseason-markt";

/**
 * DER KI-PRESEASON-LAUF (Setup-Draft in Saison 1, Kauffenster jeder Folgesaison) — als Dienst.
 *
 * Stand bis zum 02.11. komplett in `app/api/ai/preseason-background/route.ts`. Ausgeloest wurde er
 * fuer die Folgesaison NUR vom Browser (`use-foundation-shell-router-body-scope.tsx`, Effekt auf
 * `getTransferWindowStatus(...).isSeasonStartSetup`). Der Battle-Mode-Saisontest vom 02.11. hat den
 * Saisonwechsel ueber dieselbe Route wie der Knopf „Neue Saison starten" gemacht
 * (`/api/season/preseason-workflow`, `next_season_setup`), die Shell danach aber nicht mehr
 * geoeffnet: Saison 2 stand mit 8-11 Spielern je KI-Kader, null Kaeufen, null Krediten und ohne
 * Lauf-Datensatz da — kein Fehler irgendwo, der Ausloeser war schlicht nie da.
 *
 * Seitdem stoesst der Server den Lauf beim Saisonwechsel selbst an
 * (`starteKiSaisonstartKaufLaufImHintergrund`, aufgerufen aus der Preseason-Workflow-Route). Der
 * Browser-Ausloeser bleibt als zweiter Weg stehen; beide treffen auf dieselbe Sperre
 * (`inFlightRunKeys` + Lauf-Datensatz je Saison), ein Lauf je Saison bleibt ein Lauf.
 */

// Roster-abhängige Manager-Aktionen: Training/Einsatzlisten-Setup braucht Spieler im Kader. Im Setup-Draft
// (Season 1, frische Teams) sind die Kader zu Beginn LEER — laufen diese Aktionen vor dem Draft, werden sie
// alle mit `team_roster_empty` blockiert (das vom Owner beobachtete „120 blockiert"). Daher werden sie
// bewusst NACH dem Draft ausgeführt.
const ROSTER_DEPENDENT_MANAGER_ACTIONS: AiManagerActionType[] = [
  "set_training_focus",
  "set_training_intensity",
  "set_player_training_modes",
  "set_player_training_classes",
];

// Vor-Draft-Aktionen: Budget-Reservierung, Gebäude, Strategie-Marker — hängen NICHT vom Kader ab und dürfen
// (bzw. sollen, damit der Draft das reservierte Budget nutzt) vor dem Draft laufen.
const PRE_DRAFT_MANAGER_ACTIONS: AiManagerActionType[] = [
  "reserve_transfer_budget",
  "reserve_salary_budget",
  "reserve_maintenance_budget",
  "maintain_building",
  "upgrade_building",
  "buy_building",
  "mark_contract_strategy",
  "mark_sell_strategy",
];

// Season-Market-Modus (Kader existieren bereits): eine Runde mit allen Aktionen.
const ALL_PRESEASON_MANAGER_ACTIONS: AiManagerActionType[] = [
  ...PRE_DRAFT_MANAGER_ACTIONS,
  ...ROSTER_DEPENDENT_MANAGER_ACTIONS,
];

// Prozessweit (`globalThis`): der Serverstart (server.ts) und die Next-Routen laden dieses Modul getrennt, sollen aber denselben Lauf sehen.
const laufRegister = ((globalThis as { __olyKiLaeufe?: { schluessel: Set<string>; mittel: Map<string, Promise<unknown>> } }).__olyKiLaeufe ??= {
  schluessel: new Set<string>(),
  mittel: new Map<string, Promise<unknown>>(),
});
const inFlightRunKeys = laufRegister.schluessel;

function claimPreseasonRunKey(runKey: string) {
  if (inFlightRunKeys.has(runKey)) {
    return false;
  }
  inFlightRunKeys.add(runKey);
  return true;
}

function nowIso() {
  return new Date().toISOString();
}

function buildRunKey(saveId: string, seasonId: string, fenster?: "mitte") {
  return fenster ? `${saveId}:${seasonId}@${fenster}` : `${saveId}:${seasonId}`;
}

// `saveVersion` mitgeben — siehe Begruendung in `app/api/sponsor/choose/route.ts`. Dieser Lauf
// schreibt ueber viele Phasen hinweg mehrfach (`writeRunRecord`, Manager-Aktionen, Markt, Kredite,
// Snapshot-Patch); frisch nachlesen statt einen einzelnen `persisted`-Wert durchzureichen, damit
// JEDER Rueckgabepfad (auch die fruehen "skipped"-Zweige nach einem bereits erfolgten
// `protectManualPlayerTeams`-Schreiben) die tatsaechlich aktuelle Version traegt.
function currentSaveVersion(persistence: PersistenceService, saveId: string) {
  return persistence.getSaveById(saveId)?.gameState.saveVersion ?? null;
}

// `protectManualPlayerTeams`/`getProtectedHumanTeamIds` already exclude every human-controlled team
// (Chris's AND Franky's alike) via `seasonState.teamControlSettings`. `callerWritableTeamIds` (read
// from `room.state.teamOwnership` when a room is active — see `resolveAiBulkTeamWriteScope`) is an
// additional, authoritative-source intersection: defense-in-depth for the case where room ownership
// and `teamControlSettings` briefly disagree about who owns a team (S6). In the common case the two
// sets already agree and this intersection changes nothing.
function getAiTeamIds(gameState: GameState, callerWritableTeamIds: Set<string> | null) {
  const control = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const protectedHumanTeamIds = getProtectedHumanTeamIds(gameState);
  return gameState.teams
    .filter(
      (team) =>
        control[team.teamId]?.controlMode === "ai" &&
        !protectedHumanTeamIds.has(team.teamId) &&
        (!callerWritableTeamIds || callerWritableTeamIds.has(team.teamId)),
    )
    .map((team) => team.teamId);
}

function isStaleRunningRun(run: AiPreseasonAutomationRunRecord | null) {
  if (run?.status !== "running") return false;
  const started = Date.parse(run.startedAt);
  if (!Number.isFinite(started)) return true;
  // Schwelle über der realen ~131 s-Laufzeit (siehe AI_PRESEASON_RUN_STALE_MS), damit ein echt laufender
  // 31-Team-Draft nicht fälschlich als stale gilt und der Server keinen Duplikat-Lauf startet.
  return Date.now() - started > AI_PRESEASON_RUN_STALE_MS;
}

function getSetupRosterTarget(gameState: GameState, teamId: string) {
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId);
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  return Math.max(1, identity?.playerMin ?? identity?.playerOpt ?? team?.rosterLimit ?? 12);
}

function shouldRunSetupDraft(gameState: GameState, teamIds: string[]) {
  if (gameState.season.id !== "season-1") return false;
  // Liga-Draft im Einzelschritt (Schalter an, Review #1619 A1): der neue Draft IST der Setup-Draft dieser Saison. Liegt
  // einer vor — laufend oder fertig —, zieht der alte Setup-Draft nicht noch einmal ueber dieselben Kader.
  if (istEinzelschrittDraftAktiv() && ligaDraftDieserSaison(gameState)) return false;
  if (gameState.gamePhase && gameState.gamePhase !== "preseason_management") return false;
  if (gameState.seasonState.newGameFlow?.active === false) return false;
  // GEMELDET: „nein das ist mein save und da wurden die schon wieder bei mir rein gepickt"
  //
  // `preseason_management` bedeutet ZWEI Dinge: frischer Saison-1-Aufbau UND erste Station jedes
  // Saisonendes (`season-transition-chain.ts`). Die Bedingungen darueber treffen am Saisonende von
  // Saison 1 alle zu — also feuerte hier der komplette Setup-Draft ein zweites Mal und kaufte
  // Kader voll, die laengst spielten.
  //
  // Derselbe Fehler steckte im Client (`use-foundation-shell-router-body-scope.tsx`) und ist dort
  // bereits behoben; hier stand er ein zweites Mal. Ein Fix an einer Stelle haette den anderen Weg
  // offen gelassen — genau deshalb ist es dem Spieler ein zweites Mal passiert.
  //
  // Unterscheidungsmerkmal ist nicht die Phase, sondern ob ueberhaupt schon gespielt wurde: ein
  // frischer Aufbau hat kein einziges Spieltagsergebnis, jedes Saisonende hat welche.
  if ((gameState.seasonState.matchdayResults ?? []).some((result) => result.seasonId === gameState.season.id)) {
    return false;
  }

  return teamIds.some((teamId) => {
    const rosterCount = gameState.rosters.filter((entry) => entry.teamId === teamId).length;
    return rosterCount < getSetupRosterTarget(gameState, teamId);
  });
}

function writeRunRecord(saveId: string, record: AiPreseasonAutomationRunRecord) {
  const persistence = createPersistenceService();
  const latest = persistence.getSaveById(saveId);
  if (!latest) return null;
  const nextGameState: GameState = {
    ...latest.gameState,
    seasonState: {
      ...latest.gameState.seasonState,
      aiPreseasonAutomationRuns: {
        ...(latest.gameState.seasonState.aiPreseasonAutomationRuns ?? {}),
        [record.fenster ? `${record.seasonId}@${record.fenster}` : record.seasonId]: record,
      },
    },
  };
  return persistence.saveSingleplayerState(saveId, nextGameState, { status: latest.status });
}

/** Aendert die Marke der Mittelrunde auf dem frisch gelesenen Stand (No-Op ohne Aenderung). */
function aendereMittelRunde(persistence: PersistenceService, saveId: string, aendern: (gameState: GameState) => GameState) {
  const latest = persistence.getSaveById(saveId);
  if (!latest) return;
  const next = aendern(latest.gameState);
  // Nur die Marke: was das Vorstandsvertrauen liest, aendert sich nicht. Ohne das rechnete jede Marke die Ziele aller Klubs neu (rund 0,2 s je Mal).
  if (next !== latest.gameState) vertrauenErstAmEnde(() => persistence.saveSingleplayerState(saveId, next, { status: latest.status }));
}

async function executeAiPreseasonBackgroundWork(input: {
  saveId: string;
  seasonId: string;
  baseRecord: AiPreseasonAutomationRunRecord;
  aiTeamIds: string[];
  /** Menschenteams mit `transfers: "ki"` (Review 22.11. Befund 10): kaufen und verkaufen im Fenster wie KI-Teams. */
  delegierteTeamIds?: string[];
  setupDraftMode: boolean;
  protectedSave: NonNullable<ReturnType<PersistenceService["getSaveById"]>>;
}): Promise<AiPreseasonAutomationRunRecord> {
  const { saveId, seasonId, baseRecord, aiTeamIds, setupDraftMode, protectedSave } = input;
  const fenster = baseRecord.fenster;
  const kaufTeamIds = [...aiTeamIds, ...(input.delegierteTeamIds ?? []).filter((id) => !aiTeamIds.includes(id))];
  const persistence = createPersistenceService();

  // NACHGEHOLTE MITTELRUNDE: Abschnitte, die vor einem Abbruch fertig wurden, laufen nicht noch einmal.
  const marke = fenster === "mitte" ? persistence.getSaveById(saveId) : null;
  const rundenStand = marke ? mittelRunde(marke.gameState) : null;
  const fertig = new Set<KiMittelRundenPhase>(rundenStand?.fertigePhasen ?? []);
  const nachgeholt = (rundenStand?.versuche ?? 0) > 1;
  // Atempause nach jedem Klub (nur Saisonmitte): der Server antwortet weiter, der Stand eines Menschen wird nie ueberschrieben (`ki-atempause.ts`).
  const atempause = (schritt: "verkaufen" | "kaufen" | "nachkaufen") =>
    fenster !== "mitte"
      ? undefined
      : {
          vorDemSpeichern: mitNaechstemStand,
          nachKlub: (stelle: { erledigt: number; gesamt: number; leagueRound: number }) => {
            if (stelle.leagueRound === 1) merkeFortschritt(saveId, { schritt, erledigt: stelle.erledigt, gesamt: stelle.gesamt });
          },
        };
  const merkePhase = (phase: KiMittelRundenPhase, zahlen?: { kaeufe?: number; verkaeufe?: number }) => {
    if (fenster !== "mitte") return;
    aendereMittelRunde(persistence, saveId, (gameState) => mitFertigerPhase(gameState, phase, zahlen));
  };

  try {
    if (fenster === "mitte") merkeFortschritt(saveId, { schritt: "planen", erledigt: 0, gesamt: kaufTeamIds.length });
    const latestBeforeManager = persistence.getSaveById(saveId) ?? protectedSave;

    if (setupDraftMode) {
      // REIHENFOLGE-FIX: Im Setup-Draft (frische Teams, leere Kader) MUSS erst der Draft die Kader füllen,
      // bevor Training/Einsatzlisten-Setup läuft — sonst blockiert jede dieser Aktionen mit
      // `team_roster_empty` (das vom Owner beobachtete „120 blockiert"). Ablauf:
      //   1) Vor-Draft-Manageraktionen (Budget/Gebäude/Strategie, kader-unabhängig)
      //   2) Draft pro Team (füllt die Kader)
      //   3) roster-abhängiges Training/Setup ERST DANACH, gegen den frischen Save mit gefüllten Kadern
      const preDraftManager = applyAiManagerPlan({
        save: latestBeforeManager,
        dryRun: false,
        teamIds: aiTeamIds,
        actionTypes: PRE_DRAFT_MANAGER_ACTIONS,
        persistence,
      });

      let completedTeams = 0;
      let transferBuysApplied = 0;
      let managerActionsApplied = preDraftManager.actions.filter((action) => action.applied).length;
      const warnings = [...preDraftManager.warnings];
      const blockingReasons = [...preDraftManager.blockers];
      // Kategorie-Aufstellung (angewandt/blockiert) über alle Manager-Runden hinweg sammeln,
      // damit das Diagnose-UI angewandt vs. blockiert je Kategorie ohne Neu-Ableitung zeigen kann.
      let managerActions: AiManagerAction[] = [...preDraftManager.actions];

      for (const teamId of aiTeamIds) {
        const picksRun = await runAiPicksExecutePreview(
          {
            source: "sqlite",
            saveId,
            seasonId,
            dryRun: false,
            confirmToken: AI_PICKS_RUN_CONFIRM_TOKEN,
            teamScope: "ai",
            teamIds: [teamId],
            stepsPerTeam: 12,
            runMode: "season1_optimum_execute",
            draftSeed: `${saveId}:${seasonId}:preseason:${teamId}`,
          },
          persistence,
        );
        const teamCompleted = picksRun.teams.some((team) => {
          if (team.teamId !== teamId || team.blockingReasons.length > 0) {
            return false;
          }
          const rosterAfter = team.rosterAfter ?? team.previewSummary.plannedRosterCount ?? 0;
          return team.targetRosterMin == null || rosterAfter >= team.targetRosterMin;
        });
        const appliedPickCount = picksRun.globalExecution.appliedPickCount;
        if (teamCompleted) completedTeams += 1;
        transferBuysApplied += appliedPickCount;
        warnings.push(...picksRun.warnings);
        blockingReasons.push(...picksRun.blockingReasons);
        writeRunRecord(saveId, {
          ...baseRecord,
          status: "running",
          completedAt: null,
          aiTeamsCompleted: completedTeams,
          managerActionsApplied,
          transferBuysApplied,
          transferSellsApplied: 0,
          warnings: Array.from(new Set(warnings)),
          blockingReasons: Array.from(new Set(blockingReasons)),
        });
      }

      // Befund 9: auch der dritte Draft-Weg (Setup-Draft des Preseason-Laufs) stempelt die Saison-1-Picks.
      {
        const nachDraft = persistence.getSaveById(saveId);
        if (nachDraft) {
          const gestempelt = stempleDraftPicksS1(nachDraft.gameState);
          if (gestempelt !== nachDraft.gameState) persistence.saveSingleplayerState(saveId, gestempelt, { status: nachDraft.status });
        }
      }

      // 3) Training/Einsatzlisten-Setup ERST, wenn ALLE AI-Teams einen gefüllten Kader haben (Owner-Wunsch).
      //    Ist der Draft unvollständig (Bug/Kadertiefe), wird das Training NICHT gefeuert — es würde nur mit
      //    `team_roster_empty` blockieren. Stattdessen bleibt es aufgeschoben: der Owner kann nachpicken und
      //    den Preseason-Lauf erneut anstoßen, dann greift Schritt 3 sauber.
      if (completedTeams >= aiTeamIds.length) {
        const latestAfterPicks = persistence.getSaveById(saveId) ?? latestBeforeManager;
        const trainingManager = applyAiManagerPlan({
          save: latestAfterPicks,
          dryRun: false,
          teamIds: aiTeamIds,
          actionTypes: ROSTER_DEPENDENT_MANAGER_ACTIONS,
          persistence,
        });
        managerActionsApplied += trainingManager.actions.filter((action) => action.applied).length;
        managerActions = [...managerActions, ...trainingManager.actions];
        warnings.push(...trainingManager.warnings);
        blockingReasons.push(...trainingManager.blockers);
      } else {
        // Aufgeschoben, damit die 120 „team_roster_empty"-Blocker nicht mehr entstehen; klare Meldung fürs UI.
        warnings.push("setup_draft_training_deferred_until_rosters_complete");
      }

      const finalRecord: AiPreseasonAutomationRunRecord = {
        ...baseRecord,
        status: completedTeams >= aiTeamIds.length ? "completed" : "failed",
        completedAt: nowIso(),
        aiTeamsCompleted: completedTeams,
        managerActionsApplied,
        transferBuysApplied,
        transferSellsApplied: 0,
        warnings: Array.from(new Set(warnings)),
        blockingReasons: Array.from(new Set(blockingReasons)),
        actionBreakdown: buildAiActionBreakdown(managerActions),
      };
      writeRunRecord(saveId, finalRecord);
      return finalRecord;
    }

    // Season-Market-Modus: Kader existieren bereits → alle Manager-Aktionen in einer Runde, dann Markt.
    meldeSaisonstartSchritt(1);
    // Spiele mit Kalender: die KI-Kaufrunden, die sonst am Saisonwechsel liefen, zuerst (dieselbe Reihenfolge wie dort).
    if (fenster !== "mitte") fuehreNachholRunden({ saveId, persistence });
    const managerPlan = (teamIds: string[], ligaPlan?: AiLeagueManagementPreview) =>
      applyAiManagerPlan({
        save: persistence.getSaveById(saveId) ?? latestBeforeManager,
        dryRun: false,
        teamIds,
        actionTypes: ALL_PRESEASON_MANAGER_ACTIONS,
        persistence,
        ligaPlan,
      });
    const managerResult = { actions: [] as AiManagerAction[], warnings: [] as string[], blockers: [] as string[] };
    const uebernimm = (ergebnis: ReturnType<typeof managerPlan>) => {
      managerResult.actions.push(...ergebnis.actions);
      managerResult.warnings.push(...ergebnis.warnings);
      managerResult.blockers.push(...ergebnis.blockers);
    };
    // Aktionen und Marke in EINEM Schreibvorgang: nach einem Abbruch wird nichts doppelt gebaut oder gebucht.
    if (!fertig.has("manager") && fenster !== "mitte") {
      uebernimm(gesammeltSpeichern(saveId, () => managerPlan(aiTeamIds)));
      merkePhase("manager");
    } else if (!fertig.has("manager")) {
      // Saisonmitte, in Haeppchen: erst die Ligaplanung Team fuer Team (nur lesend), dann einige Teams buchen, Luft holen, weiter.
      let letzteAtempause = Date.now();
      const ligaPlan = await buildAiLeagueManagementPreviewMitLuft(latestBeforeManager.gameState, async () => {
        if (Date.now() - letzteAtempause < KI_HAEPPCHEN_MS) return;
        await kiLuftHolen();
        letzteAtempause = Date.now();
      });
      const erledigt = new Set(rundenStand?.managerTeams ?? []);
      const offen = aiTeamIds.filter((teamId) => !erledigt.has(teamId));
      for (let i = 0; i < offen.length; ) {
        await kiLuftHolen();
        gesammeltSpeichern(saveId, () => {
          const beginn = Date.now();
          do {
            const teamId = offen[i++]!;
            uebernimm(managerPlan([teamId], { ...ligaPlan, teams: ligaPlan.teams.filter((team) => team.teamId === teamId) }));
            erledigt.add(teamId);
          } while (i < offen.length && Date.now() - beginn < KI_HAEPPCHEN_MS);
          aendereMittelRunde(persistence, saveId, (gameState) => {
            const marke = mittelRunde(gameState);
            return marke ? mitMittelRunde(gameState, { ...marke, managerTeams: [...erledigt] }) : gameState;
          });
        });
      }
      merkePhase("manager");
    }

    /**
     * KREDITE — der Schritt, den es nie gab.
     *
     * GEMELDET: „Kredite sollen verfügbar sein und ich will sehen ob die genutzt werden. Gerade
     * auch bei teams wie D-P die mit negativem Cash rein gehen. … Wenn kein team sich dafür
     * interessiert wäre das auch falsch."
     *
     * BEFUND, am Klon von Chris' Spielstand gemessen: `resolveAiLoanDecision` qualifiziert Teams
     * (zwei im Kauffenster), aber im Spielstand stand `seasonState.loans` auf LEER — kein einziger
     * KI-Kredit, ueber die ganze Historie.
     *
     * URSACHE, mit Zeile: der einzige KI-Kredit-Aufruf liegt in
     * `ai-transfer-window-session-service.ts:704` und haengt an
     * `isPreseasonBuyPhase && allowBuys`. Der einzige Aufrufer dieser Sitzung im Spiel ist
     * `season-transition-service.ts` — und der ruft sie mit `phase: "season_end"` und
     * `allowBuys: false` auf. `phase: "preseason"` benutzen nur noch Skripte. Der Kredit-Hook war
     * damit im laufenden Spiel unerreichbar; das Kauffenster hier laeuft ueber
     * `applyAiMarketPlanLocally` und den Fuell-Dienst, die beide nichts von Krediten wissen.
     *
     * ZWEI DURCHGAENGE, und der zweite ist der wichtigere. Vor dem Markt liest sich fast jedes Team
     * als `cash_sufficient` — das Geld ist ja noch da. Erst NACH dem Markt steht fest, wer sich
     * leergekauft hat und trotzdem unter seinem Kader-Ziel steht. Am Klon gemessen, jeweils ab
     * demselben Zustand nach dem Saisonwechsel:
     *
     *   ohne Kredite       : 0 Kredite, Kader 343, 3 Teams unter Optimum
     *   nur Pass 1         : 2 Kredite, Kader 342, 3 Teams unter Optimum
     *   Pass 1 + Pass 2    : 8 Kredite, Kader 346, 2 Teams unter Optimum (A-A 9 -> 11, B-B am Ziel)
     *
     * Nach dem Fuell-Lauf wird NICHT mehr geliehen: dann kaeme das Geld zu spaet und waere nur
     * Zinslast ohne Gegenwert.
     */
    /**
     * GEMEINSAMES TRANSFERFENSTER (Chris 18.11., „ok dann mach das so!") — die VERKAUFSRUNDE ZUERST.
     *
     * Bisher verkaufte die KI in der Saisonende-Kette (`runSeasonEndAiSellsIfDue`) und kaufte hier. Jetzt
     * liegt beides im selben Fenster der neuen Saison, in dieser Reihenfolge: Ueberzaehlige und Abbau
     * verkaufen (dieselbe organische Verkaufslogik wie bisher am Saisonende, samt Vorab-Abloesung der
     * Kredite als Anti-Churn), dann mit den Erloesen kaufen, dann eine Nachrunde fuer offene Plaetze, am Ende
     * der Kassensturz. Die Erloese sind sofort frei fuer die Kaeufe desselben Fensters.
     *
     * Schalter aus (`OLY_TRANSFERFENSTER_GEMEINSAM=0`): keine Verkaufsrunde hier, wie bisher.
     */
    const gemeinsamesFenster = istTransferfensterGemeinsam();
    let fensterVerkaeufe = 0;
    const fensterNotizen: string[] = [];
    if (gemeinsamesFenster && !fertig.has("verkauf")) {
      meldeSaisonstartSchritt(2);
      // Nachgeholt nach Abbruch: wer in dieser Runde schon verkauft hat, verkauft nicht noch einmal.
      const stand = nachgeholt ? persistence.getSaveById(saveId) : null;
      const schonVerkauft = stand ? teamsMitVerkaufInDieserRunde(stand.gameState) : new Set<string>();
      const verkaufsTeamIds = kaufTeamIds.filter((teamId) => !schonVerkauft.has(teamId));
      try {
        const verkaufsrunde = verkaufsTeamIds.length === 0 ? { appliedSells: 0, warnings: [] } : await runTransferWindowSession({
          saveId,
          seasonId,
          persistence,
          phase: "fenster_verkauf",
          dryRun: false,
          confirmToken: AI_MARKET_APPLY_CONFIRM_TOKEN,
          transferPhase: LOCAL_TRANSFER_WINDOW_PHASE,
          teamScope: "all",
          targetTeamIds: verkaufsTeamIds,
          atempause: atempause("verkaufen"),
          allowBuys: false,
          skipIfExistingMarketTransfers: false,
          progressLog: false,
        });
        fensterVerkaeufe = verkaufsrunde.appliedSells;
        fensterNotizen.push(`fenster_verkaufsrunde:${verkaufsrunde.appliedSells}`, ...verkaufsrunde.warnings.slice(0, 8));
      } catch (error) {
        // Eine gescheiterte Verkaufsrunde darf das Kaufen nicht sperren: die Teams kaufen dann aus der Kasse.
        fensterNotizen.push(`fenster_verkaufsrunde_fehlgeschlagen:${error instanceof Error ? error.message : "unbekannt"}`);
      }
      merkePhase("verkauf", { verkaeufe: fensterVerkaeufe });
    }

    const kreditNotizen: string[] = [];
    const kreditPass = async () => {
      let letzteAtempause = Date.now();
      for (const teamId of aiTeamIds) {
        if (fenster === "mitte" && Date.now() - letzteAtempause >= KI_HAEPPCHEN_MS) {
          await kiLuftHolen();
          letzteAtempause = Date.now();
        }
        const aktuell = persistence.getSaveById(saveId);
        if (!aktuell) break;
        const entscheidung = resolveAiLoanDecision(aktuell.gameState, teamId);
        if (!entscheidung.shouldBorrow) continue;
        // `buildLoanOffers` ist aufsteigend nach Zinssatz sortiert und enthaelt immer die Bank —
        // es gibt also mindestens ein Angebot, und das erste ist das guenstigste.
        const angebote = buildLoanOffers(
          aktuell.gameState,
          teamId,
          entscheidung.loanAmount,
          entscheidung.termSeasons,
        );
        const bestes = angebote[0] ?? null;
        // KI-KREDITANFRAGE (18.12., lib/ai/ki-kredit-anfrage.ts): ein billigerer menschlicher Geber mit Geld bekommt erst eine Anfrage ins Postfach.
        const anfrage = pruefeKiKreditAnfrage(aktuell.gameState, teamId, entscheidung, angebote);
        if (anfrage.wartet) {
          if (anfrage.gestellt) {
            persistence.saveSingleplayerState(saveId, anfrage.gameState);
            kreditNotizen.push(`ai_loan_anfrage:${teamId}:${entscheidung.loanAmount}:${entscheidung.termSeasons}s`);
          }
          continue;
        }
        const ergebnis = originateLoan(
          aktuell.gameState,
          {
            borrowerTeamId: teamId,
            principal: entscheidung.loanAmount,
            termSeasons: entscheidung.termSeasons,
            lenderType: bestes?.lenderType ?? "bank",
            lenderTeamId: bestes?.lenderTeamId ?? undefined,
          },
          { execute: true },
        );
        if (!ergebnis.ok) {
          kreditNotizen.push(`ai_loan_abgelehnt:${teamId}:${ergebnis.reason ?? "unbekannt"}`);
          continue;
        }
        persistence.saveSingleplayerState(saveId, ergebnis.gameState);
        kreditNotizen.push(
          `ai_loan_borrow:${teamId}:${entscheidung.loanAmount}:${entscheidung.termSeasons}s:${entscheidung.reason}`,
        );
      }
    };
    /**
     * FENSTER AUF OPT (Chris 18.11.: „Die KI soll danach ja einfach auf Optimum füllen! Die Kader können nicht einfach mit 8–9
     * Leuten fertig sein"). Kaufrunde und Nachrunde laufen ueber DENSELBEN Planer wie der Saison-1-Draft: den organischen Planer
     * mit Kaderplan (Platzpreis-Reservierung bis Opt fuer Ablose UND Gehalt, GM-Senkung hoechstens 2, protokolliert), in der
     * Kauffenster-Sitzung (`runTransferWindowSession`, Phase `preseason`: Kreditprobe gegen den Kaufplan vor und nach den Zyklen,
     * Ligarunden, Opt-Luecken-Runde). Kein Marktplan mit Kurzliste mehr, kein Notkauf, kein Auffuellen mit Billigst-Spielern.
     * `docs/design/fenster-auf-opt-18-11.md`. Schalter `OLY_FENSTER_AUF_OPT=0`: der Marktplan-Weg darunter (Stand #1634).
     */
    meldeSaisonstartSchritt(3);
    let marktKaeufe = 0;
    let marktVerkaeufe = 0;
    let marktWarnungen: string[] = [];
    let marktBlocker: string[] = [];
    let marktBlockiert = false;
    let completedTeams = 0;
    let nachrundeKaeufe = 0;
    if (gemeinsamesFenster && istFensterAufOpt()) {
      let kaufSchritt: "kaufen" | "nachkaufen" = "kaufen";
      const fensterKauf = () =>
        runTransferWindowSession({
          saveId,
          seasonId,
          persistence,
          phase: "preseason",
          dryRun: false,
          confirmToken: AI_MARKET_APPLY_CONFIRM_TOKEN,
          transferPhase: LOCAL_TRANSFER_WINDOW_PHASE,
          teamScope: "all",
          targetTeamIds: kaufTeamIds,
          atempause: atempause(kaufSchritt),
          allowBuys: true,
          skipIfExistingMarketTransfers: false,
          progressLog: false,
        });
      if (!fertig.has("kauf")) {
        const kaufrunde = await fensterKauf();
        marktKaeufe = kaufrunde.appliedBuys;
        marktWarnungen = kaufrunde.warnings.filter((w) => !w.startsWith("organic_squad_builder_"));
        marktBlocker = kaufrunde.blockingReasons;
        fensterNotizen.push(`fenster_kaufrunde_planer:${kaufrunde.appliedBuys}`);
        merkePhase("kauf", { kaeufe: marktKaeufe });
      }
      // NACHRUNDE: dieselbe Sitzung noch einmal fuer Teams, die noch unter ihrem Opt stehen (andere Teams haben inzwischen gekauft,
      // der zweite Kredit-Durchgang ist gelaufen). Teams am Ziel fasst die Sitzung nicht an.
      if (!fertig.has("nachrunde")) {
        kaufSchritt = "nachkaufen";
        const nachrunde = await fensterKauf();
        nachrundeKaeufe = nachrunde.appliedBuys;
        marktWarnungen.push(...nachrunde.warnings.filter((w) => !w.startsWith("organic_squad_builder_")));
        marktBlocker = [...marktBlocker, ...nachrunde.blockingReasons];
        fensterNotizen.push(`fenster_nachrunde:${nachrundeKaeufe}`);
        merkePhase("nachrunde", { kaeufe: nachrundeKaeufe });
      }
      const nachKauf = persistence.getSaveById(saveId);
      completedTeams = nachKauf
        ? kaufTeamIds.filter((teamId) => nachKauf.gameState.rosters.some((r) => r.teamId === teamId)).length
        : 0;
    } else if (!fertig.has("kauf")) {
      await kreditPass();

      const market = await applyAiMarketPlanLocally({
        source: "sqlite",
        saveId,
        seasonId,
        teamScope: "ai",
        dryRun: false,
        includeWarningTeams: false,
        confirmToken: AI_MARKET_APPLY_CONFIRM_TOKEN,
        transferPhase: LOCAL_TRANSFER_WINDOW_PHASE,
        options: {
          includeWarningTeams: false,
          stopOnTeamFailure: false,
          // Der Marktlauf KAUFT nur. Verkauft wird im gemeinsamen Fenster in der eigenen Verkaufsrunde
          // davor (organische Verkaufslogik, `fenster_verkauf`), im alten Ablauf am Saisonende. Ein
          // zweiter Verkaufsweg hier wuerde dieselben Teams doppelt schrumpfen.
          applySellSteps: false,
        },
      });
      const completedTeamsMarkt = market.results.filter(
        (team) => team.result !== "blocked" && team.result !== "failed_buy" && team.result !== "failed_sell",
      ).length;
      // Zweiter Kredit-Durchgang: jetzt ist die Kasse leer und die Luecke sichtbar (Begruendung und
      // Messung oben beim ersten Pass). Er laeuft vor dem Fuell-Lauf, damit das Geld noch wirkt.
      await kreditPass();

      /**
       * NACHRUNDE FUER OFFENE PLAETZE (gemeinsames Fenster): derselbe Planer noch einmal, nachdem andere Teams
       * verkauft und gekauft haben und der zweite Kredit-Durchgang gelaufen ist. Kein Notkauf, kein Auffuellen
       * auf ein Minimum: der Planer kauft nur, was er selbst fuer sinnvoll haelt (Chris: „niemals" Notkauf).
       */
      if (gemeinsamesFenster) {
        const nachrunde = await applyAiMarketPlanLocally({
          source: "sqlite",
          saveId,
          seasonId,
          teamScope: "ai",
          dryRun: false,
          includeWarningTeams: false,
          confirmToken: AI_MARKET_APPLY_CONFIRM_TOKEN,
          transferPhase: LOCAL_TRANSFER_WINDOW_PHASE,
          options: {
            includeWarningTeams: false,
            stopOnTeamFailure: false,
            applySellSteps: false,
          },
        });
        nachrundeKaeufe = nachrunde.summary.appliedBuys;
        fensterNotizen.push(`fenster_nachrunde:${nachrundeKaeufe}`);
      }
      marktKaeufe = market.summary.appliedBuys;
      marktVerkaeufe = market.summary.appliedSells;
      marktWarnungen = market.warnings;
      marktBlocker = market.blockingReasons;
      marktBlockiert = market.status === "blocked";
      completedTeams = completedTeamsMarkt;
      merkePhase("kauf", { kaeufe: marktKaeufe + nachrundeKaeufe, verkaeufe: marktVerkaeufe });
    }
    /*
     * FUELL-LAUF ABGESCHALTET — der organische Planer pickt.
     *
     * CHRIS: „schau mal die neuen spieler bei N-N sind alles so filler" und, als ich ihn nur
     * begrenzen wollte: „Du sollst auf den Organic Lauf umschalten und der soll picken" /
     * „keine filler mehr! VERBOT".
     *
     * BEFUND: `scoreRosterFillCandidate` hat KEINEN Qualitaetsterm. `valueScore` belohnt ein
     * gutes Marktwert-Gehalt-Verhaeltnis, `pricePenalty` bestraft teure Spieler — ein 9-Mio-
     * Fueller schlaegt damit einen 40-Mio-Star. In Chris' Liga, Saison 2:
     *
     *     ai_preseason_market_buy (organisch)  33 Kaeufe, 1013.8 Mio,  0 unter 12 Mio
     *     ai_roster_fill (Fuell-Lauf)          74 Kaeufe,  826.9 Mio, 52 unter 12 Mio
     *
     * N-N stand danach mit drei ordentlichen Spielern aus dem Erst-Draft und sechs Zugaengen
     * dieses Laufs da, fuenf davon unter 10 Mio — bei 98.4 Mio Cash auf dem Konto.
     *
     * Der Lauf kam in #446 herein, weil der Marktplan damals zu wenig kaufte (gemessen: nur
     * Marktplan 314 Spieler, mit Fuell-Lauf 350). Diese Begruendung ist weg. Nach den
     * Engine-Reparaturen (Blatt-Opt als Untergrenze, Kredit gegen Kaufplan, Qualitaets-Pyramide)
     * schafft der organische Planer den Kader ALLEIN. Am selben Ausgangszustand gemessen:
     *
     *     mit Fuell-Lauf   Kader 343, unter Min 1, unter Opt 5, 109 Kaeufe, stark/mittel/schwach 49/44/16
     *     ohne Fuell-Lauf  Kader 342, unter Min 1, unter Opt 5, 108 Kaeufe, stark/mittel/schwach 49/44/15
     *
     * Der Unterschied ist EIN Spieler — ein schwacher fuer 8.4 Mio. Dafuer schleppte der Lauf in
     * der Praxis dutzende Fueller ein, sobald der Markt mehr Luecken liess.
     *
     * Der Dienst selbst bleibt bestehen: Saison 1 baut damit die Kader auf, und
     * `app/api/ai/roster-fill` bleibt als ausdruecklicher Handgriff erhalten. Nur aus der
     * automatischen Preseason-Kette ist er raus.
     */
    // ABSCHLUSS IN EINEM SCHREIBVORGANG: Topups, Kredite, Kassensturz, Lauf-Datensatz und die Marke „fertig“ stehen gemeinsam oder gar nicht.
    if (fenster === "mitte") {
      merkeFortschritt(saveId, { schritt: "abschluss", erledigt: kaufTeamIds.length, gesamt: kaufTeamIds.length });
      await kiLuftHolen();
    }
    meldeSaisonstartSchritt(4);
    return gesammeltSpeichern(saveId, () => {
      // Owner request: after a season with too many injuries, an AI team should buy one or two
      // cheap depth players. Runs AFTER the regular market pipeline above (so it only tops up
      // whatever that pipeline already did) and is scoped to the same AI-only `kaufTeamIds` — see
      // lib/ai/ai-injury-depth-topup-service.ts for the injury signal / cheap-price / afford gating.
      const injuryDepthTopup = applyAiInjuryDepthTopup({ saveId, seasonId, aiTeamIds: kaufTeamIds });
      // KI-MINDESTKADER (18.12., Stempel kiMindestkader): Ersatz bis Spitzenbedarf + 2, im Budget, nach dem Verletzungs-Topup,
      // damit dessen Zukaeufe schon mitzaehlen. Siehe lib/ai/ai-mindestkader-service.ts.
      const mindestkader = applyAiMindestkader({ saveId, seasonId, aiTeamIds: kaufTeamIds });

      // SAISON_KREDIT (22.12., Stempel `saisonKredit`): ERST NACH dem Kauffenster, wenn alle Vertraege stehen, leiht jedes KI-Team, dessen Vorschau bis
      // Saisonende ins Minus zeigt, EINMAL den ganzen Betrag (ohne Stempel ein Nichtstun). Die Kaeufe davor sind nur ohne diesen Kredit tragbar.
      const nachFenster = persistence.getSaveById(saveId);
      if (nachFenster) {
        const sicherung = sichereKiZahlungsfaehigkeit(nachFenster.gameState);
        if (sicherung.kredite.length > 0) {
          persistence.saveSingleplayerState(saveId, sicherung.gameState);
          for (const k of sicherung.kredite) kreditNotizen.push(`ai_saison_kredit:${k.teamId}:${k.betrag}:${k.laufzeit}s`);
        }
      }

      /**
       * KEIN MINUS MEHR, WENN DAS FENSTER ZU IST.
       *
       * CHRIS' REGEL: „d-p darf negativ in die neue Saison gehen das ist ok! Nur nach dem kaufen und
       * kredite aufnehmen darf es nicht mehr negativ sein."
       *
       * Der regulaere Kredit-Pass oben kann ein Minus stehen lassen: er prueft Kapazitaet und
       * Tragfaehigkeit, und beides darf nein sagen. Danach hat das Team keinen Weg mehr — verkauft
       * wird erst am naechsten Saisonende. Der Notkredit ist genau dafuer da (`emergency: true`
       * umgeht Kapazitaet, Distress-Gate und die S1-Sperre, weil er unfreiwillig ist) und deckt exakt
       * den Fehlbetrag; Cash steht danach auf 0, die Restschuld laeuft im normalen Kreditsystem.
       *
       * HIER ist der Zeitpunkt richtig, am SAISONENDE war er falsch: dort hat das Team noch nichts
       * tun koennen (Chris: „nicht am ende einer season!"). Am Saisonende wird ein Minus deshalb nur
       * noch festgestellt, siehe `collectNegativeCashTeams`.
       *
       * Er steht bewusst am ENDE der Kette: erst wenn Markt, Fuellung und Verletzungs-Topup fertig
       * sind, steht der Kontostand fest, mit dem das Team in die Saison geht.
       */
      const vorAusgleich = gemeinsamesFenster ? null : persistence.getSaveById(saveId);
      let notkredite: Array<{ teamId: string; principal: number }> = [];
      if (gemeinsamesFenster) {
        // KASSENSTURZ (gemeinsames Fenster): Ruecklage → Kredit → Notkredit → Notverkauf als letztes Mittel.
        const kassensturz = fuehreKiKassensturzAus({ saveId, seasonId, aiTeamIds, persistence });
        notkredite = kassensturz.notkredite.map((k) => ({ teamId: k.teamId, principal: k.betrag }));
        kreditNotizen.push(
          `kassensturz:minus=${kassensturz.imMinus.length}:kredite=${kassensturz.kredite.length}:notkredite=${kassensturz.notkredite.length}:notverkaeufe=${kassensturz.notverkaeufe.length}:offen=${kassensturz.nochImMinus.length}`,
          ...kassensturz.kredite.map((k) => `ai_loan_borrow:${k.teamId}:${k.betrag}:kassensturz`),
          ...notkredite.map((kredit) => `ai_notkredit:${kredit.teamId}:${kredit.principal}`),
          ...kassensturz.notverkaeufe.map((v) => `ai_notverkauf:${v.teamId}:${v.playerId}:${v.erloes}`),
          ...kassensturz.warnings,
        );
      }
      if (vorAusgleich) {
        const ausgleich = applyInsolvencyBackstop({ gameState: vorAusgleich.gameState, saveId });
        if (ausgleich.emergencyLoans.length > 0) {
          persistence.saveSingleplayerState(saveId, ausgleich.gameState);
          notkredite = ausgleich.emergencyLoans;
        }
        kreditNotizen.push(
          ...ausgleich.warnings,
          ...notkredite.map((kredit) => `ai_notkredit:${kredit.teamId}:${kredit.principal}`),
        );
      }

      // KADER_SICHERUNG (22.12., Stempel `kaderSicherung`): nach Fenster und Kassensturz haelt jedes KI-Team 11 Spieler, notfalls mit Kredit --
      // sonst ginge es unterbesetzt in den ersten Spieltag nach dem Fenster (der Aufruf nach dem Spieltagswechsel kaeme zu spaet).
      const sicherungsSave = persistence.getSaveById(saveId);
      if (sicherungsSave && kaderSicherungAktivFuer(sicherungsSave.gameState)) {
        const sicherung = fuelleKiNotkader({ saveId, persistence });
        for (const eintrag of sicherung.teams) {
          kreditNotizen.push(
            `kader_sicherung:${eintrag.teamId}:${eintrag.rosterBefore}->${eintrag.rosterBefore + eintrag.boughtPlayerIds.length}` +
              (eintrag.kredit ? `:${eintrag.kredit.art}:${eintrag.kredit.betrag}` : "") +
              (eintrag.skipReason ? `:${eintrag.skipReason}` : ""),
          );
        }
      }

      /**
       * SNAPSHOT DER VORSAISON AUF DEN EINTRITTSSTAND NACHZIEHEN.
       *
       * CHRIS' VORGABE: „die snapshots für Cash und Marktwert sollen ja auch erst am anfang der
       * Saison nach den Käufen stattfinden für die ewige Tabelle / Finanzen."
       *
       * BEFUND: `patchCompletedSeasonSnapshotAfterPreseasonBuy` gibt es seit Langem und tut genau
       * das — aufgerufen hat es im Spiel aber NIEMAND. Die einzigen Aufrufer waren
       * `scripts/long-run-sandbox-s1-s6.ts:3514` und die Tests. In der ewigen Tabelle stand deshalb
       * der Stand vom Saisonende; seit die Verkaeufe dorthin gewandert sind (#445) heisst das: Kader
       * von 3 bis 7 Spielern und ein entsprechend kleiner Marktwert.
       *
       * Hier ist der richtige Zeitpunkt: Markt, Fuellung, Verletzungs-Topup und der
       * Zahlungsausgleich sind durch, der Eintrittsstand steht fest.
       */
      let snapshotPatchNotiz: string[] = [];
      const vorPatch = fenster === "mitte" ? null : persistence.getSaveById(saveId);
      if (vorPatch) {
        const patch = patchCompletedSeasonSnapshotAfterPreseasonBuy(vorPatch.gameState, seasonId);
        if (patch.patched) {
          persistence.saveSingleplayerState(saveId, patch.gameState);
          snapshotPatchNotiz = [`snapshot_eintrittsstand_gesetzt:${patch.completedSeasonId}`];
        } else {
          snapshotPatchNotiz = patch.warnings;
        }
      }

      // Mittelrunde: die Zahlen aller Abschnitte, auch der vor einem Abbruch gebuchten.
      const standDanach = fenster === "mitte" ? persistence.getSaveById(saveId) : null;
      const summen = standDanach ? mittelRunde(standDanach.gameState) : null;
      const finalRecord: AiPreseasonAutomationRunRecord = {
        ...baseRecord,
        status: marktBlockiert ? "failed" : "completed",
        completedAt: nowIso(),
        aiTeamsCompleted: completedTeams,
        managerActionsApplied: managerResult.actions.filter((action) => action.applied).length,
        transferBuysApplied:
          (summen?.kaeufe ?? marktKaeufe + nachrundeKaeufe) + injuryDepthTopup.playersBoughtTotal + mindestkader.playersBoughtTotal,
        transferSellsApplied: summen?.verkaeufe ?? marktVerkaeufe + fensterVerkaeufe,
        warnings: [
          ...fensterNotizen,
          ...managerResult.warnings,
          ...marktWarnungen,
          ...injuryDepthTopup.warnings,
          ...mindestkader.warnings,
          ...kreditNotizen,
          ...snapshotPatchNotiz,
        ],
        blockingReasons: [...managerResult.blockers, ...marktBlocker],
        actionBreakdown: buildAiActionBreakdown(managerResult.actions),
      };
      writeRunRecord(saveId, finalRecord);
      if (fenster === "mitte") aendereMittelRunde(persistence, saveId, (gameState) => mitFertigerRunde(gameState));
      return finalRecord;
    });
  } catch (error) {
    const failedRecord: AiPreseasonAutomationRunRecord = {
      ...baseRecord,
      status: "failed",
      completedAt: nowIso(),
      warnings: [],
      blockingReasons: [error instanceof Error ? error.message : "ai_preseason_background_failed"],
    };
    writeRunRecord(saveId, failedRecord);
    console.error("AI preseason background failed.", error);
    return failedRecord;
  } finally {
    merkeFortschritt(saveId, null);
    inFlightRunKeys.delete(buildRunKey(saveId, seasonId, fenster));
  }
}


export type KiPreseasonLaufScope = Pick<AiBulkTeamWriteScopeInput, "room" | "participant" | "activeOwnerId">;

export type KiPreseasonLaufAntwort = {
  /** HTTP-Status, den die Route zurueckgibt. */
  httpStatus: number;
  /** `true`, wenn ein Lauf durchlief und abgeschlossen ist (Raum-Benachrichtigung). */
  succeeded: boolean;
  body: {
    ok: boolean;
    skipped: boolean;
    reason?: string;
    run: AiPreseasonAutomationRunRecord | null;
    saveVersion: number | null;
  };
};

/**
 * Fuehrt den KI-Preseason-Lauf fuer `saveId`/`seasonId` aus — oder sagt, warum nicht (laeuft schon,
 * schon erledigt, Saisonende-Kette, keine KI-Teams). Wirft bei echten Fehlern (u. a. dem
 * Koop-Schreibkonflikt); die Route uebersetzt das in ihre Antwort.
 */
export async function fuehreKiPreseasonLaufAus(input: {
  saveId: string;
  seasonId: string;
  scope: KiPreseasonLaufScope;
  persistence?: PersistenceService;
  /** `"mitte"`: der Lauf des Fensters zur Saisonmitte (Stempel `transferMitte`), eigener Datensatz `<seasonId>@mitte`. */
  fenster?: "mitte";
}): Promise<KiPreseasonLaufAntwort> {
  const { saveId, seasonId, fenster } = input;
  const datensatzKey = fenster ? `${seasonId}@${fenster}` : seasonId;
  const persistence = input.persistence ?? createPersistenceService();
  const scopeOwnerId = input.scope.activeOwnerId ?? null;
  const writeAuth = { room: input.scope.room ?? null, participant: input.scope.participant ?? null };
  const antwort = (body: KiPreseasonLaufAntwort["body"], httpStatus = 200, succeeded = false): KiPreseasonLaufAntwort => ({
    httpStatus,
    succeeded,
    body,
  });

  const runKey = buildRunKey(saveId, seasonId, fenster);
  if (!claimPreseasonRunKey(runKey)) {
    const latestSave = persistence.getSaveById(saveId);
    const latestRun = latestSave?.gameState.seasonState.aiPreseasonAutomationRuns?.[datensatzKey] ?? null;
    return antwort({
      ok: true,
      skipped: true,
      reason: "ai_preseason_already_running",
      run: latestRun,
      saveVersion: latestSave?.gameState.saveVersion ?? null,
    });
  }

  let handedToExecute = false;

  try {
    // Saisonstart im Server-Prozess (Rueckfall ohne Nebenprozess): aus der Datenbank laden. Der Sitzungs-Cache haelt sonst den eben
    // GESCHRIEBENEN Stand ohne die Lade-Stempel, etwa ohne die eingefrorene Gehaltsquote: dann gaebe es andere Toepfe als im Nebenprozess.
    if (!fenster && !istNurImSpeicher()) invalidateSaveSessionCache(saveId);
    const freshSave = persistence.getSaveById(saveId);
    if (!freshSave) {
      throw new KiPreseasonLaufFehler(404, `Save ${saveId} not found.`);
    }

    // LIGA-DRAFT LAEUFT (Review #1619, A1): kein KI-Kauf neben dem Draft. Bewusst OHNE Lauf-Datensatz — der Lauf ist
    // nicht erledigt, nur verschoben; nach dem Draft stoesst ihn die Shell erneut an (sie wartet auf `fertig`).
    if (ligaDraftLaeuft(freshSave.gameState)) {
      return antwort({
        ok: true,
        skipped: true,
        reason: "liga_draft_laeuft",
        run: null,
        saveVersion: currentSaveVersion(persistence, saveId),
      });
    }

    // PRESEASON MIT KALENDER (P4): die KI kauft erst nach Woche 2, ebenfalls ohne Lauf-Datensatz (nur verschoben).
    if (!fenster && kiWartetMitKaeufen(freshSave.gameState)) {
      return antwort({ ok: true, skipped: true, reason: KI_WARTET_GRUND, run: null, saveVersion: currentSaveVersion(persistence, saveId) });
    }

    const existingRun = freshSave.gameState.seasonState.aiPreseasonAutomationRuns?.[datensatzKey] ?? null;
    // OFFENE MITTELRUNDE: wir halten den Lauf-Schluessel, also arbeitet in diesem Prozess niemand daran. Ein Datensatz „running“ stammt dann
    // von einem abgebrochenen Lauf (Neustart) und sperrt nicht.
    const offeneRunde = fenster === "mitte" && mittelRundeOffen(freshSave.gameState);
    if (offeneRunde && existingRun?.status === "completed") {
      aendereMittelRunde(persistence, saveId, (gameState) => mitFertigerRunde(gameState));
    }
    if (offeneRunde && existingRun?.status !== "completed" && (mittelRunde(freshSave.gameState)?.versuche ?? 0) >= MAX_VERSUCHE) {
      console.error(`[ki-mittelrunde] ${saveId}/${seasonId}: nach ${MAX_VERSUCHE} Anlaeufen aufgegeben, der Spielstand wird freigegeben.`);
      aendereMittelRunde(persistence, saveId, (gameState) => mitFertigerRunde(gameState, true));
      return antwort({
        ok: true,
        skipped: true,
        reason: "ai_preseason_mittelrunde_aufgegeben",
        run: existingRun,
        saveVersion: currentSaveVersion(persistence, saveId),
      });
    }
    const laeuftAnderswo = (run: AiPreseasonAutomationRunRecord | null) => !offeneRunde && run?.status === "running" && !isStaleRunningRun(run);
    if (existingRun?.status === "completed" || laeuftAnderswo(existingRun)) {
      return antwort({
        ok: true,
        skipped: true,
        reason: existingRun?.status === "running" ? "ai_preseason_already_running" : "ai_preseason_already_completed",
        run: existingRun,
        saveVersion: currentSaveVersion(persistence, saveId),
      });
    }

    const skipManualProtection = allowsAiPreseasonManualTeamOverride({
      saveId,
      gameState: freshSave.gameState,
    });
    const protectedGameState = skipManualProtection ? freshSave.gameState : protectManualPlayerTeams(freshSave.gameState);
    const protectedSave =
      protectedGameState === freshSave.gameState
        ? freshSave
        : persistence.saveSingleplayerState(freshSave.saveId, protectedGameState, { status: freshSave.status });
    // S6 defense-in-depth: intersect with the room-ownership-authoritative writable set (see
    // `getAiTeamIds`'s comment above) so a run can never touch a team room.state.teamOwnership
    // says belongs to a different human, even if teamControlSettings briefly disagrees.
    const callerWritableTeamIds = resolveAiBulkTeamWriteScope({
      gameState: protectedSave.gameState,
      room: writeAuth.room,
      participant: writeAuth.participant,
      activeOwnerId: scopeOwnerId,
    }).writableTeamIds;
    const aiTeamIds = getAiTeamIds(protectedSave.gameState, callerWritableTeamIds);
    // Befund 10: delegierte Menschenteams (Bereich Transfers = KI) nehmen ab Saison 2 am Kauffenster teil.
    const delegierteTeamIds = fenster !== "mitte" && shouldRunSetupDraft(protectedSave.gameState, aiTeamIds)
      ? []
      : ermittleDelegierteTransferTeamIds(protectedSave.gameState);
    const startedAt = nowIso();
    const setupDraftMode = fenster === "mitte" ? false : shouldRunSetupDraft(protectedSave.gameState, aiTeamIds);

    /**
     * CHRIS' REGEL: „wir verkaufen als separaten schritt zum ende der saison und gekauft wird
     * erst in der folgesaison."
     *
     * Der Season-Market-Lauf gehoert ins Kauffenster der NEUEN Saison. Solange der Spielstand
     * noch in der Saisonende-Kette steht (`isSeasonEndPhase`), laufen die Verkaeufe dort ueber
     * den Saisonende-Assistenten (`runSeasonEndAiSellsIfDue`) — ein Marktlauf hier waere ein
     * zweiter, konkurrierender Schreiber mitten in der Kette. Bewusst wird KEIN Run-Record
     * geschrieben: der Lauf ist nicht erledigt, sondern verschoben; im Kauffenster der neuen
     * Saison stoesst der Client ihn unter der neuen Saison-ID regulaer an.
     */
    if (!setupDraftMode && isSeasonEndPhase(protectedSave.gameState.gamePhase)) {
      return antwort({
        ok: true,
        skipped: true,
        reason: "ai_preseason_deferred_until_new_season_buy_window",
        run: null,
        saveVersion: currentSaveVersion(persistence, saveId),
      });
    }
    const baseRecord: AiPreseasonAutomationRunRecord = {
      runId: `ai-preseason-${saveId}-${seasonId}${fenster ? `-${fenster}` : ""}-${Date.now()}`,
      seasonId,
      ...(fenster ? { fenster } : {}),
      status: aiTeamIds.length + delegierteTeamIds.length === 0 ? "skipped" : "running",
      mode: aiTeamIds.length + delegierteTeamIds.length === 0 ? "none" : setupDraftMode ? "setup_draft" : "season_market",
      startedAt,
      completedAt: null,
      aiTeamsTotal: aiTeamIds.length + delegierteTeamIds.length,
      aiTeamsCompleted: 0,
      managerActionsApplied: 0,
      transferBuysApplied: 0,
      transferSellsApplied: 0,
      warnings: [],
      blockingReasons: [],
    };

    if (aiTeamIds.length + delegierteTeamIds.length === 0) {
      const skippedRecord: AiPreseasonAutomationRunRecord = { ...baseRecord, completedAt: nowIso() };
      writeRunRecord(saveId, skippedRecord);
      if (offeneRunde) aendereMittelRunde(persistence, saveId, (gameState) => mitFertigerRunde(gameState));
      return antwort({
        ok: true,
        skipped: true,
        reason: "no_ai_teams",
        run: skippedRecord,
        saveVersion: currentSaveVersion(persistence, saveId),
      });
    }

    const latestBeforeStart = persistence.getSaveById(saveId);
    const runningRecord = latestBeforeStart?.gameState.seasonState.aiPreseasonAutomationRuns?.[datensatzKey] ?? null;
    if (laeuftAnderswo(runningRecord)) {
      return antwort({
        ok: true,
        skipped: true,
        reason: "ai_preseason_already_running",
        run: runningRecord,
        saveVersion: currentSaveVersion(persistence, saveId),
      });
    }

    writeRunRecord(saveId, baseRecord);
    if (offeneRunde) {
      aendereMittelRunde(persistence, saveId, (gameState) => {
        const marke = mittelRunde(gameState);
        return marke ? mitMittelRunde(gameState, { ...marke, versuche: marke.versuche + 1 }) : gameState;
      });
    }
    handedToExecute = true;
    // Delegierte Teams (Bereich Transfers = KI) werden ueber die Lesesicht `getTransferControlSettings` bedient; der Modus im
    // Spielstand bleibt unveraendert.
    const finalRun = await executeAiPreseasonBackgroundWork({
      saveId,
      seasonId,
      baseRecord,
      aiTeamIds,
      delegierteTeamIds,
      setupDraftMode,
      protectedSave,
    });

    const succeeded = finalRun.status === "completed";
    return antwort(
      {
        ok: succeeded,
        skipped: false,
        run: finalRun,
        saveVersion: currentSaveVersion(persistence, saveId),
      },
      succeeded ? 200 : 500,
      succeeded,
    );
  } finally {
    if (!handedToExecute) {
      inFlightRunKeys.delete(runKey);
    }
  }
}

/** Fehler mit HTTP-Status, den die Route unveraendert weiterreicht. */
export class KiPreseasonLaufFehler extends Error {
  constructor(public readonly httpStatus: number, message: string) {
    super(message);
    this.name = "KiPreseasonLaufFehler";
  }
}

/** Darf das Kauffenster der Folgesaison jetzt starten? Dieselbe Frage fuer den Lauf im Prozess und im Nebenlauf. */
export function pruefeKiSaisonstartKaufLauf(
  saveId: string,
  persistence: PersistenceService = createPersistenceService(),
): { ok: true; seasonId: string } | { ok: false; grund: string } {
  const save = persistence.getSaveById(saveId);
  if (!save) return { ok: false, grund: "save_nicht_gefunden" };
  const gameState = save.gameState;
  const seasonId = gameState.season.id;
  if (/season[-_\s]*1\b/i.test(`${gameState.season.id} ${gameState.season.name ?? ""}`)) {
    return { ok: false, grund: "saison_1_hat_setup_draft" };
  }
  if (!getTransferWindowStatus(gameState).isSeasonStartSetup) {
    return { ok: false, grund: "kein_saisonstart_fenster" };
  }
  if (kiWartetMitKaeufen(gameState)) return { ok: false, grund: KI_WARTET_GRUND };
  const vorhanden = gameState.seasonState.aiPreseasonAutomationRuns?.[seasonId] ?? null;
  if (vorhanden?.status === "completed" || (vorhanden?.status === "running" && !isStaleRunningRun(vorhanden))) {
    return { ok: false, grund: `lauf_${vorhanden.status}` };
  }
  if (inFlightRunKeys.has(buildRunKey(saveId, seasonId))) {
    return { ok: false, grund: "lauf_im_prozess" };
  }
  return { ok: true, seasonId };
}

/**
 * DER SERVERSEITIGE AUSLOESER FUER DAS KAUFFENSTER DER FOLGESAISON.
 *
 * Dieselbe Bedingung wie der Browser-Ausloeser (`followingSeasonTrigger` in
 * `use-foundation-shell-router-body-scope.tsx`): nicht Saison 1, Saisonstart-Setup offen
 * (`getTransferWindowStatus(...).isSeasonStartSetup`), noch kein abgeschlossener oder laufender
 * Lauf fuer diese Saison. Detached — die aufrufende Route wartet nicht auf die ~2 Minuten.
 * Gibt zurueck, ob angestossen wurde, und sonst warum nicht.
 */
export function starteKiSaisonstartKaufLaufImHintergrund(input: {
  saveId: string;
  scope: KiPreseasonLaufScope;
  logPrefix: string;
  persistence?: PersistenceService;
}): { gestartet: boolean; grund: string; promise: Promise<KiPreseasonLaufAntwort | null> | null } {
  const persistence = input.persistence ?? createPersistenceService();
  const pruefung = pruefeKiSaisonstartKaufLauf(input.saveId, persistence);
  if (!pruefung.ok) return { gestartet: false, grund: pruefung.grund, promise: null };
  const { seasonId } = pruefung;
  const promise = fuehreKiPreseasonLaufAus({ saveId: input.saveId, seasonId, scope: input.scope, persistence })
    .then((ergebnis) => {
      console.info(
        `${input.logPrefix} KI-Saisonstart-Kauflauf ${input.saveId}/${seasonId}: ${ergebnis.body.skipped ? `uebersprungen (${ergebnis.body.reason})` : ergebnis.body.run?.status} · Kaeufe ${ergebnis.body.run?.transferBuysApplied ?? 0}`,
      );
      return ergebnis;
    })
    .catch((error) => {
      console.error(`${input.logPrefix} KI-Saisonstart-Kauflauf ${input.saveId}/${seasonId} fehlgeschlagen:`, error);
      return null;
    });
  return { gestartet: true, grund: "angestossen", promise };
}

/** Nach dem Fenster zur Saisonmitte: die KI-Aufstellungen des anstehenden Spieltags aus den fertigen Kadern. */
function stelleKiNachDemFensterAuf(persistence: PersistenceService, saveId: string, logPrefix: string) {
  try {
    const save = persistence.getSaveById(saveId);
    if (!save || mittelRundeOffen(save.gameState)) return;
    const { season, matchdayState } = save.gameState;
    if (!matchdayState?.matchdayId) return;
    applyAiLegacyLineupBatchLocally(
      { saveId, seasonId: season.id, matchdayId: matchdayState.matchdayId, dryRun: false, includeWarningTeams: false, overwriteExisting: false },
      persistence,
    );
  } catch (error) {
    // Kein Schaden: das Aufstellen holt der Spieltag sonst beim Speichern bzw. Buchen nach.
    console.warn(`${logPrefix} KI-Aufstellungen nach dem Fensterlauf nicht erzeugt:`, error);
  }
}

const mittelAuftrag = (saveId: string, seasonId: string, persistence: PersistenceService) => ({
  saveId,
  seasonId,
  scope: { room: null, participant: null, activeOwnerId: null },
  persistence,
  fenster: "mitte" as const,
});

/** Was der Nebenprozess geschrieben hat, als Antwort fuer die Wartenden. */
function mittelAntwortAusStand(persistence: PersistenceService, saveId: string, seasonId: string): KiPreseasonLaufAntwort {
  const run = persistence.getSaveById(saveId)?.gameState.seasonState.aiPreseasonAutomationRuns?.[`${seasonId}@mitte`] ?? null;
  const ok = run?.status === "completed";
  return { httpStatus: ok ? 200 : 500, succeeded: ok, body: { ok, skipped: false, run, saveVersion: currentSaveVersion(persistence, saveId) } };
}

/**
 * Die ganze Runde samt KI-Aufstellungen als EIN Schreibvorgang (Nebenprozess, `scripts/mittelrunde-lauf.ts`). Wirft, wenn sie danach noch
 * offen ist: dann ist nichts geschrieben.
 */
export async function fuehreMittelRundeGanzAus(saveId: string): Promise<void> {
  const persistence = createPersistenceService();
  const seasonId = persistence.getSaveById(saveId)?.gameState.season.id;
  if (!seasonId) throw new Error(`Spielstand nicht gefunden: ${saveId}`);
  await allesOderNichts(saveId, async () => {
    const innen = createPersistenceService();
    const antwort = await fuehreKiPreseasonLaufAus(mittelAuftrag(saveId, seasonId, innen));
    const stand = innen.getSaveById(saveId);
    if (!stand || mittelRundeOffen(stand.gameState)) {
      throw new Error(antwort.body.run?.blockingReasons.join(", ") || antwort.body.reason || "mittelrunde_nicht_fertig");
    }
    stelleKiNachDemFensterAuf(innen, saveId, "[mittelrunde-lauf]");
  });
}

/**
 * DER AUSLOESER FUER DAS FENSTER ZUR SAISONMITTE (Chris 18.12., Stempel `transferMitte`).
 *
 * Gerufen vom Spieltagsabschluss (`matchday-progress-service`), sobald das Fenster nach der Haelfte der Spieltage offen ist: dieselbe
 * Verkaufs-, Kauf- und Nachrunde wie am Saisonstart (`fuehreKiPreseasonLaufAus`), aber unter eigenem Datensatz `<seasonId>@mitte`, ohne
 * Setup-Draft und ohne Nachziehen des Vorsaison-Snapshots. Detached und einmal je Saison; ohne offenes Fenster ein No-Op.
 */
export function starteKiMittelFensterLaufImHintergrund(input: {
  saveId: string;
  logPrefix: string;
  persistence?: PersistenceService;
}): { gestartet: boolean; grund: string; promise: Promise<KiPreseasonLaufAntwort | null> | null } {
  const persistence = input.persistence ?? createPersistenceService();
  const save = persistence.getSaveById(input.saveId);
  if (!save) return { gestartet: false, grund: "save_nicht_gefunden", promise: null };
  const gameState = save.gameState;
  if (!istMittelFensterOffen(gameState)) return { gestartet: false, grund: "kein_mittel_fenster", promise: null };
  const seasonId = gameState.season.id;
  const runKey = buildRunKey(input.saveId, seasonId, "mitte");
  if (inFlightRunKeys.has(runKey)) {
    return { gestartet: false, grund: "lauf_im_prozess", promise: (laufRegister.mittel.get(runKey) as Promise<KiPreseasonLaufAntwort | null>) ?? null };
  }
  const vorhanden = gameState.seasonState.aiPreseasonAutomationRuns?.[`${seasonId}@mitte`] ?? null;
  // Mit offener Marke startet auch ein liegengebliebenes „running“ neu (Server-Neustart mitten im Lauf).
  const offeneRunde = mittelRundeOffen(gameState);
  if (!offeneRunde && (vorhanden?.status === "completed" || (vorhanden?.status === "running" && !isStaleRunningRun(vorhanden)))) {
    return { gestartet: false, grund: `lauf_${vorhanden.status}`, promise: null };
  }
  // Solange der Nebenprozess rechnet, haelt dieser Prozess den Lauf-Schluessel: ein zweiter Anstoss haengt sich an.
  inFlightRunKeys.add(runKey);
  const imNebenlauf = async () => {
    let geschrieben = false;
    try {
      geschrieben = await rechneMittelRundeImNebenlauf({ saveId: input.saveId, fortschritt: (stand) => merkeFortschritt(input.saveId, stand) });
    } finally {
      merkeFortschritt(input.saveId, null);
      inFlightRunKeys.delete(runKey);
    }
    return geschrieben;
  };
  const imProzess = () => fuehreKiPreseasonLaufAus(mittelAuftrag(input.saveId, seasonId, persistence));
  let nebenbei = false;
  const promise = imNebenlauf()
    .then((geschrieben) => {
      nebenbei = geschrieben;
      return geschrieben ? mittelAntwortAusStand(persistence, input.saveId, seasonId) : imProzess();
    })
    .then((ergebnis) => {
      console.info(
        `${input.logPrefix} KI-Mittelfenster-Lauf ${input.saveId}/${seasonId}: ${ergebnis.body.skipped ? `uebersprungen (${ergebnis.body.reason})` : ergebnis.body.run?.status} · Kaeufe ${ergebnis.body.run?.transferBuysApplied ?? 0} · Verkaeufe ${ergebnis.body.run?.transferSellsApplied ?? 0}`,
      );
      return ergebnis;
    })
    .catch((error) => {
      console.error(`${input.logPrefix} KI-Mittelfenster-Lauf ${input.saveId}/${seasonId} fehlgeschlagen:`, error);
      return null;
    })
    .then((ergebnis) => {
      // Der Nebenprozess hat die Aufstellungen schon im selben Schreibvorgang gesetzt.
      if (!nebenbei) stelleKiNachDemFensterAuf(persistence, input.saveId, input.logPrefix);
      return ergebnis;
    })
    .finally(() => {
      laufRegister.mittel.delete(runKey);
      // Die Runde laesst im Server rund 1 GB Abfall zurueck, der sonst die naechsten Vorrechnungen ausbremst. Erst nach dem letzten Schritt,
      // wenn auch ihre eigenen Staende frei sind.
      setTimeout(() => freierSpeicherMb(1800), 5_000).unref?.();
    });
  laufRegister.mittel.set(runKey, promise);
  return { gestartet: true, grund: "angestossen", promise };
}
