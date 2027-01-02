import { schliesseMittelFenster } from "@/lib/market/fenster-ueberhang-schluss";
import { KI_MITTELRUNDE_LAEUFT, MAX_VERSUCHE } from "@/lib/ai/ki-mittelrunde";
import { holeMittelRundeNach } from "@/lib/ai/ki-mittelrunde-nachholen";
import { applyAiLegacyLineupBatchLocally, buildAiLegacyLineupPreviewWithModifiers } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { type GameState, type LineupDraftModifiers, type TeamControlMode } from "@/lib/data/olyDataTypes";
import { buildTeamControlSettingsMap, isAiLineupBatchApplyEnabled } from "@/lib/foundation/team-control-settings";
import { buildLegacyMatchdayReadiness } from "@/lib/lineups/legacy-matchday-readiness";
import { attachMatchdayInjuryPerformanceToContexts, buildMatchdayInjuryRollMap } from "@/lib/fatigue/fatigue-injury-service";
import { createLineupDraftId } from "@/lib/lineups/lineup-discipline-contract";
import { loadLocalLegacyLineupContextFromGameState } from "@/lib/lineups/legacy-lineup-local-service";
import type { LegacyLineupEntryInput, LegacyLineupKeyParams, LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { ensureLocalFormCardsForSeason, normalizeLineupDraftModifiers } from "@/lib/lineups/legacy-lineup-modifiers";
import { prepareGameStateForMatchdayResolve } from "@/lib/lineups/matchday-lineup-auto-prep";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { waehleSponsorFuerDelegierteTeams } from "@/lib/sponsor/sponsor-offer-service";
import { validateLegacyLineupContext } from "@/lib/lineups/legacy-lineup-validator";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { requireLocalPersistedSave } from "@/lib/persistence/resolve-local-save";
import type { PersistenceService } from "@/lib/persistence/types";
import {
  APPLY_CONFIRM_TOKEN,
  LegacyMatchdayResultApplyService,
  type LegacyMatchdayCommitThroughSide,
} from "@/lib/resolve/legacy-matchday-result-apply-service";
import { buildMatchdayResolveSignature, resolveMatchdayPreviewToBook } from "@/lib/foundation/matchday-resolve-snapshot";
import {
  beschleunigeArenaVorlaufPerQuickSim,
  kickoffArenaVorlauf,
  stelleArenaVorlaufSicher,
  type ArenaModus,
  type ArenaVorlaufKickoffErgebnis,
} from "@/lib/battle/arena-vorlauf-service";
import { buildResolveLabSummary } from "@/lib/resolve/legacy-resolve-lab";
import {
  buildLegacyMatchdayResolvePreview,
  getResolveStatusForSides,
} from "@/lib/resolve/legacy-matchday-resolve-engine";
import {
  type LegacyMatchdayResolvePreview,
} from "@/lib/resolve/legacy-matchday-resolve-types";
import { decideResolvePreviewToBook } from "@/lib/resolve/resolve-preview-submission";
import { buildStandingsPreview } from "@/lib/standings/standings-preview-engine";
import { executeStandingsApply, STANDINGS_APPLY_CONFIRM_TOKEN } from "@/lib/standings/standings-apply-service";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";

export const MATCHDAY_AUTO_RUN_CONFIRM_TOKEN = "RUN_LOCAL_MATCHDAY_AUTO";

export type MatchdayAutoRunStepKey =
  | "ai_lineups"
  | "resolve_preview"
  | "arena_vorlauf"
  | "result_apply"
  | "standings_preview"
  | "standings_apply"
  | "prize_preview"
  | "cash_apply"
  | "matchday_advance";

export type MatchdayAutoRunStepStatus =
  | "ready"
  | "warning"
  | "blocked"
  | "planned"
  | "applied"
  | "skipped";

export type MatchdayAutoRunStep = {
  key: MatchdayAutoRunStepKey;
  label: string;
  status: MatchdayAutoRunStepStatus;
  dryRun: boolean;
  canContinue: boolean;
  warnings: string[];
  /**
   * Nachvollziehbarkeits-Protokoll (z. B. Begruendungen der Captain-KI). Bewusst getrennt
   * von `warnings`: diese Zeilen faerben KEINEN Status ein. Vorher liefen sie ueber den
   * Warnungskanal und haben den Auto-Run dauerhaft auf `warning` gezogen, obwohl nichts
   * zu tun war — 64 Log-Zeilen gegen 4 echte Signale pro Spieltag.
   * Optional: die meisten Schritte protokollieren nichts.
   */
  decisions?: string[];
  blockingReasons: string[];
  metrics: Record<string, number | string | boolean | null>;
  plannedWrites: number;
  appliedWrites: number;
  auditId: string | null;
};

export type MatchdayAutoRunParams = {
  source?: "sqlite" | "prisma";
  saveId: string;
  seasonId: string;
  matchdayId: string;
  dryRun?: boolean;
  execute?: boolean;
  confirmToken?: string;
  options?: {
    includeWarningLineups?: boolean;
    overwriteExistingLineups?: boolean;
    stopOnTie?: boolean;
    advanceAfterCashApply?: boolean;
    /**
     * Bis zu welcher Disziplin-Seite gebucht wird. Die Arena ruft nach D1 mit `"d1"` und
     * nach D2 mit `"d2"`. Bei `"d1"` landen nur die D1-Zeilen im Save, der Saisonstand
     * zeigt einen halben Spieltag, und Cash-Apply/Advance bleiben aus — der Spieltag ist
     * ja noch nicht vorbei. Default `"d2"` = vollstaendiger Spieltag wie bisher.
     */
    commitThroughSide?: LegacyMatchdayCommitThroughSide;
    /**
     * Die Preview, die die Arena dem Spieler gezeigt hat. Ist sie gesetzt und passt sie zu den
     * Aufstellungen, die jetzt in der Ablage stehen, wird SIE gebucht — statt einer zweiten
     * Auflösung, die bei bewegtem Zustand andere Zahlen liefert als die, die gerade über den
     * Schirm gelaufen sind. Ohne Angabe (Cockpit) bleibt es beim frisch gerechneten Ergebnis.
     */
    submittedPreview?: LegacyMatchdayResolvePreview | null;
    /**
     * PR 3 (K1, Plan Abschnitt 2.4): wie der Arena-Vorlauf angestossen wird, wenn ein Battle-
     * Spieltag eine offene arena-aufgeloeste Disziplin hat. `"hintergrund"` (die HTTP-Route setzt
     * das fest, Plan Abschnitt 2.3): stoesst den Vorlauf nur an (idempotent) und antwortet mit dem
     * Schritt `arena_vorlauf` auf `"blocked"`, solange er laeuft — KEIN `result_apply` in diesem
     * Aufruf, die UI pollt weiter. `"inline"` (Default hier, fuer Skripte -- Smoke-Tests, Admin-
     * Simulation, Bootstrap, s. Plan Abschnitt 1.1): wartet synchron auf den Vorlauf. `"aus"`:
     * kein Vorlauf, die Engine markiert jede offene Arena-Disziplin selbst als
     * `arena_ausgefallen:nicht_ausgefuehrt` (Notschalter/Tests ohne Chromium). `"quick-sim"`
     * (27.10., NUR der "⏩ Quick-Sim"-Knopf der Buehne): wartet auf einen Vorlauf per Node-Runner
     * statt Chromium (`beschleunigeArenaVorlaufPerQuickSim()`), faellt bei einem Node-Fehler auf
     * `"hintergrund"` zurueck.
     */
    arenaModus?: ArenaModus;
  };
};

export type MatchdayAutoRunResult = {
  ok: boolean;
  source: "sqlite" | "prisma";
  dryRun: boolean;
  executed: boolean;
  status: "ready" | "warning" | "blocked" | "applied";
  scope: {
    saveId: string;
    seasonId: string;
    matchdayId: string;
  };
  summary: {
    lineupsReady: number;
    aiReady: number;
    aiMissing: number;
    manualReady: number;
    missingManualTeams: number;
    manualMissing: number;
    passiveReady: number;
    passiveMissing: number;
    warningTeams: number;
    resolveReady: boolean;
    resultApplyAllowed: boolean;
    standingsApplyAllowed: boolean;
    tieBlockers: number;
    cashApplyAllowed: boolean;
    advanceAllowed: boolean;
    plannedWrites: number;
  };
  steps: MatchdayAutoRunStep[];
  warnings: string[];
  /** Gesammelte Entscheidungsprotokolle aller Schritte (faerben keinen Status ein). */
  decisions: string[];
  blockingReasons: string[];
  plannedWrites: Array<{
    step: MatchdayAutoRunStepKey;
    count: number;
    label: string;
  }>;
  appliedAudits: {
    resultApply: string | null;
    standingsApply: string | null;
    cashApply: string | null;
    matchdayAdvance: string | null;
    aiLineupTeamsSaved: number;
  };
};

type ResolvePreviewEnvelope = {
  preview: ReturnType<typeof buildLegacyMatchdayResolvePreview>;
  summary: ReturnType<typeof buildResolveLabSummary>;
  readinessByTeamId: Map<string, ReturnType<typeof buildLegacyMatchdayReadiness>>;
  warnings: string[];
};

type HypotheticalAiLineupState = {
  gameState: GameState;
  readyTeamsAfterSimulation: Set<string>;
};

function normalizeSource(source?: string): "sqlite" | "prisma" {
  return source === "prisma" ? "prisma" : "sqlite";
}

// Audit S4: matchday auto-run orchestrates several gameplay writes — an unresolved saveId must
// never silently fall back to "the active save". Throw instead of retargeting the write.
function resolveLocalSave(persistence: PersistenceService, saveId: string) {
  return requireLocalPersistedSave(persistence, saveId).save;
}

function getStatusFromBooleans(input: {
  blockingReasons: string[];
  warnings: string[];
  applied?: boolean;
  plannedWrites?: number;
}): MatchdayAutoRunStepStatus {
  if (input.applied) return "applied";
  if (input.blockingReasons.length > 0) return "blocked";
  if (input.warnings.length > 0) return "warning";
  if ((input.plannedWrites ?? 0) > 0) return "planned";
  return "ready";
}

// Same-day injury multipliers must be baked into the auto-run resolve preview.
// The result-apply path uses this preview as `preloadedPreview`, so if injuries
// are not attached before the preview is built an injured-this-matchday player
// would be persisted at 1.0x through auto-run while scoring INJURY_PERFORMANCE_MULTIPLIER
// through the manual/sim path. Attaching here mirrors prepareLegacyMatchdayResultApply,
// which attaches the same roll map to the contexts before it scores.
function attachAutoRunInjuriesToContexts(
  contexts: LegacyLineupLoadedContext[],
  gameState: GameState,
  scope: { saveId: string; seasonId: string; matchdayId: string },
): void {
  const injuryRollMap = buildMatchdayInjuryRollMap({
    gameState,
    saveId: scope.saveId,
    seasonId: scope.seasonId,
    matchdayId: scope.matchdayId,
  });
  attachMatchdayInjuryPerformanceToContexts(contexts, injuryRollMap);
}

function buildResolvePreviewEnvelopeFromContexts(contexts: LegacyLineupLoadedContext[]): ResolvePreviewEnvelope {
  const preview = buildLegacyMatchdayResolvePreview(contexts);
  const readinessRows = contexts.map((context) => buildLegacyMatchdayReadiness(context));
  const readinessByTeamId = new Map(readinessRows.map((row) => [row.teamId, row]));
  const summary = buildResolveLabSummary(preview, contexts, readinessByTeamId);
  return {
    preview,
    summary,
    readinessByTeamId,
    warnings: Array.from(new Set([...preview.warnings, ...readinessRows.flatMap((row) => row.validationWarnings)])),
  };
}

function upsertDraftInGameState(
  gameState: GameState,
  params: LegacyLineupKeyParams,
  entries: LegacyLineupEntryInput[],
  modifiers?: LineupDraftModifiers,
): GameState {
  const now = new Date().toISOString();
  const lineupId = createLineupDraftId(params);
  const existingDrafts = gameState.seasonState.lineupDrafts ?? [];
  const existing = existingDrafts.find((draft) => draft.lineupId === lineupId) ?? null;

  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      lineupDrafts: [
        ...existingDrafts.filter((draft) => draft.lineupId !== lineupId),
        {
          lineupId,
          saveId: params.saveId,
          seasonId: params.seasonId,
          matchdayId: params.matchdayId,
          teamId: params.teamId,
          status: "draft",
          entries: entries.map((entry) => ({ ...entry })),
          modifiers: normalizeLineupDraftModifiers(modifiers),
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        },
      ],
    },
  };
}

function simulateAiLineupState(
  save: ReturnType<typeof resolveLocalSave>,
  scope: { saveId: string; seasonId: string; matchdayId: string },
  options: {
    includeWarningLineups: boolean;
    overwriteExistingLineups: boolean;
  },
): HypotheticalAiLineupState {
  const controlSettingsMap = buildTeamControlSettingsMap(
    save.gameState.teams,
    save.gameState.seasonState.teamControlSettings,
  );
  let nextGameState = structuredClone(save.gameState);
  nextGameState = ensureLocalFormCardsForSeason(nextGameState, scope.saveId, scope.seasonId);
  const readyTeamsAfterSimulation = new Set<string>();

  for (const team of save.gameState.teams) {
    const settings = controlSettingsMap[team.teamId];
    const controlMode: TeamControlMode = settings?.controlMode ?? "manual";
    if (controlMode !== "ai" || !isAiLineupBatchApplyEnabled(settings)) {
      continue;
    }

    const params: LegacyLineupKeyParams = {
      saveId: scope.saveId,
      seasonId: scope.seasonId,
      matchdayId: scope.matchdayId,
      teamId: team.teamId,
    };
    const contextResult = loadLocalLegacyLineupContextFromGameState(nextGameState, params);
    if (!contextResult.ok) {
      continue;
    }

    // Formkarten VOR der Kapitaenswahl — beides kommt deshalb aus einem Aufruf.
    const { preview, modifiers } = buildAiLegacyLineupPreviewWithModifiers(contextResult.context, "sqlite");
    const hasExistingDraft = Boolean(contextResult.context.existingDraft?.entries?.length);
    if (preview.status === "blocked") {
      continue;
    }
    if (preview.status !== "ready" && !options.includeWarningLineups) {
      continue;
    }
    if (hasExistingDraft && !options.overwriteExistingLineups) {
      continue;
    }

    const validation = validateLegacyLineupContext(
      {
        ...contextResult.context,
        entries: preview.entries,
      },
      {
        enforceCompleteness: preview.status === "ready",
      },
    );

    if (!validation.isValid) {
      continue;
    }

    nextGameState = upsertDraftInGameState(nextGameState, params, preview.entries, modifiers);
    if (preview.status === "ready") {
      readyTeamsAfterSimulation.add(team.teamId);
    }
  }

  return {
    gameState: nextGameState,
    readyTeamsAfterSimulation,
  };
}

function buildDryRunLineupSummary(input: {
  gameState: GameState;
  resolve: ResolvePreviewEnvelope;
}) {
  const controlSettingsMap = buildTeamControlSettingsMap(
    input.gameState.teams,
    input.gameState.seasonState.teamControlSettings,
  );
  const savedLineupTeamIds = new Set(
    (input.gameState.seasonState.lineupDrafts ?? [])
      .filter(
        (draft) =>
          draft.seasonId === input.gameState.season.id &&
          draft.matchdayId === input.gameState.matchdayState.matchdayId,
      )
      .map((draft) => draft.teamId),
  );
  let aiReady = 0;
  /**
   * FEHLENDE KI-AUFSTELLUNGEN WURDEN NICHT GEZAEHLT.
   *
   * Der Zweig fuer `ai` hatte nur ein `if (isReady) aiReady += 1` und danach ein `continue`
   * — kein Gegenstueck. `manual` und `passive` zaehlen ihre Fehlenden seit jeher. Damit gab
   * es keine Zahl, an der ein Blocker haette haengen koennen, und ein Spieltag ohne EINE
   * einzige Aufstellung lief sauber durch: Podest aus drei Teams mit 0 Punkten, Spieltag
   * verbraucht, Ergebnis wertlos.
   */
  let aiMissing = 0;
  let manualReady = 0;
  let manualMissing = 0;
  let passiveReady = 0;
  let passiveMissing = 0;

  for (const team of input.gameState.teams) {
    const controlMode = controlSettingsMap[team.teamId]?.controlMode ?? "manual";
    const readiness = input.resolve.readinessByTeamId.get(team.teamId);
    const readinessStatus = readiness?.readinessStatus ?? "unknown";
    const isReady = readinessStatus === "ready";
    const isMissingLineup = !savedLineupTeamIds.has(team.teamId) || readinessStatus === "missing_lineup";

    if (controlMode === "ai") {
      if (isReady) {
        aiReady += 1;
      } else if (isMissingLineup) {
        aiMissing += 1;
      }
      continue;
    }

    if (controlMode === "manual") {
      if (isReady) {
        manualReady += 1;
      } else if (isMissingLineup) {
        manualMissing += 1;
      }
      continue;
    }

    if (isReady) {
      passiveReady += 1;
    } else if (isMissingLineup) {
      passiveMissing += 1;
    }
  }

  return {
    lineupsReady: input.resolve.summary.teamsReady,
    aiReady,
    aiMissing,
    manualReady,
    missingManualTeams: manualMissing,
    manualMissing,
    passiveReady,
    passiveMissing,
    warningTeams:
      input.resolve.summary.teamsUnderfilled +
      input.resolve.summary.teamsMissingScoreCoverage +
      input.resolve.summary.teamsInvalidLineup,
    resolveReady: input.resolve.preview.status === "ready",
    resolveStatus: input.resolve.preview.status,
  };
}

function createBaseResult(
  input: Pick<MatchdayAutoRunParams, "saveId" | "seasonId" | "matchdayId"> & {
    source: "sqlite" | "prisma";
    dryRun: boolean;
  },
): MatchdayAutoRunResult {
  return {
    ok: true,
    source: input.source,
    dryRun: input.dryRun,
    executed: !input.dryRun,
    status: input.dryRun ? "ready" : "applied",
    scope: {
      saveId: input.saveId,
      seasonId: input.seasonId,
      matchdayId: input.matchdayId,
    },
    summary: {
      lineupsReady: 0,
      aiReady: 0,
      aiMissing: 0,
      manualReady: 0,
      missingManualTeams: 0,
      manualMissing: 0,
      passiveReady: 0,
      passiveMissing: 0,
      warningTeams: 0,
      resolveReady: false,
      resultApplyAllowed: false,
      standingsApplyAllowed: false,
      tieBlockers: 0,
      cashApplyAllowed: false,
      advanceAllowed: false,
      plannedWrites: 0,
    },
    steps: [],
    warnings: [],
    decisions: [],
    blockingReasons: [],
    plannedWrites: [],
    appliedAudits: {
      resultApply: null,
      standingsApply: null,
      cashApply: null,
      matchdayAdvance: null,
      aiLineupTeamsSaved: 0,
    },
  };
}

/**
 * Nicht-handlungsrelevante Standings-Hinweise. `team_power_debuff:...` protokolliert nur, dass
 * ein Team-Power-Debuff gegriffen hat — das ist die Mechanik bei der Arbeit, kein Problem
 * (so steht es auch schon im Playability-Gate: "nur Balance-/Audit-Hinweis, kein Flow-Blocker").
 * Ueber den Warnungskanal hat es den Standings-Preview-Schritt dauerhaft gelb gefaerbt.
 */
function isNonActionableStandingsNotice(warning: string) {
  return warning.startsWith("team_power_debuff:");
}

/** Teilt Standings-Hinweise in echte Warnungen und reines Protokoll. */
function splitStandingsNotices(notices: string[]) {
  const warnings: string[] = [];
  const decisions: string[] = [];
  for (const notice of notices) {
    (isNonActionableStandingsNotice(notice) ? decisions : warnings).push(notice);
  }
  return { warnings, decisions };
}

function addStep(result: MatchdayAutoRunResult, step: MatchdayAutoRunStep) {
  result.steps.push(step);
  if (step.warnings.length > 0) {
    result.warnings.push(...step.warnings);
  }
  if (step.decisions != null && step.decisions.length > 0) {
    result.decisions.push(...step.decisions);
  }
  if (step.blockingReasons.length > 0) {
    if (!step.canContinue) {
      result.blockingReasons.push(...step.blockingReasons);
      result.ok = false;
      result.status = "blocked";
    } else {
      // canContinue=true with blocking reasons means non-fatal issues (e.g. skipped_disabled teams)
      result.warnings.push(...step.blockingReasons);
    }
  }
  if (step.plannedWrites > 0) {
    result.plannedWrites.push({
      step: step.key,
      count: step.plannedWrites,
      label: step.label,
    });
  }
}

/**
 * VERALTETE VORSCHAU NEU RECHNEN, NIE HAENGEN LASSEN (20.12., Fund aus der Live-Messung am Abbild "CF new"): mit dem ersten
 * Spieltag nach Oeffnung des Saisonmitte-Fensters laeuft der KI-Fensterlauf im Hintergrund (`starteKiMittelFensterLaufImHintergrund`) und
 * tauscht minutenlang Spieler zwischen den Kadern, waehrend der Arena-Vorlauf (Chromium, ~100 s) schon mit dem alten Stand rechnet.
 * Beim Buchen passt der Eingabe-Fingerabdruck dann nicht mehr; der erzwungene neue Vorlauf sieht zwar die neuen Kader, aber die
 * Aufstellungen der KI-Teams nennen noch Spieler, die gegangen sind (`Missing discipline score`) -- die Vorschau steht auf `missing_scores`,
 * der Lauf endete OHNE Buchung und OHNE Sperrgrund (`ok`), der Spieltag blieb stehen (`result_apply_missing_for_current_matchday`).
 *
 * Jetzt: markiert der Einzellauf genau diesen Fall (`neuAufsetzenMarke`), laeuft er noch bis zu `MAX_NEU_AUFSETZEN` Mal von vorn. Der
 * Lauf beginnt mit dem KI-Aufstellungsschritt, der veraltete Entwuerfe ersetzt (`staleFindingCount`), danach Vorschau, Vorlauf, Buchen --
 * alles auf dem inzwischen ruhigen Kaderstand. Die Wertung selbst ist unberuehrt (kein Rechenweg geaendert, nur die Reihenfolge der
 * Wiederholung); ohne diesen Fall laeuft genau ein Einzellauf wie bisher.
 */
const neuAufsetzenMarke = new WeakSet<MatchdayAutoRunResult>();
export const MAX_NEU_AUFSETZEN = 3;

export async function runLocalMatchdayAutoRun(
  params: MatchdayAutoRunParams,
  persistence: PersistenceService = createPersistenceService(),
): Promise<MatchdayAutoRunResult> {
  let ergebnis = await runLocalMatchdayAutoRunEinmal(params, persistence);
  for (let runde = 1; runde <= MAX_NEU_AUFSETZEN && neuAufsetzenMarke.has(ergebnis); runde += 1) {
    console.warn(
      `[arena-vorlauf] Vorschau war veraltet (Kader haben sich waehrend des Vorlaufs geaendert), Spieltag ${params.matchdayId} wird neu aufgesetzt (Runde ${runde}/${MAX_NEU_AUFSETZEN}).`,
    );
    ergebnis = await runLocalMatchdayAutoRunEinmal(params, persistence);
  }
  return ergebnis;
}

async function runLocalMatchdayAutoRunEinmal(
  params: MatchdayAutoRunParams,
  persistence: PersistenceService,
): Promise<MatchdayAutoRunResult> {
  const source = normalizeSource(params.source);
  const dryRun = params.execute ? false : params.dryRun ?? true;
  const includeWarningLineups = params.options?.includeWarningLineups ?? false;
  const overwriteExistingLineups = params.options?.overwriteExistingLineups ?? false;
  const stopOnTie = params.options?.stopOnTie ?? true;
  const commitThroughSide: LegacyMatchdayCommitThroughSide = params.options?.commitThroughSide ?? "d2";
  const isPartialCommit = commitThroughSide !== "d2";
  // Ein halber Spieltag wird nicht weitergeschaltet: Preisgeld und Spieltagswechsel
  // gehoeren an das Ende von D2, nicht an das von D1.
  const advanceAfterCashApply = isPartialCommit ? false : params.options?.advanceAfterCashApply ?? true;
  const result = createBaseResult({
    source,
    dryRun,
    saveId: params.saveId,
    seasonId: params.seasonId,
    matchdayId: params.matchdayId,
  });

  if (source === "prisma") {
    result.ok = false;
    result.status = "blocked";
    result.blockingReasons.push("Prisma/Supabase mode is read-only. Matchday Auto-Run is only allowed in the local SQLite test save.");
    return result;
  }

  if (!dryRun && params.confirmToken !== MATCHDAY_AUTO_RUN_CONFIRM_TOKEN) {
    result.ok = false;
    result.status = "blocked";
    result.blockingReasons.push("Missing explicit confirm token for Matchday Auto-Run execute.");
    return result;
  }

  let save = resolveLocalSave(persistence, params.saveId);
  // KI-EINKAUFSRUNDE ZUR SAISONMITTE OFFEN: erst fertig, dann werten -- sonst schloesse das Fenster ueber einem halben Stand. Liegengeblieben
  // (Neustart) wird sie hier nachgeholt. Skripte (`inline`) warten; der HTTP-Weg antwortet sofort und die Oberflaeche fragt nach.
  if (!dryRun) {
    for (let anlauf = 0; anlauf <= MAX_VERSUCHE; anlauf += 1) {
      const offen = await holeMittelRundeNach({ saveId: save.saveId, persistence, logPrefix: "[matchday-auto-run]" });
      if (!offen) break;
      if ((params.options?.arenaModus ?? "inline") !== "inline" || anlauf === MAX_VERSUCHE) {
        result.ok = false;
        result.status = "blocked";
        result.blockingReasons.push(KI_MITTELRUNDE_LAEUFT);
        return result;
      }
      await offen.lauf;
    }
    // FENSTERSCHLUSS vor den Aufstellungen, nie mitten in der Buchung (02.01.): sonst wurde ein gerade gewerteter Spieler verkauft.
    const zuVolleKader = schliesseMittelFenster({ saveId: save.saveId, persistence });
    if (zuVolleKader.length > 0) {
      result.ok = false;
      result.status = "blocked";
      result.blockingReasons.push(...zuVolleKader);
      return result;
    }
    save = resolveLocalSave(persistence, params.saveId);
  }
  const scope = {
    saveId: save.saveId,
    seasonId: params.seasonId,
    matchdayId: params.matchdayId,
  };
  const vorbereitet = prepareGameStateForMatchdayResolve(save.gameState, scope);
  // SAISONSTART, DELEGIERTE SPONSORWAHL (Abnahme 19.11., Fehler F5): ein menschliches Team mit `sponsor: "ki"`, das vor dem
  // ersten gewerteten Spieltag keinen Vertrag gewaehlt hat, bekommt jetzt die Wahl der KI — nur solange die Wahl erlaubt ist
  // (vor dem ersten Ergebnis der Saison), nie im Trockenlauf. Beruehrt die Wertung nicht (kein Arena-Eingang).
  const sponsorWahl =
    !dryRun && evaluateGamePhaseAction(vorbereitet.gameState, "sponsor_choice").allowed
      ? waehleSponsorFuerDelegierteTeams(vorbereitet.gameState)
      : null;
  const prepared = sponsorWahl
    ? { ...vorbereitet, gameState: sponsorWahl.gameState, warnings: [...vorbereitet.warnings, `delegierte_sponsorwahl:${sponsorWahl.teamIds.join(",")}`] }
    : vorbereitet;
  if (prepared.warnings.length > 0 && !dryRun) {
    persistence.saveSingleplayerState(scope.saveId, prepared.gameState);
  }
  const workingSave = {
    ...save,
    gameState: prepared.gameState,
  };
  const existingMatchdayResult =
    (workingSave.gameState.seasonState.matchdayResults ?? []).find(
      (entry) => entry.saveId === scope.saveId && entry.seasonId === scope.seasonId && entry.matchdayId === scope.matchdayId,
    ) ?? null;

  // Ein Ergebnis aus einem D1-Teil-Commit traegt nur die d1-Zeilen. Der Wiederaufnahme-
  // Kurzschluss darf davon NICHT ausgeloest werden — sonst wuerde der spaetere D2-Commit
  // Resolve und Ergebnis-Schreiben ueberspringen und D2 nie im Save landen.
  const existingCommittedSides = new Set(
    (workingSave.gameState.seasonState.disciplineResults ?? [])
      .filter((entry) => existingMatchdayResult != null && entry.matchdayResultId === existingMatchdayResult.id)
      .map((entry) => entry.disciplineSide),
  );
  const existingMatchdayResultIsComplete =
    existingMatchdayResult != null && existingCommittedSides.has("d1") && existingCommittedSides.has("d2");

  if (existingMatchdayResult && existingMatchdayResultIsComplete) {
    addStep(result, {
      key: "ai_lineups",
      label: "AI Lineups",
      status: "skipped",
      dryRun,
      canContinue: true,
      warnings: ["existing_matchday_result_resume_skips_lineup_write"],
      blockingReasons: [],
      metrics: {
        existingResult: true,
      },
      plannedWrites: 0,
      appliedWrites: 0,
      auditId: null,
    });
    addStep(result, {
      key: "resolve_preview",
      label: "Resolve Preview",
      status: "skipped",
      dryRun,
      canContinue: true,
      warnings: ["existing_matchday_result_resume_skips_resolve_preview"],
      blockingReasons: [],
      metrics: {
        existingResult: true,
      },
      plannedWrites: 0,
      appliedWrites: 0,
      auditId: null,
    });
    addStep(result, {
      key: "result_apply",
      label: "Result Apply",
      status: "applied",
      dryRun,
      canContinue: true,
      warnings: ["existing_matchday_result_reused_for_resume"],
      blockingReasons: [],
      metrics: {
        resultsWritten: 0,
      },
      plannedWrites: 0,
      appliedWrites: 0,
      auditId: existingMatchdayResult.id,
    });
    result.summary.resultApplyAllowed = true;
    result.appliedAudits.resultApply = existingMatchdayResult.id;

    if (dryRun) {
      result.summary.standingsApplyAllowed = true;
      result.summary.plannedWrites = result.plannedWrites.reduce((sum, item) => sum + item.count, 0);
      result.warnings = Array.from(new Set(result.warnings));
      result.blockingReasons = Array.from(new Set(result.blockingReasons));
      result.status = result.warnings.length > 0 ? "warning" : "ready";
      return result;
    }

    const standingsPreview = await buildStandingsPreview({ ...scope, source }, undefined, persistence);
    const standingsNotices = splitStandingsNotices(standingsPreview.items.flatMap((item) => item.warnings));
    const standingsPreviewBlockers =
      stopOnTie && (standingsPreview.tieGroups?.length ?? 0) > 0
        ? [...standingsPreview.blockedRules, "tie_groups_require_confirmed_policy"]
        : standingsPreview.blockedRules.filter((rule) => rule !== "global_score_tie_breaker_missing");
    addStep(result, {
      key: "standings_preview",
      label: "Standings Preview",
      status: getStatusFromBooleans({
        blockingReasons: standingsPreviewBlockers,
        warnings: standingsNotices.warnings,
      }),
      dryRun: false,
      canContinue: standingsPreviewBlockers.length === 0,
      warnings: standingsNotices.warnings,
      decisions: standingsNotices.decisions,
      blockingReasons: standingsPreviewBlockers,
      metrics: {
        readyTeams: standingsPreview.summary.readyTeams,
        blockedTeams: standingsPreview.summary.blockedTeamCount,
        tieGroups: standingsPreview.tieGroups.length,
      },
      plannedWrites: 0,
      appliedWrites: 0,
      auditId: null,
    });
    result.summary.tieBlockers = standingsPreview.tieGroups.length;
    if (standingsPreviewBlockers.length > 0) {
      result.summary.standingsApplyAllowed = false;
      result.summary.plannedWrites = result.plannedWrites.reduce((sum, item) => sum + item.count, 0);
      result.warnings = Array.from(new Set(result.warnings));
      result.blockingReasons = Array.from(new Set(result.blockingReasons));
      return result;
    }

    const standingsApply = await executeStandingsApply(
      {
        ...scope,
        source,
        execute: true,
        dryRun: false,
        confirm: STANDINGS_APPLY_CONFIRM_TOKEN,
        forceReplace: !stopOnTie,
      },
      persistence,
    );
    addStep(result, {
      key: "standings_apply",
      label: "Standings Apply",
      status: standingsApply.ok && standingsApply.applied ? "applied" : "blocked",
      dryRun: false,
      canContinue: standingsApply.ok && standingsApply.applied,
      warnings: standingsApply.warnings,
      blockingReasons: standingsApply.ok ? [] : standingsApply.blockingReasons,
      metrics: {
        duplicateDetected: standingsApply.duplicateDetected,
        plannedChanges: standingsApply.plannedChanges.length,
      },
      plannedWrites: 0,
      appliedWrites: standingsApply.applied ? standingsApply.plannedChanges.length : 0,
      auditId: standingsApply.auditLogId,
    });
    result.summary.standingsApplyAllowed = standingsApply.ok && standingsApply.applied;
    if (!standingsApply.ok || !standingsApply.applied) {
      result.summary.plannedWrites = result.plannedWrites.reduce((sum, item) => sum + item.count, 0);
      result.warnings = Array.from(new Set(result.warnings));
      result.blockingReasons = Array.from(new Set(result.blockingReasons));
      return result;
    }
    result.appliedAudits.standingsApply = standingsApply.auditLogId;
    result.summary.cashApplyAllowed = false;
    if (advanceAfterCashApply) {
      const matchdayAdvance = await executeMatchdayAdvance(
        {
          saveId: scope.saveId,
          seasonId: scope.seasonId,
          source,
          execute: true,
          dryRun: false,
          confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN,
        },
        persistence,
      );
      addStep(result, {
        key: "matchday_advance",
        label: "Matchday Advance",
        status: matchdayAdvance.ok && matchdayAdvance.applied ? "applied" : "blocked",
        dryRun: false,
        canContinue: matchdayAdvance.ok && matchdayAdvance.applied,
        warnings: matchdayAdvance.warnings,
        blockingReasons: matchdayAdvance.ok ? [] : matchdayAdvance.blockingReasons,
        metrics: {
          currentMatchday: matchdayAdvance.summary.currentMatchdayLabel,
          nextMatchday: matchdayAdvance.summary.nextMatchdayLabel ?? "season_review",
          resultApplied: matchdayAdvance.summary.resultApplied,
          standingsApplied: matchdayAdvance.summary.standingsApplied,
          seasonEnd: matchdayAdvance.scope.nextMatchdayId == null,
        },
        plannedWrites: 0,
        appliedWrites: matchdayAdvance.applied ? 1 : 0,
        auditId: matchdayAdvance.auditLogId,
      });
      result.summary.advanceAllowed = matchdayAdvance.ok && matchdayAdvance.applied;
      result.appliedAudits.matchdayAdvance = matchdayAdvance.auditLogId;
    } else {
      result.summary.advanceAllowed = false;
    }
    result.summary.plannedWrites = result.plannedWrites.reduce((sum, item) => sum + item.count, 0);
    result.warnings = Array.from(new Set(result.warnings));
    result.blockingReasons = Array.from(new Set(result.blockingReasons));
    result.ok = result.blockingReasons.length === 0;
    result.status = result.ok ? "applied" : "blocked";
    return result;
  }

  // HIER STAND FRUEHER DIE NEUBEWERTUNG DER KI-TRAININGSMODI — und genau hier war sie falsch.
  //
  // Sie schrieb `players[].trainingMode` unmittelbar vor dem Buchen, also NACH der Vorschau,
  // die die Arena dem Spieler gezeigt hat. Der Modus zieht die Moral mit (erfuellter oder
  // verfehlter Trainingswunsch, `training-mode-demand-service`), die Moral zieht ihren
  // Multiplikator in den Score — und gebucht wurde damit ein anderer Zustand als der gezeigte.
  // Gemessen: 280 von 320 Spielerzeilen abweichend, Ø 0,16, max 1,0 Punkte.
  //
  // Die Neubewertung sitzt jetzt im Spieltagswechsel (`writeLocalMatchdayAdvance`), also
  // BEVOR fuer den neuen Spieltag ueberhaupt eine Zahl entsteht. Vorschau und Buchung sehen
  // seither denselben Trainingsmodus.
  const aiBatchResult = applyAiLegacyLineupBatchLocally({
    ...scope,
    dryRun: !params.execute,
    includeWarningTeams: includeWarningLineups,
    overwriteExisting: overwriteExistingLineups,
  }, persistence);
  addStep(result, {
    key: "ai_lineups",
    label: "AI Lineups",
    status: getStatusFromBooleans({
      blockingReasons: aiBatchResult.summary.blockingReasons,
      warnings: aiBatchResult.summary.warnings,
      plannedWrites: dryRun ? aiBatchResult.summary.plannedLineups : aiBatchResult.summary.savedTeams,
    }),
    dryRun,
    canContinue: aiBatchResult.summary.skippedBlocked === 0,
    warnings: aiBatchResult.summary.warnings,
    // Captain-Begruendungen laufen ueber den Protokollkanal und faerben den Status nicht.
    decisions: aiBatchResult.summary.captainDecisions,
    blockingReasons: aiBatchResult.summary.blockingReasons,
    metrics: {
      totalTeams: aiBatchResult.summary.totalTeams,
      aiEligibleTeams: aiBatchResult.summary.aiEligibleTeams,
      skippedManual: aiBatchResult.summary.skippedManual,
      skippedPassive: aiBatchResult.summary.skippedPassive,
      skippedDisabled: aiBatchResult.summary.skippedDisabled,
      warningTeams: aiBatchResult.summary.warningTeams,
      existingLineups: aiBatchResult.summary.existingLineups,
      formCardsSelected: aiBatchResult.summary.formCardsSelected,
      negativeFormCardsSelected: aiBatchResult.summary.negativeFormCardsSelected,
      formCardPlanningMs: aiBatchResult.summary.performanceBreakdown?.formCardPlanningMs ?? null,
      aiLineupGenerationMs: aiBatchResult.summary.performanceBreakdown?.aiLineupGenerationMs ?? null,
      lineupValidationMs: aiBatchResult.summary.performanceBreakdown?.lineupValidationMs ?? null,
      mutatorPlanningMs: aiBatchResult.summary.performanceBreakdown?.mutatorPlanningMs ?? null,
      aiContextLoadMs: aiBatchResult.summary.performanceBreakdown?.contextLoadMs ?? null,
      aiSaveWriteMs: aiBatchResult.summary.performanceBreakdown?.saveWriteMs ?? null,
      aiBatchTotalMs: aiBatchResult.summary.performanceBreakdown?.totalMs ?? null,
    },
    plannedWrites: dryRun ? aiBatchResult.summary.plannedLineups : 0,
    appliedWrites: dryRun ? 0 : aiBatchResult.summary.savedTeams,
    auditId: null,
  });
  result.appliedAudits.aiLineupTeamsSaved = dryRun ? 0 : aiBatchResult.summary.savedTeams;

  const postAiSave = resolveLocalSave(persistence, scope.saveId);
  const currentContexts = postAiSave.gameState.teams.map((team) => {
    const contextResult = loadLocalLegacyLineupContextFromGameState(postAiSave.gameState, {
      ...scope,
      teamId: team.teamId,
    });
    if (!contextResult.ok) {
      throw new Error(`Resolve Preview failed for ${team.teamId}: ${contextResult.errors.join(" | ")}`);
    }
    return contextResult.context;
  });
  attachAutoRunInjuriesToContexts(currentContexts, postAiSave.gameState, scope);
  const liveResolve = buildResolvePreviewEnvelopeFromContexts(currentContexts);

  // Die EINE Rechnung des Spieltags, entstanden beim Speichern der Aufstellungen und
  // von der Arena bereits gezeigt. Sie ersetzt hier das frisch gerechnete Ergebnis —
  // sonst buchte der Commit andere Zahlen als die, die der Spieler gerade gesehen hat.
  // Genau daran scheiterte die Gleichheit vorher: Der erste Commit schreibt die
  // Nach-Spieltags-Fatigue, deren Rekonstruktion beim naechsten Resolve traf den
  // Ausgangsstand nicht exakt, und dieselbe Disziplin kam zweimal anders heraus.
  // Fehlt der Snapshot (Feld war unvollstaendig, Aufstellungen nachtraeglich
  // geaendert), bleibt es beim bisherigen Live-Ergebnis.
  //
  // Die Auswahl selbst steht in `resolveMatchdayPreviewToBook` — und dort steht sie fuer
  // BEIDE Buchungswege. Das Cockpit (`/api/resolve/legacy-matchday-apply`) ruft dieselbe
  // Funktion, statt wie vorher beim Buchen eine zweite, eigene Rechnung zu fahren.
  const previewToBook = resolveMatchdayPreviewToBook({
    gameState: postAiSave.gameState,
    scope,
    livePreview: liveResolve.preview,
  });
  const currentResolve: ResolvePreviewEnvelope =
    previewToBook.source === "snapshot" ? { ...liveResolve, preview: previewToBook.preview } : liveResolve;
  let activeResolve = currentResolve;
  let lineupSummary = buildDryRunLineupSummary({
    gameState: postAiSave.gameState,
    resolve: currentResolve,
  });

  if (dryRun) {
    const hypotheticalState = simulateAiLineupState(save, scope, {
      includeWarningLineups,
      overwriteExistingLineups,
    });
    const hypotheticalContexts = hypotheticalState.gameState.teams.map((team) => {
      const contextResult = loadLocalLegacyLineupContextFromGameState(hypotheticalState.gameState, {
        ...scope,
        teamId: team.teamId,
      });
      if (!contextResult.ok) {
        throw new Error(`Hypothetical resolve preview failed for ${team.teamId}: ${contextResult.errors.join(" | ")}`);
      }
      return contextResult.context;
    });
    attachAutoRunInjuriesToContexts(hypotheticalContexts, hypotheticalState.gameState, scope);
    const hypotheticalResolve = buildResolvePreviewEnvelopeFromContexts(hypotheticalContexts);
    activeResolve = hypotheticalResolve;
    lineupSummary = buildDryRunLineupSummary({
      gameState: hypotheticalState.gameState,
      resolve: hypotheticalResolve,
    });
  }

  result.summary.lineupsReady = lineupSummary.lineupsReady;
  result.summary.aiReady = lineupSummary.aiReady;
  result.summary.aiMissing = lineupSummary.aiMissing;
  result.summary.manualReady = lineupSummary.manualReady;
  result.summary.missingManualTeams = lineupSummary.missingManualTeams;
  result.summary.manualMissing = lineupSummary.manualMissing;
  result.summary.passiveReady = lineupSummary.passiveReady;
  result.summary.passiveMissing = lineupSummary.passiveMissing;
  result.summary.warningTeams = lineupSummary.warningTeams;
  result.summary.resolveReady = lineupSummary.resolveReady;

  // Nur die Seiten, die dieser Lauf wirklich schreibt, duerfen ihn blockieren. Eine bereits
  // gebuchte Seite wird beim Schreiben eingefroren (`frozenSides` im Result-Apply) — ihr neu
  // gerechnetes Ergebnis landet nie im Spielstand. Sie durfte die Buchung der offenen Seite aber
  // trotzdem abbrechen: Chris' Spieltag 4 kippte an der verworfenen D1-Rechnung auf
  // `missing_scores`, und damit war D2 nicht mehr buchbar. Was nicht geschrieben wird,
  // entscheidet auch nicht mit.
  const offeneSeiten = new Set<"d1" | "d2">(
    (["d1", "d2"] as const).filter((side) => !existingCommittedSides.has(side)),
  );
  const resolveStatusOffeneSeiten = getResolveStatusForSides(activeResolve.preview, offeneSeiten);
  const resolveBlockingReasons = [
    ...(lineupSummary.manualMissing > 0 ? ["missing_manual_lineup"] : []),
    ...(lineupSummary.passiveMissing > 0 ? ["passive_missing_lineup"] : []),
    // Fehlende KI-Aufstellungen blockieren genauso wie fehlende menschliche. Ohne diesen
    // Eintrag konnte ein Spieltag gewertet werden, an dem KEIN einziges Team antritt —
    // gemeldet aus einem frischen Spielstand, in dem der KI-Kaderaufbau nicht durchgelaufen
    // war: 32 Teams "keine Aufstellung", alle 0 Punkte, Spieltag trotzdem verbraucht.
    ...(lineupSummary.aiMissing > 0 ? ["missing_ai_lineup"] : []),
    ...(resolveStatusOffeneSeiten === "ready" ? [] : [`resolve_status:${resolveStatusOffeneSeiten}`]),
  ];
  addStep(result, {
    key: "resolve_preview",
    label: "Resolve Preview",
    status: getStatusFromBooleans({
      blockingReasons: resolveBlockingReasons,
      warnings: activeResolve.warnings,
      plannedWrites: 0,
    }),
    dryRun,
    canContinue: resolveBlockingReasons.length === 0,
    warnings: activeResolve.warnings,
    blockingReasons: resolveBlockingReasons,
    metrics: {
      previewStatus: activeResolve.preview.status,
      aiReady: lineupSummary.aiReady,
      manualReady: lineupSummary.manualReady,
      manualMissing: lineupSummary.manualMissing,
      passiveReady: lineupSummary.passiveReady,
      passiveMissing: lineupSummary.passiveMissing,
      teamsReady: activeResolve.summary.teamsReady,
      teamsMissingLineup: activeResolve.summary.teamsMissingLineup,
      teamsUnderfilled: activeResolve.summary.teamsUnderfilled,
      teamsMissingScoreCoverage: activeResolve.summary.teamsMissingScoreCoverage,
      usedHypotheticalAiLineups: dryRun,
      currentResolveStatus: currentResolve.preview.status,
      activeResolveStatus: activeResolve.preview.status,
    },
    plannedWrites: 0,
    appliedWrites: 0,
    auditId: null,
  });

  // ARENA-VORLAUF (PR 3, K1 — Plan Abschnitt 2.4): zwischen `resolve_preview` und `result_apply`.
  // Nur relevant fuer einen ausfuehrenden (nicht dry-run) Battle-Spieltag, dessen Lineups bereits
  // `"ready"` sind -- ein Vorlauf fuer ein noch unvollstaendiges Feld waere verschwendete Arbeit,
  // die ohnehin verworfen wuerde (Signaturpruefung in `finishArenaVorlauf()`).
  // Wurde der Vorlauf wegen veralteter Eingaben (Fingerabdruck) neu gestartet? Dann sagt ein nicht mehr "ready" stehender Spieltag: neu aufsetzen.
  let vorlaufNachDivergenz = false;
  // Auch hier zaehlen nur die offenen Seiten, sonst wuerde die zweite Disziplin ohne ihr Arena-Ergebnis gebucht.
  if (!dryRun && resolveStatusOffeneSeiten === "ready") {
    const arenaModus: ArenaModus = params.options?.arenaModus ?? "inline";
    if (arenaModus !== "aus") {
      // QUICK-SIM (27.10.): NUR dieser Modus nimmt den Node-Runner (`beschleunigeArenaVorlaufPerQuickSim()`,
      // wartet auf Node, nie auf Chromium, faellt bei einem Node-Fehler auf den Hintergrund-Vorlauf
      // zurueck). `"hintergrund"`/`"inline"` bleiben unveraendert beim Chromium-Vorlauf.
      let vorlaufErgebnis: ArenaVorlaufKickoffErgebnis;
      let quickSimMetriken: Record<string, string | number> = {};
      const feldSignatur = () => buildMatchdayResolveSignature(resolveLocalSave(persistence, scope.saveId).gameState, scope);
      const signaturVorVorlauf = arenaModus === "inline" ? feldSignatur() : null;
      if (arenaModus === "inline") {
        vorlaufErgebnis = await stelleArenaVorlaufSicher(scope, {}, persistence);
      } else if (arenaModus === "quick-sim") {
        const quickSim = await beschleunigeArenaVorlaufPerQuickSim(scope, {}, persistence);
        vorlaufErgebnis = quickSim;
        quickSimMetriken = { quickSimWeg: quickSim.weg, quickSimDauerMs: quickSim.dauerMs };
      } else {
        vorlaufErgebnis = kickoffArenaVorlauf(scope, {}, persistence);
      }
      // `applicable: false` (Manager Mode oder kein arena-aufgeloester Spieltag): GAR KEIN
      // Schritt, unveraendertes Verhalten -- derselbe Sicherheitsrahmen wie im Kickoff-Mantel.
      if (!vorlaufErgebnis.applicable) {
        // kein Schritt
      } else if (vorlaufErgebnis.status === "in_progress") {
        // HTTP-Pfad (Plan 2.3): wartet NIE auf Chromium — Vorlauf angestossen (idempotent),
        // dieser Aufruf endet hier OHNE `result_apply`. Die UI pollt weiter.
        addStep(result, {
          key: "arena_vorlauf",
          label: "Arena-Vorlauf",
          status: "blocked",
          dryRun: false,
          canContinue: false,
          warnings: [],
          blockingReasons: ["arena_vorlauf_laeuft"],
          metrics: { arenaModus, ...quickSimMetriken },
          plannedWrites: 0,
          appliedWrites: 0,
          auditId: null,
        });
        result.summary.plannedWrites = result.plannedWrites.reduce((sum, item) => sum + item.count, 0);
        result.warnings = Array.from(new Set(result.warnings));
        result.blockingReasons = Array.from(new Set([...result.blockingReasons, "arena_vorlauf_laeuft"]));
        result.ok = false;
        result.status = "blocked";
        // Inline gewartet und trotzdem offen, weil sich die Aufstellungen waehrend des Vorlaufs geaendert haben (ein Spieler
        // hat den Kader verlassen, `aufstellung-kader-abgleich.ts`): der Vorlauf wurde verworfen, neu aufsetzen.
        if (signaturVorVorlauf != null && feldSignatur() !== signaturVorVorlauf) neuAufsetzenMarke.add(result);
        return result;
      } else if (vorlaufErgebnis.status === null) {
        // KEIN Snapshot vorhanden (Feld unvollstaendig -- sollte an dieser Stelle nicht
        // vorkommen, da `activeResolve.preview.status === "ready"` oben schon vollstaendige
        // Lineups verlangt, aber defensiv behandelt statt endlos zu blockieren): es LAEUFT
        // nichts und wird auch nichts anlaufen, solange das Feld so bleibt -- kein
        // `result_apply`-Block dafuer, einfach OHNE Arena-Daten weiterbuchen (Bruecke/
        // Engine-Strukturpruefung greifen wie gewohnt, `activeResolve.preview` bleibt unveraendert).
        addStep(result, {
          key: "arena_vorlauf",
          label: "Arena-Vorlauf",
          status: "skipped",
          dryRun: false,
          canContinue: true,
          warnings: ["arena_vorlauf_kein_snapshot"],
          blockingReasons: [],
          metrics: { arenaModus },
          plannedWrites: 0,
          appliedWrites: 0,
          auditId: null,
        });
      } else if (vorlaufErgebnis.applicable) {
        // "ready" ODER "failed" sind beide TERMINAL (Plan 2.1/2.5) — der Vorlauf hat den Snapshot
        // bereits ersetzt. Preview jetzt NEU aus ihm lesen, damit `result_apply` gleich dieselben
        // Arena-Zeilen bucht, die die Buehne zeigt ("Was du siehst, wird gebucht").
        const nachVorlauf = resolveLocalSave(persistence, scope.saveId);
        let nachVorlaufPreview = resolveMatchdayPreviewToBook({
          gameState: nachVorlauf.gameState,
          scope,
          livePreview: activeResolve.preview,
        });
        // OPUS-REVIEW B3 (kritisch): ein als "ready" gespeicherter Vorlauf, dessen
        // `arenaEingabeHash` beim Buchen nicht mehr passt, darf NICHT als Bruecke gebucht werden
        // (Plan 2.4: "source==='live' darf ... nicht gebucht werden, solange kein gueltiger
        // Vorlauf zu dieser Signatur fertig ist"). Statt stillschweigend die Bruecke zu buchen,
        // wird hier EIN frischer Versuch erzwungen (`erzwingeNeuenVersuch` uebersteuert das sonst
        // sticky "ready", s. `arena-vorlauf-service.ts`) -- `"inline"` wartet darauf, `"hintergrund"`
        // blockiert wie bei einem laufenden Vorlauf.
        if (nachVorlaufPreview.arenaEingabeDivergenz) {
          vorlaufNachDivergenz = true;
          const erneuterVersuch =
            arenaModus === "inline"
              ? await stelleArenaVorlaufSicher(scope, { erzwingeNeuenVersuch: true }, persistence)
              : kickoffArenaVorlauf(scope, { erzwingeNeuenVersuch: true }, persistence);
          if (arenaModus !== "inline" || erneuterVersuch.status === "in_progress" || erneuterVersuch.status === null) {
            addStep(result, {
              key: "arena_vorlauf",
              label: "Arena-Vorlauf",
              status: "blocked",
              dryRun: false,
              canContinue: false,
              warnings: [],
              blockingReasons: ["arena_eingabe_divergenz"],
              metrics: { arenaModus },
              plannedWrites: 0,
              appliedWrites: 0,
              auditId: null,
            });
            result.warnings = Array.from(new Set(result.warnings));
            result.blockingReasons = Array.from(new Set([...result.blockingReasons, "arena_eingabe_divergenz"]));
            result.ok = false;
            result.status = "blocked";
            if (signaturVorVorlauf != null && feldSignatur() !== signaturVorVorlauf) neuAufsetzenMarke.add(result);
            return result;
          }
          // Inline UND der erzwungene Versuch ist schon fertig ("ready"/"failed") -- einmal neu
          // pruefen.
          const nachErneutemVersuch = resolveLocalSave(persistence, scope.saveId);
          nachVorlaufPreview = resolveMatchdayPreviewToBook({
            gameState: nachErneutemVersuch.gameState,
            scope,
            livePreview: activeResolve.preview,
          });
          // OPUS-REVIEW (Nachtrag 18.10., B3-Instabilitaets-Fix): divergiert es DANACH IMMER
          // NOCH zur SELBEN Signatur, ist der Eingabe-Fingerabdruck instabil (z. B. Fatigue, ein
          // von der KI neu gespeichertes Lineup mit gleicher Belegung, eine Zeitstempel-/Map-
          // Reihenfolge-Abhaengigkeit in buildArenaTeam()/buildArenaAufstellungBeide()) -- ein
          // DRITTER erzwungener Vorlauf wuerde nur eine Endlosschleife anstossen (Vorlauf
          // "ready" -> Divergenz -> neuer Vorlauf -> "ready" -> Divergenz -> ...), NIE buchen,
          // Chromium im Dauerlauf. Statt zu blockieren: die betroffenen Disziplinen werden JETZT
          // sichtbar als `"eingabe_instabil"` markiert und die PPS-Duell-Bruecke dafuer gebucht --
          // "Was du siehst, wird gebucht" bleibt gewahrt, weil genau das markierte Bruecken-
          // Ergebnis gezeigt UND gebucht wird, keine Arena-Zahl mehr.
          if (nachVorlaufPreview.arenaEingabeDivergenz) {
            const betroffeneDisziplinen = nachVorlaufPreview.arenaEingabeDivergentDisciplineIds ?? [];
            console.error(
              `[arena-vorlauf] arenaEingabeHash bleibt instabil fuer dieselbe Signatur (${scope.saveId}/${scope.matchdayId}): ${betroffeneDisziplinen.join(", ")} -- PPS-Duell-Bruecke wird mit "eingabe_instabil" gebucht, kein dritter Vorlauf.`,
            );
            const arenaAusfallByDisciplineId = new Map(
              betroffeneDisziplinen.map((disciplineId) => [
                disciplineId,
                {
                  grund: "eingabe_instabil" as const,
                  detail: `arenaEingabeHash weicht beim Buchen zweimal in Folge ab (Disziplin ${disciplineId}).`,
                  zeitpunkt: new Date().toISOString(),
                  versuch: 1,
                },
              ]),
            );
            nachVorlaufPreview = {
              preview: buildLegacyMatchdayResolvePreview(currentContexts, { arenaAusfallByDisciplineId }),
              source: "live",
            };
          }
        }
        activeResolve = { ...activeResolve, preview: nachVorlaufPreview.preview };
        const disziplinenGesamt = vorlaufErgebnis.record ? Object.keys(vorlaufErgebnis.record.disziplinen).length : 0;
        const disziplinenAusgefallen = vorlaufErgebnis.record
          ? Object.values(vorlaufErgebnis.record.disziplinen).filter((d) => d.status === "ausgefallen").length
          : 0;
        addStep(result, {
          key: "arena_vorlauf",
          label: "Arena-Vorlauf",
          status: vorlaufErgebnis.status === "failed" ? "warning" : "ready",
          dryRun: false,
          canContinue: true,
          warnings: vorlaufErgebnis.status === "failed" ? ["arena_vorlauf_teilausfall"] : [],
          blockingReasons: [],
          metrics: {
            arenaModus,
            ...quickSimMetriken,
            vorlaufStatus: vorlaufErgebnis.status,
            disziplinenGesamt,
            disziplinenAusgefallen,
            previewQuelle: nachVorlaufPreview.source,
          },
          plannedWrites: 0,
          appliedWrites: 0,
          auditId: null,
        });
      }
    }
  }

  if (dryRun) {
    result.summary.resultApplyAllowed = activeResolve.preview.status === "ready";
    result.summary.standingsApplyAllowed = false;
    result.summary.tieBlockers = 0;
    result.summary.cashApplyAllowed = false;
    result.summary.advanceAllowed = false;
    result.summary.plannedWrites = result.plannedWrites.reduce((sum, item) => sum + item.count, 0);
    result.warnings = Array.from(new Set(result.warnings));
    result.blockingReasons = Array.from(new Set(result.blockingReasons));
    if (result.blockingReasons.length > 0) {
      result.ok = false;
      result.status = "blocked";
    } else if (result.warnings.length > 0) {
      result.status = "warning";
    }
    return result;
  }

  // Wie oben zaehlen nur die offenen Seiten: eine schon gebuchte Disziplin, aus der danach jemand den Klub verlassen hat, sperrt die zweite nicht.
  const statusVorBuchung = getResolveStatusForSides(activeResolve.preview, offeneSeiten);
  if (statusVorBuchung !== "ready") {
    // Nie ohne Grund abbrechen: an Spieltag 11 stand nirgends, warum nichts gebucht wurde.
    result.blockingReasons.push(`resolve_status:${statusVorBuchung}`);
    result.ok = false;
    result.status = "blocked";
    if (vorlaufNachDivergenz) {
      // Der neue Vorlauf steht, die Vorschau dazu aber nicht (Aufstellungen nennen Spieler, die inzwischen gewechselt haben): kein stilles "ok"
      // ohne Buchung. Der Wrapper setzt den Lauf neu auf; ist die Runden-Grenze erreicht, steht der Grund im Ergebnis.
      neuAufsetzenMarke.add(result);
    }
    result.summary.plannedWrites = result.plannedWrites.reduce((sum, item) => sum + item.count, 0);
    result.warnings = Array.from(new Set(result.warnings));
    result.blockingReasons = Array.from(new Set(result.blockingReasons));
    return result;
  }

  // „Was du siehst, wird gebucht": hat die Arena ihre Preview mitgeschickt und beschreibt sie
  // dieselben Aufstellungen, die jetzt in der Ablage stehen, wird SIE festgeschrieben — nicht das
  // Ergebnis einer zweiten Auflösung. Passt sie nicht mehr, bleibt es beim frisch gerechneten
  // Ergebnis, und der Grund steht als Warnung in der Rückmeldung statt still zu verschwinden.
  const previewDecision = decideResolvePreviewToBook({
    submitted: params.options?.submittedPreview,
    serverPreview: activeResolve.preview,
    scope,
  });
  if (previewDecision.rejectedReason) {
    result.warnings.push(previewDecision.rejectedReason);
  }

  const resultApplyService = new LegacyMatchdayResultApplyService(undefined, undefined, persistence);
  const resultApply = await resultApplyService.applyLegacyMatchdayResult({
    ...scope,
    source,
    execute: true,
    dryRun: false,
    confirm: APPLY_CONFIRM_TOKEN,
    commitThroughSide,
    // Der D2-Commit trifft auf das Teil-Ergebnis, das der D1-Commit hinterlassen hat,
    // und muss es ersetzen duerfen. Ohne Teil-Commit bleibt es beim alten Verhalten.
    forceReplace: existingMatchdayResult != null,
    preloadedContexts: currentContexts,
    preloadedPreview: previewDecision.preview,
  });
  addStep(result, {
    key: "result_apply",
    label: "Result Apply",
    status: resultApply.ok && resultApply.applied ? "applied" : "blocked",
    dryRun: false,
    canContinue: resultApply.ok && resultApply.applied,
    warnings: resultApply.ok ? resultApply.blockingReasons : resultApply.blockingReasons ?? [],
    blockingReasons: resultApply.ok ? [] : resultApply.blockingReasons ?? [resultApply.error],
    metrics: {
      previewStatus: resultApply.previewStatus ?? "—",
      teamsTotal: resultApply.ok ? resultApply.teamsTotal : null,
      resultsWritten: resultApply.ok ? resultApply.resultsWritten : null,
      contextLoadMs: resultApply.ok ? resultApply.performanceBreakdown?.contextLoadMs ?? null : null,
      resolvePreviewMs: resultApply.ok ? resultApply.performanceBreakdown?.resolvePreviewMs ?? null : null,
      lineupValidationMs: resultApply.ok ? resultApply.performanceBreakdown?.lineupValidationMs ?? null : null,
      playerPerformanceAggregationMs: resultApply.ok ? resultApply.performanceBreakdown?.playerPerformanceAggregationMs ?? null : null,
      existingLookupMs: resultApply.ok ? resultApply.performanceBreakdown?.existingLookupMs ?? null : null,
      recordMapMs: resultApply.ok ? resultApply.performanceBreakdown?.recordMapMs ?? null : null,
      standingsObjectiveRefreshMs: resultApply.ok ? resultApply.performanceBreakdown?.standingsObjectiveRefreshMs ?? null : null,
      resultApplyTotalMs: resultApply.ok ? resultApply.performanceBreakdown?.totalMs ?? null : null,
      saveWriteMs: resultApply.ok ? resultApply.performanceBreakdown?.saveWriteMs ?? null : null,
    },
    plannedWrites: 0,
    appliedWrites: resultApply.ok ? resultApply.resultsWritten : 0,
    auditId: resultApply.ok ? resultApply.matchdayResultId : null,
  });
  result.summary.resultApplyAllowed = resultApply.ok && resultApply.applied;
  if (!resultApply.ok || !resultApply.applied) {
    result.summary.plannedWrites = result.plannedWrites.reduce((sum, item) => sum + item.count, 0);
    result.warnings = Array.from(new Set(result.warnings));
    result.blockingReasons = Array.from(new Set(result.blockingReasons));
    return result;
  }
  result.appliedAudits.resultApply = resultApply.matchdayResultId;

  const standingsPreview = await buildStandingsPreview({ ...scope, source }, undefined, persistence);
  const standingsNotices = splitStandingsNotices(standingsPreview.items.flatMap((item) => item.warnings));
  const standingsPreviewBlockers =
    stopOnTie && (standingsPreview.tieGroups?.length ?? 0) > 0
      ? [...standingsPreview.blockedRules, "tie_groups_require_confirmed_policy"]
      : standingsPreview.blockedRules.filter((rule) => rule !== "global_score_tie_breaker_missing");
  addStep(result, {
    key: "standings_preview",
    label: "Standings Preview",
    status: getStatusFromBooleans({
      blockingReasons: standingsPreviewBlockers,
      warnings: standingsNotices.warnings,
    }),
    dryRun: false,
    canContinue: standingsPreviewBlockers.length === 0,
    warnings: standingsNotices.warnings,
    decisions: standingsNotices.decisions,
    blockingReasons: standingsPreviewBlockers,
    metrics: {
      readyTeams: standingsPreview.summary.readyTeams,
      blockedTeams: standingsPreview.summary.blockedTeamCount,
      tieGroups: standingsPreview.tieGroups.length,
    },
    plannedWrites: 0,
    appliedWrites: 0,
    auditId: null,
  });
  result.summary.tieBlockers = standingsPreview.tieGroups.length;
  if (standingsPreviewBlockers.length > 0) {
    result.summary.standingsApplyAllowed = false;
    result.summary.plannedWrites = result.plannedWrites.reduce((sum, item) => sum + item.count, 0);
    result.warnings = Array.from(new Set(result.warnings));
    result.blockingReasons = Array.from(new Set(result.blockingReasons));
    return result;
  }

  const standingsApplyStartedAt = performance.now();
  const standingsApply = await executeStandingsApply(
    {
      ...scope,
      source,
      execute: true,
      dryRun: false,
      confirm: STANDINGS_APPLY_CONFIRM_TOKEN,
      forceReplace: !stopOnTie,
    },
    persistence,
  );
  const standingsApplyDurationMs = Math.round(performance.now() - standingsApplyStartedAt);
  addStep(result, {
    key: "standings_apply",
    label: "Standings Apply",
    status: standingsApply.ok && standingsApply.applied ? "applied" : "blocked",
    dryRun: false,
    canContinue: standingsApply.ok && standingsApply.applied,
    warnings: standingsApply.warnings,
    blockingReasons: standingsApply.ok ? [] : standingsApply.blockingReasons,
    metrics: {
      duplicateDetected: standingsApply.duplicateDetected,
      plannedChanges: standingsApply.plannedChanges.length,
      durationMs: standingsApplyDurationMs,
    },
    plannedWrites: 0,
    appliedWrites: standingsApply.applied ? standingsApply.plannedChanges.length : 0,
    auditId: standingsApply.auditLogId,
  });
  result.summary.standingsApplyAllowed = standingsApply.ok && standingsApply.applied;
  if (!standingsApply.ok || !standingsApply.applied) {
    result.summary.plannedWrites = result.plannedWrites.reduce((sum, item) => sum + item.count, 0);
    result.warnings = Array.from(new Set(result.warnings));
    result.blockingReasons = Array.from(new Set(result.blockingReasons));
    return result;
  }
  result.appliedAudits.standingsApply = standingsApply.auditLogId;
  result.summary.cashApplyAllowed = false;
  if (advanceAfterCashApply) {
    const matchdayAdvance = await executeMatchdayAdvance(
      {
        saveId: scope.saveId,
        seasonId: scope.seasonId,
        source,
        execute: true,
        dryRun: false,
        confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN,
      },
      persistence,
    );
    addStep(result, {
      key: "matchday_advance",
      label: "Matchday Advance",
      status: matchdayAdvance.ok && matchdayAdvance.applied ? "applied" : "blocked",
      dryRun: false,
      canContinue: matchdayAdvance.ok && matchdayAdvance.applied,
      warnings: matchdayAdvance.warnings,
      blockingReasons: matchdayAdvance.ok ? [] : matchdayAdvance.blockingReasons,
      metrics: {
        currentMatchday: matchdayAdvance.summary.currentMatchdayLabel,
        nextMatchday: matchdayAdvance.summary.nextMatchdayLabel ?? "season_review",
        resultApplied: matchdayAdvance.summary.resultApplied,
        standingsApplied: matchdayAdvance.summary.standingsApplied,
        seasonEnd: matchdayAdvance.scope.nextMatchdayId == null,
      },
      plannedWrites: 0,
      appliedWrites: matchdayAdvance.applied ? 1 : 0,
      auditId: matchdayAdvance.auditLogId,
    });
    result.summary.advanceAllowed = matchdayAdvance.ok && matchdayAdvance.applied;
    result.appliedAudits.matchdayAdvance = matchdayAdvance.auditLogId;
  } else {
    result.summary.advanceAllowed = false;
  }

  result.summary.plannedWrites = result.plannedWrites.reduce((sum, item) => sum + item.count, 0);
  result.warnings = Array.from(new Set(result.warnings));
  result.blockingReasons = Array.from(new Set(result.blockingReasons));
  result.ok = result.blockingReasons.length === 0;
  result.status = result.ok ? "applied" : "blocked";
  return result;
}
