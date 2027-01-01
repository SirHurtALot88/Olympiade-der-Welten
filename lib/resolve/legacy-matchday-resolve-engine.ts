import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { ordneNachGebuchterLeistung, platzLeistungFuer } from "@/lib/resolve/platz-leistung";
import { teamPunkteMitDreiPunkte } from "@/lib/resolve/drei-punkte";
import { bilanzNachVierteln, istStaffelGrossGroesse } from "@/lib/standings/punkte-format";
import { farbregelAusRegeln } from "@/lib/morale/form-moral-regeln";
import { buildFormWirkungMap } from "@/lib/morale/form-moral-modifikator";
import { hasResolveReadyModifierSources } from "@/lib/lineups/legacy-modifier-source-contract";
import { countSelectedAvailablePlayers, isPartialLineupComplete } from "@/lib/lineups/legacy-matchday-partial-lineup-rule";
import { applyCaptainRivalryPressureReduction, calculateSideSlotRoleModifierBreakdown } from "@/lib/lineups/matchday-slot-roles";
import { scoreLegacyLineupDisciplineSide } from "@/lib/lineups/legacy-score-engine";
import type { LegacyLineupLoadedContext, LegacyResolvePreviewOptions } from "@/lib/lineups/legacy-lineup-types";
import type { Begegnung } from "@/lib/beziehungen/begegnungen";
import type { Karte } from "@/lib/resolve/schiri-karten";
import { einsatzPpAus, einsatzPpFuer } from "@/lib/resolve/einsatz-pp";
import type { ArenaVorfall } from "@/lib/verletzung/verletzungs-moment";
import {
  calculateMvpForcedMutatorModifierForSide,
  buildFormkartenPlayers,
  calculateFormModifierForSide,
  resolveEffectiveLineupModifiers,
  calculateMutatorModifierForSide,
  buildMatchdayMutatorTraitsBySide,
  mitMutatorForm,
  toBattleArenaOrganicMutatorResult,
  toBattleDuellMutatorResult,
  getFormCardColorForDisciplineCategory,
} from "@/lib/lineups/legacy-lineup-modifiers";
import { calculatePassiveTeamPowerBonus, calculateTeamPowerModifierForSide } from "@/lib/lineups/team-powers";
import { getTeamRelationship } from "@/lib/rivalries/team-rivalries";
import { selectTeamCaptain } from "@/lib/morale/player-demands-service";
import { buildPlayerMoralePerformanceMap } from "@/lib/morale/player-morale-performance";
import { distributeRankPointsToPlayers, getRankToPointsValue } from "@/lib/resolve/rank-to-points";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import { isBattleModeSave } from "@/lib/season/game-mode";
import { isMutatorAlsFormAktiv, mutatorFormJeSpieler } from "@/lib/battle/battle-mutator-organisch";
import {
  baueFixtureIndex,
  berechneDuellVerhaeltnis,
  berechneErgebnisNormiert,
  berechnePpsDuellOverrides,
  findeSpieltagsFixtures,
  KONSTANTSUMME_NIVEAU_DISCIPLINE_IDS,
  outcomeAusPunkten,
  ppAusSpielerScore,
  resolveNiveauReferenz,
  resolveSpielerPpReferenz,
} from "@/lib/resolve/battle-mode-pps-duell";
// MINI-DM-POD-RESOLVE (19.10., docs/design/mini-dm-pod-resolve-19-10.md): Mini-DM ist die EINZIGE
// Disziplin, die hier als Vierergruppe statt als Zweier-Duell aufgeloest wird -- s. Kopfkommentar
// an mini-dm-pod-resolve.ts fuer die volle Begruendung.
import { berechneMiniDmPodOverrides, istMotorPodQuelle } from "@/lib/resolve/mini-dm-pod-resolve";
import { berechneBahnPodOverrides, istBahnPodDisziplin } from "@/lib/resolve/bahn-pod-resolve";
import { getPodsForMatchday } from "@/lib/season/mini-dm-pod-schedule";
import { BATTLEFIELD_DISCIPLINE_ID, isViererPodDiscipline, MINI_DM_DISCIPLINE_ID } from "@/lib/season/season-discipline-schedule";
// SICHTBARE ARENA-AUSFÄLLE (Plan battle-arena-auto-run-anbindung-plan-16-10.md Abschnitt 3.2
// Punkt 4): arena-resolved-disciplines.ts hat ABSICHTLICH keine Fremd-Importe (s. Dateikopf dort),
// der Import hier ist deshalb erlaubt und unproblematisch -- die Engine braucht die Menge, um zu
// wissen, fuer welche Disziplinen ein fehlendes Arena-Ergebnis ueberhaupt markiert werden soll.
import { ARENA_RESOLVED_DISCIPLINE_IDS } from "@/lib/battle/arena-resolved-disciplines";
import { baueErgebnisTeilePps } from "@/lib/resolve/ergebnis-teile";
import { baueErgebnisTeileArena } from "@/lib/resolve/ergebnis-teile-arena";
import { packeEinsatzWertTeile, type EinsatzKartenSeite, type EinsatzWertRoh } from "@/lib/resolve/einsatz-wert-teile";
import { erwartungImSpieltag, tagesErwartungsGrundlage, tagesPpQuantile } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { ordnePpNachEignung, ppEignungFuer } from "@/lib/resolve/pp-eignung";
import { hebeGeteilteSpitze, ppFuenfFuer } from "@/lib/resolve/pp-fuenf";
import { ppTagesankerFuer } from "@/lib/resolve/pp-tagesanker";
import { ppAusKurveSkaliert, ppSkalaModus } from "@/lib/resolve/pp-skala";
import { ergebnisSkalaVersionFuer } from "@/lib/resolve/wertungs-skalen";
import { wendeErgebnisSkalaE1An } from "@/lib/resolve/ergebnis-skala-anwenden";
import { battlefieldFormatFuer } from "@/lib/resolve/battlefield-format";
import { hockeyTorwartFuer } from "@/lib/resolve/hockey-torwart";
import { basketballPusteFuer } from "@/lib/resolve/basketball-puste";
import { kampfAnkerVariante, kampfRegelFuer } from "@/lib/resolve/kampf-regel";
import { zeitfahrenStreckeAnkerVariante } from "@/lib/resolve/zeitfahren-strecke";
import { takeshiKursAnkerVariante } from "@/lib/resolve/takeshi-kurs";
import { climbingRouteAnkerVariante } from "@/lib/resolve/climbing-route";
import { spielzeitAnkerVariante } from "@/lib/resolve/spielzeit-regel";
import { buehneInhaltAnkerVariante } from "@/lib/resolve/buehne-inhalt";
import { dauerAnkerVariante, dauerWertFaktorFuer, tdmAnkerRespawn } from "@/lib/resolve/dauer-nach-kadergroesse";
import { basketballFormatFuer, basketballRangAltAnker } from "@/lib/resolve/basketball-regel";
import { hockeyFormatFuer } from "@/lib/resolve/hockey-rollen";
import { hockeyModusFuer, hockeyWertungFuer } from "@/lib/resolve/hockey-modus";
import { breakingFormatFuer } from "@/lib/resolve/breaking-format";
import { basketballFormatVarianteFuer, footballFormatVarianteFuer, gewichthebenFormatVarianteFuer } from "@/lib/resolve/format-varianten";
import { wertungEinMassFuer } from "@/lib/resolve/wertung-ein-mass";
import { wertungsModusAnders, wertungsModusFuer } from "@/lib/resolve/wertungs-modus";
import type { GameState } from "@/lib/data/olyDataTypes";
import type {
  ArenaAusfall,
  DisciplineHighlightCandidate,
  DisciplineResolvePreview,
  DisciplineTeamResolvePreview,
  LegacyMatchdayResolvePreview,
  PlayerPerformancePreview,
  ResolvePreviewStatus,
  TeamResolvePreview,
} from "@/lib/resolve/legacy-matchday-resolve-types";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

function rankDescending<T>(items: T[], scoreAccessor: (item: T) => number) {
  return [...items]
    .sort((left, right) => scoreAccessor(right) - scoreAccessor(left))
    .map((item, index) => ({ item, rank: index + 1 }));
}

function roundScore(value: number) {
  return Math.round(value * 10) / 10;
}

// Gleichstand-Regel: Teams mit exakt gleicher (auf Anzeige-Präzision gerundeter)
// Punktzahl teilen sich den besseren Rang (Standard Competition Ranking: 1, 2, 2, 4).
// Damit erhalten bei Gleichstand beide Teams die höheren Punkte statt einer
// alphabetisch-nach-teamId aufgelösten Reihenfolge.
function rankDescendingSharedTies<T>(items: T[], scoreAccessor: (item: T) => number) {
  const sorted = [...items].sort((left, right) => scoreAccessor(right) - scoreAccessor(left));
  let previousScore: number | null = null;
  let sharedRank = 0;
  return sorted.map((item, index) => {
    const score = roundScore(scoreAccessor(item));
    if (previousScore === null || score !== previousScore) {
      sharedRank = index + 1;
      previousScore = score;
    }
    return { item, rank: sharedRank };
  });
}

/**
 * LIGA-LOKALES RANKING (docs/design/liga-split-plan.md, Abschnitt 0 Fund 3 / 2.2, PR 3).
 *
 * `rankDescendingSharedTies` rankt seit jeher ALLE uebergebenen Teams gemeinsam (das 32er-"Rennen").
 * Ist der Liga-Split aktiv, wird daraus je Disziplin/Seite ein 16er-Rennen PRO LIGA -- die Formel
 * (Shared-Ties, `getRankToPointsValue`) bleibt exakt dieselbe, nur der Rangraum schrumpft auf die
 * eigene Liga. Ohne aktiven Split (jeder heutige Save, `gameState` fehlt oder
 * `isLeagueSplitActive()===false`) bleibt GENAU EINE Gruppe uebrig -- bit-identisch zu einem
 * direkten `rankDescendingSharedTies(items, scoreAccessor)`-Aufruf (gleiche Sortierung, gleiche
 * Reihenfolge, da die Gruppe in Iterationsreihenfolge der Eingabe befuellt wird).
 */
function rankWithinLeagueScope<T>(
  items: T[],
  scoreAccessor: (item: T) => number,
  teamIdAccessor: (item: T) => string,
  gameState: GameState | undefined,
): Array<{ item: T; rank: number }> {
  if (!gameState || !isLeagueSplitActive(gameState)) {
    return rankDescendingSharedTies(items, scoreAccessor);
  }

  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = getLeagueOf(gameState, teamIdAccessor(item)) ?? "unassigned";
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }

  const result: Array<{ item: T; rank: number }> = [];
  for (const list of groups.values()) {
    result.push(...rankDescendingSharedTies(list, scoreAccessor));
  }
  return result;
}

function selectDebuffTargets(input: {
  source: DisciplineTeamResolvePreview;
  teamResults: DisciplineTeamResolvePreview[];
  preRanksByTeamId: Map<string, number>;
}) {
  const eligible = input.teamResults.filter((team) => team.teamId !== input.source.teamId && !team.missingLineup);
  if (eligible.length === 0 || !input.source.teamPowerEffectType || !input.source.teamPowerTargetMode) {
    return [];
  }

  const sourceRank = input.preRanksByTeamId.get(input.source.teamId) ?? input.source.rank;
  const sortedByScore = [...eligible].sort((left, right) => right.score - left.score);
  const sortedByRankDistance = [...eligible].sort((left, right) => {
    const leftDistance = Math.abs((input.preRanksByTeamId.get(left.teamId) ?? left.rank) - sourceRank);
    const rightDistance = Math.abs((input.preRanksByTeamId.get(right.teamId) ?? right.rank) - sourceRank);
    if (leftDistance !== rightDistance) return leftDistance - rightDistance;
    return right.score - left.score;
  });
  const rivalTarget = [...eligible].sort((left, right) => {
    const leftValue = getTeamRelationship(input.source.teamId, left.teamId)?.value ?? 0;
    const rightValue = getTeamRelationship(input.source.teamId, right.teamId)?.value ?? 0;
    if (leftValue !== rightValue) return leftValue - rightValue;
    return right.score - left.score;
  })[0] ?? null;

  if (input.source.teamPowerTargetMode === "single_rival") {
    return [rivalTarget ?? sortedByScore[0]].filter((team): team is DisciplineTeamResolvePreview => Boolean(team));
  }

  if (input.source.teamPowerTargetMode === "single_top") {
    return [sortedByScore[0]].filter((team): team is DisciplineTeamResolvePreview => Boolean(team));
  }

  if (input.source.teamPowerTargetMode === "single_rank_neighbor") {
    return [sortedByRankDistance[0]].filter((team): team is DisciplineTeamResolvePreview => Boolean(team));
  }

  if (input.source.teamPowerTargetMode === "rank_band") {
    const limit = Math.max(input.source.teamPowerTargetLimit ?? 2, 1);
    return sortedByRankDistance.slice(0, limit);
  }

  return [];
}

function applyTeamPowerDebuffs(teamResults: DisciplineTeamResolvePreview[]) {
  const preRanked = rankDescending(teamResults, (team) => team.score);
  const preRanksByTeamId = new Map(preRanked.map(({ item, rank }) => [item.teamId, rank] as const));
  const debuffSources = teamResults.filter(
    (team) =>
      (team.teamPowerEffectType === "snipe_debuff" ||
        team.teamPowerEffectType === "field_debuff" ||
        team.teamPowerEffectType === "rivalry_debuff") &&
      (team.teamPowerImpact ?? 0) > 0,
  );

  if (debuffSources.length === 0) {
    return { results: teamResults, factorByTeamId: new Map<string, number>() };
  }

  const debuffByTeamId = new Map<string, { amount: number; labels: string[] }>();
  for (const source of debuffSources) {
    const targets = selectDebuffTargets({ source, teamResults, preRanksByTeamId });
    const impactPct = source.teamPowerImpact ?? 0;
    for (const target of targets) {
      const rawImpact = roundScore((target.score * impactPct) / 100);
      const perTargetImpact = source.teamPowerEffectType === "field_debuff" ? roundScore(rawImpact * 0.65) : rawImpact;
      const current = debuffByTeamId.get(target.teamId) ?? { amount: 0, labels: [] };
      current.amount = roundScore(current.amount + perTargetImpact);
      current.labels.push(`${source.teamName}: ${source.teamPowerLabel ?? "Team-Power"} -${perTargetImpact} (${impactPct}%)`);
      debuffByTeamId.set(target.teamId, current);
    }
  }

  const factorByTeamId = new Map<string, number>();
  const results = teamResults.map((team) => {
    const debuff = debuffByTeamId.get(team.teamId);
    if (!debuff) {
      return team;
    }
    const preDebuffScore = team.score;
    const nextScore = roundScore(Math.max(preDebuffScore - debuff.amount, 0));
    const factor = preDebuffScore > 0 ? nextScore / preDebuffScore : 1;
    factorByTeamId.set(team.teamId, factor);
    return {
      ...team,
      finalPreviewScore: nextScore,
      score: nextScore,
      entries: team.entries.map((entry) => ({
        ...entry,
        finalPlayerScore: entry.finalPlayerScore == null ? entry.finalPlayerScore : roundScore(entry.finalPlayerScore * factor),
        formSystematisch: entry.formSystematisch == null ? entry.formSystematisch : roundScore(entry.formSystematisch * factor),
      })),
      warnings: [...team.warnings, ...debuff.labels.map((label) => `team_power_debuff:${label}`)],
    };
  });

  return { results, factorByTeamId };
}

/** Gehört dieses Team einem Menschen? Nur dann speichert die Warum-Zerlegung die Anteile je Spieler. */
function istMenschenTeam(gameState: GameState | null | undefined, teamId: string): boolean {
  const modus = gameState?.seasonState?.teamControlSettings?.[teamId]?.controlMode;
  if (modus) return modus !== "ai";
  return Boolean(gameState?.teams.find((team) => team.teamId === teamId)?.humanControlled);
}

function buildPlayerNameResolver(contexts: LegacyLineupLoadedContext[]) {
  const byPlayerId = new Map<string, string>();
  for (const context of contexts) {
    for (const player of context.rosterPlayers) {
      byPlayerId.set(player.id, player.name);
    }
  }
  return (playerId: string) => byPlayerId.get(playerId) ?? playerId;
}

function buildDisciplineNameResolver(contexts: LegacyLineupLoadedContext[]) {
  const byDisciplineId = new Map<string, string>();
  for (const context of contexts) {
    for (const discipline of context.disciplines) {
      byDisciplineId.set(discipline.id, discipline.name);
    }
  }
  return (disciplineId: string) => byDisciplineId.get(disciplineId) ?? disciplineId;
}

function getDisciplineSideMeta(context: LegacyLineupLoadedContext) {
  return [
    { disciplineSide: "d1" as const, disciplineId: context.contextMeta.d1DisciplineId },
    { disciplineSide: "d2" as const, disciplineId: context.contextMeta.d2DisciplineId },
  ].filter((entry): entry is { disciplineSide: "d1" | "d2"; disciplineId: string } => Boolean(entry.disciplineId));
}

function resolveSideStatus(input: {
  disciplineId: string | null;
  missingLineup: boolean;
  missingScores: string[];
  isComplete: boolean;
  missingSources: boolean;
}): ResolvePreviewStatus {
  if (!input.disciplineId) return "blocked";
  if (input.missingLineup) return "missing_lineups";
  if (input.missingScores.length > 0) return "missing_scores";
  if (!input.isComplete) return "incomplete_lineups";
  if (input.missingSources) return "missing_sources";
  return "ready";
}

function getWorseStatus(left: ResolvePreviewStatus, right: ResolvePreviewStatus): ResolvePreviewStatus {
  const priority: Record<ResolvePreviewStatus, number> = {
    ready: 0,
    missing_sources: 1,
    incomplete_lineups: 2,
    missing_lineups: 3,
    missing_scores: 4,
    blocked: 5,
  };
  return priority[left] >= priority[right] ? left : right;
}

/** Erschöpfungsstand bleibt (Anzeige, Rollen), nur der Leistungsfaktor ist neutral. */
function ohneErschoepfungsAbzug(werte: Record<string, { count: number; multiplier: number }> | null | undefined) {
  return werte ? Object.fromEntries(Object.entries(werte).map(([id, wert]) => [id, { count: wert.count, multiplier: 1 }])) : null;
}

/**
 * DER STATUS NUR DER SEITEN, DIE NOCH GEBUCHT WERDEN.
 *
 * `preview.status` ist der schlechteste Status ueber BEIDE Seiten. Fuer die Frage „darf ich die
 * offene Seite buchen?" ist das die falsche Auskunft: eine bereits gebuchte Seite wird beim
 * Schreiben ohnehin eingefroren (`legacy-matchday-result-apply-service.ts`, `frozenSides`) — ihr
 * neu gerechnetes Ergebnis landet nie im Spielstand. Es durfte die Buchung aber trotzdem
 * abbrechen.
 *
 * GEMELDET VON CHRIS: „wieso wird D1 in D2 noch mal gerechnet? das ist doch gar nicht noetig!"
 * Sein Spieltag 4 hing genau daran: zwei in D1 verletzte Spieler liessen die (verworfene)
 * D1-Rechnung auf `missing_scores` kippen, und damit war auch D2 nicht mehr buchbar.
 *
 * Was eingefroren gespeichert wird, darf auch nicht mehr mitentscheiden.
 */
export function getResolveStatusForSides(
  preview: Pick<LegacyMatchdayResolvePreview, "status" | "disciplinePreviews">,
  sides: ReadonlySet<"d1" | "d2">,
): ResolvePreviewStatus {
  // Keine Einschraenkung (oder keine Seiten-Angaben vorhanden) → unveraendert der Gesamtstatus.
  if (sides.size === 0) return preview.status;
  const relevante = preview.disciplinePreviews.filter((entry) => sides.has(entry.disciplineSide));
  if (relevante.length === 0) return preview.status;
  return relevante.reduce<ResolvePreviewStatus>(
    (current, entry) =>
      entry.teamResults.reduce<ResolvePreviewStatus>(
        (inner, team) => getWorseStatus(inner, team.status),
        current,
      ),
    "ready",
  );
}

function shouldFlagMissingSources(
  score: ReturnType<typeof scoreLegacyLineupDisciplineSide>,
  resolveOptions: LegacyResolvePreviewOptions,
  context: LegacyLineupLoadedContext,
) {
  if (resolveOptions.modifierMode === "mvp_forced_mutators") {
    return false;
  }
  if (!hasResolveReadyModifierSources(context)) {
    return true;
  }
  return score.fatigueStatus !== "mapped";
}

function isPartialLineupAllowed(context: LegacyLineupLoadedContext) {
  const requiredTotalUniquePlayers = getDisciplineSideMeta(context).reduce((sum, meta) => {
    return (
      sum +
      (
        context.disciplineSidePlayerCounts?.[`${meta.disciplineId}::${meta.disciplineSide}`] ??
        context.disciplinePlayerCounts[meta.disciplineId] ??
        0
      )
    );
  }, 0);
  const selectedPlayerIds = new Set((context.existingDraft?.entries ?? []).map((entry) => entry.playerId));

  return isPartialLineupComplete({
    activePlayersCount: context.activePlayers.length,
    requiredTotalUniquePlayers,
    selectedAvailablePlayerCount: countSelectedAvailablePlayers(
      selectedPlayerIds,
      context.activePlayers.map((eintrag) => eintrag.playerId),
    ),
    selectedPlayerCount: selectedPlayerIds.size,
    istGesperrt: context.existingDraft?.status === "locked",
  });
}

export function buildLegacyMatchdayResolvePreview(
  contexts: LegacyLineupLoadedContext[],
  options?: LegacyResolvePreviewOptions,
): LegacyMatchdayResolvePreview {
  if (contexts.length === 0) {
    throw new Error("At least one loaded legacy lineup context is required for matchday resolve preview.");
  }

  const resolveOptions: LegacyResolvePreviewOptions = {
    modifierMode: options?.modifierMode ?? "legacy_selected_traits",
    captainMode: options?.captainMode ?? "selected_captain",
    arenaTeamPointsByDisciplineId: options?.arenaTeamPointsByDisciplineId ?? null,
    arenaIndividualBoxscorePpsByDisciplineId: options?.arenaIndividualBoxscorePpsByDisciplineId ?? null,
    arenaIndividualBoxscorePpsVorAnkerByDisciplineId: options?.arenaIndividualBoxscorePpsVorAnkerByDisciplineId ?? null,
    arenaPpTagesKurveByDisciplineId: options?.arenaPpTagesKurveByDisciplineId ?? null,
    arenaSupportByDisciplineId: options?.arenaSupportByDisciplineId ?? null,
    arenaBegegnungenByDisciplineId: options?.arenaBegegnungenByDisciplineId ?? null,
    arenaKartenByDisciplineId: options?.arenaKartenByDisciplineId ?? null,
    arenaEinsatzByDisciplineId: options?.arenaEinsatzByDisciplineId ?? null,
    arenaVerletzungenByDisciplineId: options?.arenaVerletzungenByDisciplineId ?? null,
    arenaAusfallByDisciplineId: options?.arenaAusfallByDisciplineId ?? null,
    // MINI-DM-FFA-ROHDATEN (PR 4, 21.10.): kein heutiger Aufrufer setzt dieses Feld (s.
    // Kommentar an `LegacyResolvePreviewOptions.miniDmFfaPodRohdatenByDisciplineId`) -- der
    // Default `null` haelt den Mini-DM-Zweig unten IMMER beim bisherigen PPS-Pod-Pfad.
    miniDmFfaPodRohdatenByDisciplineId: options?.miniDmFfaPodRohdatenByDisciplineId ?? null,
    // BATTLEFIELD-GEFECHT (02.11. abends): vom Arena-Vorlauf geliefert (`runBattlefieldPodMatchday()`),
    // sonst `null` -- dann bucht der Battlefield-Pod unveraendert ueber den PPS-Pod.
    battlefieldPodRohdatenByPodId: options?.battlefieldPodRohdatenByPodId ?? null,
    // BAHN-POD-ROHDATEN (02.11.): vom Arena-Vorlauf gesetzt, s. `LegacyResolvePreviewOptions`.
    bahnPodRohdatenByDisciplineId: options?.bahnPodRohdatenByDisciplineId ?? null,
  };
  // SICHTBARE ARENA-AUSFÄLLE: EIN Zeitstempel fuer die ganze Vorschau (statt je Team neu
  // `new Date().toISOString()` zu rufen) -- rein kosmetisch (Log/Tooltip), aber so bekommen nicht
  // 32 Zeilen derselben Disziplin 32 leicht verschiedene Millisekunden-Zeitstempel.
  const nichtAusgefuehrtZeitpunkt = new Date().toISOString();
  const base = contexts[0];
  /**
   * SICHERHEITSRAHMEN Battle Mode PR7, seit WEG B disziplin-bewusst statt Basketball-fest: eine
   * mitgelieferte Arena-Punkte-Map (jetzt `disciplineId -> teamId -> Override`) wird NUR fuer eine
   * Disziplin angewendet, wenn (a) der Save Battle Mode ist UND (b) genau diese Disziplin einen
   * eigenen Eintrag in `resolveOptions.arenaTeamPointsByDisciplineId` traegt. Jede andere
   * Kombination (Manager Mode, eine Disziplin ohne eigenen Eintrag, auch in einem Battle-Mode-Save)
   * bleibt exakt beim PPS-Pfad, selbst wenn die Map fuer eine ANDERE Disziplin gesetzt ist — keine
   * Verhaltensaenderung dort. Ohne `gameState` (aeltere/Test-Contexts ohne dieses Feld) bleibt es
   * defensiv beim bisherigen PPS-Pfad.
   */
  const isBattleModeArenaEligible = Boolean(base.gameState && isBattleModeSave(base.gameState));
  /** Gespielte Formkarten je `teamId|d1/d2`, für die Zerlegung je Einsatz (`einsatz-wert-teile.ts`). */
  const einsatzKarten = new Map<string, EinsatzKartenSeite>();
  /**
   * PPS-DUELL-BRUECKE (docs/design/pps-duell-bruecke-punkteverhaeltnis-16-10.md): in einem
   * Battle-Save ist das Fixture des Spieltags die Einheit JEDER Disziplin. Wer an diesem Spieltag
   * gegen wen spielt, steht schon vor dem Scoring fest — der Index wird einmal gebaut. `null` ausserhalb
   * von Battle Mode: dort aendert sich nichts.
   */
  const duellFixtureIndex = isBattleModeArenaEligible
    ? baueFixtureIndex(findeSpieltagsFixtures(base.gameState, base.matchdayId))
    : null;
  const kontextTeamIds = new Set(contexts.map((context) => context.team.id));
  const hatArenaErgebnis = (disciplineId: string, teamId: string) =>
    isBattleModeArenaEligible && (resolveOptions.arenaTeamPointsByDisciplineId?.get(disciplineId)?.has(teamId) ?? false);
  /** Wird diese Seite ueber das PPS-Duell gewertet (Fixture vorhanden, Gegner geladen, kein Arena-Ergebnis)? */
  const istPpsDuellSeite = (disciplineId: string, teamId: string) => {
    const fixture = duellFixtureIndex?.get(teamId);
    if (!fixture) return false;
    const gegnerId = fixture.homeTeamId === teamId ? fixture.awayTeamId : fixture.homeTeamId;
    return kontextTeamIds.has(gegnerId) && !hatArenaErgebnis(disciplineId, teamId) && !hatArenaErgebnis(disciplineId, gegnerId);
  };
  const matchdayMutatorTraitsBySide = buildMatchdayMutatorTraitsBySide({
    saveId: base.saveId,
    seasonId: base.seasonId,
    matchdayId: base.matchdayId,
    d1DisciplineId: base.contextMeta.d1DisciplineId,
    d2DisciplineId: base.contextMeta.d2DisciplineId,
  });
  const resolveWarnings: string[] = [];
  const missingLineups: Array<{ teamId: string; teamName: string }> = [];
  const incompleteLineups: Array<{ teamId: string; teamName: string; disciplineSide: "d1" | "d2" }> = [];
  const missingScores = new Set<string>();
  const getPlayerName = buildPlayerNameResolver(contexts);
  const getDisciplineName = buildDisciplineNameResolver(contexts);

  const disciplineBuckets = new Map<string, Array<{
    context: LegacyLineupLoadedContext;
    side: "d1" | "d2";
    score: ReturnType<typeof scoreLegacyLineupDisciplineSide>;
    /** REVIEW-FIX (PR #930, 14.09.): s. Kommentar an `sideLegacyScorePlayers` weiter oben. */
    legacyScorePlayerCount: number | null;
  }>>();

  /**
   * DIE ERLAUBTE KURZE AUFSTELLUNG — einmal je Team entschieden, damit BEIDE Sichten dieselbe
   * Antwort bekommen.
   *
   * Die Teamsicht (`d1Status`/`d2Status` weiter unten) fragt `allowPartialLineup` ab; die
   * Disziplinsicht (`disciplinePreviews[].teamResults[].status`) tat es NICHT. Solange nur der
   * Gesamtstatus zaehlte, blieb das folgenlos. Seit `getResolveStatusForSides` (#506) liest der
   * Spieltagslauf aber genau die Disziplinsicht — und ein Team, das regelkonform mit allen
   * verfuegbaren Spielern kurz antritt, kippte den ganzen Spieltag auf
   * `resolve_status:incomplete_lineups`.
   */
  const allowPartialLineupByTeamId = new Map<string, boolean>();

  // Rechen-Merker: die Teams werden nur gelesen; ohne ihn baut die Moral je Spieler den ganzen Kader neu.
  const teamResultsUnranked: TeamResolvePreview[] = mitRechenMerker(() => contexts.map((context) => {
    const draft = context.existingDraft;
    const warnings = [...(draft ? [] : ["No existing legacy lineup draft was found for this team and matchday."])];
    const missingLineup = !draft;
    const allowPartialLineup = !missingLineup && isPartialLineupAllowed(context);
    allowPartialLineupByTeamId.set(context.team.id, allowPartialLineup);
    if (allowPartialLineup) {
      warnings.push(`partial_lineup_allowed:${context.activePlayers.length}_active_players`);
    }
    if (missingLineup) {
      missingLineups.push({ teamId: context.team.id, teamName: context.team.name });
    }

    let d1Score = 0;
    let d2Score = 0;
    let d1DisciplineId = context.contextMeta.d1DisciplineId;
    let d2DisciplineId = context.contextMeta.d2DisciplineId;
    let d1Status: ResolvePreviewStatus = d1DisciplineId ? "ready" : "blocked";
    let d2Status: ResolvePreviewStatus = d2DisciplineId ? "ready" : "blocked";
    const resolvePlayerIds = new Set((draft?.entries ?? []).map((entry) => entry.playerId));
    const moraleByPlayerId = buildPlayerMoralePerformanceMap({
      gameState: context.gameState,
      teamId: context.teamId,
      rosterEntries:
        context.gameState?.rosters.filter((entry) => entry.teamId === context.teamId && resolvePlayerIds.has(entry.playerId)) ??
        null,
    });
    // Captain einmal pro Team ermitteln (Team-Level-Effekt, kein Per-Side-Recompute).
    const teamCaptain = context.gameState ? selectTeamCaptain(context.gameState, context.teamId) : null;

    for (const meta of getDisciplineSideMeta(context)) {
      const sideRequiredPlayers =
        context.disciplineSidePlayerCounts?.[`${meta.disciplineId}::${meta.disciplineSide}`] ??
        context.disciplinePlayerCounts[meta.disciplineId] ??
        null;
      // REVIEW-FIX (PR #930, 14.09.): NUR fuer die legacy-PPS-Scoring-Lookup
      // (getRankToPointsValue()/distributeRankPointsToPlayers() weiter unten) -- Kader-Kappung,
      // Slot-Rollen-/Form-Modifikatoren und die Roster-/Draft-Validierung bleiben ALLE bei
      // `sideRequiredPlayers` (Mini-DMs echter Kaderwert, 1). Fehlt der Schluessel (jede Disziplin
      // ausser Mini-DM, jeder Aufrufer/Test vor diesem Fix), ist dieser Wert identisch zu
      // `sideRequiredPlayers` -- bit-identisch zum Stand davor. S. Begruendung an
      // `SeasonDisciplineScheduleSlot.legacyScorePlayerCount`.
      const sideLegacyScorePlayers =
        context.disciplineSideLegacyScorePlayerCounts?.[`${meta.disciplineId}::${meta.disciplineSide}`] ??
        sideRequiredPlayers;
      // Ueberzaehlige Draft-Eintraege auch fuer die Nebenkanaele (Slot-Rollen, Form-
      // playerCount, Mutator-Slots) kappen — dieselbe Regel wie in der Score-Engine:
      // es werten nur die ersten requiredPlayers Slots (slotIndex-sortiert). Sonst
      // rechnen die Modifier mit 5 Spielern, waehrend die Wertung nur 3 kennt.
      const allSideEntries = (draft?.entries ?? [])
        .filter((entry) => entry.disciplineId === meta.disciplineId && entry.disciplineSide === meta.disciplineSide)
        .sort((left, right) => left.slotIndex - right.slotIndex);
      const sideEntries =
        sideRequiredPlayers != null && sideRequiredPlayers > 0 && allSideEntries.length > sideRequiredPlayers
          ? allSideEntries.slice(0, sideRequiredPlayers)
          : allSideEntries;
      // "Ruhepol"-Captain-Effekt jetzt auch im echten Resolve (vorher nur Lab-UI): Rivalitaetsdruck aus
      // Top-Rivalen der Diszi wird wie im Lab berechnet und durch rivalryPressureReductionPct gedaempft.
      const disciplineTop8Rivals = context.teamPowerWindows?.[meta.disciplineId]?.top8Rivals ?? [];
      const rivalryTopRank = Math.min(...disciplineTop8Rivals.map((rival) => rival.rank));
      const rawRivalryPressure = Number.isFinite(rivalryTopRank) ? (rivalryTopRank <= 3 ? 1.5 : 1) : 0;
      const rivalryPressure = applyCaptainRivalryPressureReduction(
        rawRivalryPressure,
        teamCaptain?.effects.rivalryPressureReductionPct ?? null,
      );
      const slotRoleBreakdown = calculateSideSlotRoleModifierBreakdown({
        matrixStand: matrixStandFuer(context.gameState),
        disciplineId: meta.disciplineId,
        disciplineSide: meta.disciplineSide,
        entries: sideEntries.map((entry) => ({ playerId: entry.playerId, slotIndex: entry.slotIndex })),
        rosterPlayers: context.rosterPlayers,
        disciplineScores: context.disciplineScores,
        intensity: draft?.modifiers?.[meta.disciplineSide]?.intensity ?? "normal",
        fatigueByPlayerId: context.fatigueByPlayerId ?? null,
        requiredPlayers: sideRequiredPlayers,
        rivalryPressure,
      });
      const slotRoleModifier = slotRoleBreakdown.total;
      const score = scoreLegacyLineupDisciplineSide({
        disciplineId: meta.disciplineId,
        disciplineSide: meta.disciplineSide,
        matchdayId: context.matchday?.id ?? null, // Form-Jitter pro Spieltag neu würfeln
        entries: draft?.entries ?? [],
        disciplineScores: context.disciplineScores,
        activePlayers: context.activePlayers,
        rosterPlayers: context.rosterPlayers,
        requiredPlayers: sideRequiredPlayers,
            // MÜDIGKEIT MACHT IN DER ARENA NICHT SCHWÄCHER (Chris, 22.12., docs/regeln/ui-stil.md): das gilt auch für die
            // Punkte-Rechnung eines Battle-Saves, die bei ausgefallenem Arena-Lauf wertet. Manager-Saves rechnen wie bisher.
            fatigueByPlayerId: isBattleModeArenaEligible
              ? ohneErschoepfungsAbzug(context.fatigueByPlayerId)
              : (context.fatigueByPlayerId ?? null),
            injuryByPlayerId: context.injuryByPlayerId ?? null,
            moraleByPlayerId,
            formWirkungByPlayerId: buildFormWirkungMap(context.gameState, Array.from(resolvePlayerIds), context.formMoralRegeln),
            fatigueSourceStatus: context.fatigueSourceStatus ?? "missing_source",
            injurySourceStatus: context.injurySourceStatus ?? "not_applied",
            intensity: draft?.modifiers?.[meta.disciplineSide]?.intensity,
            slotRoleModifier,
            slotRoleModifierByPlayerId: slotRoleBreakdown.byPlayerId,
            ...(() => {
          const disziplinFarbe = getFormCardColorForDisciplineCategory(
            context.disciplines.find((discipline) => discipline.id === meta.disciplineId)?.category,
          );
          const kartenFormResult = calculateFormModifierForSide({
            // Plan schlaegt Entwurf: was im Auswahlfeld steht, wird auch gerechnet.
            modifiers: resolveEffectiveLineupModifiers({
              modifiers: draft?.modifiers,
              formCardPlans: context.formCardPlans,
              seasonId: context.contextMeta.seasonId,
              teamId: context.contextMeta.teamId,
              matchdayId: context.contextMeta.matchdayId,
            }),
            disciplineSide: meta.disciplineSide,
            disciplineColor: disziplinFarbe,
            playerCount: sideEntries.length,
            formCards: context.formCards ?? [],
            players: buildFormkartenPlayers({
              playerIds: sideEntries.map((entry) => entry.playerId),
              rosterPlayers: context.rosterPlayers,
              gameState: context.gameState,
              formMoral: context.formMoralRegeln?.formMoral,
            }),
            farbregel: farbregelAusRegeln(context.formMoralRegeln),
          });
          // Gespielte Karten je Team-Seite merken (Einsatzzeile im Spielerprofil), reine Nachlese.
          einsatzKarten.set(`${context.team.id}|${meta.disciplineSide}`, {
            karten: kartenFormResult.karten,
            disziplinFarbe: disziplinFarbe ? disziplinFarbe.toLowerCase() : null,
            jeSpieler: kartenFormResult.formByPlayerId,
          });
          // MUTATOR ORGANISCH IM BATTLE-MODUS (29.09., lib/battle/battle-mutator-organisch.ts):
          // simuliert die Arena-Engine das Ergebnis DIESES Teams in DIESER Disziplin (Battle-Save
          // UND ein Arena-Override fuer genau dieses Team), ist der Mutator dort schon als
          // Attributbonus ins Spiel eingegangen. Der flache +6/+0,3-Nachschlag entfaellt dann
          // (Chris: "ja genau das soll das ersetzen"), die Trefferzahl bleibt. Kein Override ->
          // unveraendert: Manager-Modus, die fuenf nicht simulierten Battle-Disziplinen und ein
          // Team, dessen Arena-Lauf ausgefallen ist (PPS-Rueckfall ohne Simulation).
          const arenaSimuliertDieseSeite =
            isBattleModeArenaEligible &&
            (resolveOptions.arenaTeamPointsByDisciplineId?.get(meta.disciplineId)?.has(context.team.id) ?? false);
          const rohMutatorResult =
            resolveOptions.modifierMode === "mvp_forced_mutators"
              ? calculateMvpForcedMutatorModifierForSide({
                disciplineId: meta.disciplineId,
                disciplineSide: meta.disciplineSide,
                entries: sideEntries.map((entry) => ({ playerId: entry.playerId })),
                disciplineScores: context.disciplineScores,
                rosterPlayers: context.rosterPlayers,
              })
              : calculateMutatorModifierForSide({
                  modifiers: draft?.modifiers,
                  disciplineSide: meta.disciplineSide,
                  entries: sideEntries.map((entry) => ({ playerId: entry.playerId })),
                  rosterPlayers: context.rosterPlayers,
                  matchdayMutatorTraits: matchdayMutatorTraitsBySide[meta.disciplineSide],
                });
          // PPS-DUELL-BRUECKE: eine per PPS-Duell gewertete Battle-Seite behaelt den Score-Anteil des
          // Mutators, verliert aber den flachen PP-Nachschlag (sonst Zusatzpunkte neben 2/1/0 in der
          // Tabelle), s. `toBattleDuellMutatorResult()`.
          // MUTATOR = FORM (Battle-Modus, 18.11., lib/battle/battle-mutator-organisch.ts): KEIN Score- und kein
          // PP-Aufschlag mehr auf irgendeiner Battle-Seite. Motor-Seiten tragen den Schub ohnehin im Motor;
          // legacy-gewertete Battle-Seiten bekommen ihn als Form ueber denselben Kanal wie die Formkarten.
          const mutatorAlsForm = isBattleModeArenaEligible && isMutatorAlsFormAktiv() && resolveOptions.modifierMode !== "mvp_forced_mutators";
          const mutatorResult = arenaSimuliertDieseSeite || mutatorAlsForm
            ? toBattleArenaOrganicMutatorResult(rohMutatorResult)
            : istPpsDuellSeite(meta.disciplineId, context.team.id)
            ? toBattleDuellMutatorResult(rohMutatorResult)
            : rohMutatorResult;
          const formResult =
            mutatorAlsForm && !arenaSimuliertDieseSeite && context.mutatorSource?.effectStatus === "ready"
              ? mitMutatorForm(
                  kartenFormResult,
                  sideEntries.map((entry) => entry.playerId),
                  mutatorFormJeSpieler(rohMutatorResult.playerMutatorHits),
                )
              : kartenFormResult;
          const effectiveMutatorModifier =
            context.mutatorSource?.effectStatus === "ready" ? mutatorResult.mutatorModifier : null;
          const effectiveMutatorBonuses = context.mutatorSource?.effectStatus === "ready" ? mutatorResult.playerMutatorBonuses : null;
          const effectiveMutatorPpsBonuses =
            context.mutatorSource?.effectStatus === "ready" ? mutatorResult.playerMutatorPpsBonuses : null;
          const disciplineCategory = context.disciplines.find((discipline) => discipline.id === meta.disciplineId)?.category;
          const selectedTeamPower = context.teamPowers?.find(
            (power) => power.id === draft?.modifiers?.[meta.disciplineSide]?.teamPowerId,
          ) ?? null;
          const conditionalBonusPct =
            selectedTeamPower?.conditionalTrigger === "rival_top8_discipline" &&
            (context.teamPowerWindows?.[meta.disciplineId]?.top8Rivals.length ?? 0) > 0
              ? selectedTeamPower.conditionalBonusPct
              : 0;
          const teamPowerResult = calculateTeamPowerModifierForSide({
            modifiers: draft?.modifiers,
            disciplineSide: meta.disciplineSide,
            disciplineId: meta.disciplineId,
            disciplineCategory,
            teamPowers: context.teamPowers ?? [],
            teamCaptainPowerModifierPct: teamCaptain?.effects.teamPowerModifierPct ?? null,
            conditionalBonusPct,
          });
          // Always-on passive team bonus: applies to every discipline side every matchday, needs
          // no charge, and stacks additively on top of any manually selected team power.
          const passiveTeamPowerBonus = calculatePassiveTeamPowerBonus(context.teamPowers ?? [], disciplineCategory);
          const effectiveTeamPowerModifier =
            context.teamPowerSource?.effectStatus === "ready" ? teamPowerResult.teamPowerModifier : null;
          const teamPowerLabelWithPassive =
            passiveTeamPowerBonus > 0
              ? `${teamPowerResult.teamPowerLabel ? `${teamPowerResult.teamPowerLabel} ` : ""}(+${passiveTeamPowerBonus}% Identität)`
              : teamPowerResult.teamPowerLabel;

          return {
            formCardsAvailable: formResult.formCardsAvailable,
            formCardsSelected: formResult.formCardsSelected,
            formCardStatus: context.formCardSource?.effectStatus === "ready" ? "ready" : "missing_source",
            formCardLabel: formResult.formCardLabel,
            formModifier: formResult.formModifier,
            formPerPlayer: formResult.formPerPlayer,
            formByPlayerId: formResult.formByPlayerId,
            mutatorMode: mutatorResult.mutatorMode,
            mutatorText: mutatorResult.mutatorText,
            mutatorModifier: effectiveMutatorModifier,
            mutatorSlots: context.mutatorSource?.effectStatus === "ready" ? mutatorResult.mutatorSlots : [],
            mutatorBonusByPlayerId: effectiveMutatorBonuses,
            mutatorPpsBonusByPlayerId: effectiveMutatorPpsBonuses,
            mutatorHitsByPlayerId:
              context.mutatorSource?.effectStatus === "ready" ? mutatorResult.playerMutatorHits : null,
            teamPowerSelected: teamPowerResult.teamPowerSelected,
            teamPowerStatus: context.teamPowerSource?.effectStatus === "ready" ? "ready" : "missing_source",
            teamPowerLabel: teamPowerLabelWithPassive,
            teamPowerModifier: effectiveTeamPowerModifier,
            passiveTeamPowerImpactPct: passiveTeamPowerBonus,
            teamPowerImpact: teamPowerResult.teamPowerImpact,
            teamPowerBasePct: teamPowerResult.teamPowerBasePct,
            teamPowerConditionalPct: teamPowerResult.teamPowerConditionalPct,
            teamPowerAttributeFitPct: teamPowerResult.teamPowerAttributeFitPct,
            teamPowerEffectType: selectedTeamPower?.effectType ?? null,
            teamPowerTargetMode: selectedTeamPower?.targetMode ?? null,
            teamPowerTargetLimit: selectedTeamPower?.targetLimit ?? null,
            captainMode: resolveOptions.captainMode,
            captainStatus: resolveOptions.captainMode === "missing_source" ? "missing_source" : "mapped",
            teamPpsModifier: context.mutatorSource?.effectStatus === "ready" ? mutatorResult.teamPpsModifier : null,
            teamPpsStatus: context.mutatorSource?.effectStatus === "ready" ? mutatorResult.teamPpsStatus : "missing_source",
          };
        })(),
      });

      for (const warning of score.validationWarnings) {
        warnings.push(warning);
      }
      for (const missing of score.missingScores) {
        missingScores.add(missing);
      }

      const bucket = disciplineBuckets.get(meta.disciplineId) ?? [];
      bucket.push({
        context,
        side: meta.disciplineSide,
        score,
        // REVIEW-FIX (PR #930, 14.09.): s. Kommentar an `sideLegacyScorePlayers` oben.
        legacyScorePlayerCount: sideLegacyScorePlayers,
      });
      disciplineBuckets.set(meta.disciplineId, bucket);

      if (meta.disciplineSide === "d1") {
        d1Score = score.totalScore;
        d1DisciplineId = meta.disciplineId;
        d1Status = resolveSideStatus({
          disciplineId: meta.disciplineId,
          missingLineup,
          missingScores: score.missingScores,
          isComplete: score.isComplete !== false || allowPartialLineup,
          missingSources: shouldFlagMissingSources(score, resolveOptions, context),
        });
      } else {
        d2Score = score.totalScore;
        d2DisciplineId = meta.disciplineId;
        d2Status = resolveSideStatus({
          disciplineId: meta.disciplineId,
          missingLineup,
          missingScores: score.missingScores,
          isComplete: score.isComplete !== false || allowPartialLineup,
          missingSources: shouldFlagMissingSources(score, resolveOptions, context),
        });
      }

      if (!missingLineup && score.isComplete === false && !allowPartialLineup) {
        incompleteLineups.push({
          teamId: context.team.id,
          teamName: context.team.name,
          disciplineSide: meta.disciplineSide,
        });
      }
    }

    const status = getWorseStatus(d1Status, d2Status);

    return {
      teamId: context.team.id,
      teamName: context.team.name,
      status,
      d1DisciplineId,
      d1Status,
      d1Score,
      d1Points: null,
      d2DisciplineId,
      d2Status,
      d2Score,
      d2Points: null,
      totalScore: d1Score + d2Score,
      totalPoints: null,
      rank: 0,
      warnings,
      missingLineup,
      missingScores: warnings.filter((warning) => warning.startsWith("Missing discipline score")),
    };
  }));

  const rankedTeamsBeforePowers = rankDescending(teamResultsUnranked, (team) => team.totalScore).map(({ item, rank }) => ({
    ...item,
    rank,
  }));

  // BEZIEHUNGEN (B2): die Map traegt nur Disziplinen, die der Arena-Vorlauf erfolgreich gerechnet hat und in denen es Kontakte gab; sonst bleibt das Feld weg (Vorschau zeichengleich).
  // KARTEN (16.12., lib/resolve/schiri-karten.ts): die Karten der Schiedsrichter dieser Disziplin (reine Nachlese, nie in Punkten/PP).
  const arenaKartenFuerDisziplin = (disciplineId: string): { karten: Karte[] } | Record<string, never> => {
    const liste = resolveOptions.arenaKartenByDisciplineId?.get(disciplineId);
    return liste && liste.length > 0 ? { karten: [...liste] } : {};
  };
  const arenaVerletzungenFuerDisziplin = (disciplineId: string): { verletzungen: ArenaVorfall[] } | Record<string, never> => {
    const liste = resolveOptions.arenaVerletzungenByDisciplineId?.get(disciplineId);
    return liste && liste.length > 0 ? { verletzungen: [...liste] } : {};
  };
  const arenaBegegnungenFuerDisziplin = (disciplineId: string): { begegnungen: Begegnung[] } | Record<string, never> => {
    const liste = resolveOptions.arenaBegegnungenByDisciplineId?.get(disciplineId);
    return liste && liste.length > 0 ? { begegnungen: [...liste] } : {};
  };

  const disciplinePreviews: DisciplineResolvePreview[] = Array.from(disciplineBuckets.entries()).map(([disciplineId, bucket]) => {
    // EINSATZ-ZUSATZ (Reiter „Leistung“): Werte je Spieler aus derselben Warum-Zerlegung wie `teile`, nur Battle-Saves, reine Nachlese.
    const einsatzWerte = new Map<string, EinsatzWertRoh>();
    const rawTeamResults = bucket.map(({ context, side, score }) => ({
        teamId: context.team.id,
        teamName: context.team.name,
        disciplineId,
        disciplineSide: side,
        status: resolveSideStatus({
          disciplineId,
          missingLineup: !context.existingDraft,
          missingScores: score.missingScores,
          // Dieselbe Regel wie in der Teamsicht: eine kurze Aufstellung, die alles einsetzt, was
          // das Team hat, ist vollstaendig. Das Feld `isComplete` weiter unten bleibt bewusst roh
          // (weniger Spieler als Plaetze) — es beschreibt die Seite, der Status bewertet sie.
          isComplete: score.isComplete !== false || (allowPartialLineupByTeamId.get(context.team.id) ?? false),
          missingSources: shouldFlagMissingSources(score, resolveOptions, context),
        }),
        baseScore: score.baseScore ?? 0,
        fatigueModifier: score.fatigueModifier ?? null,
        fatigueStatus: score.fatigueStatus ?? "missing_source",
        intensity: score.intensity ?? null,
        intensityModifier: score.intensityModifier ?? null,
        captainStatus: score.captainStatus ?? "missing_source",
        captainBonus: score.captainBonusTotal ?? null,
        formCardStatus: score.formCardStatus ?? "missing_source",
        formCardLabel: score.formCardLabel ?? null,
        formModifier: score.formModifier ?? null,
        mutatorMode: score.mutatorMode ?? "legacy_selected_traits",
        mutatorModifier: score.mutatorModifier ?? null,
        mutatorSlots: score.mutatorSlots ?? [],
        teamPowerStatus: score.teamPowerStatus ?? "missing_source",
        teamPowerLabel: score.teamPowerLabel ?? null,
        teamPowerModifier: score.teamPowerModifier ?? null,
        teamPowerImpact: score.teamPowerImpact ?? null,
        teamPowerBasePct: score.teamPowerBasePct ?? null,
        teamPowerConditionalPct: score.teamPowerConditionalPct ?? null,
        teamPowerAttributeFitPct: score.teamPowerAttributeFitPct ?? null,
        teamPowerEffectType: score.teamPowerEffectType ?? null,
        teamPowerTargetMode: score.teamPowerTargetMode ?? null,
        teamPowerTargetLimit: score.teamPowerTargetLimit ?? null,
        teamPpsModifier: score.teamPpsModifier ?? null,
        teamPpsStatus: score.teamPpsStatus ?? "missing_source",
        finalPreviewScore: score.finalPreviewScore ?? score.totalScore,
        score: score.finalPreviewScore ?? score.totalScore,
        rank: 0,
        teamPoints: null,
        pointSource: "rank_to_points_missing",
        warnings: [...score.validationWarnings, ...(context.existingDraft ? [] : ["Missing lineup for this discipline side."])],
        missingLineup: !context.existingDraft,
        missingPlayers: score.missingPlayers ?? 0,
        isComplete: score.isComplete !== false,
        missingScores: [...score.missingScores],
        entries: score.entries.map((entry) => ({
          playerId: entry.playerId,
          activePlayerId: entry.activePlayerId ?? null,
          playerName: entry.name ?? getPlayerName(entry.playerId),
          slotIndex: entry.slotIndex,
          baseValue: entry.baseDisciplineScore ?? entry.score,
          fatigueAdjustedValue: entry.fatigueAdjustedScore ?? null,
          injuryApplied: Boolean(entry.injuryStatus === "mapped" && entry.injuryMultiplier != null && entry.injuryMultiplier < 1),
          injuryAdjustedValue: entry.injuryAdjustedScore ?? null,
          captainBonus: entry.captainBonus ?? null,
          mutatorBonus: entry.mutatorBonus ?? null,
          mutatorPpsBonus: entry.mutatorPpsBonus ?? null,
          mutatorHits: entry.mutatorHits ?? null,
          formShare: entry.formShare ?? null,
          formSystematisch: entry.formSystematisch ?? null,
          intensityShare: entry.intensityShare ?? null,
          slotRoleShare: entry.slotRoleShare ?? null,
          teamEffectShare: entry.teamEffectShare ?? null,
          teamPowerShare: entry.teamPowerShare ?? null,
          finalPlayerScore: entry.finalContribution ?? entry.score,
          pointsAwarded: null,
          isCaptain: Boolean(entry.isCaptain),
          warnings: entry.warnings ?? [],
        })),
      }));
    const { results: teamResultsAfterPowers, factorByTeamId: teamPowerDebuffFactorByTeamId } = applyTeamPowerDebuffs(rawTeamResults);
    // Battle Mode PR7 (Plan Abschnitt 3.3c/5.1), seit der Gewichtheben-Produktivierung (S6,
    // docs/design/gewichtheben-produktivierung.md) DISZIPLINUEBERGREIFEND statt Basketball-fest:
    // fuer eine arena-aufgeloeste Disziplin ersetzt ein Arena-Ergebnis (Sieg=2/Unentschieden=1/
    // Niederlage=0, s. battle-mode-arena-team-points.ts) die PPS-Rang-Formel — jede andere
    // Disziplin/jeder andere Modus bleibt exakt beim Bisherigen.
    //
    // IDENTITAET IST JETZT STRUKTURELL (WEG B, N-Team-Infrastruktur-Audit 13.09., Abschnitte 4/8 —
    // docs/design/n-team-disziplinen-infrastruktur-audit-13-09.md), nicht mehr durch ein
    // Guard-Feld erzwungen: bis zum B2-Fix fragte diese Stelle nur, ob `disciplineId` ueberhaupt
    // in `ARENA_RESOLVED_DISCIPLINE_IDS` steht (Mengen-Zugehoerigkeit) — nicht, ob sie DIE
    // Disziplin ist, fuer die die mitgelieferten Maps gerechnet wurden. Der B2-Fix ergaenzte dafuer
    // ein separates `arenaDisciplineId`-Feld (Identitaetsvergleich statt Mengen-Zugehoerigkeit).
    // WEG B ersetzt dieses Guard-Feld durch eine disziplin-geschluesselte Map
    // (`arenaTeamPointsByDisciplineId`/`arenaIndividualBoxscorePpsByDisciplineId`,
    // lib/lineups/legacy-lineup-types.ts): `runBattleModeArenaMatchday()` kann jetzt fuer D1 UND
    // D2 desselben Spieltags unabhaengig laufen (vorher liess die `mehrdeutig`-Wache in
    // arena-matchday-resolve-service.ts den GANZEN Spieltag auf PPS zurueckfallen, sobald beide
    // arena-aufgeloest waren — gemessen 41 % aller Battle-Mode-Spieltage, Audit Abschnitt 3). Ein
    // `.get(disciplineId)` auf einer leeren/fehlenden Map liefert `undefined` -- es gibt keine
    // flache Map mehr, die versehentlich fuer die falsche Disziplin gelesen werden koennte, der
    // urspruengliche B2-Fehler ist damit strukturell ausgeschlossen statt nur durch einen Vergleich
    // verhindert.
    const arenaOverridesForThisDiscipline =
      isBattleModeArenaEligible
        ? resolveOptions.arenaTeamPointsByDisciplineId?.get(disciplineId) ?? null
        : null;
    // SICHTBARE ARENA-AUSFÄLLE (Plan Abschnitt 3.2 Punkt 4): ein von einem Aufrufer EXPLIZIT
    // erklärter Ausfallgrund für genau diese Disziplin (z.B. künftig der Arena-Vorlauf-Service,
    // PR 3 — "Chromium ist abgestürzt"). Kein heutiger Aufrufer setzt das; ohne ihn greift unten
    // die Engine-eigene Strukturprüfung.
    const erklaerterArenaAusfallFuerDiesesDisziplin =
      isBattleModeArenaEligible ? resolveOptions.arenaAusfallByDisciplineId?.get(disciplineId) ?? null : null;
    // BOXSCORE-AN-PPS: dieselbe Sperre wie oben — s. docs/design/boxscore-an-pps.md.
    // PP-SKALA-PROTOTYP (docs/design/pp-skala-18-11.md): diese Map kommt bei OLY_PP_SKALA=an schon
    // skaliert aus den Erzeugern (Arena, Bahn-/Battlefield-/Mini-DM-Pod) -- hier NICHT nochmal skalieren.
    const arenaPpsRoh =
      isBattleModeArenaEligible
        ? resolveOptions.arenaIndividualBoxscorePpsByDisciplineId?.get(disciplineId) ?? null
        : null;
    // PP PASSEND ZUR EIGNUNG (01.01., lib/resolve/pp-eignung.ts): dieselben PP-Werte des Spieltags, neu zugeordnet nach Arena-Platz und
    // Spieler-Wertung. Hier an der einen Stelle, die Buehne, persistierte Zeile und damit Platz/Medaillen lesen (gezeigt = gebucht).
    const spielerWertung = new Map(bucket.flatMap(({ score }) => score.entries.map((entry) => [entry.playerId, entry.finalContribution ?? entry.score ?? 0] as const)));
    const arenaPpsZugeordnet =
      arenaPpsRoh && ppEignungFuer(base.gameState, base.matchdayId) === "neu"
        ? ordnePpNachEignung(arenaPpsRoh, spielerWertung, disciplineId)
        : arenaPpsRoh;
    // PP 5,0 ERREICHBAR (01.01., lib/resolve/pp-fuenf.ts): bei geteiltem Tagesbestwert hoechstens einer.
    const arenaIndividualPpsForThisDiscipline =
      arenaPpsZugeordnet && ppFuenfFuer(base.gameState, base.matchdayId) === "neu" && ppTagesankerFuer(base.gameState, base.matchdayId)
        ? hebeGeteilteSpitze(arenaPpsZugeordnet, spielerWertung)
        : arenaPpsZugeordnet;
    // PPS-DUELL-BRUECKE (docs/design/pps-duell-bruecke-punkteverhaeltnis-16-10.md, Konzept
    // battle-mode-20-spieltage-liga-mechanik-16-10.md Abschnitt 5): jede Battle-Seite OHNE
    // Arena-Ergebnis, die ein Fixture hat, wird aus dem PPS-Score beider Seiten als Duell gewertet
    // (2/1/0). Das ist der VERBINDLICHE Rueckfall — fuer nicht arena-aufgeloeste Disziplinen, fuer
    // arena-aufgeloeste, deren Lauf scheiterte, und fuer solche, die die Abnahme nicht bestehen.
    // Der Score ist derselbe, nach dem unten gerankt wird (nach Team-Power-Debuffs).
    const legacyScorePlayerCountForThisDiscipline =
      bucket.find((entry) => entry.legacyScorePlayerCount != null)?.legacyScorePlayerCount ?? null;
    // PPS-Team-Score je Team (dieselbe Groesse, nach der unten gerankt wird) -- fuer die
    // PPS-Duell-Bruecke SELBST (seiten der Bruecke sind exakt diese Werte) UND fuer das Niveau der
    // 0-10-Normierung bei Konstantsummen-Disziplinen (Teil B, s. `KONSTANTSUMME_NIVEAU_DISCIPLINE_IDS`).
    const ppsScoreByTeamId = new Map(teamResultsAfterPowers.map((result) => [result.teamId, result.score] as const));
    // MINI-DM-POD-RESOLVE (19.10.), VERALLGEMEINERT 01.11.: JEDE Disziplin in
    // `VIERER_POD_DISCIPLINE_IDS` (heute Mini-DM und Battlefield) wird hier als echte Vierergruppe
    // statt als Zweier-Duell gewertet (Chris 14.09./19.10./01.11.) -- s. Kopfkommentar an
    // mini-dm-pod-resolve.ts. Die Pods sind je Disziplin gelost (`getPodsForMatchday(..., disciplineId)`),
    // zwei Pod-Disziplinen am selben Spieltag bekommen also eigene Gruppen.
    // Pods kommen aus genau derselben Quelle wie der Spielplan-Tab (`getPodsForMatchday()`),
    // damit die Wertung IMMER zu dem passt, was Chris im Spielplan angekuendigt sieht. Ein Pod, fuer
    // den nicht alle vier Teams einen PPS-Score haben, liefert keine Overrides (s.
    // `berechneMiniDmPodOverride`) -- seine Teams fallen unten defensiv auf die alte PPS-Duell-
    // Bruecke (2-Team-Fixture) zurueck, statt gar nicht gewertet zu werden.
    //
    // OPUS-REVIEW-FUND (19.10., gegen tests/battle-mode-arena-resolve-engine.test.ts): etliche
    // bestehende Tests bauen ein bewusst MINIMALES `GameState` (kein `season`, keine
    // `disciplineSchedule`) und nutzen "mini-dm" nur als beliebige Platzhalter-Disziplin-ID fuer
    // etwas ganz anderes (z. B. "ignoriert die Arena-Punkte-Map fuer eine Nicht-Basketball-
    // Disziplin"). `getMiniDmPodsForMatchday()` liest `gameState.season.id` OHNE Schutz und wirft
    // dort eine TypeError. Dieser Aufruf bleibt deshalb defensiv: ein Fehler beim Pod-Ermitteln
    // bedeutet "kein Pod heute", NIE einen geworfenen Fehler -- exakt dieselbe Philosophie wie der
    // Rest dieser Datei ("additiv, faellt bei fehlenden Daten auf das Bisherige zurueck").
    let miniDmPodsForThisMatchday: ReturnType<typeof getPodsForMatchday> = [];
    if (isBattleModeArenaEligible && isViererPodDiscipline(disciplineId) && base.gameState) {
      try {
        miniDmPodsForThisMatchday = getPodsForMatchday(base.gameState, base.matchdayId, disciplineId, { saveId: base.saveId });
      } catch {
        miniDmPodsForThisMatchday = [];
      }
    }
    // MINI-DM-FFA-VORRANG (PR 4 eines 6-PR-Opus-Plans, 21.10.): liegen fuer diese Disziplin
    // FFA-Rohdaten vor (kein heutiger Aufrufer liefert sie -- das ist PR 5), versucht
    // `berechneMiniDmPodOverrides()` sie ZUERST je Pod; fehlende/unvollstaendige Rohdaten fallen
    // je Pod defensiv auf den bisherigen PPS-Pod-Pfad zurueck (s. Kommentar an der Funktion,
    // mini-dm-pod-resolve.ts). Der FFA-Zweig bleibt Mini-DM-exklusiv; BATTLEFIELD hat seit 02.11.
    // abends seinen EIGENEN Motor-Vorrang (das Gefecht je Ort, `battlefieldPodRohdatenByPodId`,
    // berechneBattlefieldPodOverride()) -- fuer jede andere Pod-Disziplin sind beide Werte `null`.
    const miniDmFfaRohdatenForThisDiscipline =
      disciplineId === MINI_DM_DISCIPLINE_ID
        ? resolveOptions.miniDmFfaPodRohdatenByDisciplineId?.get(disciplineId) ?? null
        : null;
    const battlefieldRohdatenForThisDiscipline =
      disciplineId === BATTLEFIELD_DISCIPLINE_ID ? resolveOptions.battlefieldPodRohdatenByPodId ?? null : null;
    // BAHN-POD-VORRANG (Liga-Verdrahtung 02.11., bahn-pod-resolve.ts): fuer Takeshi's Castle und
    // Staffel bucht die Engine je Pod ZUERST das echte Vier-Team-Rennen (`quelle: "bahn"`), sofern der
    // Vorlauf Rohdaten geliefert hat. Pods ohne Rohdaten (Vorlauf aus/ausgefallen, Team ohne Kader)
    // gehen unveraendert an `berechneMiniDmPodOverrides()` und werden dort als PPS-Pod gewertet.
    const bahnPodOverridesForThisDiscipline =
      miniDmPodsForThisMatchday.length > 0 && istBahnPodDisziplin(disciplineId)
        ? berechneBahnPodOverrides({
            pods: miniDmPodsForThisMatchday,
            rohdatenByPodId: resolveOptions.bahnPodRohdatenByDisciplineId?.get(disciplineId) ?? null,
            ppsScoreByTeamId,
            disciplineId,
            playerCount: legacyScorePlayerCountForThisDiscipline,
            // TAKESHI-KURS (29.11., lib/resolve/takeshi-kurs.ts): Spieltag auf dem alten Kurs -> alte Marge-Referenz.
            ...(base.gameState && takeshiKursAnkerVariante(base.gameState, disciplineId) ? { variante: takeshiKursAnkerVariante(base.gameState, disciplineId) as "kursAlt" | "kursLang" } : {}),
          })
        : null;
    const podsOhneBahnErgebnis = bahnPodOverridesForThisDiscipline?.size
      ? miniDmPodsForThisMatchday.filter((pod) => !bahnPodOverridesForThisDiscipline.has(pod.teamIds[0]))
      : miniDmPodsForThisMatchday;
    const ppsOderFfaPodOverrides =
      podsOhneBahnErgebnis.length > 0
        ? berechneMiniDmPodOverrides({
            pods: podsOhneBahnErgebnis,
            scoreByTeamId: ppsScoreByTeamId,
            disciplineId,
            playerCount: legacyScorePlayerCountForThisDiscipline,
            ffaRohdatenByPodId: miniDmFfaRohdatenForThisDiscipline,
            battlefieldRohdatenByPodId: battlefieldRohdatenForThisDiscipline,
            kampfRegel: kampfRegelFuer(base.gameState, base.matchdayId),
          })
        : null;
    const miniDmPodOverridesForThisDiscipline =
      bahnPodOverridesForThisDiscipline?.size
        ? new Map([...bahnPodOverridesForThisDiscipline, ...(ppsOderFfaPodOverrides ?? [])])
        : ppsOderFfaPodOverrides;
    const ppsDuellOverridesForThisDiscipline = duellFixtureIndex
      ? berechnePpsDuellOverrides({
          fixtures: [...new Set(duellFixtureIndex.values())],
          scoreByTeamId: ppsScoreByTeamId,
          disciplineId,
          playerCount: legacyScorePlayerCountForThisDiscipline,
          ausgeschlosseneTeamIds: new Set([
            ...(arenaOverridesForThisDiscipline?.keys() ?? []),
            ...(miniDmPodOverridesForThisDiscipline?.keys() ?? []),
          ]),
        })
      : null;
    // PP-BUDGET (Teil A) + NIVEAU-REFERENZ (Teil B): einmal je Disziplin aufgeloest, nicht je Team.
    const spielerPpReferenzFuerDiesesDisziplin = resolveSpielerPpReferenz(disciplineId, legacyScorePlayerCountForThisDiscipline);
    const ppSkalaFuerDieseSaison = ppSkalaModus(base.gameState, base.matchdayId);
    const niveauIstKonstantsumme = KONSTANTSUMME_NIVEAU_DISCIPLINE_IDS.has(disciplineId);
    // OPUS-REVIEW PR #1296: fuer die Quelle "arena" ist in data/generated/verhaeltnis-referenz.json
    // (Stand 19.10.) fuer KEINE Disziplin ein `niveau`-Block gezogen -- nur die Quelle "pps" traegt
    // ihn (20/20). Ohne diesen Rueckfall stuende mu fuer jede arena-aufgeloeste Nicht-Konstantsummen-
    // Disziplin (Showcase/Eiskunstlauf/Wettessen/Fechten/Takeshi's Castle) fest auf 0,5, das Ergebnis
    // waere dort reine Funktion von D. Der PPS-Team-Score traegt IMMER echtes Niveau (s.
    // Konstantsummen-Zweig) und hat eine gezogene Referenz -- also dieselbe Quelle wie dort, bis eine
    // Arena-Niveau-Referenz gezogen ist. Die Sieger-Ordnungs-Garantie haengt davon nicht ab.
    const niveauAusPps = niveauIstKonstantsumme || resolveNiveauReferenz("arena", disciplineId, legacyScorePlayerCountForThisDiscipline) == null;
    // DREI PUNKTE (13.12., lib/resolve/drei-punkte.ts): ein Sieg (bzw. Platz 1 im Pod) in einer Disziplin mit 5 oder 6 Slots bucht 3
    // statt 2; Remis, Niederlage und kleinere Disziplinen bleiben. Dieselbe Funktion `siegPunkteFuer` liest die Anzeige.
    // `podGroesse`: Staffel mit Leiter (Pod aus 16 Teams, 18.12.) wird NIE angehoben (`teamPunkteMitDreiPunkte`).
    const dreiPunkteBuchung = (punkte: number, podGroesse?: number | null) =>
      teamPunkteMitDreiPunkte(base.gameState, base.matchdayId, legacyScorePlayerCountForThisDiscipline, punkte, podGroesse) ?? punkte;
    const teamResultsRanked = rankWithinLeagueScope(
      teamResultsAfterPowers,
      (result) => result.score,
      (result) => result.teamId,
      base.gameState,
    ).map<DisciplineTeamResolvePreview>(({ item, rank }) => {
      const arenaOverrideRoh = arenaOverridesForThisDiscipline?.get(item.teamId) ?? null;
      // MINI-DM-POD-RESOLVE (19.10.): nur gesetzt fuer Pod-Disziplinen (`isViererPodDiscipline`) --
      // `ppsDuellOverridesForThisDiscipline` schliesst diese Team-IDs schon oben aus
      // (`ausgeschlosseneTeamIds`), `ppsDuell` ist fuer ein Pod-Team deshalb IMMER `null`.
      //
      // VORRANG POD VOR ARENA (01.11., Konzept "Vier Teams je Bereich" Abschnitt 5 Punkt 3): fuer eine
      // Pod-Disziplin schlaegt der Pod ein Arena-ZWEIER-Duell -- sonst wertete ein kuenftig
      // angeschlossener Zweier-Motor wieder gegen den Fixture-Gegner, der oft gar nicht im Pod ist
      // (genau Chris' Befund "0:2 bei 4 Teams" vom 19.10.). Seit 02.11. ist der Fall real: Takeshi's
      // Castle und Staffel sind arena-aufgeloest UND Pod-Disziplinen. Der Arena-Vorlauf faehrt fuer
      // sie an Pod-Tagen kein Zweier-Duell mehr (sondern das Vier-Team-Rennen, Rohdaten s. oben) --
      // sollte trotzdem ein Duell-Override vorliegen (aelterer Snapshot), schlaegt ihn der Pod hier.
      const miniDmPod = miniDmPodOverridesForThisDiscipline?.get(item.teamId) ?? null;
      const arenaOverride = miniDmPod ? null : arenaOverrideRoh;
      const ppsDuell = arenaOverride || miniDmPod ? null : ppsDuellOverridesForThisDiscipline?.get(item.teamId) ?? null;
      // Ausgang dieses Duells aus Sicht DIESES Teams -- ein Arena-Override traegt ihn meistens schon
      // (`arenaOverride.outcome`), sonst aus den gebuchten 2/1/0-Team-Punkten rekonstruiert (kg-
      // Tiebreak bei Gewichtheben-Duellgleichstand zaehlt dadurch als knappster Sieg, nicht Remis).
      const resolvedOutcome = arenaOverride
        ? arenaOverride.outcome ?? outcomeAusPunkten(arenaOverride.teamPoints, 2 - arenaOverride.teamPoints)
        : ppsDuell?.outcome ?? null;
      // Verhaeltnis eines Arena-Duells aus seinem Seitenstand.
      const arenaVerhaeltnis =
        arenaOverride?.seiten != null && resolvedOutcome
          ? berechneDuellVerhaeltnis({
              quelle: "arena",
              disciplineId,
              playerCount: legacyScorePlayerCountForThisDiscipline,
              seiten: arenaOverride.seiten,
              outcome: resolvedOutcome,
            })
          : null;
      const duellVerhaeltnis = arenaVerhaeltnis ?? ppsDuell;
      // NIVEAU+MARGE 0-10-NORMIERUNG (Teil B): nur an Duell-Zeilen mit aufgeloestem Ausgang. Bei
      // Konstantsummen-Disziplinen (Tennis/Speed-Schach/Gewichtheben/Spurt/Climbing/Staffel/
      // Time-Trial) traegt der native Arena-Seitenwert kein Niveau (Summe strukturell ~konstant) --
      // dort gilt stattdessen der PPS-Team-Score (`ppsScoreByTeamId`), der IMMER echtes Niveau
      // traegt. Fuer PPS-Duell-Zeilen SIND die Seiten bereits PPS-Scores, keine Sonderbehandlung noetig.
      const ergebnisNormiert: [number, number] | null =
        duellVerhaeltnis && resolvedOutcome
          ? (() => {
              const quelleFuerNiveau = arenaOverride && !niveauAusPps ? "arena" : "pps";
              const [eigenerRoh, gegnerRoh] =
                arenaOverride && niveauAusPps
                  ? [ppsScoreByTeamId.get(item.teamId) ?? 0, ppsScoreByTeamId.get(arenaOverride.opponentTeamId ?? "") ?? 0]
                  : (arenaOverride?.seiten ?? ppsDuell?.seiten ?? [0, 0]);
              return berechneErgebnisNormiert({
                outcome: resolvedOutcome,
                betrag: Math.abs(duellVerhaeltnis.verhaeltnis),
                niveauEigen: eigenerRoh,
                niveauGegner: gegnerRoh,
                referenz: resolveNiveauReferenz(quelleFuerNiveau, disciplineId, legacyScorePlayerCountForThisDiscipline),
              });
            })()
          : null;
      // Ein Battle-Save ohne Duell fuer diese Seite (kein Fixture im Spielplan) bekommt KEINE
      // Rangtabellen-Punkte mehr, sondern `null` + Warnung — laut statt still falsch. Ein
      // Mini-DM-Pod-Team ist KEIN "ohne Duell"-Fall, auch wenn es weder Arena- noch PPS-Duell-
      // Override traegt.
      const battleOhneDuell = isBattleModeArenaEligible && !arenaOverride && !ppsDuell && !miniDmPod;
      // SICHTBARE ARENA-AUSFÄLLE (Plan Abschnitt 3.2 Punkt 4, harte Auflage der Projektaufsicht):
      // ein Arena-Override macht jeden Ausfall gegenstandslos (die Arena lief ja). Sonst gilt ein
      // vom Aufrufer erklärter Grund. Liegt WEDER ein Override NOCH ein erklärter Grund vor, UND
      // ist diese Disziplin arena-aufgelöst (`ARENA_RESOLVED_DISCIPLINE_IDS`), markiert die Engine
      // das SELBST als `"nicht_ausgefuehrt"` — genau der heutige K1-Zustand (Auto-Run ruft die
      // Arena nie auf, Plan Abschnitt 1.1): bis PR 3 den Arena-Vorlauf anbindet, trägt JEDE
      // gebuchte Zeile einer arena-aufgelösten Disziplin in einem Battle-Save diesen Grund. Das
      // ändert NICHTS an `teamPoints`/`resolutionSource`/`pointSource` unten — die PPS-Duell-
      // Brücke rechnet unverändert weiter, die Zeile ist nur zusätzlich markiert.
      // BAHN-POD (02.11.): eine Pod-Zeile aus dem echten Vier-Team-Rennen (`quelle: "bahn"`) IST ein
      // Motor-Ergebnis -- kein Ausfall, auch ohne Zweier-Duell-Override.
      const arenaAusfall: ArenaAusfall | null = arenaOverrideRoh || miniDmPod?.quelle === "bahn"
        ? null
        : erklaerterArenaAusfallFuerDiesesDisziplin ??
          (isBattleModeArenaEligible && ARENA_RESOLVED_DISCIPLINE_IDS.has(disciplineId)
            ? { grund: "nicht_ausgefuehrt", zeitpunkt: nichtAusgefuehrtZeitpunkt, versuch: 1 }
            : null);
      // WARUM-ZERLEGUNG (22.12.): reine Nachlese auf dem Stand, mit dem gerade gerechnet wird; ändert keinen Wert.
      const teile = (() => {
        const eigen = bucket.find((entry) => entry.context.team.id === item.teamId && entry.side === item.disciplineSide);
        // Nur Battle-Saves (die Ergebnisseite der Arena); Manager-Vorschauen bleiben Zeichen für Zeichen wie bisher.
        if (!isBattleModeArenaEligible || !eigen || item.missingLineup) return null;
        const gegenIds = arenaOverride?.opponentTeamId
          ? [arenaOverride.opponentTeamId]
          : ppsDuell?.opponentTeamId
            ? [ppsDuell.opponentTeamId]
            : miniDmPod
              ? miniDmPod.teamIds
              : [];
        const mitSpielern = [item.teamId, ...gegenIds].some((id) => istMenschenTeam(base.gameState, id));
        const ausDerSimulation = arenaOverride != null || miniDmPod?.quelle === "bahn" || miniDmPod?.quelle === "ffa";
        const arenaJeSpieler = new Map<string, EinsatzWertRoh>();
        const ppsJeSpieler = new Map<string, EinsatzWertRoh>();
        const arena =
          ausDerSimulation && base.gameState
            ? baueErgebnisTeileArena({
                gameState: base.gameState,
                teamId: item.teamId,
                disciplineId,
                matchdayId: base.matchdayId,
                plaetze: eigen.legacyScorePlayerCount ?? eigen.score.requiredPlayers ?? item.entries.length,
                eintraege: item.entries,
                mitSpielern,
                jeSpieler: arenaJeSpieler,
              })
            : null;
        const ergebnis =
          arena ??
          baueErgebnisTeilePps({
            eintraege: eigen.score.entries,
            staerke: item.baseScore,
            kapitaen: item.captainBonus,
            gesamt: item.score,
            mitSpielern,
            jeSpieler: ppsJeSpieler,
          });
        for (const [playerId, roh] of arena ? arenaJeSpieler : ppsJeSpieler) einsatzWerte.set(`${item.teamId}|${item.disciplineSide}|${playerId}`, roh);
        return ergebnis;
      })();
      return {
        ...item,
        ...(teile ? { teile } : {}),
        rank,
        warnings:
          duellVerhaeltnis?.warnings.length || miniDmPod?.warnings.length || battleOhneDuell || arenaAusfall
            ? [
                ...item.warnings,
                ...(duellVerhaeltnis?.warnings ?? []),
                ...(miniDmPod?.warnings ?? []),
                ...(battleOhneDuell ? [`battle_mode_ohne_duell:${disciplineId}`] : []),
                ...(arenaAusfall ? [`arena_ausgefallen:${arenaAusfall.grund}`] : []),
              ]
            : item.warnings,
        teamPoints: arenaOverride
          ? dreiPunkteBuchung(arenaOverride.teamPoints)
          : miniDmPod
          ? dreiPunkteBuchung(miniDmPod.teamPoints, miniDmPod.teamIds.length)
          : ppsDuell
          ? dreiPunkteBuchung(ppsDuell.teamPoints)
          : battleOhneDuell
          ? null
          : getRankToPointsValue(
              // REVIEW-FIX (PR #930, 14.09.): `legacyScorePlayerCount` statt `score.requiredPlayers`
              // -- fuer Mini-DM ist `requiredPlayers` seit dieser PR fest 1 (Kader-/Pod-Zweck),
              // waehrend die rank-to-points-Tabelle nur Zeilen fuer 2..6 hat. S. Kommentar an
              // `sideLegacyScorePlayers` weiter oben.
              bucket.find((entry) => entry.context.team.id === item.teamId && entry.side === item.disciplineSide)
                ?.legacyScorePlayerCount ?? item.entries.length,
              rank,
            ),
        pointSource: arenaOverride
          ? "battle_mode_arena_win_draw_loss"
          : miniDmPod
          ? "battle_mode_mini_dm_pod_platz"
          : ppsDuell
          ? "battle_mode_pps_duell_win_draw_loss"
          : battleOhneDuell
          ? "battle_mode_ohne_duell"
          : "rank_to_points_final_score_share",
        resolutionSource: arenaOverride ? "arena" : miniDmPod ? "mini_dm_pod" : ppsDuell ? "pps_duell" : "pps",
        arenaMatchSeed: arenaOverride ? arenaOverride.arenaMatchSeed : null,
        // "SPIEL DES TAGES" (Task #31 Paket 1, Klasse A): s. `ArenaMomentEintrag`-Kommentar.
        momente: arenaOverride?.momente ?? null,
        // ANZEIGE-ZAHL (21.11.): nur gesetzt, wenn der Motor sie geliefert hat -- sonst fehlt der Schluessel.
        ...(arenaOverride?.anzeige ? { ergebnisAnzeige: arenaOverride.anzeige } : {}),
        // WERTUNGSMODUS (28.11., lib/resolve/wertungs-modus.ts): nach welchem Modus diese Arena-Zeile gebucht ist -- dieselbe
        // Abfrage, die den Motor-Umschlag gefuellt hat (gezeigt = gebucht). Nur Arena-Duelle der sechzehn Nicht-Pod-Disziplinen.
        ...(arenaOverride && isBattleModeArenaEligible && wertungsModusFuer(base.gameState, disciplineId, base.matchdayId)
          ? { wertungsModus: wertungsModusFuer(base.gameState, disciplineId, base.matchdayId) }
          : {}),
        // GEWICHTHEBEN-FORMAT (06.12.): Schicht = Silo-kg, sonst Sinclair; dieselbe Abfrage wie der Motor-Umschlag (gezeigt = gebucht).
        ...(arenaOverride && isBattleModeArenaEligible && disciplineId === "gewichtheben" && gewichthebenFormatVarianteFuer(base.gameState, base.matchdayId)
          ? { gewichthebenFormat: gewichthebenFormatVarianteFuer(base.gameState, base.matchdayId)! }
          : {}),
        // Tasks #116/#118/#119/#126/#127 (Fechten/Showcase/Eiskunstlauf/Tennis/Schach
        // sequenziell+Reveal): die Gegner-Team-ID dieses Zwei-Team-Duells, nur gesetzt bei
        // `resolutionSource === "arena"` -- die Bühne braucht sie, um Boards paarweise zu
        // sequenzieren statt alle Teams im Gleichschritt zu enthüllen (s.
        // DisciplineStageNativeArena.tsx, `prim === "lamps"`/`"klassen"`/`"stage"`). Ein
        // Mini-DM-Pod hat KEINEN einzelnen Gegner (vier Teams, kein Zweier-Duell) -- bleibt `null`.
        opponentTeamId: arenaOverride?.opponentTeamId ?? ppsDuell?.opponentTeamId ?? null,
        // SICHTBARE ARENA-AUSFÄLLE: additiv wie `momente`/`arenaMatchSeed` -- nur gesetzt, nie
        // außerhalb von Battle Mode bzw. außerhalb arena-aufgelöster Disziplinen (Manager-Mode-
        // Vorschauen bleiben dadurch byte-identisch zum Stand vor dieser Ergänzung).
        ...(arenaAusfall ? { arenaAusfall } : {}),
        // PUNKTEVERHAELTNIS: nur an Duell-Zeilen — ausserhalb von Battle Mode entstehen hier keine
        // neuen Schluessel (Manager-Mode-Vorschauen bleiben byte-identisch). `duellVerhaeltnis` ist
        // fuer ein Mini-DM-Pod-Team immer `null` (kein `arenaOverride`/`ppsDuell`) -- dessen
        // Verhaeltnis/Marge kommt stattdessen aus dem eigenen Zweig direkt darunter.
        ...(duellVerhaeltnis
          ? {
              marge: duellVerhaeltnis.marge,
              verhaeltnis: duellVerhaeltnis.verhaeltnis,
              margeM90: duellVerhaeltnis.margeM90,
              duellSeiten: arenaOverride?.seiten
                ? ([arenaOverride.seiten[0], arenaOverride.seiten[1]] as [number, number])
                : ppsDuell?.seiten ?? null,
              ergebnisNormiert,
            }
          : {}),
        // MINI-DM-POD-RESOLVE (19.10.): `marge`/`verhaeltnis` fuellen dieselbe Tiebreaker-Spalte wie
        // ein normales Duell (Zero-Sum-Konstruktion, s. `berechneMiniDmPodOverride()`); `duellSeiten`/
        // `ergebnisNormiert` bleiben bewusst `null` (ein Pod hat keinen einzelnen Gegner, s. oben) --
        // die UI liest stattdessen `miniDmPod.wert` (0..10, N-Team-Normierung mit Ordnungsgarantie).
        ...(miniDmPod
          ? {
              marge: miniDmPod.margeZumNaechstbesserenPlatz,
              verhaeltnis: miniDmPod.verhaeltnis,
              margeM90: null,
              duellSeiten: null,
              ergebnisNormiert: null,
              miniDmPod: {
                podId: miniDmPod.podId,
                platz: miniDmPod.platz,
                teamIds: miniDmPod.teamIds,
                wert: miniDmPod.wert,
                // STAFFEL „GROSS“ (18.12.): Viertel-Eintrag der Bilanzspalte mitbuchen (nur Pod mit 16 oder 20 Teams; jeder andere Pod bleibt Zeichen fuer Zeichen gleich).
                ...(istStaffelGrossGroesse(miniDmPod.teamIds.length) ? { bilanz: bilanzNachVierteln(miniDmPod.platz, miniDmPod.teamIds.length) ?? undefined } : {}),
                // PR 4 (21.10.): nur gesetzt, wenn `berechneMiniDmFfaPodOverride()` sie wirklich
                // befuellt hat (`quelle: "ffa"`) -- der bisherige PPS-Pod-Pfad laesst `miniDmPod.quelle`
                // `undefined`, dieser Zweig bleibt dadurch inert (kein neuer Schluessel im Objekt,
                // `JSON.stringify` liesse `undefined`-Werte ohnehin weg -- hier zusaetzlich gar nicht
                // erst erzeugt, s. Bit-Identitaets-Pflicht).
                ...(miniDmPod.quelle === "bahn"
                  ? { quelle: miniDmPod.quelle, teamWert: miniDmPod.teamWert ?? null }
                  : miniDmPod.quelle
                  ? { quelle: miniDmPod.quelle, rundenPunkteSumme: miniDmPod.rundenPunkteSumme, teilnahme: miniDmPod.teilnahme }
                  : {}),
              },
            }
          : {}),
      };
    });

    const rawPlayerEntries = bucket.flatMap(({ context, score, side, legacyScorePlayerCount }) => {
      // Propagate the team-power debuff (applied to the team score in
      // applyTeamPowerDebuffs) down to the player level, proportionally, so
      // that Σ finalPlayerScore matches the debuffed team score. `factor`
      // stays exactly 1 for non-debuffed teams so their numbers are untouched
      // (no new rounding introduced) — see hard invariant #3.
      const debuffFactor = teamPowerDebuffFactorByTeamId.get(context.team.id) ?? 1;
      const scalePlayerScore = (rawValue: number) => (debuffFactor === 1 ? rawValue : roundScore(rawValue * debuffFactor));
      const rawTotal = score.finalPreviewScore ?? score.totalScore;
      const total = debuffFactor === 1 ? rawTotal : roundScore(rawTotal * debuffFactor);
      const rankedWithinTeam = rankDescending(score.entries, (entry) => entry.finalContribution ?? entry.score ?? 0).map(({ item, rank }) => ({
        entry: item,
        rankInTeam: rank,
      }));
      const rankedTeam = teamResultsRanked.find((entry) => entry.teamId === context.team.id && entry.disciplineSide === side);
      // 50 % DER BASIS AUCH FUER ARENA-PP (Chris, 18.11.: „IN der Disziplin, wo er sich verletzt hat,
      // hat er nur 50 % seiner Basisleistung bzw. Eignung/Score"). Im PPS-Pfad steckt der Abschlag
      // im `finalPlayerScore` (legacy-score-engine.ts). Die Boxscore-PP einer arena- oder
      // pod-gewerteten Disziplin kommen aus dem Motorlauf — und der KENNT die Verletzung seit Luecke D
      // (docs/design/verletzung-regel-18-11.md): der Wurf faellt VOR dem Lauf
      // (`ermittleArenaVerletzungsstand`), der Verletzte tritt mit 50 % seiner Eignung an
      // (`buildArenaTeam`), und Teamergebnis UND Boxscore tragen das schon. Die PP werden deshalb
      // NICHT noch einmal halbiert (vorher, als Notbehelf: `pps * INJURY_PERFORMANCE_MULTIPLIER` —
      // jetzt waere das ein doppelter Abzug). Ein Vorlauf, der den Wurf noch nicht kannte, besteht die
      // Eingabe-Hash-Pruefung beim Buchen nicht mehr (der Kader im Hash traegt den Verletzten mit 50 %)
      // und wird neu gerechnet. EINE Funktion fuer beide Leser unten (Buehne `rankedTeam.entries` und
      // persistierte Zeile `rawPlayerEntries`), damit gezeigt == gebucht bleibt.
      const arenaPpsFuer = (playerId: string): number | null => arenaIndividualPpsForThisDiscipline?.get(playerId) ?? null;
      // SUPPORT (Teamhilfe, 13.12.): reine Statistik aus dem Arena-Boxscore, gleiche Gueltigkeit wie die Arena-PP (nur arena-aufgeloeste Zeilen), beruehrt keine Wertung.
      const arenaSupportFuerDisziplin = isBattleModeArenaEligible ? resolveOptions.arenaSupportByDisciplineId?.get(disciplineId) ?? null : null;

      // EINSATZ-PP (lib/resolve/einsatz-pp.ts): Zuschlag fuer harten Einsatz, NUR PP und nur auf Arena-Impact-Zeilen (der Ledger uebernimmt dort den gebuchten Wert).
      const einsatzFuerDisziplin =
        base.gameState && einsatzPpFuer(base.gameState, context.matchday.id) === "neu" ? resolveOptions.arenaEinsatzByDisciplineId?.get(disciplineId) ?? null : null;
      const einsatzPpFuerSpieler = (playerId: string): number => einsatzPpAus(einsatzFuerDisziplin?.get(playerId) ?? 0);
      const distributedPoints = distributeRankPointsToPlayers({
        // REVIEW-FIX (PR #930, 14.09.): s. Kommentar an der `teamPoints`-Zuweisung oben.
        playerCount: legacyScorePlayerCount ?? score.requiredPlayers ?? rankedWithinTeam.length,
        rank: rankedTeam?.rank ?? null,
        entries: rankedWithinTeam.map(({ entry }) => ({
          baseValue: entry.baseDisciplineScore ?? entry.score ?? 0,
          finalPlayerScore: scalePlayerScore(entry.finalContribution ?? entry.score ?? 0),
          scoreContribution: total > 0 ? scalePlayerScore(entry.finalContribution ?? entry.score ?? 0) / total : 0,
        })),
        // PP-BUDGET, REIN LEISTUNGSBASIERT (Teil A, Chris 19.10. -- ERSETZT den bisherigen
        // PLAYER-LEVEL-FIX von hier, der fuer `"pps_duell"` das 2/1/0-Team-Budget per
        // `teamPointsOverride` proportional unter den Spielern verteilte: "Ein guter Spieler im
        // schlechten Verlierer-Team kann also trotzdem viele Punkte sammeln" -- der beste Spieler
        // eines 0:2-Verlierers bekam vorher strukturell 0 PP, egal wie gut sein eigener Score war.
        // `teamPointsOverride` bleibt deshalb IMMER `null`: weder Arena- noch PPS-Duell-Zeilen
        // duerfen die Spieler-PP noch aus dem Team-Ausgang ableiten. Der eigentliche Ersatz
        // (`ppAusSpielerScore()` aus `finalPlayerScore`) steht unten bei der
        // `ppsDuellSpielerPpByPlayerId`-Map, analog zu `arenaIndividualPpsForThisDiscipline`.
        teamPointsOverride: null,
      });

      // PP-BUDGET (Teil A): fuer eine `"pps_duell"`-Zeile ersetzt `ppAusSpielerScore()` den
      // Rang-Budget-Anteil von `distributedPoints` -- rein leistungsbasiert aus `finalPlayerScore`,
      // komplett unabhaengig vom Team-Ausgang dieses Duells. Analog zu
      // `arenaIndividualPpsForThisDiscipline` oben, nur fuer die PPS-Duell-Bruecke statt die Arena.
      // Ausserhalb des `if (rankedTeam)`-Blocks berechnet, weil BEIDE Stellen sie brauchen, die hier
      // unten gebaute `rawPlayerEntries`-Zeile (das, was `legacy-matchday-result-mapper.ts`
      // tatsaechlich persistiert, s. `topPlayers`) UND `rankedTeam.entries` (die Live-Buehne) --
      // "gezeigt == gebucht" gilt nur, wenn beide dieselbe Map lesen.
      // OPUS-REVIEW PR #1297 (20.10.): `"mini_dm_pod"` gehoert hier dazu -- der Ledger leitet die
      // Spieler-PP einer Pod-Zeile ueber `istDuellWertung()` ohnehin aus `ppAusSpielerScore()` ab
      // (season-points-ledger.ts, `derivePlayerPointsForDuellGroup`). Ohne diesen Zweig fiel
      // `pointsAwarded` (Live-Buehne, persistierter `scoreContribution`, MVP/Top-Spieler) fuer
      // Mini-DM auf den alten Rangtabellen-Anteil von `distributedPoints` zurueck -- vor diesem PR
      // war Mini-DM `"pps_duell"` und damit konsistent.
      const ppsDuellSpielerPpByPlayerId =
        rankedTeam?.resolutionSource === "pps_duell" || rankedTeam?.resolutionSource === "mini_dm_pod"
          ? new Map(
              rankedWithinTeam.map(({ entry }) => [
                entry.playerId,
                // PP-SKALA C2 (docs/design/pp-skala-18-11.md): Skala aus dem Saison-Stempel; "aus" = alter Pfad.
                ppSkalaFuerDieseSaison !== "aus"
                  ? ppAusKurveSkaliert({
                      disciplineId,
                      wert: scalePlayerScore(entry.finalContribution ?? entry.score ?? 0),
                      referenz: spielerPpReferenzFuerDiesesDisziplin,
                      modus: ppSkalaFuerDieseSaison,
                      playerCount: legacyScorePlayerCountForThisDiscipline,
                    })
                  : ppAusSpielerScore(scalePlayerScore(entry.finalContribution ?? entry.score ?? 0), spielerPpReferenzFuerDiesesDisziplin),
              ] as const),
            )
          : null;

      if (rankedTeam) {
        // Battle Mode PR7: fuer ein Arena-Ergebnis bleibt `teamPoints`/`pointSource` beim 2/1/0-Wert
        // von oben — `distributeRankPointsToPlayers()` liefert hier trotzdem noch die individuellen
        // PPS-basierten `pointsAwarded` je Spieler, nur der TEAM-Wert darf nicht ueberschrieben
        // werden.
        // PPS-DUELL-BRUECKE: dasselbe gilt fuer ein PPS-Duell (`"pps_duell"`) — und in einem
        // Battle-Save ueberhaupt fuer JEDE Zeile: dort darf die Rangtabelle nie Team-Punkte setzen.
        if (rankedTeam.resolutionSource === "pps" && !isBattleModeArenaEligible) {
          rankedTeam.pointSource = distributedPoints.pointSource;
          rankedTeam.teamPoints = distributedPoints.teamPoints;
        }
        rankedTeam.warnings = Array.from(new Set([...rankedTeam.warnings, ...distributedPoints.warnings]));
        // PP nach playerId zuordnen, NICHT nach Index: distributedPoints.entries
        // folgt der score-absteigenden `rankedWithinTeam`-Reihenfolge, während
        // rankedTeam.entries in Slot-Reihenfolge vorliegt — ein Index-Zip würde
        // die Punkte dem falschen Spieler geben (nur die Summe stimmt).
        const pointsByPlayerId = new Map<string, number | null>();
        rankedWithinTeam.forEach(({ entry }, index) => {
          pointsByPlayerId.set(entry.playerId, distributedPoints.entries[index]?.points ?? null);
        });
        rankedTeam.entries = rankedTeam.entries.map((entry) => {
          // BOXSCORE-AN-PPS (docs/design/boxscore-an-pps.md): NUR wenn eine echte, per Boxscore-
          // Impact berechnete PPs-Zahl fuer GENAU DIESEN Spieler vorliegt, ersetzt sie den alten
          // PPS-Anteil -- pro Spieler unabhaengig, nicht pro Team-Seite (anders als die
          // Team-Punkte oben braucht diese Zahl keine vollstaendige Deckung der ganzen Seite: ein
          // einzelner nicht zuordenbarer Mitspieler faellt fuer sich selbst auf PPS zurueck, ohne
          // seine Teamkollegen zu beruehren).
          //
          // OPUS-REVIEW, PR 5 ("gezeigt != gebucht"-Randfall): `arenaIndividualPpsForThisDiscipline`
          // ist bei Mini-DM NICHT pro Pod gezogen, sondern einmal fuer den GANZEN Spieltag
          // (`arenaIndividualBoxscorePpsByDisciplineId.get("mini-dm")`, befuellt aus ALLEN Pods, die
          // der Motor ueberhaupt lieferte). Faellt EIN Pod wegen eines fehlenden/unvollstaendigen
          // Teams defensiv auf den PPS-Pod-Pfad zurueck (`miniDmPod.quelle` bleibt dann `undefined`),
          // stehen dessen andere drei Teams trotzdem noch in dieser Map -- ohne die Absicherung unten
          // wuerde ihr Arena-PP angewendet, waehrend ihr `miniDmPod`-Eintrag (Platz/Marge/Verhaeltnis)
          // laengst aus der PPS-Rechnung kommt. Nur "arena" (die generischen Zweier-Duell-Disziplinen)
          // ODER ein Mini-DM-Pod MIT `quelle === "ffa"` duerfen die Boxscore-PP tatsaechlich ziehen.
          const arenaIndividualPpsGueltig =
            rankedTeam.resolutionSource === "arena" ||
            (rankedTeam.resolutionSource === "mini_dm_pod" && istMotorPodQuelle(rankedTeam.miniDmPod?.quelle));
          const arenaPps = arenaIndividualPpsGueltig ? arenaPpsFuer(entry.playerId) : null;
          const ppsDuellPps = ppsDuellSpielerPpByPlayerId?.get(entry.playerId) ?? null;
          const einsatzPp = arenaPps != null ? einsatzPpFuerSpieler(entry.playerId) : 0;
          return {
            ...entry,
            pointsAwarded: einsatzPp > 0 ? roundScore(arenaPps! + einsatzPp) : arenaPps ?? ppsDuellPps ?? pointsByPlayerId.get(entry.playerId) ?? entry.pointsAwarded ?? null,
            ...(einsatzPp > 0 ? { einsatzPp } : {}),
            arenaBoxscoreImpactApplied: arenaPps != null,
          };
        });
      }

      return rankedWithinTeam.map(({ entry, rankInTeam }, index) => {
        const arenaZeilenPps =
          rankedTeam &&
          (rankedTeam.resolutionSource === "arena" || (rankedTeam.resolutionSource === "mini_dm_pod" && istMotorPodQuelle(rankedTeam.miniDmPod?.quelle)))
            ? arenaPpsFuer(entry.playerId)
            : null;
        const einsatzPp = arenaZeilenPps != null ? einsatzPpFuerSpieler(entry.playerId) : 0;
        return {
        matchdayId: context.matchday.id,
        disciplineId,
        teamId: context.team.id,
        playerId: entry.playerId,
        activePlayerId: entry.activePlayerId,
        playerName: getPlayerName(entry.playerId),
        slotIndex: entry.slotIndex,
        baseValue: entry.baseDisciplineScore ?? entry.score ?? 0,
        fatigueAdjustedValue: entry.fatigueAdjustedScore ?? null,
        injuryApplied: Boolean(entry.injuryStatus === "mapped" && entry.injuryMultiplier != null && entry.injuryMultiplier < 1),
        injuryAdjustedValue: entry.injuryAdjustedScore ?? null,
        captainBonus: entry.captainBonus ?? null,
        mutatorBonus: entry.mutatorBonus ?? null,
        mutatorPpsBonus: entry.mutatorPpsBonus ?? null,
        mutatorHits: entry.mutatorHits ?? null,
        ...(rankedTeam?.resolutionSource === "arena" && arenaSupportFuerDisziplin?.get(entry.playerId) ? { support: arenaSupportFuerDisziplin.get(entry.playerId)! } : {}),
        formShare: entry.formShare ?? null,
        formSystematisch: entry.formSystematisch == null ? null : scalePlayerScore(entry.formSystematisch),
        intensityShare: entry.intensityShare ?? null,
        slotRoleShare: entry.slotRoleShare ?? null,
        teamEffectShare: entry.teamEffectShare ?? null,
        teamPowerShare: entry.teamPowerShare ?? null,
        finalPlayerScore: scalePlayerScore(entry.finalContribution ?? entry.score ?? 0),
        scoreContribution: total > 0 ? scalePlayerScore(entry.finalContribution ?? entry.score ?? 0) / total : 0,
        // OPUS-REVIEW, PR 5 ("gezeigt != gebucht"-Randfall, s. ausfuehrlicher Kommentar oben an
        // `rankedTeam.entries.map()`): dieselbe Absicherung hier, weil DIESE Zeile (nicht die oben)
        // tatsaechlich persistiert wird (`legacy-matchday-result-mapper.ts`:
        // `scoreContribution: player.pointsAwarded ?? player.scoreContribution`) und darueber in den
        // Ledger geht -- ohne die Absicherung wuerde ein auf PPS zurueckgefallenes Mini-DM-Pod-Team
        // trotzdem die Arena-Boxscore-PP eines ANDEREN, FFA-gewerteten Pods desselben Spieltags
        // bekommen, nur weil beide ueber dieselbe spieltagsweite `arenaIndividualBoxscorePps`-Map
        // laufen. `arenaIndividualPpsGueltigFuerDiesenSpieler` nutzt dieselbe Bedingung wie oben an
        // `rankedTeam.entries.map()`, hier ueber ein `rankedTeam &&`-Boolean statt optionalem
        // Verketten, damit TS `rankedTeam.miniDmPod` ohne weiteres `?.` narrowt.
        pointsAwarded:
          (einsatzPp > 0 ? roundScore(arenaZeilenPps! + einsatzPp) : arenaZeilenPps) ??
          ppsDuellSpielerPpByPlayerId?.get(entry.playerId) ??
          distributedPoints.entries[index]?.points ??
          null,
        ...(einsatzPp > 0 ? { einsatzPp } : {}),
        pointSource: distributedPoints.pointSource,
        // BOXSCORE-AN-PPS: nur informativ (Debug/Anzeige) -- `pointsAwarded` oben ist die einzige
        // Stelle, an der der Boxscore-Impact tatsaechlich Punkte vergibt.
        arenaBoxscoreImpactApplied: Boolean(
          rankedTeam &&
            (rankedTeam.resolutionSource === "arena" ||
              (rankedTeam.resolutionSource === "mini_dm_pod" && istMotorPodQuelle(rankedTeam.miniDmPod?.quelle))) &&
            arenaPpsFuer(entry.playerId) != null,
        ),
        rankInTeam,
        rankInDiscipline: 0,
        isTop10: false,
        isMvpCandidate: false,
        storyWeight: total > 0 ? scalePlayerScore(entry.finalContribution ?? entry.score ?? 0) / total : 0,
        disciplineSide: score.disciplineSide ?? side,
        };
      });
    });

    // ERGEBNISSKALA E1 (18.11., lib/resolve/ergebnis-skala.ts): NACH Ausgang, Pod-Platz und Spieler-PP.
    // Aendert nur `verhaeltnis`/`ergebnisNormiert`/`miniDmPod.wert`, nie wer gewinnt. Nur in Battle-Saves,
    // deren Saison mit E1 gestempelt ist (lib/resolve/wertungs-skalen.ts) -- aeltere Saisons und der
    // Manager-Modus bleiben byte-identisch.
    // PP-SKALA DER ZEILE (18.11.): in einer C2-Saison traegt jede Battle-Zeile den Vermerk, damit der
    // Ledger sie nach derselben Skala nachrechnet, mit der sie gebucht wurde (auch nach einer Umstellung
    // mitten in der Saison, lib/resolve/wertungs-skalen.ts `stelleLaufendeSaisonAufC2Um()`).
    if (isBattleModeArenaEligible && ppSkalaFuerDieseSaison === "an") {
      for (const zeile of teamResultsRanked) zeile.ppSkala = "c2";
    }
    // E1 nur zusammen mit C2: die Anker der Ergebnisskala sind auf C2-Spieler-PP gezogen.
    if (isBattleModeArenaEligible && ppSkalaFuerDieseSaison === "an" && ergebnisSkalaVersionFuer(base.gameState) === "e1") {
      wendeErgebnisSkalaE1An({
        teamResults: teamResultsRanked,
        spielerZeilen: rawPlayerEntries,
        disciplineId,
        playerCount: legacyScorePlayerCountForThisDiscipline,
        // DAUER NACH KADERGROESSE (30.11.): Punkte-Margen der Blockzahl nach k auf die Anker der gezogenen Blockzahl zurueckfuehren.
        margeFaktor: dauerWertFaktorFuer(base.gameState, disciplineId, legacyScorePlayerCountForThisDiscipline, base.matchdayId)?.marge ?? null,
        // PP-TAGESANKER: E1 rechnet auf den C2-PP VOR dem Tagesanker (so sind die Anker gezogen); ohne Eintrag
        // (kein Tagesanker, Rueckfall auf pps_duell) bleibt es bei `pointsAwarded`.
        ppVorAnkerByPlayerId: isBattleModeArenaEligible
          ? resolveOptions.arenaIndividualBoxscorePpsVorAnkerByDisciplineId?.get(disciplineId) ?? null
          : null,
        // Battlefield-Pod: Anker des Formats DIESES Spieltags (alte Spieltage "orte3" behalten ihre Anker).
        // Hockey-Duell: Anker der Torwart-Regel DIESES Spieltags (alte Regel = alte Anker); Basketball-Duell ebenso mit der Puste-Regel.
        podVariante:
          disciplineId === "battlefield" && battlefieldFormatFuer(base.gameState, base.matchdayId) === "orte3"
            ? "orte3"
            : disciplineId === "battlefield" && battlefieldFormatFuer(base.gameState, base.matchdayId) === "domination5"
            ? "d5"
            : // HOCKEY-SHOOTOUT (29.11., lib/resolve/hockey-modus.ts): Shootout-Spieltag -> Margen des Shootouts (Tore bzw. Duelle).
              disciplineId === "hockey" && hockeyModusFuer(base.gameState, base.matchdayId) === "shootout"
              ? hockeyWertungFuer(base.gameState, base.matchdayId) === "solo" ? "shootoutSolo" : "shootout"
            : // FORMAT-VARIANTEN (29.11., lib/resolve/format-varianten.ts): Basketball-Dreier-Shootout -> Margen des Dreiers.
              disciplineId === "basketball" && basketballFormatVarianteFuer(base.gameState, base.matchdayId) === "dreier"
              ? wertungsModusFuer(base.gameState, disciplineId, base.matchdayId) === "solo" ? "dreierSolo" : "dreier"
            : // FORMAT-VARIANTEN (30.11.): Football-Goal-Line-Stand -> Margen des Goal-Line-Stands (Touchdowns bzw. gewonnene Duelle).
              disciplineId === "football" && footballFormatVarianteFuer(base.gameState, base.matchdayId) === "goalline"
              ? wertungsModusFuer(base.gameState, disciplineId, base.matchdayId) === "solo" ? "goallineSolo" : "goalline"
            : // FORMAT-VARIANTEN (29.11.): Gewichtheben-Schicht -> Margen der Schicht (Silo-kg bzw. Slot-Duelle), vor `modusAnders`.
              disciplineId === "gewichtheben" && gewichthebenFormatVarianteFuer(base.gameState, base.matchdayId) === "seil"
              ? "seil"
            : disciplineId === "gewichtheben" && gewichthebenFormatVarianteFuer(base.gameState, base.matchdayId) === "schicht"
              ? wertungsModusFuer(base.gameState, disciplineId, base.matchdayId) === "solo" ? "schichtSolo" : "schicht"
            : disciplineId === "hockey" && hockeyTorwartFuer(base.gameState, base.matchdayId) === "alt"
              ? "torwartAlt"
              : // HOCKEY-ROLLEN (28.11.): Torwart-Regel ohne Rollen -> die Anker von vor der Rollen-Regel (`duellRollenAlt`).
                disciplineId === "hockey" && hockeyFormatFuer(base.gameState, base.matchdayId) === "neu"
              ? "rollenAlt"
              : disciplineId === "basketball" && basketballPusteFuer(base.gameState, base.matchdayId) === "alt"
                ? "pusteAlt"
                : // BASKETBALL-REGEL (28.11.): Puste ohne Defense -> die Anker von vor der Defense-Regel (`duellDefenseAlt`).
                  disciplineId === "basketball" && basketballFormatFuer(base.gameState, base.matchdayId) === "neu"
                  ? "defenseAlt"
                : // BASKETBALL-REGEL "RANG" (07.12.): Defense-Regel ohne Rang-Paket -> die Anker davor (`duellRangAlt`).
                  // Nur mit der neuen Spielzeit: "defense" mit alter Spielzeit bucht weiter `duellSpielzeitAlt` (wie vor "rang",
                  // gleiche Reihenfolge wie die PP-Seite in arena-pp-referenz.ts).
                  disciplineId === "basketball" && basketballRangAltAnker(base.gameState, base.matchdayId)
                  ? "rangAlt"
                : disciplineId === "breaking" && breakingFormatFuer(base.gameState, base.matchdayId) === "gauntlet"
                  ? "gauntletAlt"
                  : // TDM-FORMAT RESPAWN (13.12., lib/resolve/tdm-format.ts): Margen in Ausschaltungen (`duellRespawn`).
                    tdmAnkerRespawn(base.gameState, disciplineId, base.matchdayId)
                    ? tdmAnkerRespawn(base.gameState, disciplineId, base.matchdayId)!
                  : // BEST OF 3 (01.12., lib/resolve/dauer-nach-kadergroesse.ts): TDM-Spieltag mit der Serie -> Margen in gewonnenen Gefechten.
                    dauerAnkerVariante(base.gameState, disciplineId, base.matchdayId) === "serie"
                    ? "serie"
                  : // KAMPF-REGEL (28.11., lib/resolve/kampf-regel.ts): TDM-Duell bzw. Mini-DM-Pod mit der alten Zielwahl -> alte Anker.
                    kampfAnkerVariante(base.gameState, disciplineId) === "kampfAlt"
                    ? "kampfAlt"
                  : // BUEHNE MEHR INHALT (29.11., lib/resolve/buehne-inhalt.ts): Showcase/Wettessen/Speed-Schach mit EINEM Block -> die
                    // Margen von vor dem 29.11. (im anderen Wertungsmodus die damaligen Margen dieses Modus).
                    buehneInhaltAnkerVariante(base.gameState, disciplineId) === "inhaltAlt"
                    ? wertungsModusAnders(base.gameState, disciplineId, base.matchdayId)
                      ? "modusAndersInhaltAlt"
                      : "inhaltAlt"
                  : // WERTUNGSMODUS (28.11.): Disziplin diese Saison im anderen Modus -> Margen dieses Modus (vor "Ein Mass": der
                    // Modus legt das Mass fest, z. B. Fechten im Team-Score = Treffer).
                    wertungsModusAnders(base.gameState, disciplineId, base.matchdayId)
                    ? "modusAnders"
                  : // WERTUNG EIN MASS (0b, 28.11.): Fechten-Spieltag noch nach Treffern gebucht -> Treffer-Anker.
                    disciplineId === "fechten" && wertungEinMassFuer(base.gameState, base.matchdayId) === "alt"
                    ? "einMassAlt"
                    : // ZEITFAHREN-STRECKE (28.11., lib/resolve/zeitfahren-strecke.ts): Spieltag auf der alten Strecke -> alte Anker.
                      zeitfahrenStreckeAnkerVariante(base.gameState, disciplineId) === "streckeAlt"
                      ? "streckeAlt"
                      : // TAKESHI-KURS (29.11., lib/resolve/takeshi-kurs.ts): Pod-Spieltag auf dem alten Kurs -> alte Anker.
                        takeshiKursAnkerVariante(base.gameState, disciplineId) ??
                        // CLIMBING-ROUTE (30.11., lib/resolve/climbing-route.ts): Spieltag auf der kurzen Canyon-Wand -> alte Anker.
                        (climbingRouteAnkerVariante(base.gameState, disciplineId) === "routeKurz"
                          ? "routeKurz"
                          : // SPIELZEIT-REGEL (30.11., lib/resolve/spielzeit-regel.ts): Basketball/Gewichtheben-Spieltag mit der alten Spielzeit -> alte Anker.
                            spielzeitAnkerVariante(base.gameState, disciplineId, base.matchdayId) === "spielzeitAlt"
                            ? "spielzeitAlt"
                            : "standard"),
      });
    }

    // ERWARTUNG JE EINSATZ (Reiter „Leistung“): dieselbe Funktion wie HUD/Spielende, auf den gebuchten Motor-PP dieses Spieltags.
    // Nur Battle-Saves mit Motor-Spieltag; ohne genug Einsätze bleibt das Feld weg (Anzeige „–“).
    const erwartung = (() => {
      if (!isBattleModeArenaEligible || !base.gameState) return null;
      const grundlage = tagesErwartungsGrundlage(teamResultsRanked);
      const tagQuantile = tagesPpQuantile(grundlage.tagesPp);
      if (!tagQuantile) return null;
      const eignungVon = new Map(base.gameState.players.map((p) => [p.id, p.disciplineRatings?.[disciplineId]] as const));
      const gruppe = grundlage.eingesetzteIds.map((id) => eignungVon.get(id)).filter((w): w is number => typeof w === "number" && Number.isFinite(w));
      if (gruppe.length < 4) return null;
      return (playerId: string) => {
        const e = eignungVon.get(playerId);
        const pp = erwartungImSpieltag({ disciplineId, eignung: typeof e === "number" && Number.isFinite(e) ? e : null, gruppe, tagQuantile });
        return Math.round(pp * 100) / 100;
      };
    })();
    const formVorher = new Map((base.gameState?.playerFormState ?? []).map((z) => [z.playerId, z.form] as const));

    // PLATZ NACH LEISTUNG (22.12., lib/resolve/platz-leistung.ts): in neuen Battle-Spielen folgt der Platz den gebuchten PP,
    // sonst (alte Staende, Manager-Modus) wie bisher der Wertung vor der Simulation.
    const nachLeistung = isBattleModeArenaEligible && platzLeistungFuer(base.gameState!, base.matchdayId) === "neu";
    const geordnet = nachLeistung
      ? ordneNachGebuchterLeistung(rawPlayerEntries, resolveOptions.arenaIndividualBoxscorePpsVorAnkerByDisciplineId?.get(disciplineId) ?? null)
      : rankDescending(rawPlayerEntries, (entry) => entry.finalPlayerScore).map(({ item }) => item);
    const topPlayers = geordnet.map<PlayerPerformancePreview>((item, index) => {
      const rank = index + 1;
      const roh = einsatzWerte.get(`${item.teamId}|${item.disciplineSide}|${item.playerId}`);
      return {
        ...item,
        rankInDiscipline: rank,
        isTop10: rank <= 10,
        isMvpCandidate: rank === 1,
        ...(erwartung ? { erwartetePp: erwartung(item.playerId) } : {}),
        ...(roh
          ? {
              wertTeile: packeEinsatzWertTeile(roh, {
                playerId: item.playerId,
                basisDerZeile: item.baseValue,
                finalPlayerScore: item.finalPlayerScore,
                formVorher: formVorher.get(item.playerId),
                karten: einsatzKarten.get(`${item.teamId}|${item.disciplineSide}`),
              }),
            }
          : {}),
      };
    });

    const highlightCandidates: DisciplineHighlightCandidate[] = [];
    const bestPlayer = topPlayers[0];
    if (bestPlayer) {
      highlightCandidates.push({
        matchdayId: bestPlayer.matchdayId,
        disciplineId,
        highlightType: "best_player_discipline",
        teamId: bestPlayer.teamId,
        playerId: bestPlayer.playerId,
        importanceScore: bestPlayer.finalPlayerScore,
        shortSummary: `Top player in ${getDisciplineName(disciplineId)}`,
        payload: {
          playerName: bestPlayer.playerName,
          finalPlayerScore: bestPlayer.finalPlayerScore,
          rankInDiscipline: bestPlayer.rankInDiscipline,
        },
      });
    }

    const strongestTeam = teamResultsRanked[0];
    if (strongestTeam) {
      highlightCandidates.push({
        matchdayId: base.matchday.id,
        disciplineId,
        highlightType: "strongest_team_score",
        teamId: strongestTeam.teamId,
        importanceScore: strongestTeam.score,
        shortSummary: `Strongest team score in ${getDisciplineName(disciplineId)}`,
        payload: {
          teamName: strongestTeam.teamName,
          score: strongestTeam.score,
          rank: strongestTeam.rank,
        },
      });
    }

    if (teamResultsRanked.length >= 2) {
      let closestPair: { left: DisciplineTeamResolvePreview; right: DisciplineTeamResolvePreview; gap: number } | null = null;
      const sortedByScore = [...teamResultsRanked].sort((left, right) => right.score - left.score);
      for (let index = 0; index < sortedByScore.length - 1; index += 1) {
        const left = sortedByScore[index];
        const right = sortedByScore[index + 1];
        const gap = Math.abs(left.score - right.score);
        if (!closestPair || gap < closestPair.gap) {
          closestPair = { left, right, gap };
        }
      }
      if (closestPair) {
        highlightCandidates.push({
          matchdayId: base.matchday.id,
          disciplineId,
          highlightType: "closest_score_gap",
          teamId: closestPair.left.teamId,
          relatedTeamId: closestPair.right.teamId,
          importanceScore: closestPair.gap === 0 ? 1 : 1 / closestPair.gap,
          shortSummary: `Closest score gap in ${getDisciplineName(disciplineId)}`,
          payload: {
            teamA: closestPair.left.teamName,
            teamB: closestPair.right.teamName,
            scoreA: closestPair.left.score,
            scoreB: closestPair.right.score,
            gap: closestPair.gap,
          },
        });
      }
    }

    for (const teamResult of teamResultsRanked.filter((result) => result.missingLineup)) {
      highlightCandidates.push({
        matchdayId: base.matchday.id,
        disciplineId,
        highlightType: "missing_lineup_warning",
        teamId: teamResult.teamId,
        importanceScore: 1,
        shortSummary: `Missing lineup for ${teamResult.teamName}`,
        payload: {
          teamName: teamResult.teamName,
          disciplineSide: teamResult.disciplineSide,
        },
      });
    }

    return {
      disciplineId,
      disciplineName: getDisciplineName(disciplineId),
      disciplineSide: teamResultsRanked[0]?.disciplineSide ?? "d1",
      teamResults: teamResultsRanked,
      topPlayers,
      highlightCandidates,
      // BEZIEHUNGEN (B2, 15.12.): Koerperkontakte der Arena-Rechnung dieser Disziplin (reine Nachlese, nie in Punkten/PP); gebucht werden sie erst beim Buchen des Spieltags.
      ...arenaBegegnungenFuerDisziplin(disciplineId),
      ...arenaKartenFuerDisziplin(disciplineId),
      ...arenaVerletzungenFuerDisziplin(disciplineId),
      ...(isBattleModeArenaEligible && resolveOptions.arenaPpTagesKurveByDisciplineId?.get(disciplineId)
        ? { ppTagesKurve: resolveOptions.arenaPpTagesKurveByDisciplineId.get(disciplineId)! }
        : {}),
    };
  });

  const disciplineScoreSummaryByTeamId = new Map<string, { d1Score: number | null; d2Score: number | null }>();
  for (const disciplinePreview of disciplinePreviews) {
    for (const teamResult of disciplinePreview.teamResults) {
      const current = disciplineScoreSummaryByTeamId.get(teamResult.teamId) ?? { d1Score: null, d2Score: null };
      if (disciplinePreview.disciplineSide === "d1") {
        current.d1Score = teamResult.score;
      } else {
        current.d2Score = teamResult.score;
      }
      disciplineScoreSummaryByTeamId.set(teamResult.teamId, current);
    }
  }

  const rankedTeams = rankWithinLeagueScope(
    rankedTeamsBeforePowers.map((team) => {
      const scores = disciplineScoreSummaryByTeamId.get(team.teamId);
      const d1Score = scores?.d1Score ?? team.d1Score;
      const d2Score = scores?.d2Score ?? team.d2Score;
      return {
        ...team,
        d1Score,
        d2Score,
        totalScore: roundScore(d1Score + d2Score),
      };
    }),
    (team) => team.totalScore,
    (team) => team.teamId,
    base.gameState,
  ).map(({ item, rank }) => ({
    ...item,
    rank,
  }));

  for (const team of rankedTeams) {
    resolveWarnings.push(...team.warnings);
  }

  const disciplinePointSummaryByTeamId = new Map<string, { d1Points: number | null; d2Points: number | null }>();
  for (const disciplinePreview of disciplinePreviews) {
    for (const teamResult of disciplinePreview.teamResults) {
      const current = disciplinePointSummaryByTeamId.get(teamResult.teamId) ?? { d1Points: null, d2Points: null };
      if (disciplinePreview.disciplineSide === "d1") {
        current.d1Points = teamResult.teamPoints;
      } else {
        current.d2Points = teamResult.teamPoints;
      }
      disciplinePointSummaryByTeamId.set(teamResult.teamId, current);
    }
  }

  const rankedTeamsWithPoints = rankedTeams.map((team) => {
    const points = disciplinePointSummaryByTeamId.get(team.teamId) ?? { d1Points: null, d2Points: null };
    return {
      ...team,
      d1Points: points.d1Points,
      d2Points: points.d2Points,
      totalPoints:
        points.d1Points == null && points.d2Points == null
          ? null
          : Number(((points.d1Points ?? 0) + (points.d2Points ?? 0)).toFixed(1)),
    };
  });

  const status = rankedTeams.reduce<ResolvePreviewStatus>(
    (current, team) => getWorseStatus(current, team.status),
    "ready",
  );

  return {
    saveId: base.save.id,
    seasonId: base.season.id,
    matchdayId: base.matchday.id,
    status,
    disciplinePreviews: disciplinePreviews.sort((left, right) => left.disciplineSide.localeCompare(right.disciplineSide)),
    teamResults: rankedTeamsWithPoints,
    warnings: Array.from(new Set(resolveWarnings)),
    missingLineups,
    incompleteLineups,
    missingScores: Array.from(missingScores),
  };
}
