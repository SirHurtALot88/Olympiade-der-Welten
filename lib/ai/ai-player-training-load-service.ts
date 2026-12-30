import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { altersTrainingFaktorFuer } from "@/lib/verletzung/alters-training-risiko";
import { altersRisikoFuer } from "@/lib/resolve/alters-risiko";
import { nachwuchsTalentIds } from "@/lib/ai/ki-nachwuchs";
import { kiKlubPflegeAktivFuer } from "@/lib/resolve/ki-klub-pflege";
import { pflegeFall } from "@/lib/morale/wechsel-pflege";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { trainingsHaerteAktivFuer } from "@/lib/resolve/trainings-haerte";
import { WACHSTUMS_HAERTE } from "@/lib/training/wachstums-kurve";
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { evaluateAiNeeds } from "@/lib/ai/aiNeedsEngine";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { getFacilityLevel, getRecoveryTrainingFatigueReductionPct, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { getCachedPlayerSeasonPerformanceMap } from "@/lib/foundation/player-season-performance";
import {
  MATCHDAY_FATIGUE_LOAD,
  getInjuryRiskPercent,
  getPlayerActiveRecoveryCredit,
} from "@/lib/fatigue/fatigue-injury-service";
import { buildTrainingModeDemand } from "@/lib/training/training-mode-demand-service";
import { resolvePlayerPotentialScoreFromGameState } from "@/lib/scouting/player-attribute-ceiling-service";
import { deriveAttributeAffinityProfile } from "@/lib/training/training-levelup-service";
import { normalizeProgressionClassName, type ProgressionClassName } from "@/lib/training/class-progression-config";
import { FATIGUE_LOAD_BY_MODE } from "@/lib/training/training-mode-presentation";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import { resolveFatigueRestFloor, shouldRestForFatigue } from "@/lib/fatigue/fatigue-rest-propensity";
import { resolveMatchdayPlayerDemand } from "@/lib/fatigue/matchday-player-demand";

export type AiTeamTrainingIntensity = "light" | "normal" | "hard";

function trainingIntensityToMode(intensity: AiTeamTrainingIntensity): PlayerTrainingMode {
  if (intensity === "light") return "leicht";
  if (intensity === "hard") return "hart";
  return "mittel";
}

export type AiPlayerTrainingLoadPlan = {
  playerId: string;
  playerName: string;
  selectedMode: PlayerTrainingMode;
  teamBaselineMode: PlayerTrainingMode;
  appearances: number;
  completedMatchdays: number;
  rosterRank: number;
  currentFatigue: number;
  currentInjuryRiskPercent: number;
  projectedInjuryRiskPercent: number;
  needsLineupRest: boolean;
  trainingDemandPreferred: PlayerTrainingMode | null;
  reasons: string[];
};

function clampFatigue(value: number) {
  return Math.max(0, Math.min(100, Number(value.toFixed(2))));
}

function stableTrainingLoadHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function countCompletedMatchdays(gameState: GameState) {
  const currentMatchdayId = gameState.matchdayState.matchdayId;
  const index = gameState.season.matchdayIds?.findIndex((entry) => entry === currentMatchdayId) ?? -1;
  if (index >= 0) {
    return index + 1;
  }
  const resolved = gameState.matchdayState.resolvedFixtureIds?.length ?? 0;
  return Math.max(1, resolved);
}

function buildRosterRankMap(gameState: GameState, teamId: string, rosterEntries: RosterEntry[]) {
  const playersById = new Map(gameState.players.map((player) => [player.id, player] as const));
  const ranked = rosterEntries
    .map((entry) => {
      const player = playersById.get(entry.playerId);
      if (!player) return null;
      const score =
        (player.ovr ?? player.rating ?? 0) +
        Object.values(player.disciplineRatings ?? {}).reduce((sum, value) => sum + value, 0) / 20;
      return { playerId: entry.playerId, score };
    })
    .filter((entry): entry is { playerId: string; score: number } => Boolean(entry))
    .sort((left, right) => right.score - left.score);

  return new Map(ranked.map((entry, index) => [entry.playerId, index + 1] as const));
}

function isHeavyStarter(input: { appearances: number; completedMatchdays: number; rosterRank: number }) {
  return (
    (input.appearances >= 7 && input.completedMatchdays >= 8) ||
    (input.rosterRank <= 3 && input.appearances >= Math.max(4, input.completedMatchdays - 2))
  );
}

function isLikelyStarter(input: { appearances: number; rosterRank: number; completedMatchdays: number }) {
  return input.rosterRank <= 3 || input.appearances >= Math.max(6, input.completedMatchdays - 2);
}

/**
 * Star / high-value lean in [0, 0.6] for the fatigue-rest countermeasure: how much
 * earlier this asset should be spared. Franchise players (high rating/value, top of the
 * depth chart) rest earlier; squad filler stays near the base fatigue curve.
 */
function computeFatigueRestValueLean(player: Player, rosterRank: number): number {
  const rating = player.ovr ?? player.rating ?? 0;
  const ratingLean = Math.max(0, Math.min(0.32, (rating - 70) / 60));
  const marketValue = player.marketValue ?? player.displayMarketValue ?? 0;
  const valueLean = Math.max(0, Math.min(0.18, marketValue / 250));
  const rankLean = rosterRank <= 3 ? 0.16 : rosterRank <= 6 ? 0.08 : 0;
  return Math.min(0.6, ratingLean + valueLean + rankLean);
}

/** Nachwuchs trainiert bis zu diesem Verletzungsrisiko (in %) hart, dieselbe Schwelle wie beim Hart-Wunsch. */
const NACHWUCHS_HART_RISIKO_MAX = 18;

type TeamAxis = "pow" | "spe" | "men" | "soc";

const CLASS_AXIS_HINTS: Partial<Record<ProgressionClassName, TeamAxis[]>> = {
  Berserker: ["pow"],
  Warlord: ["pow", "soc"],
  Tank: ["pow"],
  Sprinter: ["spe"],
  Rogue: ["spe"],
  Charger: ["spe"],
  Mage: ["men"],
  Overseer: ["men"],
  Templar: ["soc"],
  Bard: ["soc"],
  Hero: ["soc"],
  Badass: ["pow"],
  Tactician: ["men"],
};

function scorePlayerGapAxisFit(player: Player, gapAxes: TeamAxis[]) {
  if (gapAxes.length === 0) {
    return 0;
  }

  const playerClass = normalizeProgressionClassName(player.className);
  const classAxes = playerClass ? (CLASS_AXIS_HINTS[playerClass] ?? []) : [];
  const coreStats = player.coreStats ?? { pow: 0, spe: 0, men: 0, soc: 0 };

  return gapAxes.reduce((score, axis) => {
    let axisScore = (coreStats[axis] ?? 0) / 100;
    if (classAxes.includes(axis)) {
      axisScore += 0.35;
    }
    return score + axisScore;
  }, 0);
}

function resolveGapAwareTrainingMode(input: {
  player: Player;
  teamBaselineMode: PlayerTrainingMode;
  gapAxes: TeamAxis[];
  gmAxisBoost: number;
  rosterRank: number;
  appearances: number;
  evaluateMode: (mode: PlayerTrainingMode) => number;
}): PlayerTrainingMode | null {
  if (input.gapAxes.length === 0 || input.gmAxisBoost < 0.12) {
    return null;
  }

  const gapFit = scorePlayerGapAxisFit(input.player, input.gapAxes);
  if (gapFit < 0.45) {
    return null;
  }

  const isDevelopmentTarget = input.rosterRank > 4 || input.appearances < 4;
  if (!isDevelopmentTarget) {
    return null;
  }

  const hardRisk = input.evaluateMode("hart");
  const mediumRisk = input.evaluateMode("mittel");
  if (input.teamBaselineMode !== "leicht" && hardRisk < 20 && gapFit + input.gmAxisBoost >= 0.85) {
    return "hart";
  }
  if (mediumRisk < 16 && gapFit + input.gmAxisBoost >= 0.55) {
    return "mittel";
  }

  return null;
}

function projectedFatigueAfterMode(input: {
  fatigue: number;
  mode: PlayerTrainingMode;
  recoveryReductionPct: number;
  likelyStarter: boolean;
  /**
   * Aktive Erholung je Einsatz für diesen Trainingsmodus (`getPlayerActiveRecoveryCredit`) — die KI
   * soll mit derselben NETTO-Last rechnen, die gebucht wird (Fatigue-Plan E.1: „die KI muss die
   * schnellere Auf-/Abbau-Dynamik verstehen"). Ohne Angabe 0: bit-identisch, und genau das liefert
   * der Schalter für jeden Spielstand ausserhalb einer 20-Spieltage-Battle-Saison.
   */
  activeRecoveryCreditForMode?: (mode: PlayerTrainingMode) => number;
}) {
  const trainingLoad = FATIGUE_LOAD_BY_MODE[input.mode] * (1 - input.recoveryReductionPct / 100);
  let projected = input.fatigue + trainingLoad;
  if (input.likelyStarter) {
    const credit = input.activeRecoveryCreditForMode?.(input.mode) ?? 0;
    projected += credit === 0 ? MATCHDAY_FATIGUE_LOAD : MATCHDAY_FATIGUE_LOAD - credit;
  }
  return clampFatigue(projected);
}

function resolveModeForPlayer(input: {
  player: Player;
  teamBaselineMode: PlayerTrainingMode;
  appearances: number;
  completedMatchdays: number;
  rosterRank: number;
  recoveryCenterLevel: number;
  recoveryReductionPct: number;
  demandPreferred: PlayerTrainingMode | null;
  prevSeasonStress?: boolean;
  gapAxes?: TeamAxis[];
  gmAxisBoost?: number;
  /** Star / high-value lean for the fatigue-rest countermeasure (see computeFatigueRestValueLean). */
  restValueLean?: number;
  /** GM caution in [-1, 1]: positive = cautious (rest earlier), negative = gambler (push longer). */
  restGmCaution?: number;
  /** Rotation-depth lean in [0, 0.4]: extra willingness to rest when the squad has cover. */
  restDepthLean?: number;
  /**
   * Kadergroessen-abhaengiger Fatigue-Boden (siehe resolveFatigueRestFloor). Duenne Kader
   * bekommen einen niedrigeren Boden und werden daher frueher auf "leicht" geschont.
   */
  restFloor?: number;
  /** Deterministic seed per (player, matchday) for the stable rest roll. */
  restSeed?: string;
  /** Siehe `projectedFatigueAfterMode` — aktive Erholung je Modus, 0 wo der Schalter aus ist. */
  activeRecoveryCreditForMode?: (mode: PlayerTrainingMode) => number;
  /** Stempel `kiNachwuchs`: Talent eines KI-Klubs. */
  nachwuchs?: boolean;
  /** Stempel `kiKlubPflege`. */
  stammFrischNormal?: boolean;
}): Pick<AiPlayerTrainingLoadPlan, "selectedMode" | "projectedInjuryRiskPercent" | "needsLineupRest" | "reasons"> {
  const fatigue = input.player.fatigue ?? 0;
  const currentRisk = getInjuryRiskPercent(fatigue);
  const heavyStarter = isHeavyStarter({
    appearances: input.appearances,
    completedMatchdays: input.completedMatchdays,
    rosterRank: input.rosterRank,
  });
  const likelyStarter = isLikelyStarter({
    appearances: input.appearances,
    rosterRank: input.rosterRank,
    completedMatchdays: input.completedMatchdays,
  });
  const reasons: string[] = [];

  // --- Fatigue-Schoner countermeasure: fatigue-scaled LIGHT training + lineup rest ---
  // A fatigued player — stars earliest — is probabilistically moved to LIGHT ("leicht")
  // training and flagged for lineup rest (which the legacy lineup engine reads via
  // playerNeedsLineupRestFromTrainingLoad to bench/spare them in disciplines). Probability
  // rises with fatigue, is star-protective, GM-caution and rotation-depth aware, and is
  // deterministic per (player, matchday). This only ever LIGHTENS load; when the roll does
  // not fire the critical-fatigue safety net below still catches extreme cases.
  if (input.restSeed) {
    const restDecision = shouldRestForFatigue({
      fatigue,
      valueLean: input.restValueLean,
      caution: input.restGmCaution,
      depthLean: input.restDepthLean,
      floor: input.restFloor,
      seed: input.restSeed,
    });
    if (restDecision.rest) {
      reasons.push(
        `Fatigue-Schoner: leicht + Schonen (Fatigue ${Math.round(fatigue)}, p=${restDecision.probability.toFixed(2)})`,
      );
      return {
        selectedMode: "leicht",
        projectedInjuryRiskPercent: getInjuryRiskPercent(
          projectedFatigueAfterMode({
            fatigue,
            mode: "leicht",
            recoveryReductionPct: input.recoveryReductionPct,
            likelyStarter,
            activeRecoveryCreditForMode: input.activeRecoveryCreditForMode,
          }),
        ),
        needsLineupRest: true,
        reasons,
      };
    }
  }

  if ((fatigue >= 85 || currentRisk >= 25) && (heavyStarter || likelyStarter || fatigue >= 92)) {
    reasons.push("kritische Fatigue/Verletzungsgefahr → leicht + Pause");
    return {
      selectedMode: "leicht",
      projectedInjuryRiskPercent: getInjuryRiskPercent(
        projectedFatigueAfterMode({
          fatigue,
          mode: "leicht",
          recoveryReductionPct: input.recoveryReductionPct,
          likelyStarter,
          activeRecoveryCreditForMode: input.activeRecoveryCreditForMode,
        }),
      ),
      needsLineupRest: true,
      reasons,
    };
  }

  const evaluateMode = (mode: PlayerTrainingMode) =>
    getInjuryRiskPercent(
      projectedFatigueAfterMode({
        fatigue,
        mode,
        recoveryReductionPct: input.recoveryReductionPct,
        likelyStarter,
        activeRecoveryCreditForMode: input.activeRecoveryCreditForMode,
      }),
    );

  // KI_NACHWUCHS (22.12.): wen der Klub als Nachwuchs haelt, der trainiert hart, solange das Verletzungsrisiko vertretbar ist. Schonen und kritische Fatigue (oben) gehen vor.
  if (input.nachwuchs) {
    const hardRisk = evaluateMode("hart");
    if (hardRisk < NACHWUCHS_HART_RISIKO_MAX) {
      reasons.push("Nachwuchs: hartes Training");
      return { selectedMode: "hart", projectedInjuryRiskPercent: hardRisk, needsLineupRest: false, reasons };
    }
  }

  if (input.demandPreferred === "hart") {
    const hardRisk = evaluateMode("hart");
    const canHardDirect = hardRisk < 18;
    const canHardWithRecovery =
      input.recoveryCenterLevel >= 2 && hardRisk < 25 && !likelyStarter;
    if (canHardDirect || canHardWithRecovery) {
      reasons.push(
        canHardWithRecovery
          ? "Hard-Demand mit Reha-Zentrum abgefedert"
          : "Hard-Demand bei vertretbarem Risiko",
      );
      return {
        selectedMode: "hart",
        projectedInjuryRiskPercent: hardRisk,
        needsLineupRest: hardRisk >= 18 || fatigue >= 80,
        reasons,
      };
    }
    reasons.push("Hard-Demand gedämpft wegen Einsatz-/Fatigue-Last");
    const mediumRisk = evaluateMode("mittel");
    return {
      selectedMode: "mittel",
      projectedInjuryRiskPercent: mediumRisk,
      needsLineupRest: mediumRisk >= 18 || fatigue >= 75,
      reasons,
    };
  }

  if (input.demandPreferred === "leicht") {
    reasons.push("Spieler wünscht leichteres Training");
    return {
      selectedMode: "leicht",
      projectedInjuryRiskPercent: evaluateMode("leicht"),
      needsLineupRest: fatigue >= 70,
      reasons,
    };
  }

  if (heavyStarter) {
    // KI_KLUB_PFLEGE: in einer 20-Spieltage-Saison ist fast jeder "Stamm"; wer frisch ist, trainiert dann normal statt leicht.
    const frischNormal = input.stammFrischNormal && input.teamBaselineMode === "mittel" && fatigue < 55 && currentRisk < 10;
    const mode: PlayerTrainingMode =
      input.teamBaselineMode === "hart" || fatigue >= 70 || currentRisk >= 12 || frischNormal ? "mittel" : "leicht";
    reasons.push("Stamm-/High-Usage → kein pauschales Hart-Training");
    const projected = evaluateMode(mode);
    return {
      selectedMode: mode,
      projectedInjuryRiskPercent: projected,
      needsLineupRest: projected >= 18 || fatigue >= 80,
      reasons,
    };
  }

  const benchOrProspect = input.rosterRank > 6 || input.appearances < 3;
  if (benchOrProspect && input.teamBaselineMode === "hart") {
    const hardRisk = evaluateMode("hart");
    if (hardRisk < 22) {
      reasons.push("Bank/Prospect darf härter trainieren");
      return {
        selectedMode: "hart",
        projectedInjuryRiskPercent: hardRisk,
        needsLineupRest: false,
        reasons,
      };
    }
  }

  const gapAwareMode = resolveGapAwareTrainingMode({
    player: input.player,
    teamBaselineMode: input.teamBaselineMode,
    gapAxes: input.gapAxes ?? [],
    gmAxisBoost: input.gmAxisBoost ?? 0,
    rosterRank: input.rosterRank,
    appearances: input.appearances,
    evaluateMode,
  });
  if (gapAwareMode) {
    const projected = evaluateMode(gapAwareMode);
    reasons.push(
      `Achsenlücke ${(input.gapAxes ?? []).join("/").toUpperCase()} + Klassenfit → ${gapAwareMode}`,
    );
    return {
      selectedMode: gapAwareMode,
      projectedInjuryRiskPercent: projected,
      needsLineupRest: projected >= 18 || fatigue >= 75,
      reasons,
    };
  }

  if (
    benchOrProspect &&
    stableTrainingLoadHash(`${input.player.id}:signature-training-load`) % 100 < 35
  ) {
    const affinity = deriveAttributeAffinityProfile(input.player);
    const mediumRisk = evaluateMode("mittel");
    const hardRisk = evaluateMode("hart");
    if (hardRisk < 20 && input.teamBaselineMode !== "leicht") {
      reasons.push(`Signature-Entwicklung (${affinity.signatureAttributes.join(", ")}) → hart`);
      return {
        selectedMode: "hart",
        projectedInjuryRiskPercent: hardRisk,
        needsLineupRest: false,
        reasons,
      };
    }
    if (mediumRisk < 16 && input.teamBaselineMode === "hart") {
      reasons.push(`Signature-Entwicklung (${affinity.signatureAttributes.join(", ")}) → mittel`);
      return {
        selectedMode: "mittel",
        projectedInjuryRiskPercent: mediumRisk,
        needsLineupRest: false,
        reasons,
      };
    }
  }

  const baselineMode =
    input.prevSeasonStress && input.teamBaselineMode === "hart"
      ? "mittel"
      : input.prevSeasonStress && input.teamBaselineMode === "mittel"
        ? "leicht"
        : input.teamBaselineMode;
  if (baselineMode !== input.teamBaselineMode) {
    reasons.push("Vorsaison-Belastung deckelt Team-Baseline");
  }

  const selectedMode =
    baselineMode === "hart" && (fatigue >= 55 || currentRisk >= 10)
      ? "mittel"
      : baselineMode;
  reasons.push(`Team-Baseline ${selectedMode}`);
  const projected = evaluateMode(selectedMode);
  return {
    selectedMode,
    projectedInjuryRiskPercent: projected,
    needsLineupRest: projected >= 20 || fatigue >= 78,
    reasons,
  };
}

/**
 * TRAININGSHAERTE (22.12., Stempel `trainingsHaerte`): die KI waehlt "hart" nie, wo es nichts bringt (muede, ab 30 kaum noch Zuwachs),
 * und gibt frischen jungen Ersatzleuten "hart", weil dort die hoehere Zielhoehe wirklich etwas bringt. Schonen ("leicht") bleibt unberuehrt.
 */
function passeAnTrainingsHaerteAn<T extends { selectedMode: PlayerTrainingMode; needsLineupRest: boolean; projectedInjuryRiskPercent: number; reasons: string[] }>(
  plan: T,
  lage: { fatigue: number; alter: number | null; bankOderTalent: boolean; wunschLeicht: boolean; hartRisiko: number; ehrgeizImAlter?: boolean },
): T {
  const zuAlt = lage.alter != null && lage.alter >= 30;
  if (zuAlt && lage.ehrgeizImAlter && plan.selectedMode !== "leicht" && !plan.needsLineupRest && lage.fatigue < WACHSTUMS_HAERTE.muedeAb && lage.hartRisiko < 18) {
    return { ...plan, selectedMode: "hart", projectedInjuryRiskPercent: lage.hartRisiko, reasons: [...plan.reasons, "Ehrgeizig im Alter: will es wissen → hart"] };
  }
  if (plan.selectedMode === "hart" && (lage.fatigue >= WACHSTUMS_HAERTE.muedeAb || zuAlt)) {
    return { ...plan, selectedMode: "mittel", reasons: [...plan.reasons, zuAlt ? "Ab 30 bringt Hart kaum etwas → mittel" : "Müde: Hart bringt nichts dazu → mittel"] };
  }
  const jung = lage.alter != null && lage.alter <= 27;
  if (plan.selectedMode === "mittel" && jung && lage.bankOderTalent && !lage.wunschLeicht && !plan.needsLineupRest && lage.fatigue < 30 && lage.hartRisiko < 18) {
    return { ...plan, selectedMode: "hart", projectedInjuryRiskPercent: lage.hartRisiko, reasons: [...plan.reasons, "Jung und frisch auf der Bank → hart"] };
  }
  return plan;
}

export function buildTeamPlayerTrainingLoadPlans(input: {
  gameState: GameState;
  teamId: string;
  teamBaselineIntensity: AiTeamTrainingIntensity;
  prevSeasonStress?: boolean;
}): AiPlayerTrainingLoadPlan[] {
  const teamBaselineMode = trainingIntensityToMode(input.teamBaselineIntensity);
  const rosterEntries = input.gameState.rosters.filter((entry) => entry.teamId === input.teamId);
  const playersById = new Map(input.gameState.players.map((player) => [player.id, player] as const));
  const performanceMap = getCachedPlayerSeasonPerformanceMap(input.gameState);
  const completedMatchdays = countCompletedMatchdays(input.gameState);
  const rosterRankByPlayerId = buildRosterRankMap(input.gameState, input.teamId, rosterEntries);
  const facilities = getTeamFacilityState(input.gameState, input.teamId);
  const recoveryCenterLevel = getFacilityLevel(facilities, "recovery_center");
  const recoveryReductionPct = getRecoveryTrainingFatigueReductionPct(facilities);
  const teamNeeds = evaluateAiNeeds(input.gameState, input.teamId);
  const gapAxes = teamNeeds.uncoveredNeedAxes.slice(0, 2);
  const gm = getTeamGeneralManager(input.gameState, input.teamId);
  const gmAxisBoost =
    gapAxes.length > 0
      ? Math.max(
          gapAxes.includes("pow") ? (gm?.profile.pow ?? 5) / 10 : 0,
          gapAxes.includes("spe") ? (gm?.profile.spe ?? 5) / 10 : 0,
          gapAxes.includes("men") ? (gm?.profile.men ?? 5) / 10 : 0,
          gapAxes.includes("soc") ? (gm?.profile.soc ?? 5) / 10 : 0,
        )
      : 0;
  // Fatigue-Schoner countermeasure leans (team-level, applied per player below).
  const gmRiskTolerance = gm?.profile.bias.riskTolerance ?? 5;
  const restGmCaution = Math.max(-1, Math.min(1, (5 - gmRiskTolerance) / 5));
  const team = input.gameState.teams.find((entry) => entry.teamId === input.teamId);
  const rosterOptTarget = team?.rosterOptTarget ?? 6;
  const restDepthLean = Math.max(
    0,
    Math.min(0.4, (rosterEntries.length - rosterOptTarget) / Math.max(1, rosterOptTarget * 2)),
  );
  // Kadergroessen-abhaengiger Fatigue-Boden: duenne Kader (wenig Ersatz ueber den Startplaetzen)
  // schonen frueher auf "leicht", damit nicht der ganze Kader gleichzeitig in Fatigue laeuft.
  //
  // DER SPIELTAGSBEDARF WIRD JETZT DURCHGEREICHT. Ohne ihn fiel die Schwelle auf eine feste 7
  // zurueck — und weil kein Aufrufer den echten Wert lieferte, war diese 7 nicht der Notnagel,
  // sondern die Regel. Ein Spieltag verlangt aber die SUMME beider Disziplinen (4 bis 12), und
  // ein Neunmannkader an einem Elferspieltag galt damit als „zwei Ersatzspieler": er bekam einen
  // Boden von 37 statt der 32 fuer duenne Kader und schonte zu spaet.
  const restFloor = resolveFatigueRestFloor({
    rosterSize: rosterEntries.length,
    startingSlots:
      resolveMatchdayPlayerDemand(input.gameState, input.gameState.matchdayState.matchdayId) ?? undefined,
  });
  const restMatchdayId = input.gameState.matchdayState.matchdayId;
  const currentSchedule =
    input.gameState.seasonState.disciplineSchedule?.find(
      (entry) => entry.matchdayId === input.gameState.matchdayState.matchdayId,
    ) ?? null;
  const demandContext = {
    seasonId: input.gameState.season.id,
    teamId: input.teamId,
    matchdayIndex: currentSchedule?.matchdayIndex ?? null,
  };

  const haerteAktiv = trainingsHaerteAktivFuer(input.gameState, restMatchdayId);
  const talente = nachwuchsTalentIds(input.gameState, input.teamId);

  return rosterEntries
    .map((entry) => {
      const player = playersById.get(entry.playerId);
      if (!player) return null;
      const appearances = performanceMap.get(player.id)?.appearances ?? 0;
      const rosterRank = rosterRankByPlayerId.get(player.id) ?? rosterEntries.length;
      const demand = buildTrainingModeDemand({
        context: demandContext,
        player: {
          ...player,
          // Eine Quelle: Potenzial aus dem Record statt aus dem Import-Altfeld player.potential.
          potentialScore: resolvePlayerPotentialScoreFromGameState({ gameState: input.gameState, playerId: player.id }),
        },
        rosterRank,
      });
      let resolved = resolveModeForPlayer({
        player,
        teamBaselineMode,
        appearances,
        completedMatchdays,
        rosterRank,
        recoveryCenterLevel,
        recoveryReductionPct,
        demandPreferred: demand?.preferredMode ?? null,
        prevSeasonStress: input.prevSeasonStress,
        gapAxes,
        gmAxisBoost,
        restValueLean: computeFatigueRestValueLean(player, rosterRank),
        restGmCaution,
        restDepthLean,
        restFloor,
        restSeed: `${player.id}:${restMatchdayId}:fatigue-rest`,
        activeRecoveryCreditForMode: (mode) => getPlayerActiveRecoveryCredit(input.gameState, input.teamId, mode),
        nachwuchs: talente.has(player.id),
        stammFrischNormal: kiKlubPflegeAktivFuer(input.gameState, restMatchdayId),
      });
      const fatigue = player.fatigue ?? 0;
      if (haerteAktiv) {
        resolved = passeAnTrainingsHaerteAn(resolved, {
          fatigue,
          alter: alterVonSpieler(input.gameState, player.id),
          bankOderTalent: rosterRank > 6 || appearances < 3,
          wunschLeicht: demand?.preferredMode === "leicht",
          // ALTERS_RISIKO: wer im Alter von sich aus hart will, darf; der Aufschlag aus Alter und Haerte zaehlt ins Risiko.
          ehrgeizImAlter: altersRisikoFuer(input.gameState, restMatchdayId) === "neu" && demand?.preferredMode === "hart",
          hartRisiko: getInjuryRiskPercent(
            projectedFatigueAfterMode({ fatigue, mode: "hart", recoveryReductionPct, likelyStarter: false }),
          ) * altersTrainingFaktorFuer(input.gameState, player, "hart", restMatchdayId),
        });
      }
      // Teil `wechsel-pflege`: wen ein KI-Klub halten will und wer unzufrieden ist, trainiert nicht gegen den eigenen Wunsch und nicht hart.
      if (pflegeFall(input.gameState, input.teamId, player.id) === "halten") {
        const schonend: PlayerTrainingMode = demand?.preferredMode === "leicht" ? "leicht" : "mittel";
        if (resolved.selectedMode === "hart" || (schonend === "leicht" && resolved.selectedMode !== "leicht")) {
          resolved = { ...resolved, selectedMode: schonend, reasons: [...resolved.reasons, "Unzufrieden: der Klub nimmt Rücksicht"] };
        }
      }
      return {
        playerId: player.id,
        playerName: player.name,
        selectedMode: resolved.selectedMode,
        teamBaselineMode,
        appearances,
        completedMatchdays,
        rosterRank,
        currentFatigue: fatigue,
        currentInjuryRiskPercent: getInjuryRiskPercent(fatigue),
        projectedInjuryRiskPercent: resolved.projectedInjuryRiskPercent,
        needsLineupRest: resolved.needsLineupRest,
        trainingDemandPreferred: demand?.preferredMode ?? null,
        reasons: resolved.reasons,
      } satisfies AiPlayerTrainingLoadPlan;
    })
    .filter((entry): entry is AiPlayerTrainingLoadPlan => Boolean(entry));
}

export function buildTeamPlayerTrainingLoadPlanMap(input: {
  gameState: GameState;
  teamId: string;
  teamBaselineIntensity: AiTeamTrainingIntensity;
}) {
  return new Map(
    buildTeamPlayerTrainingLoadPlans(input).map((plan) => [plan.playerId, plan] as const),
  );
}

export function playerNeedsLineupRestFromTrainingLoad(input: {
  gameState: GameState;
  teamId: string;
  playerId: string;
  teamBaselineIntensity?: AiTeamTrainingIntensity;
}): boolean {
  const settings = input.gameState.seasonState.aiManagerTrainingSettings?.[input.teamId];
  const intensity =
    input.teamBaselineIntensity ??
    (settings?.trainingIntensity === "light"
      ? "light"
      : settings?.trainingIntensity === "hard"
        ? "hard"
        : "normal");
  // Die Aufstellungs-KI fragt je Spieler: der Plan des ganzen Kaders wird im Rechen-Merker nur einmal je Team gebaut.
  const plan = gemerktJe("trainingslast-plan", input.gameState, `${input.teamId}|${intensity}`, () =>
    buildTeamPlayerTrainingLoadPlanMap({
      gameState: input.gameState,
      teamId: input.teamId,
      teamBaselineIntensity: intensity,
    }),
  ).get(input.playerId);
  return plan?.needsLineupRest ?? false;
}

export function countTeamHardTrainingDemandPressure(gameState: GameState, teamId: string) {
  const settings = gameState.seasonState.aiManagerTrainingSettings?.[teamId];
  const intensity =
    settings?.trainingIntensity === "light"
      ? "light"
      : settings?.trainingIntensity === "hard"
        ? "hard"
        : "normal";
  const plans = buildTeamPlayerTrainingLoadPlans({
    gameState,
    teamId,
    teamBaselineIntensity: intensity,
  });
  return plans.filter(
    (plan) =>
      plan.trainingDemandPreferred === "hart" &&
      (plan.appearances >= 6 || plan.rosterRank <= 3) &&
      plan.currentFatigue >= 55,
  ).length;
}
