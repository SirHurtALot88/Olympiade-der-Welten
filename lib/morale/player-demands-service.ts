import type {
  Discipline,
  GameState,
  Player,
  PlayerDemandRecord,
  RosterEntry,
  TeamCaptainRecord,
} from "@/lib/data/olyDataTypes";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { baueKapitaensDatensatz, kapitaensBindeFuer } from "@/lib/morale/kapitaens-binde";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import { getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { buildPlayerSeasonPerformance } from "@/lib/foundation/player-season-performance";
import { buildTrainingModeDemandRecord } from "@/lib/training/training-mode-demand-service";
import { wunschMoralZuschlagFuer } from "@/lib/resolve/trainings-wunsch";
import { resolvePlayerPotentialScoreFromGameState } from "@/lib/scouting/player-attribute-ceiling-service";
import { resolveSeasonTotalMatchdays } from "@/lib/training/matchday-training-accumulator";
import { ROLLEN_VERSPRECHEN_QUELLE, rollenInfo, sollEinsaetze } from "@/lib/market/kaderrolle";
import { rollenZusageWirkt } from "@/lib/resolve/vertrags-punkte";
import { ausfallTage, istAbgefallen, rollenSoll, ruhtGerade, WORT_ZAEHLT } from "@/lib/morale/wort-zaehlt";
import { wortZaehltAktivFuer } from "@/lib/resolve/wort-zaehlt";

/** Quelle der Einsaetze-Forderung aus dem Rollen-Versprechen beim Wechsel (VERHANDLUNG-SPIELER): sie kommt vor den anderen Forderungen. */
export { ROLLEN_VERSPRECHEN_QUELLE };

type DemandPlayerLike = Pick<
  Player,
  | "id"
  | "name"
  | "traitsPositive"
  | "traitsNegative"
  | "disciplineRatings"
  | "coreStats"
  | "attributeSheetStats"
  | "pps"
  | "ovr"
> & {
  trainingMode?: Player["trainingMode"];
  fatigue?: number;
  age?: number | null;
};

type DemandDisciplineLike = Pick<Discipline, "id" | "name" | "category"> & { playerCount?: number | null };

type DemandContext = {
  seasonId: string;
  teamId: string;
  matchdayId?: string | null;
  matchdayIndex?: number | null;
  matchdayDisciplines?: DemandDisciplineLike[];
  rosterPlayers: DemandPlayerLike[];
  rosterEntries?: RosterEntry[];
  playerSeasonAppearances?: Record<string, number>;
  facilityLevels?: Record<string, number>;
  /** Fuer die "Einsätze"-Forderung: Saisonfortschritt, damit der Saisonend-Zielwert nicht
   *  vom ersten Spieltag an gegen den bisherigen Stand geprueft wird (siehe buildAppearanceDemand). */
  matchdaysElapsed?: number;
  totalMatchdays?: number;
  /**
   * Voller GameState fuer Nachschlagewerke, die es nur dort gibt (z.B. der
   * Potenzial-Record fuer die Trainingsmodus-Forderung). Optional, damit
   * synthetische Test-Kontexte ohne GameState weiter funktionieren.
   */
  gameState?: GameState;
};

const CAPTAIN_POSITIVE_TRAITS = new Set(["eloquent", "motivated", "ambitious", "disciplined", "resourceful", "loyal"]);
const CAPTAIN_DEMAND_TRAITS = new Set(["eloquent", "ambitious", "egomaniac", "diva"]);
const DEMAND_TRAITS = new Set(["ambitious", "motivated", "diligent", "disciplined", "diva", "egomaniac", "mercenary", "obsessive"]);
const LOW_MAINTENANCE_TRAITS = new Set(["loyal", "humble", "flexible"]);
const FACILITY_TRAITS = new Set(["diligent", "disciplined", "motivated", "resourceful"]);
const MAX_CAPTAIN_DEMANDS_PER_TEAM = 1;
const CAPTAIN_DEMAND_ELITE_SCORE = 96;
const CAPTAIN_DEMAND_RARE_WINDOW_PERCENT = 8;
const MAX_DISCIPLINE_START_DEMANDS_PER_DISCIPLINE = 2;
const MAX_DISCIPLINE_START_DEMANDS_PER_TEAM = 4;
const DISCIPLINE_DEMAND_MIN_SCORE = 62;
const DISCIPLINE_DEMAND_RARE_WINDOW_PERCENT = 18;

function normalizeTrait(value: string | null | undefined) {
  return (value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function getTraits(player: Pick<Player, "traitsPositive" | "traitsNegative">) {
  return [...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map(normalizeTrait).filter(Boolean);
}

function hasAnyTrait(player: Pick<Player, "traitsPositive" | "traitsNegative">, traits: Set<string>) {
  return getTraits(player).some((trait) => traits.has(trait));
}


function round(value: number, digits = 1) {
  return Number(value.toFixed(digits));
}

function stableDemandHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getCaptainDemandScoreThreshold(playerCount: number | null | undefined) {
  const count = playerCount ?? 4;
  if (count <= 2) return 94;
  if (count <= 4) return 95;
  return 96;
}

function isCaptainDemandRareWindow(input: {
  context: DemandContext;
  playerId: string;
  disciplineId: string;
  score: number;
}) {
  if (input.score >= CAPTAIN_DEMAND_ELITE_SCORE) return true;
  const key = [
    input.context.seasonId,
    input.context.teamId,
    input.context.matchdayId ?? `md-${input.context.matchdayIndex ?? "unknown"}`,
    input.playerId,
    input.disciplineId,
    "captain-demand-v2",
  ].join(":");
  return stableDemandHash(key) % 100 < CAPTAIN_DEMAND_RARE_WINDOW_PERCENT;
}

function isDisciplineDemandRareWindow(input: {
  context: DemandContext;
  playerId: string;
  disciplineId: string;
}) {
  const key = [
    input.context.seasonId,
    input.context.teamId,
    input.context.matchdayId ?? `md-${input.context.matchdayIndex ?? "unknown"}`,
    input.playerId,
    input.disciplineId,
    "discipline-demand-v2",
  ].join(":");
  return stableDemandHash(key) % 100 < DISCIPLINE_DEMAND_RARE_WINDOW_PERCENT;
}

function getDisciplineDemandContextDisciplines(context: DemandContext, player: DemandPlayerLike) {
  return context.matchdayDisciplines?.length
    ? context.matchdayDisciplines
    : Object.keys(player.disciplineRatings).map((id) => ({ id, name: id, category: "power" as const }));
}

function scoreDisciplineDemandCandidate(input: {
  context: DemandContext;
  player: DemandPlayerLike;
  rosterRank: number;
  disciplineId: string;
  disciplineRank: number;
  disciplineScore: number;
  requiredPlayers: number;
}) {
  if (input.disciplineScore < DISCIPLINE_DEMAND_MIN_SCORE) return null;
  if (input.disciplineRank > input.requiredPlayers + 1) return null;
  if (hasAnyTrait(input.player, LOW_MAINTENANCE_TRAITS) && input.rosterRank > 4) return null;

  const hasDemandTrait = hasAnyTrait(input.player, DEMAND_TRAITS);
  const isBubble = input.disciplineRank === input.requiredPlayers + 1;
  const isContender = input.disciplineRank <= input.requiredPlayers;
  const isEliteContender =
    input.rosterRank <= 2 ||
    (input.disciplineRank === 1 && input.disciplineScore >= 72) ||
    (isContender && input.rosterRank <= 3 && hasDemandTrait);
  const isTraitBubble = isBubble && hasDemandTrait && input.rosterRank <= 6;
  const isRareVoice =
    isDisciplineDemandRareWindow({
      context: input.context,
      playerId: input.player.id,
      disciplineId: input.disciplineId,
    }) && (hasDemandTrait || input.rosterRank <= 5);

  if (!isEliteContender && !isTraitBubble && !isRareVoice) return null;

  return round(
    input.disciplineScore * 0.52 +
      Math.max(0, 7 - input.disciplineRank) * 7 +
      Math.max(0, 6 - input.rosterRank) * 4 +
      (hasDemandTrait ? 9 : 0) +
      (isBubble ? 4 : 0),
    2,
  );
}

function selectDisciplineDemandPlayerIds(context: DemandContext, rosterRankMap = buildRosterRankMap(context)) {
  const candidates: Array<{ playerId: string; disciplineId: string; score: number }> = [];

  for (const player of context.rosterPlayers) {
    const rosterRank = rosterRankMap.get(player.id) ?? 99;
    const disciplines = getDisciplineDemandContextDisciplines(context, player);
    const top = getTopDiscipline(player, disciplines);
    if (!top) continue;

    const rankMap = new Map(rankPlayersForDiscipline(context.rosterPlayers, top.discipline.id));
    const disciplineRank = rankMap.get(player.id) ?? 99;
    const requiredPlayers = top.discipline.playerCount ?? 2;
    const score = scoreDisciplineDemandCandidate({
      context,
      player,
      rosterRank,
      disciplineId: top.discipline.id,
      disciplineRank,
      disciplineScore: top.score,
      requiredPlayers,
    });
    if (score == null) continue;
    candidates.push({ playerId: player.id, disciplineId: top.discipline.id, score });
  }

  const byDiscipline = new Map<string, Array<{ playerId: string; disciplineId: string; score: number }>>();
  for (const candidate of candidates) {
    const entries = byDiscipline.get(candidate.disciplineId) ?? [];
    entries.push(candidate);
    byDiscipline.set(candidate.disciplineId, entries);
  }

  const picked: Array<{ playerId: string; disciplineId: string; score: number }> = [];
  for (const entries of byDiscipline.values()) {
    picked.push(
      ...entries.sort((left, right) => right.score - left.score || left.playerId.localeCompare(right.playerId, "de")).slice(0, MAX_DISCIPLINE_START_DEMANDS_PER_DISCIPLINE),
    );
  }

  return new Set(
    picked
      .sort((left, right) => right.score - left.score || left.playerId.localeCompare(right.playerId, "de"))
      .slice(0, MAX_DISCIPLINE_START_DEMANDS_PER_TEAM)
      .map((entry) => entry.playerId),
  );
}

function getTopDiscipline(player: DemandPlayerLike, disciplines: DemandDisciplineLike[]) {
  return [...disciplines]
    .map((discipline) => ({
      discipline,
      score: player.disciplineRatings[discipline.id] ?? 0,
    }))
    .sort((left, right) => right.score - left.score)[0] ?? null;
}

/** Rang im Kader nach Eignung (1 = bester). EINE Rechnung fuer Forderungen und die Einsatz-Zusage im Brief. */
export function rankPlayersForDiscipline(players: ReadonlyArray<Pick<DemandPlayerLike, "id" | "disciplineRatings">>, disciplineId: string) {
  return [...players]
    .sort((left, right) => (right.disciplineRatings[disciplineId] ?? 0) - (left.disciplineRatings[disciplineId] ?? 0))
    .map((player, index) => [player.id, index + 1] as const);
}

function getDisciplineRankSnapshot(players: DemandPlayerLike[], playerId: string, disciplineId: string) {
  const ranked = rankPlayersForDiscipline(players, disciplineId).map(([id, rank]) => ({
    id,
    rank,
    score: players.find((player) => player.id === id)?.disciplineRatings[disciplineId] ?? 0,
  }));
  const current = ranked.find((entry) => entry.id === playerId) ?? null;
  const nextBest = ranked.find((entry) => entry.id !== playerId) ?? null;
  return {
    rank: current?.rank ?? 99,
    score: current?.score ?? 0,
    gapToNextBest: round((current?.score ?? 0) - (nextBest?.score ?? 0), 1),
  };
}

function buildRosterRankMap(context: DemandContext) {
  return new Map(
    [...context.rosterPlayers]
      .sort((left, right) => ((right.ovr ?? right.pps ?? 0) - (left.ovr ?? left.pps ?? 0)) || right.name.localeCompare(left.name, "de"))
      .map((entry, index) => [entry.id, index + 1] as const),
  );
}

function getCaptainDemandCandidateScore(input: {
  context: DemandContext;
  player: DemandPlayerLike;
  rosterRank: number;
}) {
  const top = getTopDiscipline(input.player, input.context.matchdayDisciplines ?? []);
  if (!top) return null;

  const requiredScore = getCaptainDemandScoreThreshold(top.discipline.playerCount);
  if (top.score < requiredScore) return null;

  const traits = getTraits(input.player);
  const hasCaptainTrait = traits.some((trait) => CAPTAIN_DEMAND_TRAITS.has(trait));
  const hasLeaderTrait = traits.some((trait) => CAPTAIN_POSITIVE_TRAITS.has(trait));
  const disciplineRank = getDisciplineRankSnapshot(input.context.rosterPlayers, input.player.id, top.discipline.id);
  const isRosterStar = input.rosterRank <= 2 || (input.player.ovr ?? 0) >= 92 || (input.player.pps ?? 0) >= 22;
  const isDisciplineStar =
    disciplineRank.rank === 1 ||
    (disciplineRank.rank <= 2 && top.score >= CAPTAIN_DEMAND_ELITE_SCORE);
  const hasClearCaptainCase =
    disciplineRank.gapToNextBest >= 7 ||
    top.score >= CAPTAIN_DEMAND_ELITE_SCORE ||
    ((top.discipline.playerCount ?? 4) <= 2 && top.score >= 97);
  const isTinyDisciplineStarClaim =
    (top.discipline.playerCount ?? 4) <= 2 &&
    top.score >= 97 &&
    disciplineRank.rank === 1 &&
    disciplineRank.gapToNextBest >= 10;
  const hasDemandVoice = hasCaptainTrait || (hasLeaderTrait && top.score >= CAPTAIN_DEMAND_ELITE_SCORE);

  if (!isRosterStar || !isDisciplineStar || !hasClearCaptainCase || !hasDemandVoice) return null;
  if (hasAnyTrait(input.player, LOW_MAINTENANCE_TRAITS) && !hasCaptainTrait) return null;
  if (!isTinyDisciplineStarClaim && !isCaptainDemandRareWindow({ context: input.context, playerId: input.player.id, disciplineId: top.discipline.id, score: top.score })) {
    return null;
  }

  const traitScore = traits.reduce((sum, trait) => {
    if (trait === "eloquent") return sum + 9;
    if (trait === "ambitious") return sum + 7;
    if (trait === "egomaniac" || trait === "diva") return sum + 5;
    if (CAPTAIN_POSITIVE_TRAITS.has(trait)) return sum + 3;
    return sum;
  }, 0);

  return {
    top,
    disciplineRank: disciplineRank.rank,
    gapToNextBest: disciplineRank.gapToNextBest,
    requiredScore,
    score: round(top.score * 0.62 + Math.max(0, 6 - input.rosterRank) * 8 + traitScore + Math.max(0, disciplineRank.gapToNextBest), 2),
  };
}

function selectCaptainDemandPlayerIds(context: DemandContext, rosterRankMap = buildRosterRankMap(context)) {
  return new Set(
    context.rosterPlayers
      .map((player) => {
        const rosterRank = rosterRankMap.get(player.id) ?? 99;
        const candidate = getCaptainDemandCandidateScore({ context, player, rosterRank });
        return candidate ? { playerId: player.id, score: candidate.score, topScore: candidate.top.score, rosterRank } : null;
      })
      .filter((entry): entry is { playerId: string; score: number; topScore: number; rosterRank: number } => Boolean(entry))
      .sort((left, right) => right.score - left.score || right.topScore - left.topScore || left.rosterRank - right.rosterRank)
      .slice(0, MAX_CAPTAIN_DEMANDS_PER_TEAM)
      .map((entry) => entry.playerId),
  );
}

function buildDisciplineDemand(input: {
  context: DemandContext;
  player: DemandPlayerLike;
  rosterRank: number;
  disciplineDemandAllowedPlayerIds?: Set<string>;
}): PlayerDemandRecord | null {
  if (input.disciplineDemandAllowedPlayerIds && !input.disciplineDemandAllowedPlayerIds.has(input.player.id)) {
    return null;
  }
  const disciplines = getDisciplineDemandContextDisciplines(input.context, input.player);
  const top = getTopDiscipline(input.player, disciplines);
  if (!top) return null;
  const rankMap = new Map(rankPlayersForDiscipline(input.context.rosterPlayers, top.discipline.id));
  const disciplineRank = rankMap.get(input.player.id) ?? 99;
  const requiredPlayers = top.discipline.playerCount ?? 2;
  const candidateScore = scoreDisciplineDemandCandidate({
    context: input.context,
    player: input.player,
    rosterRank: input.rosterRank,
    disciplineId: top.discipline.id,
    disciplineRank,
    disciplineScore: top.score,
    requiredPlayers,
  });
  if (candidateScore == null) return null;

  return {
    demandId: `${input.context.seasonId}:${input.context.teamId}:${input.player.id}:discipline:${top.discipline.id}`,
    seasonId: input.context.seasonId,
    teamId: input.context.teamId,
    playerId: input.player.id,
    type: "discipline_start",
    label: `${top.discipline.name} starten`,
    detail: `${input.player.name} sieht sich in ${top.discipline.name} als Startoption (#${disciplineRank} im Team).`,
    targetDisciplineId: top.discipline.id,
    targetDisciplineName: top.discipline.name,
    targetCategory: top.discipline.category,
    targetValue: "Start",
    currentValue: `#${disciplineRank}`,
    status: disciplineRank <= requiredPlayers ? "fulfilled" : disciplineRank <= requiredPlayers + 2 ? "at_risk" : "open",
    moraleReward: input.rosterRank <= 3 ? 10 : 7,
    moralePenalty: input.rosterRank <= 3 ? -16 : -10,
    priority: input.rosterRank <= 3 || disciplineRank <= requiredPlayers + 1 ? "high" : "medium",
    source: "player_demands_v2_scarce_discipline_window",
  };
}

function buildCaptainDemand(input: {
  context: DemandContext;
  player: DemandPlayerLike;
  rosterRank: number;
  captainDemandAllowedPlayerIds?: Set<string>;
}): PlayerDemandRecord | null {
  if (input.captainDemandAllowedPlayerIds && !input.captainDemandAllowedPlayerIds.has(input.player.id)) return null;
  const candidate = getCaptainDemandCandidateScore(input);
  if (!candidate) return null;
  const top = candidate.top;
  return {
    demandId: `${input.context.seasonId}:${input.context.teamId}:${input.player.id}:captain`,
    seasonId: input.context.seasonId,
    teamId: input.context.teamId,
    playerId: input.player.id,
    type: "captaincy",
    label: "Captain-Rolle",
    detail: `${input.player.name} will nur für dieses Star-Fenster Kapitän sein: ${top.discipline.name} ${round(top.score, 0)} Punkte, #${candidate.disciplineRank} im Team, Abstand ${round(candidate.gapToNextBest, 1)}.`,
    targetDisciplineId: top.discipline.id,
    targetDisciplineName: top.discipline.name,
    targetCategory: top.discipline.category,
    targetValue: "Captain",
    currentValue: "offen",
    status: "open",
    moraleReward: input.rosterRank <= 2 ? 8 : 6,
    moralePenalty: input.rosterRank <= 2 ? -12 : -8,
    priority: top.score >= CAPTAIN_DEMAND_ELITE_SCORE || ((top.discipline.playerCount ?? 4) <= 2 && top.score >= 92) ? "high" : "medium",
    source: "player_demands_v2_rare_star_window",
  };
}

function buildAppearanceDemand(input: {
  context: DemandContext;
  player: DemandPlayerLike;
  rosterRank: number;
}): PlayerDemandRecord | null {
  // VERHANDLUNG-SPIELER (S5): wurde ihm beim Wechsel eine Kaderrolle versprochen, gilt DIESE Erwartung (Anteil der Spieltage), nicht der Kaderrang.
  const versprechen =
    input.context.gameState && rollenZusageWirkt(input.context.gameState)
      ? (input.context.rosterEntries ?? input.context.gameState.rosters).find((eintrag) => eintrag.playerId === input.player.id && eintrag.teamId === input.context.teamId)?.rollenVersprechen ?? null
      : null;
  // VERSPRECHEN (M8): mitten in der Saison zugesagt, abgerechnet allein ueber die Zusage im Ereignisbuch. Eine Saison-Forderung wuerde die
  // Spieltage davor mitzaehlen und den Bruch doppelt buchen. Ab der naechsten Saison gilt die Rolle normal.
  if (versprechen?.ausAnsprache && versprechen.seasonId === input.context.seasonId) return null;
  const rolle = versprechen ? rollenInfo(versprechen.rolle) : null;
  // WORT_ZAEHLT (28.12.): gesperrt oder verletzt ruht das Wort, und verpasste Spieltage zaehlen nicht mit.
  const gs = input.context.gameState ?? null;
  const elapsed = input.context.matchdaysElapsed ?? null;
  if (gs && !(elapsed != null && elapsed >= (input.context.totalMatchdays ?? Infinity)) && ruhtGerade(gs, input.context.teamId, input.player.id)) return null;
  const ausfall = gs && versprechen ? ausfallTage(gs, versprechen) : 0;
  if (!versprechen) {
    if (input.rosterRank > 6 && !hasAnyTrait(input.player, DEMAND_TRAITS)) return null;
    if (input.rosterRank > 3 && !hasAnyTrait(input.player, DEMAND_TRAITS)) return null;
  }
  const current = input.context.playerSeasonAppearances?.[input.player.id] ?? 0;
  const target = versprechen
    ? gs
      ? rollenSoll(gs, versprechen, input.context.totalMatchdays ?? 10)
      : sollEinsaetze(versprechen.quote, input.context.totalMatchdays ?? 10)
    : input.rosterRank <= 3 ? 8 : input.rosterRank <= 6 ? 5 : 3;
  if (current >= target || (!versprechen && hasAnyTrait(input.player, LOW_MAINTENANCE_TRAITS) && current >= 1)) return null;

  // `target` ist der SAISONEND-Wert. Ohne Saisonfortschritt (Lab-Aufrufer ohne vollen
  // GameState, siehe buildLineupPlayerDemandMap) faellt das auf die alte, einfache
  // Anzeige zurueck -- dort gibt es ohnehin keine Moral-Auswertung ueber diesen Wert.
  const totalMatchdays = input.context.totalMatchdays ?? null;
  const matchdaysElapsed = input.context.matchdaysElapsed ?? null;
  const hasProgress = totalMatchdays != null && totalMatchdays > 0 && matchdaysElapsed != null;
  const expectedByNow = hasProgress ? (target * Math.max(0, matchdaysElapsed! - ausfall)) / Math.max(1, totalMatchdays! - ausfall) : null;
  const remainingMatchdays = hasProgress ? Math.max(0, totalMatchdays! - matchdaysElapsed!) : null;
  // Hoechstens ein Einsatz je Spieltag.
  const targetUnreachable = hasProgress ? current + remainingMatchdays! < target : false;
  const seasonOver = hasProgress ? matchdaysElapsed! >= totalMatchdays! : false;

  const kulanz = gs && versprechen && wortZaehltAktivFuer(gs) ? WORT_ZAEHLT.kulanzEinsaetze : 0;

  // Status folgt derselben Saisonfortschritts-Logik wie `evaluateDemandDelta` (player-morale-
  // service.ts): "at_risk"/"failed" erst, wenn der Spieler wirklich hinter dem anteiligen Soll
  // liegt -- nicht schon deshalb, weil der SAISONEND-Wert noch nicht erreicht ist.
  const status: PlayerDemandRecord["status"] =
    seasonOver || targetUnreachable
      ? "failed"
      : !hasProgress
        ? current >= target - 1
          ? "at_risk"
          : "open"
        : current > expectedByNow! - kulanz || current >= expectedByNow!
          ? "open"
          : "at_risk";

  // Vor dem ersten Spieltag gibt es noch kein anteiliges Soll ("bis Spieltag 0: 0" sah wie ein Fehler aus).
  const progressLabel = hasProgress && matchdaysElapsed! > 0 ? ` · Soll bis Spieltag ${matchdaysElapsed}: ${Math.round(expectedByNow!)}` : "";
  // Schwaecher geworden und noch ohne Antwort: er sieht es selbst, der Aerger bleibt klein.
  const vollePlayer = gs && versprechen && !versprechen.stern && wortZaehltAktivFuer(gs) ? gs.players.find((p) => p.id === input.player.id) ?? null : null;
  const eingesehen = Boolean(vollePlayer && istAbgefallen(gs!, input.context.teamId, vollePlayer, versprechen!));
  const strafe = rolle ? rolle.moralStrafe : input.rosterRank <= 3 ? -14 : -8;

  return {
    demandId: `${input.context.seasonId}:${input.context.teamId}:${input.player.id}:appearances`,
    seasonId: input.context.seasonId,
    teamId: input.context.teamId,
    playerId: input.player.id,
    type: "appearances",
    // Headline zeigt die SAISON-Einsätze (0 zu Saisonstart / MD1), das Ziel bleibt als
    // Fortschritt sichtbar — nicht die All-Time-`appearances`. `target` ist der SAISONEND-Wert,
    // deshalb der Zusatz "(Saisonziel)" plus das anteilige Soll bis heute -- sonst liest sich
    // "1/8 Einsätze" wie ein Versagen, obwohl der Spieler bei Spieltag 1 von 10 planmäßig liegt.
    label: rolle ? `${current}/${target} Einsätze (${rolle.name}, ${versprechen?.vertrag ? "Vertrag" : "versprochen"})${progressLabel}` : `${current}/${target} Einsätze (Saisonziel)${progressLabel}`,
    ...(ausfall ? { ausfallTage: ausfall } : {}),
    ...(kulanz ? { kulanz } : {}),
    detail: rolle && versprechen?.vertrag
      ? `${input.player.name} ist laut Vertrag ${rolle.name} und erwartet in dieser Saison etwa ${target} Einsätze (${current} bisher).`
      : rolle
      ? `${input.player.name} wurde als ${rolle.name} geholt und erwartet in dieser Saison etwa ${target} Einsätze (${current} bisher).`
      : `${input.player.name} will diese Saison sichtbar eingebunden werden (${current}/${target} Einsätze, Saisonziel).`,
    targetValue: target,
    currentValue: current,
    status,
    moraleReward: rolle ? rolle.moralLohn : 6,
    moralePenalty: eingesehen ? Math.max(strafe, WORT_ZAEHLT.strafeOhneAntwort) : strafe,
    priority: rolle ? (rolle.quote >= 0.7 ? "high" : "medium") : input.rosterRank <= 3 ? "high" : "medium",
    source: rolle ? ROLLEN_VERSPRECHEN_QUELLE : "player_demands_v1_role_usage",
  };
}

function buildTrainingModePlayerDemand(input: {
  context: DemandContext;
  player: DemandPlayerLike;
  rosterRank: number;
}): PlayerDemandRecord | null {
  return buildTrainingModeDemandRecord({
    context: {
      seasonId: input.context.seasonId,
      teamId: input.context.teamId,
      matchdayIndex: input.context.matchdayIndex ?? null,
      moralZuschlagErfuellt: input.context.gameState ? wunschMoralZuschlagFuer(input.context.gameState) : 0,
    },
    player: {
      id: input.player.id,
      name: input.player.name,
      traitsPositive: input.player.traitsPositive,
      traitsNegative: input.player.traitsNegative,
      trainingMode: input.player.trainingMode ?? "mittel",
      fatigue: input.player.fatigue ?? 0,
      // Eine Quelle: Potenzial aus dem Record statt aus dem Import-Altfeld
      // player.potential (wich am Live-Spielstand ligaweit ab, Median +16,1).
      potentialScore: resolvePlayerPotentialScoreFromGameState({
        gameState: input.context.gameState ?? null,
        playerId: input.player.id,
      }),
      age: input.player.age,
    },
    rosterRank: input.rosterRank,
  });
}

function buildFacilityDemand(input: {
  context: DemandContext;
  player: DemandPlayerLike;
}): PlayerDemandRecord | null {
  if (!hasAnyTrait(input.player, FACILITY_TRAITS)) return null;
  const trainingLevel = input.context.facilityLevels?.training_center ?? 0;
  if (trainingLevel >= 1) return null;
  return {
    demandId: `${input.context.seasonId}:${input.context.teamId}:${input.player.id}:facility:training_center`,
    seasonId: input.context.seasonId,
    teamId: input.context.teamId,
    playerId: input.player.id,
    type: "facility",
    label: "Training verbessern",
    detail: `${input.player.name} will bessere Trainingsbedingungen sehen.`,
    targetValue: "Trainingszentrum Level 1",
    currentValue: `Level ${trainingLevel}`,
    status: "open",
    moraleReward: 5,
    moralePenalty: -6,
    priority: "low",
    source: "player_demands_v1_diligent_facility",
  };
}

function buildDemandContext(gameState: GameState, teamId: string): DemandContext {
  const rosterEntries = gameState.rosters.filter((entry) => entry.teamId === teamId);
  const rosterIds = new Set(rosterEntries.map((entry) => entry.playerId));
  const rosterPlayers = gameState.players.filter((player) => rosterIds.has(player.id));
  const currentSchedule = gameState.seasonState.disciplineSchedule?.find((entry) => entry.matchdayId === gameState.matchdayState.matchdayId) ?? null;
  // Kadergroesse kommt aus dem SPIELPLAN-Slot, nicht aus dem Katalog: `gameState.disciplines[].
  // playerCount` ist nur der Startzustand, der Spielplan wuerfelt die Zahl pro Saison neu (siehe
  // lib/season/season-discipline-schedule.ts) und weicht am Live-Spielstand bei 15 von 20
  // Disziplinen davon ab. Die Forderungs-Schwellen unten (`requiredPlayers`, Captain-Schwelle)
  // haengen an genau dieser Zahl — mit dem Katalogwert waeren sie an ausgelosten Spieltagen
  // regelmaessig falsch kalibriert. Name/Kategorie kommen bevorzugt ebenfalls vom Slot, damit
  // die Funktion auch dann etwas liefert, wenn der Katalog die Disziplin (noch) nicht kennt.
  const matchdayDisciplines: DemandDisciplineLike[] = [currentSchedule?.discipline1, currentSchedule?.discipline2]
    .filter((slot): slot is NonNullable<typeof slot> => Boolean(slot?.disciplineId))
    .map((slot) => {
      const catalogDiscipline = gameState.disciplines.find((discipline) => discipline.id === slot.disciplineId);
      return {
        id: slot.disciplineId,
        name: slot.displayName ?? catalogDiscipline?.name ?? slot.disciplineId,
        category: slot.category ?? catalogDiscipline?.category ?? "power",
        playerCount: slot.playerCount ?? catalogDiscipline?.playerCount ?? null,
      };
    });
  const facilities = getTeamFacilityState(gameState, teamId).facilities;
  const totalMatchdays = resolveSeasonTotalMatchdays(gameState);
  const matchdaysElapsed = Math.min(
    totalMatchdays,
    (gameState.seasonState.matchdayResults ?? []).filter((entry) => entry.seasonId === gameState.season.id).length,
  );
  return {
    seasonId: gameState.season.id,
    teamId,
    matchdayId: gameState.matchdayState.matchdayId,
    matchdayIndex: currentSchedule?.matchdayIndex ?? null,
    matchdayDisciplines,
    rosterPlayers,
    rosterEntries,
    playerSeasonAppearances: Object.fromEntries(
      rosterPlayers.map((player) => [player.id, buildPlayerSeasonPerformance(gameState, player.id)?.appearances ?? 0] as const),
    ),
    matchdaysElapsed,
    totalMatchdays,
    facilityLevels: Object.fromEntries(Object.entries(facilities).map(([facilityId, state]) => [facilityId, state.level ?? 0] as const)),
    gameState,
  };
}

export function buildPlayerDemandsForContext(
  context: DemandContext,
  player: DemandPlayerLike,
  options?: {
    rosterRankMap?: Map<string, number>;
    captainDemandAllowedPlayerIds?: Set<string>;
    disciplineDemandAllowedPlayerIds?: Set<string>;
  },
): PlayerDemandRecord[] {
  const rosterRankMap = options?.rosterRankMap ?? buildRosterRankMap(context);
  const captainDemandAllowedPlayerIds = options?.captainDemandAllowedPlayerIds ?? selectCaptainDemandPlayerIds(context, rosterRankMap);
  const disciplineDemandAllowedPlayerIds =
    options?.disciplineDemandAllowedPlayerIds ?? selectDisciplineDemandPlayerIds(context, rosterRankMap);
  const rosterRank = rosterRankMap.get(player.id) ?? 99;
  const demandCandidates = [
    buildDisciplineDemand({ context, player, rosterRank, disciplineDemandAllowedPlayerIds }),
    buildCaptainDemand({ context, player, rosterRank, captainDemandAllowedPlayerIds }),
    buildAppearanceDemand({ context, player, rosterRank }),
    buildTrainingModePlayerDemand({ context, player, rosterRank }),
    buildFacilityDemand({ context, player }),
  ].filter((entry): entry is PlayerDemandRecord => Boolean(entry));

  const priorityScore = { high: 3, medium: 2, low: 1 } as const;
  const sortDemands = (left: PlayerDemandRecord, right: PlayerDemandRecord) =>
    Number(right.source === ROLLEN_VERSPRECHEN_QUELLE) - Number(left.source === ROLLEN_VERSPRECHEN_QUELLE) ||
    priorityScore[right.priority] - priorityScore[left.priority] ||
    left.label.localeCompare(right.label, "de");
  const captainDemand = demandCandidates.find((demand) => demand.type === "captaincy") ?? null;
  const otherDemands = demandCandidates.filter((demand) => demand.type !== "captaincy").sort(sortDemands);

  if (captainDemand) {
    return [captainDemand, ...otherDemands.slice(0, 1)];
  }

  return otherDemands.slice(0, 1);
}

export function buildPlayerDemands(gameState: GameState, playerId: string, teamId: string): PlayerDemandRecord[] {
  // Kontext und Auswahl gelten fuer das ganze Team; im Rechen-Merker einmal je Team statt je Spieler.
  const context = gemerktJe("forderungen-kontext", gameState, teamId, () => buildDemandContext(gameState, teamId));
  const player = context.rosterPlayers.find((entry) => entry.id === playerId) ?? null;
  if (!player) return [];
  // Spielerforderungen werden IMMER deterministisch aus dem aktuellen Kontext abgeleitet. Es gibt
  // keinen persistierten Override-Store: `gameState.playerDemands` wurde nie geschrieben (nur hier
  // gelesen) und die Erfüllung wirkt über den Unterbau (Trainingsmodus/Team-Captain), der die
  // abgeleitete Forderung beim nächsten Rebuild automatisch auf "fulfilled" setzt. Der frühere
  // Stored-Override-Read war toter Code und ist entfernt (kein Verhaltensänderung).
  const auswahl = gemerktJe("forderungen-auswahl", gameState, teamId, () => {
    const rosterRankMap = buildRosterRankMap(context);
    return {
      rosterRankMap,
      captainDemandAllowedPlayerIds: selectCaptainDemandPlayerIds(context, rosterRankMap),
      disciplineDemandAllowedPlayerIds: selectDisciplineDemandPlayerIds(context, rosterRankMap),
    };
  });
  return buildPlayerDemandsForContext(context, player, auswahl);
}

export function buildTeamPlayerDemandMap(gameState: GameState, teamId: string) {
  const context = buildDemandContext(gameState, teamId);
  const rosterRankMap = buildRosterRankMap(context);
  const captainDemandAllowedPlayerIds = selectCaptainDemandPlayerIds(context, rosterRankMap);
  const disciplineDemandAllowedPlayerIds = selectDisciplineDemandPlayerIds(context, rosterRankMap);
  return new Map(
    context.rosterPlayers.map(
      (player) => [
        player.id,
        buildPlayerDemandsForContext(context, player, {
          rosterRankMap,
          captainDemandAllowedPlayerIds,
          disciplineDemandAllowedPlayerIds,
        }),
      ] as const,
    ),
  );
}

export function buildLineupPlayerDemandMap(input: {
  seasonId: string;
  teamId: string;
  rosterPlayers: Array<DemandPlayerLike & { ovr?: number | null; pps?: number | null }>;
  matchdayDisciplines: DemandDisciplineLike[];
  playerSeasonAppearances?: Record<string, number>;
}) {
  const context: DemandContext = {
    seasonId: input.seasonId,
    teamId: input.teamId,
    matchdayId: null,
    matchdayIndex: null,
    rosterPlayers: input.rosterPlayers,
    matchdayDisciplines: input.matchdayDisciplines,
    playerSeasonAppearances: input.playerSeasonAppearances,
  };
  const rosterRankMap = buildRosterRankMap(context);
  const captainDemandAllowedPlayerIds = selectCaptainDemandPlayerIds(context, rosterRankMap);
  const disciplineDemandAllowedPlayerIds = selectDisciplineDemandPlayerIds(context, rosterRankMap);
  return new Map(
    input.rosterPlayers.map(
      (player) => [
        player.id,
        buildPlayerDemandsForContext(context, player, {
          rosterRankMap,
          captainDemandAllowedPlayerIds,
          disciplineDemandAllowedPlayerIds,
        }),
      ] as const,
    ),
  );
}

export function selectTeamCaptain(gameState: GameState, teamId: string): TeamCaptainRecord | null {
  const stored = (gameState.teamCaptains ?? []).find((entry) => entry.seasonId === gameState.season.id && entry.teamId === teamId);
  if (stored) return stored;
  // KAPITAENS-PROFIL (07.12.): mit Regel "profil" traegt der Vorschlag (`kapitaensVorschlag`, dieselbe Funktion wie die KI) die Binde, bis die
  // Spieltagsbuchung ihn ernennt; mit "alt" der rechnerisch Beste nach der alten Fuehrungsformel. Beide Datensaetze baut EINE Funktion.
  if (kapitaensProfilAktiv(gameState)) {
    const binde = kapitaensBindeFuer(gameState, teamId);
    return binde ? baueKapitaensDatensatz(gameState, teamId, binde.kapitaen, "team_captain_vorschlag") : null;
  }
  const rosterIds = new Set(gameState.rosters.filter((entry) => entry.teamId === teamId).map((entry) => entry.playerId));
  const players = gameState.players.filter((player) => rosterIds.has(player.id));
  if (players.length === 0) return null;
  const records = players
    .map((player) => baueKapitaensDatensatz(gameState, teamId, player, "team_captain_selector_v1"))
    .sort((left, right) => right.leadershipScore - left.leadershipScore || left.playerName.localeCompare(right.playerName, "de"));
  return records[0] ?? null;
}
