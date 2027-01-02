// Zyklus mit marketing-team (das den Moral-Dienst fuer `moralOhneWerbung` liest) ist gewollt: beide nutzen die Funktionen erst zur Laufzeit.
import { istSoeldner, lehntAb, SOELDNER_AUFSCHLAG, SOMMER } from "@/lib/morale/moral-absage-kern";
import { moralAbsageFuer } from "@/lib/resolve/moral-absage";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { leidenMoralZeilen } from "@/lib/leiden/leiden-wirkung";
import { spielerLeidenAktivFuer } from "@/lib/resolve/spieler-leiden";
import { freigabeMoralPunkte } from "@/lib/contracts/vertrag-freigeben";
import { pronomen } from "@/lib/text/pronomen";
import { medaillenAktiv } from "@/lib/medaillen/medaillen-regel";
import { medaillenMoralZuschlag } from "@/lib/medaillen/medaillen-modell";
import { awardsMoralZuschlag } from "@/lib/awards/awards-wirkung";
import { marketingMoralZuschlag } from "@/lib/marketing/marketing-team";
import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import type {
  GameState,
  Player,
  PlayerMoraleContractIntent,
  PlayerMoraleReason,
  PlayerMoraleState,
  PlayerMoraleVisibleMood,
  PlayerDemandRecord,
  RosterEntry,
  Team,
  TeamCaptainRecord,
  TeamIdentity,
} from "@/lib/data/olyDataTypes";
import { buildPlayerSeasonPerformance } from "@/lib/foundation/player-season-performance";
import { leistungsStufeFuer } from "@/lib/morale/leistung-vergleich";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { calculateTransfermarktFit } from "@/lib/market/transfermarkt-fit";
import {
  MORAL_FORDERUNGEN_OBERGRENZE,
  MORAL_FORDERUNGEN_UNTERGRENZE,
  MORAL_SKALA_FAKTOR,
  MORAL_UEBERTRAG_GLEICHE_SAISON,
} from "@/lib/morale/morale-konstanten";
import { buildPlayerDemands, selectTeamCaptain } from "@/lib/morale/player-demands-service";
import {
  anzahlGebuchterSpieltage,
  kapitaensAufrichten,
  kapitaensBindeFuer,
  kapitaensKabinenfrieden,
  kapitaensRueckhaltJeEreignis,
} from "@/lib/morale/kapitaens-binde";
import { abgesetztText, bindeGrund } from "@/lib/morale/kapitaens-sprache";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import { listenStimmungZeilen } from "@/lib/morale/listen-stimmung";
import { neidZeilen } from "@/lib/morale/neid";
import { auslandsMoralZeilen } from "@/lib/schatten/auslands-moral";
import { ereignisMoralPunkte, wortbruchMoralPunkte } from "@/lib/ereignisse/buch";
import { abschiedsZeile, freundschaftStandZeilen } from "@/lib/morale/freundschaft-moral";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { frustMoralPunkte } from "@/lib/morale/frust";
import { WECHSEL_AM_TISCH_TEIL, wechselAufschlag, wechselwunschAktiv, wunschBehoben } from "@/lib/morale/moral-verhalten";
import { derbyMoralPunkte } from "@/lib/rivalries/derby";
import { evaluateTrainingModeDemandDelta } from "@/lib/training/training-mode-demand-service";
import { teamStimmungAusWuenschen } from "@/lib/morale/team-stimmung-wuensche";
import { trainingsVorliebenAktivFuer } from "@/lib/resolve/trainings-vorlieben";
import { aktuellesTrainingsZielId, vorliebeArt, vorliebeMoral } from "@/lib/training/trainings-vorlieben";
import { LEAGUE_SIZE, TEAM_COUNT_TOTAL, getLeagueOf, getLeagueTeamIds, isLeagueSplitActive } from "@/lib/season/league-split";
import { resolveSeasonTotalMatchdays } from "@/lib/training/matchday-training-accumulator";

export type PlayerMoraleAssessment = PlayerMoraleState & {
  smiley: string;
  moodLabel: string;
  moraleSalaryModifier: number;
  /** `considering_exit` allein wegen des Wechselwunschs (Teil `wechsel-am-tisch`): kostet Aufschlag, sperrt nicht. */
  nurWechselwunsch?: boolean;
  /** Soeldner, der sonst abgelehnt haette (Stempel `moralAbsage`): bleibt nur zum vollen, erhoehten Preis. */
  soeldnerPreis?: boolean;
  moraleContractLengthLimit: number | null;
  moraleRenewalRisk: number;
  suggestedActions: string[];
  warnings: string[];
  source: "stored" | "computed_preview";
};

/**
 * Vorberechnete O(1)-Lookups fuer `assessPlayerMorale`. Ohne Index fallen die
 * Aufrufe auf lineare `.find`-Scans zurueck (unveraendertes Verhalten) — mit
 * Index (z. B. bei ligaweiter Neuberechnung ueber ~320 Kader-Eintraege) wird
 * aus O(N)-Scans pro Spieler ein Map-Lookup. Die Maps halten jeweils das
 * ERSTE Vorkommen bzw. die Einfuege-Reihenfolge, damit sie exakt dieselbe
 * Auswahl wie `Array.find` liefern.
 */
export type MoraleLookupIndex = {
  playersById: Map<string, Player>;
  rostersByPlayerId: Map<string, RosterEntry[]>;
  teamsById: Map<string, Team>;
  teamIdentitiesByTeamId: Map<string, TeamIdentity>;
  storedMoraleByPlayerId: Map<string, PlayerMoraleState[]>;
};

export function buildMoraleLookupIndex(gameState: GameState): MoraleLookupIndex {
  const playersById = new Map<string, Player>();
  for (const player of gameState.players) {
    if (!playersById.has(player.id)) playersById.set(player.id, player);
  }
  const rostersByPlayerId = new Map<string, RosterEntry[]>();
  for (const roster of gameState.rosters) {
    const list = rostersByPlayerId.get(roster.playerId);
    if (list) list.push(roster);
    else rostersByPlayerId.set(roster.playerId, [roster]);
  }
  const teamsById = new Map<string, Team>();
  for (const team of gameState.teams) {
    if (!teamsById.has(team.teamId)) teamsById.set(team.teamId, team);
  }
  const teamIdentitiesByTeamId = new Map<string, TeamIdentity>();
  for (const identity of gameState.teamIdentities ?? []) {
    if (!teamIdentitiesByTeamId.has(identity.teamId)) teamIdentitiesByTeamId.set(identity.teamId, identity);
  }
  const storedMoraleByPlayerId = new Map<string, PlayerMoraleState[]>();
  for (const entry of gameState.playerMoraleState ?? []) {
    const list = storedMoraleByPlayerId.get(entry.playerId);
    if (list) list.push(entry);
    else storedMoraleByPlayerId.set(entry.playerId, [entry]);
  }
  return { playersById, rostersByPlayerId, teamsById, teamIdentitiesByTeamId, storedMoraleByPlayerId };
}

export type PlayerMoraleInput = {
  gameState: GameState;
  playerId: string;
  teamId?: string | null;
  renewalSalaryPreview?: number | null;
  /** Optionaler O(1)-Lookup-Index; ohne ihn wird linear gescannt (Verhalten identisch). */
  index?: MoraleLookupIndex;
};

const POSITIVE_TRAINING_TRAITS = new Set(["diligent", "disciplined", "motivated", "ambitious", "flexible", "healthy", "resourceful"]);
const NEGATIVE_VOLATILE_TRAITS = new Set(["lazy", "diva", "fainthearted", "paranoid", "obsessive", "egomaniac", "gambler", "mercenary", "renegade"]);
const CORE_AXES = ["pow", "spe", "men", "soc"] as const;

type CoreAxis = (typeof CORE_AXES)[number];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function roundValue(value: number, digits = 0) {
  return Number(value.toFixed(digits));
}

function normalizeToken(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function getTraits(player: Player) {
  return [...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map(normalizeToken).filter(Boolean);
}

function hasTrait(player: Player, trait: string) {
  const normalized = normalizeToken(trait);
  return getTraits(player).includes(normalized);
}

function addReason(reasons: PlayerMoraleReason[], reasonId: string, label: string, valueDelta: number, source: string) {
  if (valueDelta === 0) return;
  reasons.push({
    reasonId,
    label,
    valueDelta: roundValue(valueDelta, 1),
    source,
  });
}

function getVisibleMood(morale: number): PlayerMoraleVisibleMood {
  if (morale >= 80) return "excellent";
  if (morale >= 60) return "happy";
  if (morale >= 40) return "neutral";
  if (morale >= 20) return "unhappy";
  return "angry";
}

function getSmiley(mood: PlayerMoraleVisibleMood) {
  switch (mood) {
    case "excellent":
      return "😄";
    case "happy":
      return "🙂";
    case "neutral":
      return "😐";
    case "unhappy":
      return "🙁";
    case "angry":
      return "😡";
    default:
      return "😐";
  }
}

function getMoodLabel(mood: PlayerMoraleVisibleMood) {
  switch (mood) {
    case "excellent":
      return "sehr zufrieden";
    case "happy":
      return "zufrieden";
    case "neutral":
      return "neutral";
    case "unhappy":
      return "unzufrieden";
    case "angry":
      return "verärgert";
    default:
      return "neutral";
  }
}

export function getContractIntent(morale: number, player: Player): PlayerMoraleContractIntent {
  if (morale < 22 && !hasTrait(player, "loyal")) return "refuses_extension";
  if (morale < 34) return "considering_exit";
  if (morale < 48) return hasTrait(player, "mercenary") ? "demands_raise" : "short_term_only";
  if (morale < 60 && hasTrait(player, "mercenary")) return "demands_raise";
  return "willing_to_extend";
}

function getRoleExpectedAppearances(promisedRole: string | null | undefined) {
  const role = (promisedRole ?? "").toLowerCase();
  if (role.includes("starter") || role.includes("star") || role.includes("core")) return 7;
  if (role.includes("rotation")) return 4;
  if (role.includes("bench") || role.includes("depth")) return 3;
  if (role.includes("prospect")) return 2;
  return 4;
}

function getMoraleSalaryModifier(input: {
  morale: number;
  player: Player;
  currentSalary: number | null;
  renewalSalaryPreview: number | null;
}) {
  let modifier = 1;
  if (input.morale >= 84) modifier -= 0.08;
  else if (input.morale >= 68) modifier -= 0.04;
  else if (input.morale >= 60) modifier -= 0.02;
  else if (input.morale < 25) modifier += 0.28;
  else if (input.morale < 40) modifier += 0.16;
  else if (input.morale < 48) modifier += 0.07;

  const currentSalary = input.currentSalary ?? 0;
  const expected = input.renewalSalaryPreview ?? 0;
  const underpaid = currentSalary > 0 && expected > currentSalary * 1.25;
  if (underpaid) {
    modifier += hasTrait(input.player, "mercenary") ? 0.12 : 0.06;
  }
  if (hasTrait(input.player, "loyal") && input.morale >= 45) {
    modifier -= 0.03;
  }
  if (hasTrait(input.player, "mercenary") && input.morale < 60) {
    modifier += 0.06;
  }

  return roundValue(clamp(modifier, 0.78, 1.28), 3);
}

function getContractLengthLimit(morale: number, player: Player) {
  if (morale < 25 && !hasTrait(player, "loyal")) return 1;
  if (morale < 42) return 2;
  return null;
}

function getSuggestedActions(input: { morale: number; intent: PlayerMoraleContractIntent; player: Player }) {
  const actions: string[] = [];
  if (input.intent === "refuses_extension" || input.intent === "considering_exit") {
    actions.push("Verkauf prüfen");
    actions.push("1-Jahres-Bridge-Deal anbieten");
  }
  if (input.morale < 55 || input.intent === "demands_raise") {
    actions.push("Gehaltserhöhung anbieten");
    actions.push("Rolle/Einsatzzeit versprechen");
  }
  if (hasTrait(input.player, "lazy") && input.morale < 60) {
    actions.push("Training reduzieren");
  }
  if (hasTrait(input.player, "mercenary") && input.morale < 70) {
    actions.push("Einmalbonus prüfen");
  }
  if (actions.length === 0) {
    actions.push("Aktuelle Rolle stabil halten");
  }
  return Array.from(new Set(actions));
}

function getTeamRank(gameState: GameState, teamId: string) {
  const standing = gameState.seasonState.standings?.[teamId] ?? null;
  return standing?.rank ?? null;
}

function getLatestSnapshotContext(gameState: GameState, teamId: string, playerId: string) {
  const snapshots = [...((gameState.seasonState as { seasonSnapshots?: Array<Record<string, unknown>> }).seasonSnapshots ?? [])];
  for (const snapshot of snapshots.reverse()) {
    const finalStandings = (snapshot.finalStandings ?? []) as Array<{ teamId?: string; rank?: number | null }>;
    const playerRows = [
      ...(((snapshot.playerPerformances ?? []) as Array<Record<string, unknown>>) ?? []),
      ...(((snapshot.playerPerformanceSnapshots ?? []) as Array<Record<string, unknown>>) ?? []),
    ];
    const teamRow = finalStandings.find((entry) => entry.teamId === teamId) ?? null;
    const playerRow = playerRows.find((entry) => entry.playerId === playerId) ?? null;
    if (teamRow || playerRow) {
      return {
        seasonId: String(snapshot.seasonId ?? ""),
        teamRank: typeof teamRow?.rank === "number" ? teamRow.rank : null,
        ppsRank: typeof playerRow?.ppsRank === "number" ? playerRow.ppsRank : null,
        ovrRank: typeof playerRow?.ovrRank === "number" ? playerRow.ovrRank : null,
        mvsRank: typeof playerRow?.mvsRank === "number" ? playerRow.mvsRank : null,
      };
    }
  }
  return null;
}

function hasCurrentSeasonResults(gameState: GameState) {
  const seasonId = gameState.season.id;
  const hasMatchdayResult = (gameState.seasonState.matchdayResults ?? []).some((entry) => entry.seasonId === seasonId);
  const resultIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((entry) => entry.seasonId === seasonId)
      .map((entry) => entry.id),
  );
  const hasPlayerResult = (gameState.seasonState.playerDisciplinePerformances ?? []).some((entry) =>
    resultIds.has(entry.matchdayResultId),
  );
  return hasMatchdayResult || hasPlayerResult;
}

export type PromisedRoleAttendanceOutcome = {
  outcome: "exceeded" | "fulfilled" | "broken";
  delta: number;
};

/**
 * Hat die Einsatzzeit die versprochene Rolle eingehalten? `contract-renewal-service.ts` und
 * `season-simulation-runner.ts` lasen dafuer frueher die Moral-Reasons "good_playtime"/
 * "low_playtime" mit -- die sind mit der Behebung der Doppelzaehlung entfallen (derselbe
 * `appearances`-Wert loeste sonst zusaetzlich zur "Einsätze"-Forderung noch einen zweiten,
 * direkten Moral-Ausschlag aus, siehe `computePlayerMorale`). Diese Funktion fuehrt exakt
 * dieselbe Rechnung eigenstaendig weiter -- fuer die Vertrags-/Beziehungs-Story, aber OHNE
 * Rueckwirkung auf `assessPlayerMorale`.
 */
export function evaluatePromisedRoleAttendanceOutcome(
  gameState: GameState,
  playerId: string,
  promisedRole: string | null | undefined,
): PromisedRoleAttendanceOutcome | null {
  const seasonPerformance = buildPlayerSeasonPerformance(gameState, playerId) ?? {
    appearances: 0,
    averageContribution: null,
  };
  const hasSeasonPerformance = seasonPerformance.appearances > 0 || seasonPerformance.averageContribution != null;
  const currentSeasonHasResults = hasCurrentSeasonResults(gameState);
  const expectedAppearances = getRoleExpectedAppearances(promisedRole);

  if (seasonPerformance.appearances > 0) {
    const appearanceGap = seasonPerformance.appearances - expectedAppearances;
    const delta = clamp(appearanceGap * (promisedRole === "starter" ? 2.4 : 1.6), -14, 10);
    return { outcome: delta >= 5 ? "exceeded" : delta < 0 ? "broken" : "fulfilled", delta };
  }
  if (promisedRole === "starter" && currentSeasonHasResults && !hasSeasonPerformance) {
    return { outcome: "broken", delta: -12 };
  }
  return null;
}

function getCurrentSeasonMatchdayResultIds(gameState: GameState) {
  const seasonId = gameState.season.id;
  return new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((entry) => entry.seasonId === seasonId)
      .map((entry) => entry.id),
  );
}

function getResolvedTargetMatchdayResultIds(gameState: GameState, disciplineId: string) {
  const resultIds = getCurrentSeasonMatchdayResultIds(gameState);
  const targetResultIds = new Set<string>();
  for (const result of gameState.seasonState.disciplineResults ?? []) {
    if (result.disciplineId === disciplineId && resultIds.has(result.matchdayResultId)) {
      targetResultIds.add(result.matchdayResultId);
    }
  }
  return targetResultIds;
}

function hasPlayerDisciplineAppearance(input: {
  gameState: GameState;
  teamId: string;
  playerId: string;
  disciplineId: string;
}) {
  const resultIds = getResolvedTargetMatchdayResultIds(input.gameState, input.disciplineId);
  if (resultIds.size === 0) return false;
  return (input.gameState.seasonState.playerDisciplinePerformances ?? []).some(
    (entry) =>
      resultIds.has(entry.matchdayResultId) &&
      entry.teamId === input.teamId &&
      entry.disciplineId === input.disciplineId &&
      (entry.playerId === input.playerId || entry.activePlayerId === input.playerId),
  );
}

function hasPlayerCaptainDraft(input: {
  gameState: GameState;
  teamId: string;
  playerId: string;
  disciplineId: string;
}) {
  const seasonId = input.gameState.season.id;
  return (input.gameState.seasonState.lineupDrafts ?? []).some(
    (draft) =>
      draft.seasonId === seasonId &&
      draft.teamId === input.teamId &&
      draft.entries.some(
        (entry) =>
          entry.disciplineId === input.disciplineId &&
          entry.isCaptain &&
          (entry.playerId === input.playerId || entry.activePlayerId === input.playerId),
      ),
  );
}

function getDemandPriorityMultiplier(demand: PlayerDemandRecord) {
  if (demand.priority === "high") return 1.15;
  if (demand.priority === "low") return 0.7;
  return 1;
}

function getNumericTargetValue(value: PlayerDemandRecord["targetValue"]) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value.replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function evaluateDemandDelta(input: {
  gameState: GameState;
  teamId: string;
  playerId: string;
  demand: PlayerDemandRecord;
  seasonAppearances: number;
  currentSeasonHasResults: boolean;
}) {
  const { gameState, teamId, playerId, demand } = input;
  const priorityMultiplier = getDemandPriorityMultiplier(demand);
  const reward = Math.max(0, demand.moraleReward) * priorityMultiplier;
  const penalty = Math.min(0, demand.moralePenalty) * priorityMultiplier;
  const targetDisciplineId = demand.targetDisciplineId ?? null;

  if (demand.type === "discipline_start" && targetDisciplineId) {
    const targetResolved = getResolvedTargetMatchdayResultIds(gameState, targetDisciplineId).size > 0;
    const appeared = hasPlayerDisciplineAppearance({ gameState, teamId, playerId, disciplineId: targetDisciplineId });
    if (appeared) return { delta: reward, outcome: "fulfilled" as const };
    if (targetResolved) return { delta: penalty, outcome: "failed" as const };
    if (demand.status === "at_risk") return { delta: penalty * 0.25, outcome: "pressure" as const };
    return { delta: 0, outcome: "open" as const };
  }

  if (demand.type === "captaincy" && targetDisciplineId) {
    const targetResolved = getResolvedTargetMatchdayResultIds(gameState, targetDisciplineId).size > 0;
    const captained = hasPlayerCaptainDraft({ gameState, teamId, playerId, disciplineId: targetDisciplineId });
    if (captained) return { delta: reward, outcome: "fulfilled" as const };
    if (targetResolved) return { delta: penalty, outcome: "failed" as const };
    return { delta: 0, outcome: "open" as const };
  }

  if (demand.type === "appearances") {
    const target = getNumericTargetValue(demand.targetValue);
    if (target == null || target <= 0) return { delta: 0, outcome: "open" as const };
    if (input.seasonAppearances >= target) return { delta: reward, outcome: "fulfilled" as const };
    if (!input.currentSeasonHasResults) return { delta: 0, outcome: "open" as const };

    // `target` ist der SAISONEND-Wert (buildAppearanceDemand: 8/5/3 je Kaderrang) -- er direkt
    // gegen den bis heute erreichten Stand zu pruefen, macht die Forderung vor Saisonende gar
    // nicht erfuellbar: ein Spieler, der JEDEN Spieltag spielt, stand am Spieltag 5 einer
    // 10er-Saison bei 5/8 und kassierte trotzdem "Forderung verfehlt". Die ehrliche Erwartung
    // "bis heute" ist der Zielwert anteilig zum Saisonfortschritt.
    const totalMatchdays = resolveSeasonTotalMatchdays(gameState);
    const matchdaysElapsed = Math.min(
      totalMatchdays,
      (gameState.seasonState.matchdayResults ?? []).filter((entry) => entry.seasonId === gameState.season.id).length,
    );
    const seasonOver = matchdaysElapsed >= totalMatchdays;
    const remainingMatchdays = Math.max(0, totalMatchdays - matchdaysElapsed);
    // Rechnerisch nicht mehr erreichbar (selbst mit Einsatz an jedem verbleibenden Spieltag) --
    // das ist auch VOR Saisonende ein ehrliches "verfehlt", kein Fortschritts-Problem mehr.
    const targetUnreachable = input.seasonAppearances + remainingMatchdays < target;

    if (seasonOver || targetUnreachable) {
      const gapShare = clamp((target - input.seasonAppearances) / target, 0.25, 1);
      return { delta: penalty * gapShare, outcome: "failed" as const };
    }

    const ausfall = demand.ausfallTage ?? 0;
    const expectedByNow = (target * Math.max(0, matchdaysElapsed - ausfall)) / Math.max(1, totalMatchdays - ausfall);
    if (input.seasonAppearances >= expectedByNow || input.seasonAppearances > expectedByNow - (demand.kulanz ?? 0)) {
      // Im Soll oder besser -- vor Saisonende ist das kein Verfehlen, auch wenn der
      // Saisonend-Zielwert selbst noch nicht erreicht ist.
      return { delta: 0, outcome: "open" as const };
    }

    const gapShare = clamp((expectedByNow - input.seasonAppearances) / Math.max(expectedByNow, 1), 0.25, 1);
    return { delta: penalty * gapShare, outcome: "pressure" as const };
  }

  if (demand.type === "facility") {
    if (demand.status === "fulfilled") return { delta: reward, outcome: "fulfilled" as const };
    if (input.currentSeasonHasResults) return { delta: penalty * 0.35, outcome: "pressure" as const };
  }

  if (demand.type === "training_mode") {
    const player = input.gameState.players.find((entry) => entry.id === playerId) ?? null;
    const activeMode = player?.trainingMode ?? "mittel";
    const preferredMode =
      demand.targetValue === "leicht" || demand.targetValue === "mittel" || demand.targetValue === "hart"
        ? demand.targetValue
        : "mittel";
    return evaluateTrainingModeDemandDelta({
      demand: {
        preferredMode,
        currentMode: activeMode,
        status: demand.status,
        moraleReward: demand.moraleReward,
        moralePenalty: demand.moralePenalty,
        mismatchSeverity:
          activeMode === preferredMode
            ? 0
            : (activeMode === "leicht" && preferredMode === "hart") || (activeMode === "hart" && preferredMode === "leicht")
              ? 2
              : 1,
      },
      activeMode,
    });
  }

  if (demand.status === "failed") return { delta: penalty, outcome: "failed" as const };
  if (demand.status === "fulfilled") return { delta: reward, outcome: "fulfilled" as const };
  return { delta: 0, outcome: "open" as const };
}

function applyPlayerDemandMoraleImpact(input: {
  gameState: GameState;
  team: Team;
  player: Player;
  seasonAppearances: number;
  currentSeasonHasResults: boolean;
  reasons: PlayerMoraleReason[];
  warnings: string[];
}) {
  const demands = buildPlayerDemands(input.gameState, input.player.id, input.team.teamId);
  if (demands.length === 0) return 0;

  let rawDelta = 0;
  for (const demand of demands) {
    const result = evaluateDemandDelta({
      gameState: input.gameState,
      teamId: input.team.teamId,
      playerId: input.player.id,
      demand,
      seasonAppearances: input.seasonAppearances,
      currentSeasonHasResults: input.currentSeasonHasResults,
    });
    if (result.delta === 0) continue;
    const roundedDelta = roundValue(result.delta, 1);
    rawDelta += roundedDelta;
    const labelPrefix =
      result.outcome === "fulfilled" ? "Forderung erfüllt" : result.outcome === "failed" ? "Forderung verfehlt" : "Forderung unter Druck";
    addReason(input.reasons, `player_demand_${result.outcome}_${demand.type}`, `${labelPrefix}: ${demand.label}`, roundedDelta, "player_demands");
    if (result.outcome === "failed" && demand.priority === "high") {
      input.warnings.push("high_priority_player_demand_failed");
    }
  }

  const cappedDelta = roundValue(clamp(rawDelta, MORAL_FORDERUNGEN_UNTERGRENZE, MORAL_FORDERUNGEN_OBERGRENZE), 1);
  // Alter Moral-Puffer nur mit Regel "alt"; mit "profil" rechnen Kabinenfrieden und Rueckhalt in `bucheKapitaensMoral`.
  if (cappedDelta < 0 && !kapitaensProfilAktiv(input.gameState)) {
    const teamCaptain = selectTeamCaptain(input.gameState, input.team.teamId);
    const buffer = teamCaptain ? roundValue(Math.min(Math.abs(cappedDelta), teamCaptain.effects.moraleBuffer ?? 0), 1) : 0;
    if (buffer > 0) {
      addReason(input.reasons, "team_captain_morale_buffer", "Teamkapitaen puffert Forderungskonflikt", buffer, "team_captain");
      return roundValue(cappedDelta + buffer, 1);
    }
  }

  return cappedDelta;
}

function parseSeasonOrdinal(seasonId: string | null | undefined): number | null {
  const match = /(\d+)\s*$/.exec(seasonId ?? "");
  return match ? Number(match[1]) : null;
}

/** Der persistierte Kapitän der Folge-Season direkt vor der aktuellen (für den Absetzungs-Malus). */
function findPreviousSeasonTeamCaptain(gameState: GameState, teamId: string): TeamCaptainRecord | null {
  const currentOrdinal = parseSeasonOrdinal(gameState.season.id);
  if (currentOrdinal == null) return null;
  return (
    (gameState.teamCaptains ?? []).find(
      (record) => record.teamId === teamId && parseSeasonOrdinal(record.seasonId) === currentOrdinal - 1,
    ) ?? null
  );
}

function getRosterPlayers(gameState: GameState, teamId: string, excludedPlayerId: string) {
  const kader = gemerktJe("moral-kaderspieler", gameState, teamId, () => {
    const ids = new Set(gameState.rosters.filter((entry) => entry.teamId === teamId).map((entry) => entry.playerId));
    return gameState.players.filter((player) => ids.has(player.id));
  });
  return kader.filter((player) => player.id !== excludedPlayerId);
}

function getPlayerCoreAverage(player: Player) {
  const values = CORE_AXES.map((axis) => player.coreStats?.[axis] ?? 0);
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function getPlayerRosterStrength(player: Player, rosterEntry: RosterEntry | null | undefined) {
  const economy = resolvePlayerEconomyContract({ player, rosterEntry: rosterEntry ?? null });
  const marketSignal = economy.marketValue ?? player.displayMarketValue ?? player.marketValue ?? 0;
  return marketSignal * 1.25 + (player.rating ?? 0) * 0.45 + getPlayerCoreAverage(player) * 0.3;
}

function getStrongestPlayerAxis(player: Player): CoreAxis {
  return CORE_AXES.reduce((best, axis) => ((player.coreStats?.[axis] ?? 0) > (player.coreStats?.[best] ?? 0) ? axis : best), "pow");
}

function getStrongestTeamAxis(teamIdentity: TeamIdentity | null): CoreAxis | null {
  if (!teamIdentity) return null;
  return CORE_AXES.reduce((best, axis) => ((teamIdentity[axis] ?? 0) > (teamIdentity[best] ?? 0) ? axis : best), "pow");
}

/** Kader eines Teams, staerkster zuerst. Im Rechen-Merker einmal je Team (jeder Kaderspieler fragt dieselbe Liste). */
function kaderNachStaerke(gameState: GameState, teamId: string) {
  return gameState.rosters
    .filter((entry) => entry.teamId === teamId)
    .map((entry) => {
      const player = gameState.players.find((candidate) => candidate.id === entry.playerId) ?? null;
      return player
        ? {
            entry,
            player,
            strength: getPlayerRosterStrength(player, entry),
          }
        : null;
    })
    .filter((entry): entry is { entry: RosterEntry; player: Player; strength: number } => Boolean(entry))
    .sort((left, right) => right.strength - left.strength);
}

function buildRelativePlayerContext(input: {
  gameState: GameState;
  player: Player;
  rosterEntry: RosterEntry;
  teamIdentity: TeamIdentity | null;
}) {
  const teamId = input.rosterEntry.teamId;
  const rosterRows = gemerktJe("moral-kaderreihen", input.gameState, teamId, () => kaderNachStaerke(input.gameState, teamId));

  const rosterCount = rosterRows.length;
  const rosterRank = Math.max(1, rosterRows.findIndex((row) => row.player.id === input.player.id) + 1 || rosterCount);
  const relativeStrength = rosterCount <= 1 ? 1 : 1 - (rosterRank - 1) / Math.max(1, rosterCount - 1);
  const expectationRole = input.rosterEntry.promisedRole ?? "";
  const role = expectationRole.toLowerCase();
  const isPromisedCore = role.includes("starter") || role.includes("star") || role.includes("core");
  const isExplicitDepth = role.includes("rotation") || role.includes("bench") || role.includes("depth") || role.includes("prospect");
  const strengthTier =
    relativeStrength >= 0.72 || isPromisedCore ? "core" : relativeStrength <= 0.34 || isExplicitDepth ? "depth" : "rotation";
  const expectationWeight = strengthTier === "core" ? 1 : strengthTier === "rotation" ? 0.72 : 0.45;
  const strongestPlayerAxis = getStrongestPlayerAxis(input.player);
  const strongestTeamAxis = getStrongestTeamAxis(input.teamIdentity);
  const strongestTeamAxisValue = strongestTeamAxis ? input.teamIdentity?.[strongestTeamAxis] ?? 0 : 0;
  const strongestTeamAxisPlayerValue = strongestTeamAxis ? input.player.coreStats?.[strongestTeamAxis] ?? 0 : 0;

  return {
    rosterCount,
    rosterRank,
    relativeStrength,
    strengthTier,
    expectationWeight,
    strongestPlayerAxis,
    strongestTeamAxis,
    strongestTeamAxisValue,
    strongestTeamAxisPlayerValue,
  };
}

function getStoredMorale(
  gameState: GameState,
  playerId: string,
  teamId: string | null,
  candidateRows?: PlayerMoraleState[],
): PlayerMoraleState | null {
  // Mit Index: bereits auf die playerId vorgefilterte Zeilen (Einfuege-
  // Reihenfolge). Ohne Index: die volle Liste — identisches Ergebnis.
  const storedRows = candidateRows ?? gameState.playerMoraleState ?? [];
  const exactMatch =
    storedRows.find((entry) => entry.playerId === playerId && (teamId == null || entry.teamId === teamId)) ?? null;
  if (exactMatch) {
    return exactMatch;
  }

  return storedRows.find((entry) => entry.playerId === playerId) ?? null;
}

function smoothReasonsWithStored(
  storedReasons: PlayerMoraleReason[],
  freshReasons: PlayerMoraleReason[],
  carryWeight: number,
): PlayerMoraleReason[] {
  const storedById = new Map<string, PlayerMoraleReason>();
  for (const reason of storedReasons) {
    if (!storedById.has(reason.reasonId)) storedById.set(reason.reasonId, reason);
  }
  const seen = new Set<string>();
  const result: PlayerMoraleReason[] = [];
  for (const reason of freshReasons) {
    if (seen.has(reason.reasonId)) {
      result.push(reason);
      continue;
    }
    seen.add(reason.reasonId);
    const previous = storedById.get(reason.reasonId);
    result.push(
      previous && previous.source === reason.source
        ? { ...reason, valueDelta: roundValue(previous.valueDelta * carryWeight + reason.valueDelta * (1 - carryWeight), 1) }
        : reason,
    );
  }
  return result;
}

/**
 * Rangraum, in dem `standings[teamId].rank` fuer dieses Team gezaehlt wird: mit Liga-Split die
 * ECHTE Teamzahl der eigenen Liga aus `leagueByTeamId` (16 heute, aber nicht hart verdrahtet);
 * im Legacy-32er-Modus (ohne Liga-Zuordnung) `TEAM_COUNT_TOTAL`, wie `sponsorRangraumFuer`.
 */
function getTeamRankSpace(gameState: GameState, teamId: string): number {
  if (!isLeagueSplitActive(gameState)) return TEAM_COUNT_TOTAL;
  const tier = getLeagueOf(gameState, teamId);
  const size = tier ? getLeagueTeamIds(gameState, tier).length : 0;
  return size > 0 ? size : LEAGUE_SIZE;
}

/**
 * Die drei Rang-Schwellen der Moral, relativ zur Ligagroesse. Bei 32 Teams bit-identisch zu den
 * frueheren festen Werten (<= 3, <= 8, >= 25): Titel = oberste 3/32, stark = oberes Viertel,
 * Enttaeuschung = unteres Viertel. Bei 16: <= 2, <= 4, >= 13.
 */
export function getMoraleRankThresholds(rankSpace: number) {
  const size = Math.max(4, Math.round(Number.isFinite(rankSpace) ? rankSpace : TEAM_COUNT_TOTAL));
  return {
    title: Math.max(1, Math.ceil((size * 3) / 32)),
    success: Math.max(2, Math.ceil(size / 4)),
    underperforming: size - Math.ceil(size / 4) + 1,
  };
}

/** Verblassende Punkte, die nach der Mischung oben drauf kommen (gemeinsam in `ereignisPunkte`), je mit eigenem Grund. */
function nachhallGruende(briefe: number, derby: number, frust: { punkte: number; allein: number }, wortbruch = 0, ansprache: PlayerMoraleReason | null = null): PlayerMoraleReason[] {
  const gruende: PlayerMoraleReason[] = [];
  // A7: Wortbruch und Ansprache werden beim Namen genannt. Die Summe (`ereignisPunkte`) bleibt, nur die Zeilen sind getrennt.
  const rest = roundValue(briefe - wortbruch, 1);
  if (wortbruch) gruende.push({ reasonId: "wortbruch", label: "Du hast dein Wort gebrochen", valueDelta: roundValue(wortbruch, 1), source: "ereignisse" });
  if (rest) gruende.push({ reasonId: "ereignis", label: "Ereignis-Briefe", valueDelta: rest, source: "ereignisse" });
  if (ansprache) gruende.push(ansprache);
  if (derby) gruende.push({ reasonId: "derby", label: "Derby", valueDelta: roundValue(derby, 1), source: "derby" });
  if (frust.allein) gruende.push({ reasonId: "frust-allein", label: "Muss alles allein machen", valueDelta: roundValue(frust.allein, 1), source: "frust" });
  if (frust.punkte) gruende.push({ reasonId: "frust-team", label: frust.punkte < 0 ? "Streit im eigenen Team" : "Vom Mitspieler aufgebaut", valueDelta: roundValue(frust.punkte, 1), source: "frust" });
  return gruende;
}

/** So viele Spieltage nach der Ansprache steht sie noch als Grund in der Akte. */
const ANSPRACHE_GRUND_DAUER = 3;
const ANSPRACHE_TON_NAME = { loben: "Lob", klartext: "Klartext", ruhe: "Ruhe" } as const;

/** Nur Anzeige (die Punkte sind beim Gespraech schon in die Moral gebucht und gehen nicht noch einmal in die Summe). */
function anspracheGrund(gameState: GameState, playerId: string, teamId: string): PlayerMoraleReason | null {
  const eintraege = gameState.seasonState.ansprachen;
  if (!eintraege?.length) return null;
  const ids = gameState.season.matchdayIds ?? [];
  const heute = ids.indexOf(gameState.matchdayState.matchdayId);
  const letzte = [...eintraege]
    .reverse()
    .find((e) => e.playerId === playerId && e.teamId === teamId && e.seasonId === gameState.seasonState.seasonId && e.moral);
  if (!letzte) return null;
  const alter = heute - ids.indexOf(letzte.matchdayId);
  if (alter < 0 || alter >= ANSPRACHE_GRUND_DAUER) return null;
  return { reasonId: "ansprache", label: `Ansprache (${ANSPRACHE_TON_NAME[letzte.ton]}${letzte.daneben ? ", daneben" : ""})`, valueDelta: roundValue(letzte.moral, 1), source: "gespraech" };
}

/**
 * Punkte, die NACH der Mischung oben drauf kommen (Ereignis-Briefe, Derby, Abschied von Freunden): sie wirken sofort und voll, und der
 * gespeicherte Anteil wird vor der naechsten Mischung wieder abgezogen.
 */
type MoralAufschlaege = { gruende: PlayerMoraleReason[]; ereignisPunkte: number; abschiedPunkte: number };

function moralAufschlaege(gameState: GameState, playerId: string, teamId: string): MoralAufschlaege {
  const briefPunkte = ereignisMoralPunkte(gameState, playerId);
  const derbyPunkte = derbyMoralPunkte(gameState, teamId);
  const frust = frustMoralPunkte(gameState, playerId);
  const abschied = abschiedsZeile(gameState, playerId, teamId);
  return {
    gruende: [...(abschied ? [abschied] : []), ...nachhallGruende(briefPunkte, derbyPunkte, frust, wortbruchMoralPunkte(gameState, playerId), anspracheGrund(gameState, playerId, teamId))],
    ereignisPunkte: roundValue(briefPunkte + derbyPunkte + frust.punkte + frust.allein, 1),
    abschiedPunkte: abschied?.valueDelta ?? 0,
  };
}

function aufschlagFelder({ ereignisPunkte, abschiedPunkte }: MoralAufschlaege) {
  return { ...(ereignisPunkte ? { ereignisPunkte } : {}), ...(abschiedPunkte ? { abschiedPunkte } : {}) };
}

/** Erste Bewertung ohne gespeicherten Wert: die Aufschlaege kommen direkt oben drauf. */
function mitAufschlaegen(assessment: PlayerMoraleAssessment, aufschlaege: MoralAufschlaege): PlayerMoraleAssessment {
  const punkte = aufschlaege.ereignisPunkte + aufschlaege.abschiedPunkte;
  if (aufschlaege.gruende.length === 0) return assessment;
  const morale = roundValue(clamp(assessment.morale + punkte, 0, 100));
  const visibleMood = getVisibleMood(morale);
  return {
    ...assessment,
    morale,
    visibleMood,
    smiley: getSmiley(visibleMood),
    moodLabel: getMoodLabel(visibleMood),
    reasons: [...aufschlaege.gruende, ...assessment.reasons].slice(0, 8),
    ...aufschlagFelder(aufschlaege),
  };
}

function normalizeCarryOverMorale(stored: PlayerMoraleState, seasonId: string, currentTeamId: string | null, fortschreiben = false) {
  if (stored.lastUpdatedSeasonId === seasonId) {
    return {
      morale: stored.morale,
      carryWeight: MORAL_UEBERTRAG_GLEICHE_SAISON,
    };
  }

  const sameTeamCarry = currentTeamId != null && stored.teamId === currentTeamId;
  const inactiveSeasons = Math.max(0, stored.inactiveSeasons ?? 0);
  if (inactiveSeasons > 0) {
    const inactiveFactor = Math.max(0.12, 0.22 - (inactiveSeasons - 1) * 0.04);
    const inactiveCarryWeight = Math.max(0.1, 0.16 - (inactiveSeasons - 1) * 0.02);
    return {
      morale: roundValue(clamp(50 + (stored.morale - 50) * inactiveFactor, 0, 100)),
      carryWeight: inactiveCarryWeight,
    };
  }

  // SOMMER (Stempel `moralAbsage`): im selben Klub wird fortgeschrieben, nur ein Stueck Richtung Mitte.
  if (fortschreiben && sameTeamCarry) {
    return { morale: roundValue(clamp(50 + (stored.morale - 50) * SOMMER.naeheZurAltenMoral, 0, 100)), carryWeight: SOMMER.gewicht };
  }

  return {
    morale: roundValue(clamp(50 + (stored.morale - 50) * (sameTeamCarry ? 0.7 : 0.3), 0, 100)),
    carryWeight: sameTeamCarry ? 0.38 : 0.18,
  };
}

export function assessPlayerMorale(input: PlayerMoraleInput): PlayerMoraleAssessment | null {
  const bewertung = assessPlayerMoraleMitWunsch(input);
  if (!bewertung || moralAbsageFuer(input.gameState) !== "neu") return bewertung;
  const player = input.index?.playersById.get(input.playerId) ?? input.gameState.players.find((entry) => entry.id === input.playerId);
  if (!player || !lehntAb(input.gameState, player, bewertung.teamId ?? "", bewertung.morale)) {
    // Ueber der neuen Schwelle bleibt alles wie bisher.
    return bewertung;
  }
  if (istSoeldner(player)) {
    // Kaeuflich: kein Nein, aber ein deutlich hoeherer Preis (`soeldnerPreis` sperrt Angebote darunter).
    return {
      ...bewertung,
      contractIntent: "demands_raise",
      soeldnerPreis: true,
      nurWechselwunsch: true,
      moraleSalaryModifier: roundValue(Math.max(1, bewertung.moraleSalaryModifier) + SOELDNER_AUFSCHLAG, 3),
    };
  }
  return {
    ...bewertung,
    contractIntent: "refuses_extension",
    nurWechselwunsch: false,
    suggestedActions: getSuggestedActions({ morale: bewertung.morale, intent: "refuses_extension", player }),
  };
}

function assessPlayerMoraleMitWunsch(input: PlayerMoraleInput): PlayerMoraleAssessment | null {
  const bewertung = assessPlayerMoraleOhneWunsch(input);
  if (!bewertung) return bewertung;
  // W6: wer weg will, verlangt mehr (alle Verlaengerungswege lesen `moraleSalaryModifier`).
  const aufschlag = wechselAufschlag(input.gameState, bewertung.playerId, bewertung.teamId ?? "");
  const mitAufschlag = aufschlag ? { ...bewertung, moraleSalaryModifier: roundValue(bewertung.moraleSalaryModifier + aufschlag, 3) } : bewertung;
  // WECHSELWUNSCH (26.12., lib/morale/moral-verhalten.ts): wer weg will, bleibt dabei, bis er ihn zuruecknimmt.
  if (mitAufschlag.contractIntent === "refuses_extension" || mitAufschlag.contractIntent === "considering_exit") return mitAufschlag;
  if (!wechselwunschAktiv(input.gameState, mitAufschlag.playerId, mitAufschlag.teamId ?? "")) return mitAufschlag;
  // Mit dem Teil am Tisch ist der Wunsch erledigt, sobald die Moral ihn nicht mehr traegt (Kuemmern lohnt sich sofort).
  const amTisch = menschenTeilAktiv(input.gameState, WECHSEL_AM_TISCH_TEIL);
  if (amTisch && wunschBehoben(input.gameState, mitAufschlag.playerId, mitAufschlag.teamId ?? "")) return mitAufschlag;
  const player = input.index?.playersById.get(input.playerId) ?? input.gameState.players.find((entry) => entry.id === input.playerId)!;
  const contractIntent = "considering_exit" as const;
  return {
    ...mitAufschlag,
    contractIntent,
    suggestedActions: getSuggestedActions({ morale: mitAufschlag.morale, intent: contractIntent, player }),
    // Am Tisch steht dafuer der Aufschlag mit Satz: kein zweiter Grund („Moral im Keller“ bei Moral 74) und keine Sperre.
    ...(amTisch ? { nurWechselwunsch: true } : { warnings: [...mitAufschlag.warnings, "morale_exit_risk"] }),
  };
}

function assessPlayerMoraleOhneWunsch(input: PlayerMoraleInput): PlayerMoraleAssessment | null {
  const index = input.index;
  const player =
    (index ? index.playersById.get(input.playerId) : input.gameState.players.find((entry) => entry.id === input.playerId)) ?? null;
  if (!player) return null;
  const rosterCandidates = index ? index.rostersByPlayerId.get(player.id) : null;
  const rosterEntry =
    (rosterCandidates
      ? rosterCandidates.find((entry) => input.teamId == null || entry.teamId === input.teamId)
      : input.gameState.rosters.find((entry) => entry.playerId === player.id && (input.teamId == null || entry.teamId === input.teamId))) ??
    null;
  if (!rosterEntry) return null;
  const team =
    (index ? index.teamsById.get(rosterEntry.teamId) : input.gameState.teams.find((entry) => entry.teamId === rosterEntry.teamId)) ?? null;
  if (!team) return null;
  const stored = getStoredMorale(input.gameState, player.id, rosterEntry.teamId, index?.storedMoraleByPlayerId.get(player.id));
  const teamIdentity =
    (index
      ? index.teamIdentitiesByTeamId.get(rosterEntry.teamId)
      : input.gameState.teamIdentities.find((entry) => entry.teamId === rosterEntry.teamId)) ?? null;
  const assessment = computePlayerMorale({
    gameState: input.gameState,
    player,
    rosterEntry,
    team,
    teamIdentity,
    renewalSalaryPreview: input.renewalSalaryPreview ?? null,
  });

  // EREIGNISSE (22.12.), DERBY und ABSCHIED VON FREUNDEN (26.12.): kommen NACH der Mischung oben drauf (verblassen linear). Der gespeicherte
  // Wert enthielt den Anteil der letzten Fortschreibung; er wird vor der Mischung abgezogen, sonst zaehlte er doppelt.
  const aufschlaege = moralAufschlaege(input.gameState, player.id, rosterEntry.teamId);

  if (!stored) {
    return mitAufschlaegen(assessment, aufschlaege);
  }

  const gespeicherterAufschlag = (stored.ereignisPunkte ?? 0) + (stored.abschiedPunkte ?? 0);
  const carryOver = normalizeCarryOverMorale(
    gespeicherterAufschlag ? { ...stored, morale: stored.morale - gespeicherterAufschlag } : stored,
    input.gameState.season.id,
    rosterEntry.teamId,
    moralAbsageFuer(input.gameState) === "neu",
  );
  const blendedMorale = roundValue(
    clamp(
      carryOver.morale * carryOver.carryWeight +
        assessment.morale * (1 - carryOver.carryWeight) +
        aufschlaege.ereignisPunkte +
        aufschlaege.abschiedPunkte,
      0,
      100,
    ),
  );
  const visibleMood = getVisibleMood(blendedMorale);
  const intent = getContractIntent(blendedMorale, player);
  const salaryModifier = getMoraleSalaryModifier({
    morale: blendedMorale,
    player,
    currentSalary: rosterEntry.salary,
    renewalSalaryPreview: input.renewalSalaryPreview ?? null,
  });

  // Gruende werden mit der Moral GEGLAETTET, nicht blind uebernommen. Fruehere Fassung: die
  // ersten zwei gespeicherten Gruende wanderten ungeprueft (Text UND Wert) in den naechsten
  // Stand. Folge: ein Team auf Rang 11 zeigte "Titel/Meisterschaft +12", weil es einmal in den
  // Top 3 stand; dasselbe Muster hatte schon die Forderungs-Gruende ("1/8 Einsaetze") festgehalten.
  // `assessment.reasons` wird bei JEDEM Aufruf vollstaendig aus dem heutigen Stand berechnet --
  // enthaelt es einen gespeicherten Grund nicht (mehr), gilt seine Bedingung nicht mehr, und er
  // faellt weg (auch als abgeschwaechte Zahl waere "Titelkandidat" auf Rang 11 falsch). Gilt sie
  // noch, wird der Wert mit demselben Gewicht wie die Moral selbst zwischen gespeichert und
  // frisch gemischt (Abklingen statt Springen) und der Grund steht EINMAL in der Liste.
  const smoothedReasons = smoothReasonsWithStored(stored.reasons, assessment.reasons, carryOver.carryWeight);

  return {
    ...assessment,
    morale: blendedMorale,
    visibleMood,
    smiley: getSmiley(visibleMood),
    moodLabel: getMoodLabel(visibleMood),
    reasons: [...aufschlaege.gruende, ...smoothedReasons].slice(0, 8),
    contractIntent: intent,
    moraleSalaryModifier: salaryModifier,
    moraleContractLengthLimit: getContractLengthLimit(blendedMorale, player),
    moraleRenewalRisk: roundValue(clamp(100 - blendedMorale + (intent === "refuses_extension" ? 15 : 0), 0, 100)),
    suggestedActions: getSuggestedActions({ morale: blendedMorale, intent, player }),
    ...aufschlagFelder(aufschlaege),
    source: "stored",
  };
}

/** Wahr, solange `moralOhneWerbung` rechnet: dann gibt es keinen Marketing-Zuschlag (und keinen Kreis). */
let ohneWerbungLauf = false;

/**
 * Die Moral eines Spielers OHNE den Werbe-Zuschlag, frisch gerechnet (ohne Uebertrag aus dem gespeicherten Stand). Das ist die Moral,
 * die der Team-Anteil am Werbegeld liest (Marketing-Konzept 4.2: "kein Kreis"). `null`, wenn der Spieler nicht im Kader des Teams steht.
 */
export function moralOhneWerbung(gameState: GameState, playerId: string, teamId: string, index?: MoraleLookupIndex): number | null {
  const player = (index ? index.playersById.get(playerId) : gameState.players.find((entry) => entry.id === playerId)) ?? null;
  if (!player) return null;
  const rosterEntry =
    (index
      ? index.rostersByPlayerId.get(playerId)?.find((entry) => entry.teamId === teamId)
      : gameState.rosters.find((entry) => entry.playerId === playerId && entry.teamId === teamId)) ?? null;
  if (!rosterEntry) return null;
  const team = (index ? index.teamsById.get(teamId) : gameState.teams.find((entry) => entry.teamId === teamId)) ?? null;
  if (!team) return null;
  const teamIdentity =
    (index ? index.teamIdentitiesByTeamId.get(teamId) : gameState.teamIdentities.find((entry) => entry.teamId === teamId)) ?? null;
  const vorher = ohneWerbungLauf;
  ohneWerbungLauf = true;
  try {
    return computePlayerMorale({ gameState, player, rosterEntry, team, teamIdentity, renewalSalaryPreview: null }).morale;
  } finally {
    ohneWerbungLauf = vorher;
  }
}

/** Mitschnitt der Kapitaens-Zeilen (nur waehrend `kapitaensMoralUrsachen` gesetzt); die Liste der Gruende ist auf 8 gekuerzt. */
let kapitaensMitschnitt: PlayerMoraleReason[] | null = null;

/**
 * Die Kapitaens-Zeilen der Moral eines Spielers (Kabinenfrieden, Rueckhalt, Aufrichten, Wechsel), frisch gerechnet mit GENAU der Rechnung,
 * die die Moral bucht. Fuer die Kachel „Moral gepuffert“ (gezeigt = gebucht), unabhaengig davon, ob die Zeile unter den acht gezeigten
 * Gruenden steht.
 */
export function kapitaensMoralUrsachen(gameState: GameState, playerId: string, teamId: string): PlayerMoraleReason[] {
  const player = gameState.players.find((entry) => entry.id === playerId) ?? null;
  const rosterEntry = gameState.rosters.find((entry) => entry.playerId === playerId && entry.teamId === teamId) ?? null;
  const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
  if (!player || !rosterEntry || !team) return [];
  const teamIdentity = gameState.teamIdentities.find((entry) => entry.teamId === teamId) ?? null;
  const vorher = kapitaensMitschnitt;
  kapitaensMitschnitt = [];
  try {
    computePlayerMorale({ gameState, player, rosterEntry, team, teamIdentity, renewalSalaryPreview: null });
    return kapitaensMitschnitt;
  } finally {
    kapitaensMitschnitt = vorher;
  }
}

/** Wie viele Spieltage der Moralpreis eines Wechsels mitten in der Saison den ganzen Kader trifft. */
export const KAPITAENS_WECHSEL_MORAL = -3;
export const KAPITAENS_WECHSEL_SPIELTAGE = 2;

/**
 * KAPITAENS-MORAL (Regel "profil"). Reihenfolge: erst Kabinenfrieden (prozentual auf Aerger aus Forderungen und Bank), dann Rueckhalt
 * (je negativem Ereignis: Forderungen, Bank, Teamerfolg unter Erwartung), dann Aufrichten (nach verlorenem Spieltag, ganzer Kader), dann
 * der Wechselpreis. Gibt die Summe zurueck und schreibt je Wirkung eine Zeile in `reasons`.
 */
function bucheKapitaensMoral(input: { gameState: GameState; team: Team; player: Player; reasons: PlayerMoraleReason[]; demandDelta: number }): number {
  const { gameState, team, player, reasons } = input;
  if (!kapitaensProfilAktiv(gameState)) return 0;
  const binde = kapitaensBindeFuer(gameState, team.teamId);
  if (!binde) return 0;
  let summe = 0;
  const wertVon = (id: string) => reasons.filter((r) => r.reasonId === id).reduce((s, r) => s + r.valueDelta, 0);
  const bank = Math.min(0, wertVon("star_not_used") + wertVon("depth_not_used"));
  const forderung = Math.min(0, input.demandDelta);
  const teamErfolg = Math.min(0, wertVon("team_underperforming"));
  // Kabinenfrieden
  const kabine = kapitaensKabinenfrieden(gameState, team.teamId);
  let aergerNachKabine = bank + forderung;
  if (kabine && aergerNachKabine < 0) {
    const delta = roundValue(-aergerNachKabine * kabine.anteil, 1);
    if (delta !== 0) {
      summe += delta;
      aergerNachKabine += delta;
      addReason(reasons, "kapitaen_kabinenfrieden", bindeGrund("Kabinenfrieden", binde.traeger), delta, "team_captain");
    }
  }
  // Rueckhalt (nicht fuer den Traeger selbst)
  const rueckhalt = kapitaensRueckhaltJeEreignis(gameState, team.teamId, player.id);
  if (rueckhalt) {
    const ereignisse = [bank, forderung, teamErfolg].filter((x) => x < 0);
    let delta = 0;
    for (const e of ereignisse) delta += rueckhalt.wert > 0 ? Math.min(Math.abs(e), rueckhalt.wert) : rueckhalt.wert;
    delta = roundValue(delta, 1);
    if (delta !== 0) {
      summe += delta;
      addReason(reasons, "kapitaen_rueckhalt", bindeGrund("Rückhalt", binde.traeger), delta, "team_captain");
    }
  }
  // Aufrichten
  const auf = kapitaensAufrichten(gameState, team.teamId);
  if (auf) {
    summe += auf.wert;
    addReason(reasons, "kapitaen_aufrichten", bindeGrund("Aufrichten nach der Niederlage", binde.traeger), auf.wert, "team_captain");
  }
  // Wechselpreis: ganzer Kader −3 fuer zwei Spieltage nach dem Wechsel
  const wechsel = binde.record?.wechsel;
  if (wechsel && anzahlGebuchterSpieltage(gameState) - wechsel.anzahlGebuchtBeimWechsel < KAPITAENS_WECHSEL_SPIELTAGE) {
    summe += KAPITAENS_WECHSEL_MORAL;
    addReason(reasons, "kapitaen_wechsel_unruhe", "Unruhe nach dem Kapitänswechsel", KAPITAENS_WECHSEL_MORAL, "team_captain");
  }
  if (kapitaensMitschnitt) kapitaensMitschnitt.push(...reasons.filter((r) => r.reasonId.startsWith("kapitaen_")));
  return roundValue(summe, 1);
}

/** Die acht groessten Gruende; Freunde und Rivalen bleiben auch dann in der Liste, wenn ihre Punktzahl klein ist. */
function groessteGruende(reasons: PlayerMoraleReason[]): PlayerMoraleReason[] {
  const sortiert = reasons.sort((left, right) => Math.abs(right.valueDelta) - Math.abs(left.valueDelta));
  const fest = sortiert.filter((r) => r.source === "freundschaft");
  const platz = new Set(sortiert.filter((r) => r.source !== "freundschaft").slice(0, 8 - fest.length));
  return sortiert.filter((r) => r.source === "freundschaft" || platz.has(r));
}

function computePlayerMorale(input: {
  gameState: GameState;
  player: Player;
  rosterEntry: RosterEntry;
  team: Team;
  teamIdentity: TeamIdentity | null;
  renewalSalaryPreview: number | null;
}): PlayerMoraleAssessment {
  const { gameState, player, rosterEntry, team, teamIdentity } = input;
  const reasons: PlayerMoraleReason[] = [];
  const warnings: string[] = [];
  let morale = 50;
  // FREIGEGEBEN (Chris 22.12.): der Klub verlaengert nicht; je nach Rolle und Charakter trifft das.
  const freigabe = freigabeMoralPunkte(gameState, rosterEntry, player);
  if (freigabe !== 0) {
    morale += freigabe;
    addReason(reasons, "vertrag_wird_nicht_verlaengert", "Wird nicht verlängert", freigabe, "contract");
  }
  // LANGZEIT-LEIDEN (23.12., lib/leiden/): jedes aktive Leiden drueckt die Stimmung.
  if (spielerLeidenAktivFuer(gameState)) {
    for (const zeile of leidenMoralZeilen(player)) {
      morale += zeile.wert;
      addReason(reasons, zeile.reasonId, zeile.label, zeile.wert, "leiden");
    }
  }
  const relativeContext = buildRelativePlayerContext({
    gameState,
    player,
    rosterEntry,
    teamIdentity,
  });

  const currentSeasonHasResults = hasCurrentSeasonResults(gameState);
  const snapshotContext = currentSeasonHasResults
    ? null
    : getLatestSnapshotContext(gameState, team.teamId, player.id);
  const rank = snapshotContext?.teamRank ?? getTeamRank(gameState, team.teamId);
  const rankSource = snapshotContext?.teamRank != null ? "season_snapshot" : "standings";
  const rankThresholds = getMoraleRankThresholds(getTeamRankSpace(gameState, team.teamId));
  if (rank != null) {
    if (rank <= rankThresholds.title) {
      const weight = clamp(
        relativeContext.expectationWeight + (hasTrait(player, "ambitious") ? 0.22 : 0) - (hasTrait(player, "loyal") ? 0.12 : 0),
        0.45,
        1.25,
      );
      const delta = roundValue(12 * weight, 1);
      morale += delta;
      addReason(reasons, "team_title_contender", "Team spielt um Titel/Meisterschaft", delta, rankSource);
    } else if (rank <= rankThresholds.success) {
      const weight = clamp(
        relativeContext.expectationWeight + (hasTrait(player, "ambitious") ? 0.18 : 0) - (hasTrait(player, "loyal") ? 0.08 : 0),
        0.45,
        1.2,
      );
      const delta = roundValue(7 * weight, 1);
      morale += delta;
      addReason(reasons, "team_success", "Team ist sportlich stark", delta, rankSource);
    } else if (rank >= rankThresholds.underperforming) {
      const weight = clamp(
        relativeContext.expectationWeight + (hasTrait(player, "ambitious") ? 0.45 : 0) - (hasTrait(player, "loyal") ? 0.22 : 0),
        0.3,
        1.45,
      );
      const delta = roundValue(-8 * weight, 1);
      morale += delta;
      addReason(reasons, "team_underperforming", "Team bleibt hinter Erwartungen", delta, rankSource);
    }
  }

  const seasonPerformance = buildPlayerSeasonPerformance(gameState, player.id) ?? {
    appearances: 0,
    averageContribution: null,
  };
  const hasSeasonPerformance =
    seasonPerformance.appearances > 0 || seasonPerformance.averageContribution != null;
  const expectationRole = rosterEntry.promisedRole ?? null;
  const expectedAppearances = getRoleExpectedAppearances(expectationRole);
  const appearanceGap = seasonPerformance.appearances - expectedAppearances;
  // Kein eigener Einsatzzeit-Delta mehr HIER: dieselbe Kennzahl (`seasonPerformance.appearances`)
  // treibt bereits die "Einsätze"-Forderung (player-demands-service.ts `buildAppearanceDemand`,
  // ausgewertet unten via `applyPlayerDemandMoraleImpact`/`evaluateDemandDelta`). Ein zweiter,
  // pauschaler Ausschlag aus derselben Zahl war doppelt gemoppelt -- bis zu -28 aus einem
  // einzigen Wert (-14 Forderung + -14 "Einsatzzeit unter Rollenerwartung"). Die Forderung bleibt
  // die einzige Quelle: sie ist sichtbar, hat ein Ziel/Fortschritt und kann auch belohnen.
  // `star_not_used`/`depth_not_used` unten bleiben unveraendert -- die greifen bei NULL Einsätzen
  // und sind eine andere Aussage als "zu wenig relativ zur Rollenerwartung".
  if (seasonPerformance.appearances > 0) {
    if (relativeContext.strengthTier === "depth" && appearanceGap >= -1) {
      morale += 3;
      addReason(reasons, "relative_role_fulfilled", "Rolle passt zur relativen Teamposition", 3, "roster_context");
    }
  } else if (expectationRole === "starter" && currentSeasonHasResults && !hasSeasonPerformance) {
    morale -= 12;
    addReason(reasons, "star_not_used", "Versprochener Starter ohne Einsatzzeit", -12, "season_performance");
  } else if (relativeContext.strengthTier === "depth" && currentSeasonHasResults && !hasSeasonPerformance) {
    morale -= 2;
    addReason(reasons, "depth_not_used", "Depth-Spieler ohne Einsatzzeit", -2, "season_performance");
  }

  const leistungsStufe = leistungsStufeFuer(gameState, player.id);
  if (seasonPerformance.averageContribution != null) {
    if (snapshotContext?.ppsRank != null && snapshotContext.ppsRank <= 40) {
      morale += 8;
      addReason(reasons, "strong_pps_rank", "Spieler ist in den Season-PPs stark", 8, "season_snapshot");
    } else if (snapshotContext?.ppsRank != null && snapshotContext.ppsRank <= 80) {
      morale += 5;
      addReason(reasons, "good_pps_rank", "Spieler ist in den Season-PPs solide", 5, "season_snapshot");
    } else if (leistungsStufe === "elite") {
      morale += 9;
      addReason(reasons, "elite_personal_performance", "Spieler liefert eine starke Season", 9, "season_performance");
    } else if (leistungsStufe === "gut") {
      morale += 6;
      addReason(reasons, "good_personal_performance", "Spieler liefert sportlich", 6, "season_performance");
    } else if (leistungsStufe === "schwach" && (snapshotContext?.ppsRank == null || snapshotContext.ppsRank > 120)) {
      morale -= 5;
      addReason(reasons, "poor_personal_performance", "Schwache eigene Season", -5, "season_performance");
    }
  }

  const teammates = getRosterPlayers(gameState, team.teamId, player.id);
  const teamFit = teammates.length ? calculateTransfermarktFit(player, teammates, { teamId: team.teamId }).teamFit ?? 0 : 0;
  if (teamFit >= 25) {
    const delta = hasTrait(player, "caring") || hasTrait(player, "altruistic") ? 8 : 5;
    morale += delta;
    addReason(reasons, "good_team_chemistry", "Guter Teamfit/Teamchemie", delta, "team_fit");
  } else if (teamFit < 0) {
    let delta = hasTrait(player, "mercenary") && team.shortCode !== "W-L" && team.teamId !== "W-L" ? -10 : -6;
    if (hasTrait(player, "loyal")) delta += 2;
    morale += delta;
    addReason(reasons, "negative_team_fit", "Negativer Teamfit belastet Moral", delta, "team_fit");
    if (hasTrait(player, "mercenary") && team.shortCode !== "W-L" && team.teamId !== "W-L") {
      warnings.push("mercenary_negative_fit_morale_risk");
    }
  }

  if (
    relativeContext.strongestTeamAxis &&
    relativeContext.strongestTeamAxis === relativeContext.strongestPlayerAxis &&
    relativeContext.strongestTeamAxisPlayerValue >= 45
  ) {
    const delta = relativeContext.strengthTier === "core" ? 4 : 2;
    morale += delta;
    addReason(reasons, "team_axis_fit", "Spielerstärke passt zur Teamachse", delta, "roster_context");
  } else if (
    relativeContext.strengthTier === "core" &&
    relativeContext.strongestTeamAxis &&
    relativeContext.strongestTeamAxisValue >= 7 &&
    relativeContext.strongestTeamAxisPlayerValue < 35
  ) {
    morale -= 3;
    addReason(reasons, "team_axis_mismatch", "Core-Spieler passt schwach zur Teamachse", -3, "roster_context");
  }

  const trainingMode = player.trainingMode ?? null;
  if (trainingMode === "hart") {
    const delta = hasTrait(player, "lazy") ? -8 : hasTrait(player, "diligent") || hasTrait(player, "disciplined") ? -1 : -4;
    morale += delta;
    addReason(reasons, "hard_training_load", "Harte Trainingslast", delta, "training");
  } else if (trainingMode === "leicht") {
    const delta = hasTrait(player, "ambitious") ? -2 : 2;
    morale += delta;
    addReason(reasons, "light_training_load", "Leichtere Trainingslast", delta, "training");
  }

  // TRAININGSVORLIEBEN (22.11.): trainiert er auf eine Lieblings-Disziplin +3, auf die ungeliebte -6, solange sie sein Ziel ist (Grund, kein Abzug je Spieltag).
  if (trainingsVorliebenAktivFuer(gameState)) {
    const art = vorliebeArt(player, aktuellesTrainingsZielId(player, gameState.season?.id ?? ""), gameState.season?.id ?? "");
    if (art !== 0) {
      const delta = vorliebeMoral(art);
      morale += delta;
      addReason(
        reasons,
        art > 0 ? "training_favorite_discipline" : "training_disliked_discipline",
        art > 0 ? `Trainiert ${pronomen(player).sein("e")} Lieblingsdisziplin` : `Trainiert, was ${pronomen(player).er} nicht mag`,
        delta,
        "training",
      );
    }
  }

  const traits = getTraits(player);
  const positiveTraitHits = traits.filter((trait) => POSITIVE_TRAINING_TRAITS.has(trait)).length;
  const negativeTraitHits = traits.filter((trait) => NEGATIVE_VOLATILE_TRAITS.has(trait)).length;
  if (positiveTraitHits > 0) {
    const delta = Math.min(6, positiveTraitHits * 2);
    morale += delta;
    addReason(reasons, "stable_positive_traits", "Stabile positive Wesenszüge", delta, "traits");
  }
  if (negativeTraitHits > 0) {
    const delta = -Math.min(8, negativeTraitHits * 2);
    morale += delta;
    addReason(reasons, "volatile_negative_traits", "Schwierige Wesenszüge", delta, "traits");
  }

  const economy = resolvePlayerEconomyContract({ player, rosterEntry });
  const renewalSalary = input.renewalSalaryPreview ?? economy.salary;
  if (rosterEntry.salary > 0 && renewalSalary != null && renewalSalary > rosterEntry.salary * 1.25) {
    const expectationRelief = relativeContext.strengthTier === "depth" ? 2 : relativeContext.strengthTier === "rotation" ? 1 : 0;
    const goodContextDiscount =
      (rank != null && rank <= rankThresholds.title ? 3 : rank != null && rank <= rankThresholds.success ? 1 : 0) +
      (leistungsStufe === "gut" || leistungsStufe === "elite" ? 2 : 0) +
      expectationRelief;
    const delta = Math.min(-2, (hasTrait(player, "mercenary") ? -10 : -6) + goodContextDiscount);
    morale += delta;
    addReason(reasons, "underpaid_vs_expectation", "Gehalt liegt unter Erwartung", delta, "contract");
  } else if (rosterEntry.salary > 0 && renewalSalary != null && rosterEntry.salary >= renewalSalary * 1.08) {
    const delta = hasTrait(player, "mercenary") ? 7 : 4;
    morale += delta;
    addReason(reasons, "well_paid", "Gehalt signalisiert Wertschätzung", delta, "contract");
  }

  if (teamIdentity) {
    if (teamIdentity.harmony >= 8 && (hasTrait(player, "diva") || hasTrait(player, "egomaniac") || hasTrait(player, "renegade"))) {
      morale -= 5;
      addReason(reasons, "harmony_trait_friction", "Wesenszüge reiben sich an hoher Harmonie", -5, "team_identity");
    }
    if (teamIdentity.manners >= 8 && (hasTrait(player, "scandalous") || hasTrait(player, "gambler") || hasTrait(player, "renegade"))) {
      morale -= 5;
      addReason(reasons, "manners_trait_friction", "Wesenszüge passen schlecht zu hohen Manieren", -5, "team_identity");
    }
    if (teamIdentity.ambition >= 8 && hasTrait(player, "ambitious")) {
      morale += 4;
      addReason(reasons, "ambition_match", "Ambition passt zum Teamanspruch", 4, "team_identity");
    }
  }

  const profile = getTeamStrategyProfile(gameState, team.teamId);
  if ((profile?.bias?.harmonyStrictness ?? 0) >= 8 && (hasTrait(player, "diva") || hasTrait(player, "egomaniac"))) {
    morale -= 4;
    addReason(reasons, "strict_harmony_profile", "Strenge Teamkultur reagiert auf Diven und Selbstverliebte", -4, "team_strategy");
  }

  const demandDelta = applyPlayerDemandMoraleImpact({
    gameState,
    team,
    player,
    seasonAppearances: seasonPerformance.appearances,
    currentSeasonHasResults,
    reasons,
    warnings,
  });
  morale += demandDelta;

  // KAPITAENS-PROFIL (07.12., lib/morale/kapitaens-binde.ts): Kabinenfrieden, Rueckhalt, Aufrichten und der Preis eines Wechsels. Nur mit
  // Regel "profil"; jede Zeile traegt genau die gebuchten Punkte (gezeigt = gebucht).
  morale += bucheKapitaensMoral({ gameState, team, player, reasons, demandDelta });

  // AUSLANDSANGEBOTE (T5 bis T7, 19.12., lib/schatten/auslands-moral.ts, Stempel `auslandsAngebote`): ein offenes Grossklub-Angebot lockt, ein
  // verweigerter Wechsel kostet Moral (baut sich ueber gebuchte Spieltage ab). Jede Zeile traegt genau die gebuchten Punkte; ohne Angebot leer.
  for (const zeile of auslandsMoralZeilen(gameState, player, team.teamId)) {
    morale += zeile.valueDelta;
    addReason(reasons, zeile.reasonId, zeile.label, zeile.valueDelta, "auslandsangebot");
  }

  // NEID (31.12., lib/morale/neid.ts): kleine Delle, solange der Anlass frisch ist.
  for (const zeile of neidZeilen(gameState, player.id, team.teamId)) {
    morale += zeile.wert;
    addReason(reasons, zeile.reasonId, zeile.label, zeile.wert, "contract");
  }
  // TRANSFERLISTE (22.12., lib/morale/listen-stimmung.ts, Stempel `listenStimmung`): wer gelistet wird, ist gekraenkt oder froh; viele Gelistete
  // verunsichern die uebrigen. Jede Zeile traegt genau die gebuchten Punkte; ohne Liste leer.
  for (const zeile of listenStimmungZeilen(gameState, player.id, team.teamId)) {
    morale += zeile.valueDelta;
    addReason(reasons, zeile.reasonId, zeile.label, zeile.valueDelta, "transferliste");
  }

  // Team-Kapitän: Moral-Schub für den amtierenden Kapitän, Malus für einen abgesetzten Ego-Kapitän.
  // Es zählt nur der tatsächlich benannte (persistierte) Kapitän, nicht ein rechnerischer Vorschlag.
  const currentCaptain = (gameState.teamCaptains ?? []).find(
    (entry) => entry.seasonId === gameState.season.id && entry.teamId === team.teamId,
  );
  if (currentCaptain && currentCaptain.playerId === player.id) {
    morale += 6;
    addReason(reasons, "team_captain_role_boost", "Trägt die Kapitänsbinde", 6, "team_captain");
  } else if (currentCaptain?.wechsel?.vonPlayerId === player.id && kapitaensProfilAktiv(gameState)) {
    // Mitten in der Saison abgesetzt (Regel "profil"): −5, mit Ego-Trait wie zur Saisonpause −12 bzw. −15; bis Saisonende.
    const deposedDelta = hasTrait(player, "egomaniac") || hasTrait(player, "diva") ? -15 : hasTrait(player, "ambitious") || hasTrait(player, "eloquent") ? -12 : -5;
    morale += deposedDelta;
    addReason(reasons, "team_captain_deposed", abgesetztText(player), deposedDelta, "team_captain");
  } else {
    const priorCaptain = findPreviousSeasonTeamCaptain(gameState, team.teamId);
    if (priorCaptain && priorCaptain.playerId === player.id) {
      // Abgesetzt: nur wenn der Spieler sich selbst fuer Kapitaensmaterial haelt (Ego-/Anspruchs-Traits).
      const deposedDelta =
        hasTrait(player, "egomaniac") || hasTrait(player, "diva")
          ? -15
          : hasTrait(player, "ambitious") || hasTrait(player, "eloquent")
            ? -12
            : 0;
      if (deposedDelta < 0) {
        morale += deposedDelta;
        addReason(reasons, "team_captain_deposed", "Als Kapitaen abgesetzt", deposedDelta, "team_captain");
      }
    }
  }

  morale = roundValue(clamp(50 + (morale - 50) * MORAL_SKALA_FAKTOR, 0, 100));
  // MARKETING (22.11., docs/design/marketing-22-11.md 4.2): der Spieler-Anteil am Werbegeld hebt die Moral um +2/+4/+6/+8, als fester
  // Zuschlag NACH der Streckung (gezeigt = gebucht: die Zeile traegt genau diese Punkte). Der Team-Anteil rechnet mit der Moral VOR
  // dem Zuschlag (`morale` hier), sonst zoege sich der Wert selbst hoch. Im `moralOhneWerbung`-Lauf entfaellt der Zuschlag ganz.
  if (!ohneWerbungLauf && marketingAktiv(gameState)) {
    const zuschlag = marketingMoralZuschlag(gameState, team.teamId, player.id);
    if (zuschlag !== 0) {
      morale = roundValue(clamp(morale + zuschlag, 0, 100));
      addReason(reasons, "marketing_werbevertraege", "Werbeverträge", zuschlag, "marketing");
    }
  }
  // MEDAILLEN (22.11., docs/design/finanzen-posten-22-11.md g.1): wer Medaillen mit Ehrgeiz-/Ruhm-Trait geholt hat, geht gestaerkt in die naechste
  // Zeit (hoechstens +10). Nur Spieler mit solchem Trait tragen einen Eintrag; die Zeile traegt genau diese Punkte (gezeigt = gebucht).
  if (medaillenAktiv(gameState)) {
    const medaille = medaillenMoralZuschlag(gameState, player.id);
    if (medaille && medaille.punkte > 0) {
      morale = roundValue(clamp(morale + medaille.punkte, 0, 100));
      addReason(reasons, "medaillen", medaille.text, medaille.punkte, "medaillen");
    }
  }
  // AWARDS (29.11., lib/awards/awards-wirkung.ts, Konzept 11.4): wer einen Spieler-Award geholt hat, geht gestaerkt in die naechste Zeit
  // (hoechstens +12). Nur mit gueltigem Stempel; die Zeile traegt genau diese Punkte (gezeigt = gebucht).
  const award = awardsMoralZuschlag(gameState, player.id);
  if (award && award.punkte > 0) {
    morale = roundValue(clamp(morale + award.punkte, 0, 100));
    addReason(reasons, "awards", award.text, award.punkte, "awards");
  }
  // TEAM-STIMMUNG (07.12., lib/morale/team-stimmung-wuensche.ts, Regel `trainingsWunsch` "neu"): je mehr Intensitaetswuensche im Kader
  // erfuellt sind, desto mehr Moral fuer alle (+1 / +2, fester Zuschlag nach der Streckung). Die Zeile traegt genau diese Punkte, die
  // Trainingsseite liest dieselbe Funktion (gezeigt = gebucht).
  const stimmung = teamStimmungAusWuenschen(gameState, team.teamId);
  if (stimmung.moral !== 0) {
    morale = roundValue(clamp(morale + stimmung.moral, 0, 100));
    addReason(
      reasons,
      "team_stimmung_wuensche",
      `Team-Stimmung: ${stimmung.erfuellt} von ${stimmung.mitWunsch} Trainingswünschen erfüllt`,
      stimmung.moral,
      "training",
    );
  }
  // FREUNDE UND RIVALEN IM KADER (26.12., lib/morale/freundschaft-moral.ts, Teil `freundschaft-moral`): fester Zuschlag nach der
  // Streckung, die Zeile traegt genau diese Punkte.
  const freundschaft = freundschaftStandZeilen(gameState, player.id, team.teamId);
  for (const zeile of freundschaft) {
    morale = roundValue(clamp(morale + zeile.valueDelta, 0, 100));
    addReason(reasons, zeile.reasonId, zeile.label, zeile.valueDelta, zeile.source);
  }
  const visibleMood = getVisibleMood(morale);
  const contractIntent = getContractIntent(morale, player);
  const moraleSalaryModifier = getMoraleSalaryModifier({
    morale,
    player,
    currentSalary: rosterEntry.salary,
    renewalSalaryPreview: input.renewalSalaryPreview,
  });
  const moraleContractLengthLimit = getContractLengthLimit(morale, player);
  const moraleRenewalRisk = roundValue(clamp(100 - morale + (contractIntent === "refuses_extension" ? 15 : 0), 0, 100));

  if (contractIntent === "refuses_extension") warnings.push("morale_refuses_extension_risk");
  if (contractIntent === "considering_exit") warnings.push("morale_exit_risk");
  if (moraleContractLengthLimit != null) warnings.push("morale_limits_contract_length");

  return {
    playerId: player.id,
    teamId: team.teamId,
    morale,
    visibleMood,
    smiley: getSmiley(visibleMood),
    moodLabel: getMoodLabel(visibleMood),
    lastUpdatedSeasonId: gameState.season.id,
    reasons: groessteGruende(reasons),
    contractIntent,
    moraleSalaryModifier,
    moraleContractLengthLimit,
    moraleRenewalRisk,
    suggestedActions: getSuggestedActions({ morale, intent: contractIntent, player }),
    warnings,
    source: "computed_preview",
  };
}

export const MORALE_REFUSES_FORMER_TEAM = "morale_refuses_former_team";
export const MORALE_FORMER_TEAM_HOSTILE = "morale_former_team_hostile";
export const MORALE_FORMER_TEAM_LOYAL_RETURN = "morale_former_team_loyal_return";

export type FreeAgentTeamDisposition = {
  applies: boolean;
  storedTeamId: string | null;
  morale: number | null;
  salaryMultiplier: number;
  blockingReason: string | null;
  warnings: string[];
};

export function assessFreeAgentDispositionTowardTeam(input: {
  gameState: GameState;
  playerId: string;
  teamId: string;
}) {
  const player = input.gameState.players.find((entry) => entry.id === input.playerId) ?? null;
  if (!player) {
    return {
      applies: false,
      storedTeamId: null,
      morale: null,
      salaryMultiplier: 1,
      blockingReason: null,
      warnings: [],
    } satisfies FreeAgentTeamDisposition;
  }

  const stored = getStoredMorale(input.gameState, input.playerId, input.teamId);
  if (!stored || stored.teamId !== input.teamId) {
    return {
      applies: false,
      storedTeamId: stored?.teamId ?? null,
      morale: null,
      salaryMultiplier: 1,
      blockingReason: null,
      warnings: [],
    } satisfies FreeAgentTeamDisposition;
  }

  // Free agents keep stronger memory toward their last team than the roster carry blend uses elsewhere.
  const morale =
    (stored.inactiveSeasons ?? 0) > 0
      ? roundValue(clamp(stored.morale, 0, 100))
      : normalizeCarryOverMorale(stored, input.gameState.season.id, input.teamId).morale;
  const warnings: string[] = [];
  let salaryMultiplier = 1;
  let blockingReason: string | null = null;

  if (morale < 22 && !hasTrait(player, "loyal")) {
    blockingReason = MORALE_REFUSES_FORMER_TEAM;
  } else if (morale < 34) {
    salaryMultiplier = 1.18;
    warnings.push(MORALE_FORMER_TEAM_HOSTILE);
  } else if (morale >= 75) {
    salaryMultiplier = 0.94;
    warnings.push(MORALE_FORMER_TEAM_LOYAL_RETURN);
  }

  return {
    applies: true,
    storedTeamId: stored.teamId,
    morale,
    salaryMultiplier,
    blockingReason,
    warnings,
  } satisfies FreeAgentTeamDisposition;
}

export function applyMoraleToSalary(baseSalary: number | null | undefined, morale: PlayerMoraleAssessment | null | undefined) {
  if (baseSalary == null || !Number.isFinite(baseSalary)) return null;
  return roundValue(baseSalary * (morale?.moraleSalaryModifier ?? 1), 2);
}

export function buildPlayerMoraleAudit(gameState: GameState) {
  const rows = gameState.rosters
    .map((entry) => assessPlayerMorale({ gameState, playerId: entry.playerId, teamId: entry.teamId }))
    .filter((entry): entry is PlayerMoraleAssessment => Boolean(entry));
  const criticalRows = rows.filter((entry) => entry.visibleMood === "angry" || entry.visibleMood === "unhappy");
  const refusalRiskRows = rows.filter((entry) => entry.contractIntent === "refuses_extension" || entry.contractIntent === "considering_exit");
  return {
    generatedAt: new Date().toISOString(),
    seasonId: gameState.season.id,
    totalPlayers: rows.length,
    averageMorale: rows.length ? roundValue(rows.reduce((sum, entry) => sum + entry.morale, 0) / rows.length, 1) : null,
    criticalCount: criticalRows.length,
    refusalRiskCount: refusalRiskRows.length,
    rows,
  };
}
