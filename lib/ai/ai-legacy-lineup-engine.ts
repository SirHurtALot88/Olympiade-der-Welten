import type {
  AiCaptainSelectionStatus,
  AiLegacyLineupPreview,
  AiLegacyLineupPreviewStatus,
  AiLegacyLineupSelectedPlayer,
  AiLegacyLineupSuggestion,
  AiLegacyLineupSuggestionSide,
  AiNeedAxis,
} from "@/lib/ai/ai-needs-types";
import { resolveLineupStrategyForTeam } from "@/lib/ai/ai-manager-doctrine-service";
import { playerNeedsLineupRestFromTrainingLoad } from "@/lib/ai/ai-player-training-load-service";
import { evaluateLegacyAiNeeds } from "@/lib/ai/ai-needs-engine";
import type { AiLineupStrategy } from "@/lib/data/olyDataTypes";
import { deriveTeamIdentityAxisWeightMap } from "@/lib/foundation/team-identity-settings";
import { getFatiguePerformanceMultiplier, getInjuryRiskPercent } from "@/lib/fatigue/fatigue-calibration";
import { buildLegacyLineupAggregateScore } from "@/lib/lineups/legacy-score-engine";
import { getRankToPointsValue } from "@/lib/resolve/rank-to-points";
import { seededFormJitter } from "@/lib/lineups/legacy-lineup-modifiers";
import { scoreLegacyLineupDisciplineSide } from "@/lib/lineups/legacy-score-engine";
import type { DisciplineSide, LegacyLineupEntryInput, LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { validateLegacyLineupContext } from "@/lib/lineups/legacy-lineup-validator";
import { kiPlatzwert, ordneSpielerAufPlaetze } from "@/lib/ai/ai-belastung-platzwahl";
import { kiStimmungsWert } from "@/lib/ai/ki-stimmung";
import { baueSpieltagsLage, duellGewichtVon, duellSchonAbzug, KI_DUELL_WERTE, type SpieltagsLage, type SpieltagsSeite } from "@/lib/ai/spieltags-lage";
import { KI_KRAEFTE, kiErschoepfungsVorschau, kiManagerGuete, kiRisikoKosten } from "@/lib/ai/ki-kraefte-schonen";
import { versprechenAufstellungsZug } from "@/lib/morale/versprechen-kern";
import { sollPausieren } from "@/lib/assistent/pausen-marke";
import { pflegeAufstellungsZug } from "@/lib/morale/wechsel-pflege";
import {
  istTauschEignungsverlustKlein,
  KI_TAUSCH_MIN_FRISCHE_VORTEIL,
  KI_TAUSCH_STARTER_FATIGUE,
} from "@/lib/ai/ki-schonung-reha-regeln";
import { belastungsRegelFuer } from "@/lib/fatigue/belastung-regel-stempel";
import { projiziereEinsatzErschoepfung } from "@/lib/fatigue/belastung-regel";
import { resolveSlotRolesForDiscipline } from "@/lib/lineups/matchday-slot-roles";
import { kiKraefteAktivFuer } from "@/lib/resolve/ki-kraefte";
import { MATCHDAY_FATIGUE_LOAD } from "@/lib/fatigue/fatigue-injury-service";
import { getPlayerFatigueLoadMultiplier } from "@/lib/traits/cosmetic-trait-soft-effects";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

type CaptainSuggestionCandidate = {
  disciplineId: string;
  disciplineSide: DisciplineSide;
  activePlayerId: string;
  playerId: string;
  captainName: string | null;
  estimatedContribution: number;
  warnings: string[];
};

type CaptainDecision = {
  candidate: CaptainSuggestionCandidate | null;
  status: AiCaptainSelectionStatus;
  /**
   * Echte Warnungen zum Kandidaten (Erschoepfung, fehlende Werte ...). Landet im
   * Warnungskanal der Vorschau.
   */
  warnings: string[];
  /**
   * Begruendung, WARUM der Slot gesetzt oder gespart wurde. Reines Protokoll, kein
   * Problem — laeuft ueber `captainDecisions` und faerbt keinen Status mehr ein.
   */
  decisions: string[];
};

// ===========================================================================================
// Captain-Opportunismus & Pacing
// -------------------------------------------------------------------------------------------
// Der Captain-Boost ist knapp: SEASON_CAPTAIN_SLOTS = 3 über 10 Spieltage (Manager Mode) bzw.
// BATTLE_MODE_SEASON_CAPTAIN_SLOTS = 6 über 20 Spieltage (Battle Mode, Chris 27.10. -- s.
// `getSeasonCaptainSlots()` in lib/lineups/lineup-discipline-contract.ts). Früher wurde er
// rein gierig gesetzt (jede KI klatscht ihn an Spieltag 1 rein und verbrennt alle Slots bis
// Spieltag 3). Stattdessen entscheidet die KI jetzt opportunistisch, ob sich EIN Slot HEUTE
// lohnt, gemessen an:
//   1. Ertrag/Magnitude: Der Boost bringt exakt +0.5 x finalContribution des Spielers
//      (siehe legacy-score-engine.ts). Je stärker der geboostete Spieler, desto mehr Rohpunkte.
//   2. Hebel/Leverage: Wie stark verbessert der Boost die Platzierung? Über den
//      Disziplin-Rang (teamDisciplineRanks). Hoch im umkämpften oberen Mittelfeld, gering an
//      der Tabellenspitze (schon vorne) und im aussichtslosen Keller.
//   3. Diszi-Größe: In großen Disziplinen (viele Spieler) generiert der Boost mehr Rohpunkte
//      ("den großen Weg für ein paar Extrapunkte gehen").
// Pacing ("use it but not all at once"): Früh in der Saison mit allen Slots muss die Chance
// ÜBERDURCHSCHNITTLICH sein; läuft die Saison aus (Restspieltage nähern sich Restslots), sinkt
// die Hürde Richtung 0, damit ungenutzte Slots trotzdem vergeben werden (kein ai_captain_unused).
// Alle Schwellen sind benannte Konstanten, damit der Owner sie später tunen kann.
// ===========================================================================================

// Maximal EIN neuer Captain pro Spieltag: verhindert das Verbrennen mehrerer knapper Slots
// an einem einzigen Spieltag und streut sie über die Saison.
const CAPTAIN_MAX_NEW_PER_MATCHDAY = 1;
// Basis-Hürde für den "lohnt es sich"-Ertrag (in effektiven Boost-Punkten), früh in der Saison.
const CAPTAIN_WORTHWHILE_BASE_THRESHOLD = 44;
// Die Hürde sinkt mit dem Saison-Druck, aber nie unter diesen Bruchteil der Basis.
const CAPTAIN_THRESHOLD_MIN_FRACTION = 0.15;
// Faktor des Captain-Boosts laut Score-Engine: +0.5 x finalContribution.
const CAPTAIN_RAW_BOOST_FACTOR = 0.5;
// Ab dieser Spielerzahl gilt eine Diszi als "groß" -> mehr Punkte am Tisch (rank_to_points
// haengt an der Spielerzahl), darum bleibt dieser Aufschlag bestehen.
const CAPTAIN_LARGE_DISCIPLINE_PLAYER_COUNT = 5;
const CAPTAIN_LARGE_DISCIPLINE_MULTIPLIER = 1.18;
// ---------------------------------------------------------------------------------------
// Gegenkraft dazu: in KLEINEN Diszis waehlt derselbe absolute Boost mehr Raenge, weil die
// Team-Gesamtwerte dort insgesamt niedriger liegen. Statt das ueber die Spielerzahl zu raten,
// wird der ANTEIL des Boosts am eigenen Seiten-Gesamtscore gemessen:
//
//   boostShare = rawBoost / Seiten-Gesamtscore
//
// Bei gleichmaessigem Kader ist das ~ CAPTAIN_RAW_BOOST_FACTOR / Spielerzahl (3 Spieler ->
// 0,167; 6 Spieler -> 0,083). Der Clou: hat man einen echten SPEZIALISTEN, liegt sein Beitrag
// deutlich ueber dem der Mitspieler — dann steigt der Anteil zusaetzlich, und genau dort ist
// der Captain am wertvollsten. Referenzwert entspricht einer 4er-Diszi mit gleichmaessigem
// Kader; der Multiplikator ist damit um 1 zentriert und bewusst gedeckelt (kein Hebel, nur
// eine Neigung).
const CAPTAIN_REFERENCE_BOOST_SHARE = CAPTAIN_RAW_BOOST_FACTOR / 4;
const CAPTAIN_SHARE_MULTIPLIER_MIN = 0.8;
const CAPTAIN_SHARE_MULTIPLIER_MAX = 1.35;
/** Untergrenze fuer den Nenner, damit fast leere Seiten den Anteil nicht explodieren lassen. */
const CAPTAIN_SHARE_MIN_SIDE_SCORE = 30;
// Fallback-Teamzahl für die Rang-Normierung, falls allTeamIdentities fehlt.
const CAPTAIN_DEFAULT_TOTAL_TEAMS = 32;
// Ein bester Seiten-Score darunter gilt als "schwache Seite" (Konzession möglich).
const CAPTAIN_WEAK_SIDE_STRONGEST_SCORE = 66;
// Fallback-Hebel, wenn kein Rang bekannt ist: Magnitude entscheidet allein.
const CAPTAIN_LEVERAGE_UNKNOWN_RANK = 0.85;

// ===========================================================================================
// Konzession per HARTEM Signal: die selbst gespielte negative Formkarte
// -------------------------------------------------------------------------------------------
// Die Konzessions-Erkennung darunter hing bisher an einem GERATENEN Signal ("schwache Seite +
// konservative Strategie/Tabellenkeller"). Gemeint war immer der Fall, den Chris meldet: das
// Team wirft in eine Disziplin eine Minuskarte UND setzt dort trotzdem den Kapitän — beide
// Entscheidungen einzeln richtig, zusammen heben sie sich auf. Im Live-Save (MD1, Saison 1)
// hat das Raten den Fall nicht getroffen: 9 der 22 Teams mit Kapitän hatten ihn auf genau der
// Seite, deren Formbilanz sie im selben Zug ins Minus gedrückt haben.
//
// Deshalb bekommt die Konzession jetzt das harte Signal: WELCHE Seiten heute unterm Strich
// eine negative Formbilanz haben, liefert der Aufsteller (`buildAiLegacyLineupModifiers`) —
// derselbe Rechenweg, den auch die Wertung nimmt. Der Kapitän-Slot ist knapp (3 pro Saison,
// ~20 Disziplin-Seiten): eine Seite, die das Team gerade selbst schlechter stellt, ist nie der
// beste Platz dafür.
//
// GRENZFALL, bewusst offen gelassen (Triage: "Kapitän kann in einer abgeschriebenen Diszi
// trotzdem sinnvoll sein, um einen knappen Rangverlust abzuwenden"):
//   1. Es zählt die NETTO-Formbilanz der Seite, nicht das blosse Vorhandensein einer
//      Minuskarte. Der Saisonplan darf neben eine Minuskarte eine grössere Pluskarte legen
//      (`ai-form-card-season-plan`); im Live-Save war das bei einem der 9 Teams so — die
//      Seite stand am Ende bei +42.8 Formpunkten. Wer unterm Strich AUFWERTET, gibt nichts
//      auf und darf den Kapitän behalten.
//   2. Der bestehende "use it or lose it"-Zwang (`forced`) sticht die Konzession weiterhin.
//      Genau dort — und nur dort — kostet das Sparen wirklich etwas, weil der Slot sonst
//      verfällt. Solange noch Spieltage übrig sind, ist "nicht hier" kein Verzicht, sondern
//      eine Verschiebung: derselbe Slot steht an einem Spieltag ohne selbst gewählten Malus
//      erneut zur Verfügung.
// Eine dritte Ausnahme über Beträge ("Boost grösser als Malus, also doch setzen") wurde
// verworfen: der Boost ist +0.5 x EIN Spielerbeitrag (~30 Punkte im Save), der Malus wirkt mit
// Kartenwert x Farbfaktor x Kadergrösse. Beide sind gleicher Grössenordnung, ein Betragsver-
// gleich hätte 8 der 9 Fälle unverändert gelassen und damit die Meldung nicht beantwortet.
// ===========================================================================================

// Hebel-Multiplikator aus dem Disziplin-Rang (rank 1 = stärkstes Team der Liga in der Diszi).
// Deterministisch, rein aus Rangposition; dokumentiert und beschränkt (0.28..1.15).
function getCaptainRankLeverage(rank: number | null, totalTeams: number): number {
  if (rank == null) {
    return CAPTAIN_LEVERAGE_UNKNOWN_RANK;
  }
  // Absoluter Rang-Check: Der Disziplin-LEADER (Rang 1) hat immer wenig Platzierungshebel,
  // unabhängig von der Ligagröße. Der reine Bruchteil (frac <= 0.06) trifft Rang 1 nur ab
  // >=17 Teams; in kleineren Ligen/Tests bekäme der Leader sonst fälschlich den HÖCHSTEN
  // Hebel (1.15). In der 32-Team-Produktion ist das Verhalten identisch (Rang 1 -> frac 0.031).
  if (rank <= 1) return 0.55; // Disziplin-Leader – wenig Platzierungshebel
  const frac = rank / Math.max(1, totalTeams);
  if (frac <= 0.06) return 0.55; // schon (fast) Rang 1 – wenig Platzierungshebel
  if (frac <= 0.45) return 1.15; // umkämpftes oberes Mittelfeld – höchster Hebel
  if (frac <= 0.62) return 0.8;
  if (frac <= 0.78) return 0.5;
  return 0.28; // aussichtslos schwach – Slot lieber sparen
}

function getCaptainTotalTeams(context: LegacyLineupLoadedContext): number {
  return context.allTeamIdentities?.length && context.allTeamIdentities.length > 0
    ? context.allTeamIdentities.length
    : CAPTAIN_DEFAULT_TOTAL_TEAMS;
}

function getCaptainRequiredPlayers(
  context: LegacyLineupLoadedContext,
  disciplineId: string,
  disciplineSide: DisciplineSide,
): number {
  return (
    context.disciplineSidePlayerCounts?.[`${disciplineId}::${disciplineSide}`] ??
    context.disciplinePlayerCounts[disciplineId] ??
    0
  );
}

// Stärkster Disziplin-Score der aktuell für diese Seite geplanten Spieler.
/**
 * Summe der Diszi-Scores aller auf dieser Seite aufgestellten Spieler. Nenner fuer den
 * Boost-Anteil (s. CAPTAIN_REFERENCE_BOOST_SHARE): je kleiner die Seite bzw. je dominanter
 * ein Spezialist, desto groesser der Anteil des Captain-Boosts am Gesamtergebnis.
 */
function getCaptainSideTotalScore(
  context: LegacyLineupLoadedContext,
  entries: Array<LegacyLineupEntryInput & { isCaptain: boolean }>,
  disciplineId: string,
  disciplineSide: DisciplineSide,
): number {
  return entries
    .filter((entry) => entry.disciplineId === disciplineId && entry.disciplineSide === disciplineSide)
    .reduce(
      (sum, entry) =>
        sum +
        (context.disciplineScores.find(
          (score) => score.playerId === entry.playerId && score.disciplineId === disciplineId,
        )?.score ?? 0),
      0,
    );
}

function getCaptainSideStrongestScore(
  context: LegacyLineupLoadedContext,
  entries: Array<LegacyLineupEntryInput & { isCaptain: boolean }>,
  disciplineId: string,
  disciplineSide: DisciplineSide,
): number {
  const sideEntries = entries.filter(
    (entry) => entry.disciplineId === disciplineId && entry.disciplineSide === disciplineSide,
  );
  return Math.max(
    0,
    ...sideEntries.map(
      (entry) =>
        context.disciplineScores.find(
          (score) => score.playerId === entry.playerId && score.disciplineId === disciplineId,
        )?.score ?? 0,
    ),
  );
}

// Ist das Team insgesamt unterdurchschnittlich (Tabellenkeller-Kandidat)? Nur als weiches
// Zusatzsignal für die Konzessions-Erkennung; ohne allTeamIdentities neutral (false).
function isCaptainTeamBottomTier(context: LegacyLineupLoadedContext): boolean {
  const others = context.allTeamIdentities ?? [];
  if (others.length === 0) {
    return false;
  }
  const teamTotal = context.teamIdentity.pow + context.teamIdentity.spe + context.teamIdentity.men + context.teamIdentity.soc;
  const mean =
    others.reduce((sum, entry) => sum + entry.pow + entry.spe + entry.men + entry.soc, 0) / others.length;
  return teamTotal < mean * 0.9;
}

type CaptainOpportunity = {
  side: DisciplineSide;
  candidate: CaptainSuggestionCandidate;
  opportunityScore: number;
  rawBoost: number;
  leverage: number;
  rank: number | null;
  strongestScore: number;
  /** Anteil des Boosts am Seiten-Gesamtscore (kleine Diszi / Spezialist => hoeher). */
  boostShare: number;
  /** Aus boostShare abgeleitete Neigung, um 1 zentriert und gedeckelt. */
  shareMultiplier: number;
  /**
   * NUR fuer den Vergleich der beiden Seiten: opportunityScore x shareMultiplier.
   * Bewusst NICHT fuer die Lohnt-sich-Huerde — sonst wuerde der Anteil-Effekt die Huerde
   * global senken und die Slots wanderten wieder an den Saisonanfang (gemessen: Verteilung
   * [1,1,0,...] statt gleichmaessig). Der Anteil entscheidet WOHIN der Captain geht, nicht OB
   * ein Slot ausgegeben wird.
   */
  selectionScore: number;
  isLargeDiscipline: boolean;
  isConceding: boolean;
  /** Konzession per hartem Signal: Das Team drückt diese Seite heute selbst ins Formminus. */
  concedesByNegativeFormCard: boolean;
  worthwhile: boolean;
};

// Bewertet einen Captain-Kandidaten: erwarteter effektiver Ertrag = Rohboost x Hebel x Größe,
// plus Konzessions-Erkennung (negative Formbilanz ODER schwach + konservativ/Tabellenkeller
// => Slot sparen).
function evaluateCaptainOpportunity(input: {
  context: LegacyLineupLoadedContext;
  entries: Array<LegacyLineupEntryInput & { isCaptain: boolean }>;
  candidate: CaptainSuggestionCandidate;
  effectiveThreshold: number;
  strategyConservative: boolean;
  bottomTier: boolean;
  totalTeams: number;
  /** Seiten mit negativer Netto-Formbilanz aus dem heutigen Formkarten-Zug. */
  negativeFormCardSides: ReadonlySet<DisciplineSide>;
}): CaptainOpportunity {
  const { context, entries, candidate } = input;
  // Duelle klug spielen (`kiDuell`): Rang in der eigenen Liga statt ueber alle Teams, offene Duelle zuerst.
  const lage = baueSpieltagsLage(context);
  const duell = lage?.seiten[candidate.disciplineSide];
  const totalTeams = duell?.eigenRang != null ? lage!.ligaGroesse : input.totalTeams;
  const rank = duell?.eigenRang ?? context.teamDisciplineRanks?.[candidate.disciplineId]?.rank ?? null;
  const requiredPlayers = getCaptainRequiredPlayers(context, candidate.disciplineId, candidate.disciplineSide);
  const strongestScore = getCaptainSideStrongestScore(context, entries, candidate.disciplineId, candidate.disciplineSide);
  const contribution = Number.isFinite(candidate.estimatedContribution) ? candidate.estimatedContribution : 0;
  const rawBoost = Math.max(0, contribution) * CAPTAIN_RAW_BOOST_FACTOR;
  const leverage = getCaptainRankLeverage(rank, totalTeams);
  const isLargeDiscipline = requiredPlayers >= CAPTAIN_LARGE_DISCIPLINE_PLAYER_COUNT;
  // Punkte am Tisch: grosse Diszis bringen laut rank_to_points mehr.
  const sizeMultiplier = isLargeDiscipline ? CAPTAIN_LARGE_DISCIPLINE_MULTIPLIER : 1;
  // Rang-Hebelwirkung des Boosts: sein Anteil am eigenen Seiten-Ergebnis. Klein/Spezialist
  // => groesserer Anteil => derselbe absolute Boost waehlt mehr Raenge.
  const sideTotalScore = getCaptainSideTotalScore(context, entries, candidate.disciplineId, candidate.disciplineSide);
  const boostShare = rawBoost / Math.max(CAPTAIN_SHARE_MIN_SIDE_SCORE, sideTotalScore);
  const shareMultiplier = Math.min(
    CAPTAIN_SHARE_MULTIPLIER_MAX,
    Math.max(CAPTAIN_SHARE_MULTIPLIER_MIN, boostShare / CAPTAIN_REFERENCE_BOOST_SHARE),
  );
  const opportunityScore = rawBoost * leverage * sizeMultiplier * (duell ? KI_DUELL_WERTE.kapitaen[duell.auftrag] : 1);
  const selectionScore = opportunityScore * shareMultiplier;

  // Konzession, harter Weg: Das Team spielt auf dieser Seite heute selbst eine negative
  // Formbilanz — dort ist der knappe Captain-Slot verschwendet (s. Block oben).
  const concedesByNegativeFormCard = input.negativeFormCardSides.has(candidate.disciplineSide);
  // Konzession, weicher Weg (unverändert): schwache Seite UND (konservative Aufstellung ODER
  // Tabellenkeller). Bleibt als Ergänzung stehen — sie greift auch ohne Formkarten-Zug.
  const isWeakSide =
    (rank != null && rank >= Math.ceil(totalTeams * 0.72)) || strongestScore < CAPTAIN_WEAK_SIDE_STRONGEST_SCORE;
  const isConceding = concedesByNegativeFormCard || (isWeakSide && (input.strategyConservative || input.bottomTier));

  const worthwhile = !isConceding && opportunityScore >= input.effectiveThreshold;

  return {
    side: candidate.disciplineSide,
    candidate,
    opportunityScore,
    rawBoost,
    leverage,
    rank,
    strongestScore,
    boostShare,
    shareMultiplier,
    selectionScore,
    isLargeDiscipline,
    isConceding,
    concedesByNegativeFormCard,
    worthwhile,
  };
}

function getIdentityTieBreakScore(
  context: LegacyLineupLoadedContext,
  playerId: string,
  focusAxes: AiNeedAxis[],
) {
  const player = context.rosterPlayers.find((entry) => entry.id === playerId);
  if (!player) {
    return 0;
  }

  const identity = deriveTeamIdentityAxisWeightMap(context.teamIdentity);
  const axisScores = {
    pow: player.coreStats.pow * identity.pow,
    spe: player.coreStats.spe * identity.spe,
    men: player.coreStats.men * identity.men,
    soc: player.coreStats.soc * identity.soc,
  };

  if (focusAxes.length === 0) {
    return axisScores.pow + axisScores.spe + axisScores.men + axisScores.soc;
  }

  return focusAxes.reduce((sum, axis) => sum + axisScores[axis], 0);
}

type RosterHealthSnapshot = {
  fatigue: number;
  injuryRiskPercent: number;
};

function getRosterHealth(context: LegacyLineupLoadedContext, playerId: string): RosterHealthSnapshot {
  const roster = context.rosterPlayers?.find((entry) => entry.id === playerId);
  const fatigue =
    roster?.fatigue ??
    context.fatigueByPlayerId?.[playerId]?.count ??
    0;
  // Die KI-Schwellen (8/10/12/20/25 %) sind Erschoepfungs-Schwellen an der ALTEN Kurve: sie liest bewusst nicht die angezeigte Zahl (`verletzungsQuote`),
  // sonst wuerde sie bei der hoeheren Quote deutlich frueher schonen und die Quote wieder wegbremsen.
  const injuryRiskPercent = getInjuryRiskPercent(fatigue);
  return { fatigue, injuryRiskPercent };
}

function inferLineupStrategyFromRoster(context: LegacyLineupLoadedContext): AiLineupStrategy {
  const players = context.rosterPlayers ?? [];
  const highFatigue = players.filter((player) => (player.fatigue ?? 0) >= 70).length;
  const criticalFatigue = players.filter((player) => (player.fatigue ?? 0) >= 85).length;
  const highInjuryRisk = players.filter(
    (player) => getInjuryRiskPercent(player.fatigue ?? 0) >= 12,
  ).length;
  if (criticalFatigue >= 2 || highInjuryRisk >= 3) return "avoid_injury";
  if (highFatigue >= 3) return "rotate_depth";
  return "best_score_now";
}

function resolveLineupStrategy(context: LegacyLineupLoadedContext): AiLineupStrategy {
  if (context.lineupStrategy) {
    return context.lineupStrategy;
  }
  if (context.gameState) {
    return resolveLineupStrategyForTeam(context.gameState, context.teamId);
  }
  return inferLineupStrategyFromRoster(context);
}

function getHealthLineupPenalty(strategy: AiLineupStrategy, health: RosterHealthSnapshot) {
  const { fatigue, injuryRiskPercent } = health;
  let penalty = 0;

  if (fatigue >= 85) penalty += 12;
  else if (fatigue >= 70) penalty += 9;
  else if (fatigue >= 55) penalty += 3;

  if (injuryRiskPercent >= 25) penalty += 10;
  else if (injuryRiskPercent >= 12) penalty += 5;
  else if (injuryRiskPercent >= 8) penalty += 2;

  if (strategy === "avoid_injury") {
    penalty *= 2;
    if (fatigue >= 65 || injuryRiskPercent >= 10) penalty += 14;
    if (fatigue >= 80 || injuryRiskPercent >= 20) penalty += 8;
  } else if (strategy === "rotate_depth") {
    penalty *= 1.6;
    if (fatigue >= 70) penalty += 8;
  } else if (strategy === "protect_stars" || strategy === "captain_safe") {
    if (fatigue >= 60) penalty += 4;
  }

  return penalty;
}

function playerNeedsLineupRest(context: LegacyLineupLoadedContext, playerId: string) {
  if (context.gameState) {
    return playerNeedsLineupRestFromTrainingLoad({
      gameState: context.gameState,
      teamId: context.teamId,
      playerId,
    });
  }
  const health = getRosterHealth(context, playerId);
  return health.fatigue >= 85 || health.injuryRiskPercent >= 25;
}

function getSelectionScore(
  context: LegacyLineupLoadedContext,
  playerId: string,
  rawScore: number,
  strategy: AiLineupStrategy,
) {
  if (!Number.isFinite(rawScore) || rawScore === Number.NEGATIVE_INFINITY) {
    return rawScore;
  }
  const health = getRosterHealth(context, playerId);
  const fatigueAdjusted = rawScore * getFatiguePerformanceMultiplier(health.fatigue);
  let score = fatigueAdjusted - getHealthLineupPenalty(strategy, health);
  if (playerNeedsLineupRest(context, playerId)) {
    score -= 28;
  }
  return score;
}

// ===========================================================================================
// Globale, opportunistische Kader-Zuteilung über BEIDE Disziplinen
// -------------------------------------------------------------------------------------------
// Früher wurde d1 zuerst und d2 danach befüllt ("gierig-sequenziell"): d1 schnappte sich die
// Allrounder, selbst wenn das Team dort chancenlos war, und d2 — wo das Team womöglich Rang 1
// wäre — bekam nur die Reste (reales Beispiel: Team D-P, Rang 1 in Eiskunst/d2, landete auf
// Platz 9, weil die Besten in Gewichtheben/d1 verheizt wurden). Die Reihenfolge war reine
// Aufrufreihenfolge, kein Wert-Argument.
//
// Jetzt wird die Zuteilung GLOBAL entschieden: Jeder Spieler hat pro Seite einen Nutzen
// (fatigue-/health-adjustierter selectionScore, unverändert aus getSelectionScore) und die
// Seiten haben unterschiedliche ÖKONOMISCHE Gewichte. Ein kleiner DP (Kapazitäten <= 6 pro
// Seite) maximiert die gewichtete Gesamtsumme — wer in einer Disziplin klar mehr bringt,
// geht dorthin; Differenz zählt, nicht Absolutwert.
//
// Das Seitengewicht ist bewusst KEIN Schwellen-/Bucket-System, sondern der reale marginale
// Punktwert eines Rang-Schritts aus references/sheets/rank-to-points.json:
//   - Große Disziplinen (mehr Spieler) haben größere Punktabstände -> mehr Gewicht.
//   - Die Tabelle fällt konvex ab: im Keller sind die Rang-Schritte winzig -> wo das Team
//     ohnehin chancenlos ist, lohnt kein Star; im umkämpften Bereich sind sie groß -> Invest.
// Das Strategieprofil (resolveLineupStrategy, inkl. inferLineupStrategyFromRoster-Fallback)
// skaliert, WIE stark ein Team dieser Opportunität folgt: risikofreudige Teams konzentrieren
// ihre Stars aggressiv auf die wertvolle Seite, konservative/rotierende Teams verteilen
// flacher. So verhalten sich Teams organisch unterschiedlich statt alle gleich.
// ===========================================================================================

// Die rank-to-points-Tabelle hat nur Zeilen für 2–6 Spieler und Ränge 1–32; außerhalb liefert
// getRankToPointsValue null. Defensiv klemmen statt raten — bei komplett fehlender Tabelle
// fällt die Zuteilung auf neutrale Gewichte (1) zurück und verhält sich wie reine Score-Summe.
const RANK_TABLE_MIN_PLAYER_COUNT = 2;
const RANK_TABLE_MAX_PLAYER_COUNT = 6;
const RANK_TABLE_MAX_RANK = 32;
// Gewichte bleiben nah um 1 gebunden, damit sie nur die VERTEILUNG steuern und die
// Fatigue-/Health-Penalties aus getSelectionScore nicht numerisch erdrücken.
const SIDE_WEIGHT_MIN = 0.55;
const SIDE_WEIGHT_MAX = 1.6;
// Zuteilungs-Bonus pro besetztem Slot: garantiert, dass der DP immer maximal viele Slots
// füllt (Vollständigkeit schlägt Punkt-Optimierung), bevor er über die Verteilung entscheidet.
const ALLOCATION_FILL_BONUS = 1_000_000;
// Spieler ohne Disziplin-Score füllen nur auf, wenn sonst ein Slot leer bliebe.
const ALLOCATION_MISSING_SCORE_PENALTY = 10_000;
const PAUSE_ABZUG = 100_000;

// Marginaler Punktwert eines Rang-Schritts rund um den aktuellen Rang des Teams.
// Ohne bekannten Rang: mittlere Schrittweite der ganzen Zeile (neutraler Erwartungswert).
export function getMarginalRankPointSwing(playerCount: number, rank: number | null): number | null {
  if (!Number.isFinite(playerCount) || playerCount <= 0) {
    return null;
  }
  const count = Math.min(
    RANK_TABLE_MAX_PLAYER_COUNT,
    Math.max(RANK_TABLE_MIN_PLAYER_COUNT, Math.round(playerCount)),
  );
  if (rank == null) {
    const top = getRankToPointsValue(count, 1);
    const bottom = getRankToPointsValue(count, RANK_TABLE_MAX_RANK);
    if (top == null || bottom == null) {
      return null;
    }
    return (top - bottom) / (RANK_TABLE_MAX_RANK - 1);
  }
  const clampedRank = Math.min(RANK_TABLE_MAX_RANK, Math.max(1, Math.round(rank)));
  const upRank = Math.max(1, clampedRank - 1);
  const downRank = Math.min(RANK_TABLE_MAX_RANK, clampedRank + 1);
  if (upRank === downRank) {
    return null;
  }
  const up = getRankToPointsValue(count, upRank);
  const down = getRankToPointsValue(count, downRank);
  if (up == null || down == null) {
    return null;
  }
  return (up - down) / (downRank - upRank);
}

// Wie stark folgt ein Team der ökonomischen Opportunität? Kein globaler Schalter, sondern
// abgeleitet aus der Team-Strategie (Doktrin/Kader-Zustand): risikofreudige Teams stapeln
// ihre Stars auf die wertvolle Seite, konservative verteilen flacher (Rotation/Schonung).
function getStrategyOpportunityConcentration(strategy: AiLineupStrategy): number {
  switch (strategy) {
    case "risk_high_ceiling":
      return 1.15;
    case "best_score_now":
    case "captain_star":
      return 1;
    case "protect_stars":
    case "captain_safe":
      return 0.8;
    case "develop_prospects":
      return 0.7;
    case "rotate_depth":
      return 0.6;
    case "preserve_for_later_matchday":
      return 0.5;
    case "avoid_injury":
      return 0.45;
    default:
      return 0.85;
  }
}

type SideAllocationPlan = {
  side: DisciplineSide;
  disciplineId: string | null;
  playerCount: number;
  focusAxes: AiNeedAxis[];
  rank: number | null;
  swing: number | null;
  weight: number;
};

type SideCandidate = {
  activePlayerId: string;
  playerId: string;
  score: number;
  selectionScore: number;
  hasScore: boolean;
  tieBreak: number;
  health: RosterHealthSnapshot;
  /** Eignung samt Form und Moral, soweit der Sportchef darauf achtet (`ki-stimmung.ts`); ohne den Teil = `score`. */
  stimmungsScore: number;
  /** Punkte, die Form und Moral in `selectionScore` bewegt haben. */
  stimmung: number;
  /** Zug eines offenen Versprechens (`versprechenAufstellungsZug`). */
  versprochen: number;
};

function buildSideCandidate(
  context: LegacyLineupLoadedContext,
  player: LegacyLineupLoadedContext["activePlayers"][number],
  disciplineId: string,
  focusAxes: AiNeedAxis[],
  lineupStrategy: AiLineupStrategy,
  stimmungsWert: ReturnType<typeof kiStimmungsWert>,
): SideCandidate {
  const disciplineScore = context.disciplineScores.find(
    (entry) => entry.playerId === player.playerId && entry.disciplineId === disciplineId,
  );
  const score = disciplineScore?.score ?? Number.NEGATIVE_INFINITY;
  const tieBreak = getIdentityTieBreakScore(context, player.playerId, focusAxes);
  const health = getRosterHealth(context, player.playerId);
  const versprochen = context.gameState
    ? versprechenAufstellungsZug(context.gameState, context.teamId, player.playerId, disciplineId, context.matchdayId)
    : 0;
  const stimmungsScore = stimmungsWert && Number.isFinite(score) ? stimmungsWert(player.playerId, score) : score;
  // `getSelectionScore` ist im Rohwert linear: der Stimmungs-Anteil braucht keinen zweiten (teuren) Aufruf.
  const stimmung = stimmungsWert && Number.isFinite(score) ? (stimmungsScore - score) * getFatiguePerformanceMultiplier(health.fatigue) : 0;
  // Teil `wechsel-pflege`: ein KI-Klub gibt Unzufriedenen, die er halten will, eher einen Einsatz.
  const pflege = context.gameState ? pflegeAufstellungsZug(context.gameState, context.teamId, player.playerId, context.matchdayId) : 0;
  // „Soll pausieren“: nur, wenn sonst niemand den Platz füllt (der Abzug bleibt unter dem Füll-Bonus).
  const pause = context.gameState && sollPausieren(context.gameState, context.teamId, player.playerId, context.matchdayId) ? PAUSE_ABZUG : 0;
  const baseSelectionScore = getSelectionScore(context, player.playerId, stimmungsScore, lineupStrategy) + versprochen + pflege - pause;
  // Gebundener taktischer Jitter (±5, deterministisch pro Spieler|Disziplin|
  // Spieltag): die AI wählt schon nach Fatigue-adjustiertem Erwartungswert,
  // nimmt aber nicht mehr stur die perfekt Besten — knappe Kandidaten tauschen
  // gelegentlich (etwas Abwechslung), ohne die Team-Summe nennenswert zu
  // verschenken. Fehlende Werte (−∞) bleiben unangetastet.
  const selectionScore = Number.isFinite(baseSelectionScore)
    ? baseSelectionScore + seededFormJitter(`sel|${player.playerId}|${disciplineId}|${context.matchdayId ?? ""}`, 5)
    : baseSelectionScore;

  return {
    activePlayerId: player.id,
    playerId: player.playerId,
    score,
    selectionScore,
    hasScore: disciplineScore != null,
    tieBreak,
    health,
    stimmungsScore,
    stimmung,
    versprochen,
  };
}

/**
 * Duelle klug spielen (`kiDuell`): in entschiedenen Duellen verlieren die Stammkraefte der Seite (die besten so viele, wie Plaetze
 * da sind) etwas Auswahlwert, damit Ersatz und Nachwuchs spielen. Wer ein Versprechen auf Einsaetze hat, bleibt unberuehrt.
 */
function wendeDuellSchonungAn(kandidaten: Array<SideCandidate | null>, seite: SpieltagsSeite | undefined, plaetze: number): void {
  if (!seite || plaetze <= 0) return;
  const stamm = kandidaten
    .filter((k): k is SideCandidate => k != null && k.hasScore)
    .sort((a, b) => b.stimmungsScore - a.stimmungsScore || a.playerId.localeCompare(b.playerId))
    .slice(0, plaetze);
  for (const k of stamm) {
    if (k.versprochen > 0) continue;
    k.selectionScore -= duellSchonAbzug(seite, { staerke: k.stimmungsScore, erschoepfung: k.health.fatigue });
  }
}

/**
 * Zusagen bleiben gewahrt: Form und Moral dürfen den Abstand eines Spielers mit offenem Versprechen zu keinem Mitbewerber
 * verschlechtern. Wer spielen soll, bekommt den größten Stimmungs-Zuschlag der Seite, wer pausieren soll, den kleinsten.
 */
function wahreZusagen(kandidaten: Array<SideCandidate | null>): void {
  const werte = kandidaten.filter((k): k is SideCandidate => k != null && k.hasScore);
  if (!werte.some((k) => k.stimmung !== 0)) return;
  const hoch = Math.max(...werte.map((k) => k.stimmung));
  const tief = Math.min(...werte.map((k) => k.stimmung));
  for (const k of werte) {
    if (k.versprochen > 0) k.selectionScore += hoch - k.stimmung;
    else if (k.versprochen < 0) k.selectionScore += tief - k.stimmung;
  }
}

// DP-Nutzen eines Kandidaten auf einer Seite: Füll-Bonus (Slots immer besetzen) plus
// GEWICHTETER selectionScore. Das Seitengewicht multipliziert den kompletten, bereits
// fatigue-/health-adjustierten Score — die bestehende Schonlogik bleibt damit intakt und
// wird nur relativ zwischen den Seiten skaliert.
function getAllocationUtility(candidate: SideCandidate, weight: number): number {
  if (!candidate.hasScore || !Number.isFinite(candidate.selectionScore)) {
    return ALLOCATION_FILL_BONUS - ALLOCATION_MISSING_SCORE_PENALTY + candidate.tieBreak * 1e-3;
  }
  return ALLOCATION_FILL_BONUS + candidate.selectionScore * weight + candidate.tieBreak * 1e-6;
}

// Exakte Zuteilung über beide Seiten (kleiner DP über [Spieler x d1-Slots x d2-Slots]).
// Kapazitäten sind <= 6 pro Seite, Kader ~20 Spieler -> trivial billig, aber im Gegensatz
// zur alten d1-zuerst-Heuristik global optimal bezüglich des gewichteten Nutzens.
function allocatePlayersAcrossSides(input: {
  players: Array<{ playerId: string; d1: SideCandidate | null; d2: SideCandidate | null }>;
  d1Capacity: number;
  d2Capacity: number;
  d1Weight: number;
  d2Weight: number;
}): { d1: string[]; d2: string[] } {
  const { players, d1Capacity, d2Capacity } = input;
  const n = players.length;
  const width = d2Capacity + 1;
  const cells = (d1Capacity + 1) * width;
  // dp[layer][a * width + b] = bester Gesamtnutzen mit a d1- und b d2-Zuteilungen.
  let previous = new Float64Array(cells).fill(Number.NEGATIVE_INFINITY);
  previous[0] = 0;
  // choice[i][cell]: 0 = skip, 1 = d1, 2 = d2 (für die Rückverfolgung).
  const choices: Uint8Array[] = [];

  for (let i = 0; i < n; i += 1) {
    const player = players[i]!;
    const next = new Float64Array(cells).fill(Number.NEGATIVE_INFINITY);
    const choice = new Uint8Array(cells);
    const utilityD1 = player.d1 ? getAllocationUtility(player.d1, input.d1Weight) : null;
    const utilityD2 = player.d2 ? getAllocationUtility(player.d2, input.d2Weight) : null;

    for (let a = 0; a <= d1Capacity; a += 1) {
      for (let b = 0; b <= d2Capacity; b += 1) {
        const cell = a * width + b;
        const base = previous[cell]!;
        if (base === Number.NEGATIVE_INFINITY) {
          continue;
        }
        // Option "skip" zuerst; Zuteilungen überschreiben bei striktem Gewinn. Bei exakt
        // gleichem Nutzen gewinnt deterministisch d1 vor d2 vor skip (stabil zur alten Ordnung).
        if (base > next[cell]!) {
          next[cell] = base;
          choice[cell] = 0;
        }
        if (utilityD2 != null && b < d2Capacity) {
          const target = a * width + (b + 1);
          const value = base + utilityD2;
          if (value > next[target]!) {
            next[target] = value;
            choice[target] = 2;
          }
        }
        if (utilityD1 != null && a < d1Capacity) {
          const target = (a + 1) * width + b;
          const value = base + utilityD1;
          if (value >= next[target]!) {
            next[target] = value;
            choice[target] = 1;
          }
        }
      }
    }

    choices.push(choice);
    previous = next;
  }

  // Bestes Endzustands-Ziel: maximaler Nutzen (der Füll-Bonus sorgt dafür, dass zuerst die
  // maximal mögliche Slot-Zahl erreicht wird), Ties deterministisch Richtung volle Kapazität.
  let bestCell = 0;
  let bestValue = Number.NEGATIVE_INFINITY;
  for (let a = d1Capacity; a >= 0; a -= 1) {
    for (let b = d2Capacity; b >= 0; b -= 1) {
      const cell = a * width + b;
      if (previous[cell]! > bestValue) {
        bestValue = previous[cell]!;
        bestCell = cell;
      }
    }
  }

  const d1Picked: string[] = [];
  const d2Picked: string[] = [];
  let a = Math.floor(bestCell / width);
  let b = bestCell % width;
  for (let i = n - 1; i >= 0; i -= 1) {
    const choice = choices[i]![a * width + b]!;
    if (choice === 1) {
      d1Picked.push(players[i]!.playerId);
      a -= 1;
    } else if (choice === 2) {
      d2Picked.push(players[i]!.playerId);
      b -= 1;
    }
  }

  return { d1: d1Picked, d2: d2Picked };
}

/**
 * Belastungsregel v2: verteilt die von der KI gewählten Spieler einer Seite auf Plätze (Platzwert − 0,25 × Last).
 * `platzNummern` = die echten (freien) Plätze bei Teil-Delegation; Rollen kommen immer aus der vollen Kaderzahl.
 * Rückgabe: Spieler-IDs in der Reihenfolge der Plätze.
 */
export function ordneKiSpielerAufPlaetze(input: {
  context: LegacyLineupLoadedContext;
  disciplineId: string;
  slotCount: number;
  playerIds: readonly string[];
  platzNummern?: readonly number[];
  /** Seitengewicht der Disziplin (Regel `kiKraefte`: in der wichtigeren Disziplin zählt die Stärke mehr). */
  wichtigkeit?: number;
}): string[] {
  const rosterById = new Map((input.context.rosterPlayers ?? []).map((player) => [player.id, player] as const));
  const kostenFuer = kiKraefteKosten(input.context, input.wichtigkeit ?? 1);
  return ordneSpielerAufPlaetze({
    disciplineId: input.disciplineId,
    disciplineName: getDisciplineName(input.context, input.disciplineId),
    slotCount: input.slotCount,
    altGrundlast: MATCHDAY_FATIGUE_LOAD,
    platzNummern: input.platzNummern,
    matrixStand: matrixStandFuer(input.context.gameState),
    spieler: input.playerIds.map((playerId) => {
      const roster = rosterById.get(playerId);
      return {
        playerId,
        attributeStats: roster?.attributeStats ?? null,
        lastFaktor: getPlayerFatigueLoadMultiplier({
          traitsPositive: roster?.traitsPositive ?? [],
          traitsNegative: roster?.traitsNegative ?? [],
        }),
        lastKosten: kostenFuer?.(playerId),
      };
    }),
  });
}

/** Regel `kiKraefte`: je Spieler die Risiko-Kosten einer Last, sonst `null` (dann nur das feste 0,25 × Last). */
function kiKraefteKosten(context: LegacyLineupLoadedContext, wichtigkeit: number): ((playerId: string) => (last: number) => number) | null {
  const gameState = context.gameState;
  if (!gameState || !kiKraefteAktivFuer(gameState, context.matchdayId)) return null;
  const spieltageGesamt = gameState.season?.matchdayIds?.length ?? 20;
  const spieltag = Math.max(1, (gameState.season?.matchdayIds?.indexOf(context.matchdayId) ?? -1) + 1);
  const managerGuete = kiManagerGuete(gameState, context.teamId);
  return (playerId) =>
    kiRisikoKosten({
      heute: getRosterHealth(context, playerId).fatigue,
      aktiveErholung: context.rosterPlayers?.find((entry) => entry.id === playerId)?.belastungsBasis?.aktiveErholung ?? 0,
      vorschau: kiErschoepfungsVorschau(gameState, playerId),
      spieltag,
      spieltageGesamt,
      wichtigkeit,
      managerGuete,
    });
}

/**
 * „Erst umstellen, dann ersetzen“ (Chris 22.12.): Plätze der Seite mit den heute Gewählten neu verteilen; reicht das (der Müde geht mit höchstens
 * `umstellenReichtBis` Erschöpfung aus dem Spieltag), wird er nicht gegen die Bank getauscht.
 */
function umstellenReicht(input: {
  context: LegacyLineupLoadedContext;
  disciplineId: string;
  slotCount: number;
  gewaehlt: readonly string[];
  starterId: string;
  starterFatigue: number;
  wichtigkeit: number;
}): boolean {
  if (input.gewaehlt.length < 2 || !kiKraefteAktivFuer(input.context.gameState, input.context.matchdayId)) return false;
  const reihe = ordneKiSpielerAufPlaetze({
    context: input.context,
    disciplineId: input.disciplineId,
    slotCount: input.slotCount,
    playerIds: input.gewaehlt,
    wichtigkeit: input.wichtigkeit,
  });
  const role = resolveSlotRolesForDiscipline(
    input.disciplineId,
    getDisciplineName(input.context, input.disciplineId),
    Math.max(input.slotCount, reihe.length),
    matrixStandFuer(input.context.gameState),
  )[reihe.indexOf(input.starterId)];
  const roster = input.context.rosterPlayers?.find((entry) => entry.id === input.starterId);
  if (!role || !roster) return false;
  const { last } = kiPlatzwert({
    role,
    altGrundlast: MATCHDAY_FATIGUE_LOAD,
    spieler: {
      playerId: input.starterId,
      attributeStats: roster.attributeStats ?? null,
      lastFaktor: getPlayerFatigueLoadMultiplier({ traitsPositive: roster.traitsPositive ?? [], traitsNegative: roster.traitsNegative ?? [] }),
    },
  });
  const danach = projiziereEinsatzErschoepfung({
    aktuelleFatigue: input.starterFatigue,
    last,
    aktiveErholung: roster.belastungsBasis?.aktiveErholung ?? 0,
  });
  return danach <= KI_KRAEFTE.umstellenReichtBis;
}

/**
 * R3 (docs/design/ki-schonung-reha-analyse-21-11.md): harte Tauschpruefung NACH der globalen Zuteilung.
 *
 * Die Zuteilung kennt Erschoepfung nur ueber Leistungsmultiplikator und Auswahlabzuege (3/9/12 ab Fatigue 55/70/85); ein
 * Starter bei Fatigue 45 bleibt dadurch fast immer stehen, obwohl ein frischer Ersatz kaum schlechter waere. Hier wird
 * jeder Starter ueber `KI_TAUSCH_STARTER_FATIGUE` gegen den besten BANK-Spieler getauscht, der mindestens
 * `KI_TAUSCH_MIN_FRISCHE_VORTEIL` Punkte frischer ist, nicht ruhen muss und dessen Eignung auf DIESER Seite hoechstens um
 * `KI_TAUSCH_MAX_EIGNUNGSVERLUST_ANTEIL` unter der des Starters liegt. Getauscht wird nur gegen Spieler, die an diesem
 * Spieltag auf keiner Seite stehen (kein Dreieckstausch), der Muedeste zuerst. Aendert die Zuteilung in place.
 *
 * Belastungsregel v2 (`ordneKiSpielerAufPlaetze`) laeuft danach unveraendert ueber die gewaehlten Spieler. Regel `kiKraefte`: erst umstellen, dann ersetzen
 * (`umstellenReicht`).
 */
function tauscheMuedeStarterGegenFrischeren(input: {
  context: LegacyLineupLoadedContext;
  allocation: { d1: string[]; d2: string[] };
  candidateByPlayerId: Map<string, { playerId: string; d1: SideCandidate | null; d2: SideCandidate | null }>;
  sides: Array<{ side: "d1" | "d2"; plan: SideAllocationPlan }>;
  /** Nur unter Belastungsregel v2 (sonst gibt es keine Plätze mit verschiedener Last). */
  belastungsKontext: LegacyLineupLoadedContext | null;
}): number {
  const { allocation, candidateByPlayerId } = input;
  const eingesetzt = new Set([...allocation.d1, ...allocation.d2]);
  let getauscht = 0;
  for (const { side, plan } of input.sides) {
    if (!plan.disciplineId) continue;
    const gewaehlt = allocation[side];
    const nachMuedigkeit = gewaehlt
      .map((playerId, index) => ({ playerId, index, fatigue: candidateByPlayerId.get(playerId)?.[side]?.health.fatigue ?? 0 }))
      .filter((eintrag) => eintrag.fatigue > KI_TAUSCH_STARTER_FATIGUE)
      .sort((left, right) => right.fatigue - left.fatigue || left.playerId.localeCompare(right.playerId));
    for (const starter of nachMuedigkeit) {
      const starterKandidat = candidateByPlayerId.get(starter.playerId)?.[side];
      if (!starterKandidat || !starterKandidat.hasScore) continue;
      if (
        input.belastungsKontext &&
        umstellenReicht({
          context: input.belastungsKontext,
          disciplineId: plan.disciplineId,
          slotCount: plan.playerCount,
          gewaehlt,
          starterId: starter.playerId,
          starterFatigue: starter.fatigue,
          wichtigkeit: plan.weight,
        })
      )
        continue;
      let bester: SideCandidate | null = null;
      for (const [playerId, kandidat] of candidateByPlayerId) {
        if (eingesetzt.has(playerId)) continue;
        const seite = kandidat[side];
        if (!seite || !seite.hasScore) continue;
        if (seite.health.fatigue > starter.fatigue - KI_TAUSCH_MIN_FRISCHE_VORTEIL) continue;
        if (playerNeedsLineupRest(input.context, playerId)) continue;
        if (!istTauschEignungsverlustKlein(starterKandidat.score, seite.score)) continue;
        if (
          bester == null ||
          seite.stimmungsScore > bester.stimmungsScore ||
          (seite.stimmungsScore === bester.stimmungsScore && seite.playerId.localeCompare(bester.playerId) < 0)
        ) {
          bester = seite;
        }
      }
      if (!bester) continue;
      gewaehlt[starter.index] = bester.playerId;
      eingesetzt.delete(starter.playerId);
      eingesetzt.add(bester.playerId);
      getauscht += 1;
    }
  }
  return getauscht;
}

// Ordnet die per DP gewählten Spieler einer Seite in Slot-Reihenfolge (bester zuerst) und
// erzeugt Warnings/Reasoning im selben Format wie zuvor (Konsumenten filtern per "D1"/"D2").
function buildSideResult(input: {
  plan: SideAllocationPlan;
  pickedCandidates: SideCandidate[];
  lineupStrategy: AiLineupStrategy;
  /** Nur unter Belastungsregel v2: Plätze nach Platzwert + leicht gewichteter Last besetzen. */
  belastungsKontext?: LegacyLineupLoadedContext | null;
}): { entries: LegacyLineupEntryInput[]; warnings: string[]; reasoning: string[] } {
  const { plan, lineupStrategy } = input;
  if (!plan.disciplineId) {
    return {
      entries: [],
      warnings: [`No discipline configured for ${plan.side}.`],
      reasoning: [],
    };
  }
  const disciplineId = plan.disciplineId;

  const picked = [...input.pickedCandidates].sort((left, right) => {
    if (left.hasScore !== right.hasScore) {
      return left.hasScore ? -1 : 1;
    }
    if (right.selectionScore !== left.selectionScore) {
      return right.selectionScore - left.selectionScore;
    }
    if (right.tieBreak !== left.tieBreak) {
      return right.tieBreak - left.tieBreak;
    }
    return left.playerId.localeCompare(right.playerId);
  });

  if (input.belastungsKontext && picked.length > 1) {
    const reihenfolge = ordneKiSpielerAufPlaetze({
      context: input.belastungsKontext,
      disciplineId,
      slotCount: plan.playerCount,
      playerIds: picked.map((player) => player.playerId),
      wichtigkeit: plan.weight,
    });
    const byId = new Map(picked.map((player) => [player.playerId, player] as const));
    picked.splice(0, picked.length, ...reihenfolge.map((id) => byId.get(id)!));
  }

  return {
    entries: picked.map((player, index) => ({
      disciplineId,
      disciplineSide: plan.side,
      slotIndex: index,
      playerId: player.playerId,
      activePlayerId: player.activePlayerId,
    })),
    warnings: [
      ...(picked.length < plan.playerCount
        ? [`Only ${picked.length}/${plan.playerCount} players available for ${disciplineId} ${plan.side}.`]
        : []),
      ...picked
        .filter((player) => !player.hasScore)
        .map((player) => `Missing discipline score for player ${player.playerId} in ${disciplineId} (${plan.side}).`),
    ],
    reasoning: picked.map(
      (player, index) =>
        `${plan.side.toUpperCase()} slot ${index + 1}: ${player.playerId} via selectionScore=${player.hasScore ? player.selectionScore.toFixed(2) : "missing"} disciplineScore=${player.hasScore ? player.score.toFixed(2) : "missing"} fatigue=${player.health.fatigue.toFixed(0)} injuryRisk=${player.health.injuryRiskPercent.toFixed(1)}% strategy=${lineupStrategy} tieBreak=${player.tieBreak.toFixed(2)}${player.stimmung !== 0 ? ` formMoral=${player.stimmung.toFixed(2)}` : ""}`,
    ),
  };
}

export function buildAiLegacyLineupSuggestion(context: LegacyLineupLoadedContext): AiLegacyLineupSuggestion {
  const needsSummary = evaluateLegacyAiNeeds(context);
  const lineupStrategy = resolveLineupStrategy(context);

  const sidePlans: SideAllocationPlan[] = (
    [
      { side: "d1" as const, summary: needsSummary.d1NeedSummary },
      { side: "d2" as const, summary: needsSummary.d2NeedSummary },
    ]
  ).map(({ side, summary }) => {
    const disciplineId = summary.disciplineId;
    const playerCount = disciplineId
      ? context.disciplineSidePlayerCounts?.[`${disciplineId}::${side}`] ??
        context.disciplinePlayerCounts[disciplineId] ??
        0
      : 0;
    const rank = disciplineId ? context.teamDisciplineRanks?.[disciplineId]?.rank ?? null : null;
    const swing = disciplineId ? getMarginalRankPointSwing(playerCount, rank) : null;
    return { side, disciplineId, playerCount, focusAxes: summary.focusAxes, rank, swing, weight: 1 };
  });

  // Seitengewichte: relativer marginaler Punktwert, um 1 zentriert, per Strategie gedämpft
  // oder verstärkt. Fehlt der Punktwert (Tabelle deckt nur 2–6 Spieler ab), bleiben beide
  // Seiten neutral gewichtet — dann entscheidet allein die Score-Differenz pro Spieler.
  const [d1Plan, d2Plan] = sidePlans as [SideAllocationPlan, SideAllocationPlan];
  if (d1Plan.swing != null && d2Plan.swing != null) {
    const mean = (d1Plan.swing + d2Plan.swing) / 2;
    if (mean > 0) {
      const concentration = getStrategyOpportunityConcentration(lineupStrategy);
      for (const plan of sidePlans) {
        const relative = (plan.swing ?? mean) / mean;
        plan.weight = Math.min(
          SIDE_WEIGHT_MAX,
          Math.max(SIDE_WEIGHT_MIN, 1 + (relative - 1) * concentration),
        );
      }
    }
  }

  // Duelle klug spielen (`kiDuell`): das Seitengewicht kommt aus dem Duell (offen zieht die Besten an) statt aus der Rangtabelle.
  const lage: SpieltagsLage | null = baueSpieltagsLage(context);
  if (lage) {
    const daempfung = 0.5 + 0.5 * Math.min(1, getStrategyOpportunityConcentration(lineupStrategy));
    for (const plan of sidePlans) {
      plan.weight = 1 + (duellGewichtVon(lage.seiten[plan.side]) - 1) * daempfung;
    }
  }

  // Kandidaten für ALLE aktiven Spieler auf BEIDEN Seiten (kein usedPlayerIds-Vorfilter mehr) —
  // die Entscheidung, wer wo spielt, fällt global im DP statt per Aufrufreihenfolge.
  const orderedPlayers = [...context.activePlayers].sort((left, right) => left.playerId.localeCompare(right.playerId));
  const stimmungsWert = kiStimmungsWert(context.gameState, context.teamId);
  const allocationPlayers = orderedPlayers.map((player) => ({
    playerId: player.playerId,
    d1: d1Plan.disciplineId
      ? buildSideCandidate(context, player, d1Plan.disciplineId, d1Plan.focusAxes, lineupStrategy, stimmungsWert)
      : null,
    d2: d2Plan.disciplineId
      ? buildSideCandidate(context, player, d2Plan.disciplineId, d2Plan.focusAxes, lineupStrategy, stimmungsWert)
      : null,
  }));
  wahreZusagen(allocationPlayers.map((player) => player.d1));
  wahreZusagen(allocationPlayers.map((player) => player.d2));
  if (lage) {
    wendeDuellSchonungAn(allocationPlayers.map((player) => player.d1), lage.seiten.d1, d1Plan.playerCount);
    wendeDuellSchonungAn(allocationPlayers.map((player) => player.d2), lage.seiten.d2, d2Plan.playerCount);
  }

  const allocation = allocatePlayersAcrossSides({
    players: allocationPlayers,
    d1Capacity: d1Plan.disciplineId ? d1Plan.playerCount : 0,
    d2Capacity: d2Plan.disciplineId ? d2Plan.playerCount : 0,
    d1Weight: d1Plan.weight,
    d2Weight: d2Plan.weight,
  });

  const candidateByPlayerId = new Map(allocationPlayers.map((player) => [player.playerId, player]));
  // Belastungsregel v2 (Saison-Stempel): die KI kennt die Resistenz. Alte Regel: null, alles wie bisher.
  const belastungsRegel = context.belastungsRegel ?? (context.gameState ? belastungsRegelFuer(context.gameState) : "alt");
  const belastungsKontext = belastungsRegel === "v2" ? context : null;
  // R3 (KI-Schonung 21.11.): muede Starter gegen frischeren Ersatz tauschen, wenn die Eignung kaum leidet.
  tauscheMuedeStarterGegenFrischeren({
    belastungsKontext,
    context,
    allocation,
    candidateByPlayerId,
    sides: [
      { side: "d1", plan: d1Plan },
      { side: "d2", plan: d2Plan },
    ],
  });
  const d1 = buildSideResult({
    plan: d1Plan,
    pickedCandidates: allocation.d1
      .map((playerId) => candidateByPlayerId.get(playerId)?.d1)
      .filter((candidate): candidate is SideCandidate => Boolean(candidate)),
    lineupStrategy,
    belastungsKontext,
  });
  const d2 = buildSideResult({
    plan: d2Plan,
    pickedCandidates: allocation.d2
      .map((playerId) => candidateByPlayerId.get(playerId)?.d2)
      .filter((candidate): candidate is SideCandidate => Boolean(candidate)),
    lineupStrategy,
    belastungsKontext,
  });

  // Audit-Zeile für die globale Zuteilung (bewusst NICHT mit "D1"/"D2" beginnend, damit die
  // Preview-Seitenfilter sie nicht als Slot-Zeile einsammeln).
  const duellHinweis = lage
    ? ` | duell d1=${lage.seiten.d1?.auftrag ?? "-"}(${lage.seiten.d1?.abstand ?? "n/a"}) d2=${lage.seiten.d2?.auftrag ?? "-"}(${lage.seiten.d2?.abstand ?? "n/a"}) stufe=${lage.stufe}`
    : "";
  const allocationReasoning = `ALLOC global: d1=${d1Plan.disciplineId ?? "-"} weight=${d1Plan.weight.toFixed(3)} (rank=${d1Plan.rank ?? "n/a"}, swing=${d1Plan.swing?.toFixed(3) ?? "n/a"}) | d2=${d2Plan.disciplineId ?? "-"} weight=${d2Plan.weight.toFixed(3)} (rank=${d2Plan.rank ?? "n/a"}, swing=${d2Plan.swing?.toFixed(3) ?? "n/a"}) | strategy=${lineupStrategy}${duellHinweis}`;

  const entries = [...d1.entries, ...d2.entries];
  const validation = validateLegacyLineupContext({
    ...context,
    entries,
    disciplineSidePlayerCounts: {
      ...(needsSummary.d1NeedSummary.disciplineId
        ? { [`${needsSummary.d1NeedSummary.disciplineId}::d1`]: needsSummary.d1NeedSummary.playerCount }
        : {}),
      ...(needsSummary.d2NeedSummary.disciplineId
        ? { [`${needsSummary.d2NeedSummary.disciplineId}::d2`]: needsSummary.d2NeedSummary.playerCount }
        : {}),
    },
  });

  const scoreD1 = needsSummary.d1NeedSummary.disciplineId
    ? scoreLegacyLineupDisciplineSide({
        disciplineId: needsSummary.d1NeedSummary.disciplineId,
        disciplineSide: "d1",
        entries,
        disciplineScores: context.disciplineScores,
      })
    : { entries: [], totalScore: 0, missingScores: [], validationWarnings: [] };
  const scoreD2 = needsSummary.d2NeedSummary.disciplineId
    ? scoreLegacyLineupDisciplineSide({
        disciplineId: needsSummary.d2NeedSummary.disciplineId,
        disciplineSide: "d2",
        entries,
        disciplineScores: context.disciplineScores,
      })
    : { entries: [], totalScore: 0, missingScores: [], validationWarnings: [] };

  return {
    entries,
    scorePreview: {
      entries: [...scoreD1.entries, ...scoreD2.entries],
      totalScore: scoreD1.totalScore + scoreD2.totalScore,
      missingScores: [...scoreD1.missingScores, ...scoreD2.missingScores],
      validationWarnings: [...validation.warnings, ...scoreD1.validationWarnings, ...scoreD2.validationWarnings],
    },
    needsSummary,
    warnings: [...needsSummary.warnings, ...d1.warnings, ...d2.warnings, ...validation.errors],
    debugReasoning: [allocationReasoning, ...d1.reasoning, ...d2.reasoning],
    d1SelectionReasons: [],
    d2SelectionReasons: [],
  };
}

function getDisciplineName(context: LegacyLineupLoadedContext, disciplineId: string | null) {
  if (!disciplineId) {
    return null;
  }
  return (
    context.matchdayContract?.discipline1?.disciplineId === disciplineId
      ? context.matchdayContract.discipline1.displayName
      : context.matchdayContract?.discipline2?.disciplineId === disciplineId
        ? context.matchdayContract.discipline2.displayName
        : context.disciplines.find((entry) => entry.id === disciplineId)?.name ?? null
  );
}

function getSideStatus(input: {
  disciplineId: string | null;
  selectedPlayers: number;
  requiredPlayers: number;
  missingScores: string[];
  warnings: string[];
}) : AiLegacyLineupPreviewStatus {
  if (!input.disciplineId) {
    return "blocked";
  }
  if (input.missingScores.length > 0) {
    return "missing_scores";
  }
  if (input.selectedPlayers < input.requiredPlayers || input.warnings.length > 0) {
    return "incomplete_roster";
  }
  return "ready";
}

function getPreviewStatus(
  d1: AiLegacyLineupSuggestionSide,
  d2: AiLegacyLineupSuggestionSide,
  warnings: string[],
): AiLegacyLineupPreviewStatus {
  if (d1.status === "blocked" || d2.status === "blocked") {
    return "blocked";
  }
  if (d1.status === "missing_scores" || d2.status === "missing_scores") {
    return "missing_scores";
  }
  if (
    d1.status === "incomplete_roster" ||
    d2.status === "incomplete_roster" ||
    warnings.some((warning) => warning.toLowerCase().includes("only ")) ||
    warnings.some((warning) => warning.toLowerCase().includes("kein captain")) ||
    warnings.some((warning) => warning.toLowerCase().includes("keine disziplin"))
  ) {
    return "incomplete_roster";
  }
  return "ready";
}

function buildSideExplanation(
  disciplineName: string | null,
  selectedPlayers: number,
  requiredPlayers: number,
  captainName: string | null,
  fatigueWarnings: string[],
  sideWarnings: string[],
) {
  const label = disciplineName ?? "Unbekannte Disziplin";
  const parts = [
    `${label}: ${selectedPlayers}/${requiredPlayers} Spieler`,
    captainName ? `Captain ${captainName}` : "kein Captain",
  ];
  if (fatigueWarnings.length > 0) {
    parts.push(`${fatigueWarnings.length} Fatigue-Hinweise`);
  }
  if (sideWarnings.length > 0) {
    parts.push(`${sideWarnings.length} Warnings`);
  }
  return parts.join(" · ");
}

function buildStrategyProfileExplanation(context: LegacyLineupLoadedContext) {
  const profile = context.teamStrategyProfile;
  if (!profile) {
    return null;
  }

  const tags = [
    profile.rosterStyle,
    profile.buyStyle,
    profile.preferredArchetypes[0] ? `Prefers ${profile.preferredArchetypes[0]}` : null,
    profile.hardNoGos[0] ? `No-go: ${profile.hardNoGos[0]}` : null,
  ].filter((entry): entry is string => Boolean(entry));

  return `${profile.strategySummary}${tags.length > 0 ? ` · ${tags.slice(0, 3).join(" · ")}` : ""}`;
}

function suggestCaptainForSide(
  context: LegacyLineupLoadedContext,
  entries: Array<LegacyLineupEntryInput & { isCaptain: boolean }>,
  disciplineId: string | null,
  disciplineSide: DisciplineSide,
): CaptainSuggestionCandidate | null {
  if (!disciplineId) {
    return null;
  }

  const sideEntries = entries.filter((entry) => entry.disciplineId === disciplineId && entry.disciplineSide === disciplineSide);
  if (sideEntries.length === 0) {
    return null;
  }

  const scorePreview = scoreLegacyLineupDisciplineSide({
    disciplineId,
    disciplineSide,
    entries: sideEntries,
    disciplineScores: context.disciplineScores,
    activePlayers: context.activePlayers,
    rosterPlayers: context.rosterPlayers,
    requiredPlayers:
      context.disciplineSidePlayerCounts?.[`${disciplineId}::${disciplineSide}`] ??
      context.disciplinePlayerCounts[disciplineId] ??
      null,
    fatigueByPlayerId: context.fatigueByPlayerId ?? null,
    fatigueSourceStatus: context.fatigueSourceStatus ?? "missing_source",
    formCardsAvailable: null,
    formCardsSelected: null,
    formModifier: null,
    mutatorText: null,
    mutatorModifier: null,
  });

  // Kapitän: wer heute am meisten bringt, also samt Form und Moral (nur die Wahl, die Schätzung bleibt wie sie war).
  const stimmungsWert = kiStimmungsWert(context.gameState, context.teamId);
  const wahlWert = (entry: { playerId: string; finalContribution?: number | null }) => {
    const beitrag = entry.finalContribution ?? 0;
    return stimmungsWert ? stimmungsWert(entry.playerId, beitrag) : beitrag;
  };
  const bestEntry =
    [...scorePreview.entries]
      .filter((entry) => entry.finalContribution != null)
      .sort((left, right) => wahlWert(right) - wahlWert(left))[0] ?? null;

  if (!bestEntry) {
    return {
      disciplineId,
      disciplineSide,
      activePlayerId: sideEntries[0]!.activePlayerId!,
      playerId: sideEntries[0]!.playerId,
      captainName: null,
      estimatedContribution: Number.NEGATIVE_INFINITY,
      warnings: [`Captain-Vorschlag fuer ${disciplineId}/${disciplineSide} konnte nicht berechnet werden.`],
    };
  }

  return {
    disciplineId,
    disciplineSide,
    activePlayerId: bestEntry.activePlayerId ?? sideEntries[0]!.activePlayerId!,
    playerId: bestEntry.playerId,
    captainName: bestEntry.name ?? null,
    estimatedContribution: bestEntry.finalContribution ?? Number.NEGATIVE_INFINITY,
    warnings: [],
  };
}

function applyCaptainDecisions(
  entries: Array<LegacyLineupEntryInput & { isCaptain: boolean }>,
  decisions: CaptainDecision[],
) {
  const selectedKeys = new Set(
    decisions
      .filter((decision) => decision.status === "selected" && decision.candidate)
      .map((decision) => `${decision.candidate!.disciplineId}::${decision.candidate!.disciplineSide}::${decision.candidate!.playerId}::${decision.candidate!.activePlayerId}`),
  );

  return entries.map((entry) => {
    const key = `${entry.disciplineId}::${entry.disciplineSide}::${entry.playerId}::${entry.activePlayerId ?? ""}`;
    const sameSide = decisions.some(
      (decision) => decision.candidate?.disciplineId === entry.disciplineId && decision.candidate?.disciplineSide === entry.disciplineSide,
    );

    if (!sameSide) {
      return entry;
    }

    return {
      ...entry,
      isCaptain: selectedKeys.has(key),
    };
  });
}

function getCaptainUsageBeforeCurrentDraft(context: LegacyLineupLoadedContext) {
  // IDEMPOTENZ: liegt die Menge "vor diesem Spieltag" direkt vor, gilt sie. Das Abziehen unten
  // loeschte bei einer Disziplin-Seite, die schon an einem frueheren Spieltag einen Kapitaen hatte,
  // auch diesen frueheren Verbrauch -- die Wahl kippte dann bei jeder Neuberechnung (mit Kapitaen
  // im Entwurf: "neuer Slot, lohnt nicht" -> kein Kapitaen; ohne: "schon verbraucht, beibehalten"
  // -> Kapitaen). Jedes Kippen aendert die Resolve-Signatur und verwirft den fertigen Arena-Vorlauf,
  // "Spieltag ausfuehren" antwortete deshalb endlos mit 202 `arena_vorlauf_laeuft`.
  const beforeCurrentMatchday = context.teamStatus?.captainUsedSidesBeforeCurrentMatchday;
  if (Array.isArray(beforeCurrentMatchday)) {
    const sideKeys = new Set(beforeCurrentMatchday);
    return {
      count: sideKeys.size,
      sideKeys,
      hasExactSideKeys: true,
    };
  }

  const previousCaptainKeys = new Set(
    (context.existingDraft?.entries ?? [])
      .filter((entry) => entry.isCaptain)
      .map((entry) => `${entry.disciplineId}::${entry.disciplineSide}`),
  );
  const exactCaptainUsedSideKeys = Array.isArray(context.teamStatus?.captainUsedSides)
    ? new Set(context.teamStatus.captainUsedSides)
    : null;

  if (exactCaptainUsedSideKeys) {
    for (const key of previousCaptainKeys) {
      exactCaptainUsedSideKeys.delete(key);
    }

    return {
      count: exactCaptainUsedSideKeys.size,
      sideKeys: exactCaptainUsedSideKeys,
      hasExactSideKeys: true,
    };
  }

  return {
    count: Math.max(0, (context.teamStatus?.captainUsedCount ?? 0) - previousCaptainKeys.size),
    sideKeys: new Set<string>(),
    hasExactSideKeys: false,
  };
}

function buildCaptainDecisions(
  context: LegacyLineupLoadedContext,
  entries: Array<LegacyLineupEntryInput & { isCaptain: boolean }>,
  input: {
    d1DisciplineId: string | null;
    d2DisciplineId: string | null;
    /** Seiten mit negativer Netto-Formbilanz aus dem heutigen Formkarten-Zug. */
    negativeFormCardSides: ReadonlySet<DisciplineSide>;
  },
) {
  const captainUsage = getCaptainUsageBeforeCurrentDraft(context);
  const captainSlotsUsed = captainUsage.count;
  const seasonCaptainSlots = context.captainRule?.seasonCaptainSlots ?? 0;
  // Slots VOR diesem Spieltag (für Validierung/Idempotenz).
  const captainSlotsRemainingBeforeDraft = Math.max(0, seasonCaptainSlots - captainSlotsUsed);

  const candidates = [
    suggestCaptainForSide(context, entries, input.d1DisciplineId, "d1"),
    suggestCaptainForSide(context, entries, input.d2DisciplineId, "d2"),
  ].filter((candidate): candidate is CaptainSuggestionCandidate => Boolean(candidate));

  // --- Pacing-Kontext: Wie viel Saison ist noch übrig pro verbleibendem Slot? ---
  const totalSeasonSides = context.matchdayContract?.totalDisciplineSidesInSeason ?? 20;
  const totalMatchdays = Math.max(1, Math.ceil(totalSeasonSides / 2));
  const matchdayIndex = Math.max(
    1,
    context.matchdayContract?.matchdayIndex ?? context.matchday?.index ?? context.season?.currentMatchday ?? 1,
  );
  const matchdaysRemainingIncludingCurrent = Math.max(1, totalMatchdays - matchdayIndex + 1);
  // "use it or lose it": sobald man ab jetzt an JEDEM Restspieltag einen Slot bräuchte, wird
  // erzwungen (Hürde/Konzession ignoriert), damit keine Slots ungenutzt verfallen.
  const forced =
    captainSlotsRemainingBeforeDraft > 0 &&
    captainSlotsRemainingBeforeDraft >= matchdaysRemainingIncludingCurrent;
  // Druck steigt Richtung Saisonende / bei vielen Restslots -> Hürde sinkt.
  const pressure = captainSlotsRemainingBeforeDraft / matchdaysRemainingIncludingCurrent;
  const thresholdFraction = Math.min(1, Math.max(CAPTAIN_THRESHOLD_MIN_FRACTION, 1 - pressure));
  const effectiveThreshold = CAPTAIN_WORTHWHILE_BASE_THRESHOLD * thresholdFraction;

  const strategyConservative = (() => {
    const strategy = resolveLineupStrategy(context);
    return strategy === "avoid_injury" || strategy === "rotate_depth";
  })();
  const bottomTier = isCaptainTeamBottomTier(context);
  const totalTeams = getCaptainTotalTeams(context);

  const opportunityBySide = new Map<DisciplineSide, CaptainOpportunity>();
  for (const candidate of candidates) {
    opportunityBySide.set(
      candidate.disciplineSide,
      evaluateCaptainOpportunity({
        context,
        entries,
        candidate,
        effectiveThreshold,
        strategyConservative,
        bottomTier,
        totalTeams,
        negativeFormCardSides: input.negativeFormCardSides,
      }),
    );
  }

  // --- Auswahl: höchstens EIN neuer Captain pro Spieltag, an der lohnendsten Seite. ---
  // Deterministische Reihenfolge: bester Opportunity-Score zuerst, dann stabile Schlüssel.
  const rankedOpportunities = [...opportunityBySide.values()].sort((left, right) => {
    // Hier zaehlt der anteilsgewichtete Wert: bei gleichem Rohertrag gewinnt die Seite, an der
    // der Boost mehr bewegt (kleine Diszi / Spezialist).
    if (right.selectionScore !== left.selectionScore) {
      return right.selectionScore - left.selectionScore;
    }
    if (left.candidate.disciplineId !== right.candidate.disciplineId) {
      return left.candidate.disciplineId.localeCompare(right.candidate.disciplineId);
    }
    if (left.side !== right.side) {
      return left.side.localeCompare(right.side);
    }
    return left.candidate.playerId.localeCompare(right.candidate.playerId);
  });

  const selectedNewSides = new Set<DisciplineSide>();
  let newlyConsumedCaptainSlots = 0;
  const maxNewThisMatchday = Math.min(CAPTAIN_MAX_NEW_PER_MATCHDAY, captainSlotsRemainingBeforeDraft);
  for (const opportunity of rankedOpportunities) {
    if (newlyConsumedCaptainSlots >= maxNewThisMatchday) {
      break;
    }
    const sideKey = `${opportunity.candidate.disciplineId}::${opportunity.candidate.disciplineSide}`;
    const alreadyConsumedThisSeason = captainUsage.hasExactSideKeys && captainUsage.sideKeys.has(sideKey);
    if (alreadyConsumedThisSeason) {
      continue; // verbraucht keinen neuen Slot; wird unten separat als "selected" markiert
    }
    // Erzwungener Spend (Saisonende) nimmt die beste Seite unabhängig von Hürde/Konzession.
    if (forced || opportunity.worthwhile) {
      selectedNewSides.add(opportunity.side);
      newlyConsumedCaptainSlots += 1;
    }
  }

  const captainSlotsRemainingAfterDraft = Math.max(
    0,
    captainSlotsRemainingBeforeDraft - newlyConsumedCaptainSlots,
  );

  const formatBoost = (value: number) => (Math.round(value * 10) / 10).toFixed(1);

  const decisionsBySide = new Map<DisciplineSide, CaptainDecision>();
  for (const side of ["d1", "d2"] as const) {
    const candidate = candidates.find((entry) => entry.disciplineSide === side) ?? null;

    if (!candidate) {
      decisionsBySide.set(side, {
        candidate: null,
        status: "skipped_not_needed",
        warnings: [],
        decisions: [],
      });
      continue;
    }

    if ((context.captainRule?.sourceStatus ?? "missing_source") === "missing_source") {
      decisionsBySide.set(side, {
        candidate,
        status: "blocked_policy",
        // Echtes Problem (fehlende Policy-Quelle), bleibt im Warnungskanal.
        warnings: ["captain_policy_source_missing"],
        decisions: [],
      });
      continue;
    }

    const sideKey = `${candidate.disciplineId}::${candidate.disciplineSide}`;
    const alreadyConsumedThisSeason = captainUsage.hasExactSideKeys && captainUsage.sideKeys.has(sideKey);
    const opportunity = opportunityBySide.get(side)!;
    const captainLabel = candidate.captainName ?? candidate.playerId;
    const rankLabel = opportunity.rank == null ? "n/a" : String(opportunity.rank);

    // Bereits diese Saison an dieser Diszi-Seite gesetzt -> beibehalten (Idempotenz).
    if (alreadyConsumedThisSeason) {
      decisionsBySide.set(side, {
        candidate,
        status: "selected",
        warnings: candidate.warnings,
        decisions: [],
      });
      continue;
    }

    // Saisonlimit bereits ausgeschöpft (unabhängig vom Pacing).
    if (captainSlotsRemainingBeforeDraft <= 0) {
      decisionsBySide.set(side, {
        candidate,
        status: "skipped_limit_reached",
        warnings: [],
        decisions: ["captain_limit_reached"],
      });
      continue;
    }

    if (selectedNewSides.has(side)) {
      // Grund/Reasoning sichtbar machen (Audit/Preview): großer Weg vs. opportunistisch.
      const shareLabel = `${Math.round(opportunity.boostShare * 100)}% der Seite, Gewicht ${opportunity.shareMultiplier.toFixed(2)}`;
      const reason =
        // Ein hoher Boost-Anteil heisst: kleine Diszi und/oder echter Spezialist — dort waehlt
        // derselbe absolute Boost am meisten Raenge. Das ist der interessanteste Fall, darum zuerst.
        opportunity.shareMultiplier >= 1.15
          ? `Captain auf Spezialisten/kleine Diszi: ${captainLabel} (${shareLabel}, Rang ${rankLabel}, +${formatBoost(opportunity.rawBoost)} Rohpunkte)`
          : opportunity.isLargeDiscipline && opportunity.rank != null && opportunity.rank <= Math.ceil(totalTeams * 0.5)
            ? `Captain auf große Diszi absichern: ${captainLabel} (Rang ${rankLabel}, +${formatBoost(opportunity.rawBoost)} Rohpunkte, Hebel ${opportunity.leverage.toFixed(2)})`
            : forced
              ? `Captain gesetzt (Saisonende, Slot sonst verfallen): ${captainLabel} (+${formatBoost(opportunity.rawBoost)} Rohpunkte)`
              : `Captain opportunistisch gesetzt: ${captainLabel} (Wert ${formatBoost(opportunity.opportunityScore)} >= Hürde ${formatBoost(effectiveThreshold)}, Rang ${rankLabel}, ${shareLabel})`;
      decisionsBySide.set(side, {
        candidate,
        status: "selected",
        warnings: candidate.warnings,
        decisions: [reason],
      });
      continue;
    }

    // Nicht gewählt: Slot wird bewusst gespart. Grund je nach Ursache.
    if (opportunity.concedesByNegativeFormCard) {
      decisionsBySide.set(side, {
        candidate,
        status: "skipped_not_worthwhile",
        warnings: candidate.warnings,
        decisions: [
          `Captain gespart: negative Formkarte auf dieser Diszi — der Bonus wäre dort verschenkt (Rang ${rankLabel}, ${captainLabel} +${formatBoost(opportunity.rawBoost)} Rohpunkte)`,
        ],
      });
      continue;
    }

    if (opportunity.isConceding) {
      decisionsBySide.set(side, {
        candidate,
        status: "skipped_not_worthwhile",
        warnings: candidate.warnings,
        decisions: [
          `Captain gespart: schwache/konservative Diszi, Slot für später aufgehoben (Rang ${rankLabel}, bester Score ${formatBoost(opportunity.strongestScore)})`,
        ],
      });
      continue;
    }

    if (!opportunity.worthwhile) {
      decisionsBySide.set(side, {
        candidate,
        status: "skipped_not_worthwhile",
        warnings: candidate.warnings,
        decisions: [
          `Captain gespart: Ertrag zu gering (Wert ${formatBoost(opportunity.opportunityScore)} < Hürde ${formatBoost(effectiveThreshold)}, Rang ${rankLabel})`,
        ],
      });
      continue;
    }

    // Grundsätzlich lohnend, aber wir setzen nur den besten Kandidaten pro Spieltag: gespart.
    decisionsBySide.set(side, {
      candidate,
      status: "skipped_saving_for_later",
      warnings: candidate.warnings,
      decisions: [
        `Captain gespart: stärkere Seite/späterer Spieltag bevorzugt (Wert ${formatBoost(opportunity.opportunityScore)}, max ${CAPTAIN_MAX_NEW_PER_MATCHDAY}/Spieltag)`,
      ],
    });
  }

  const decisions = [decisionsBySide.get("d1")!, decisionsBySide.get("d2")!];
  const nextEntries = applyCaptainDecisions(entries, decisions);

  return {
    entries: nextEntries,
    captainSlotsUsed,
    // Nach diesem Spieltag verbleibende Slots (spiegelt die heutige Entscheidung wider).
    captainSlotsRemaining: captainSlotsRemainingAfterDraft,
    captainUsedBeforeCurrentDraftSides: Array.from(captainUsage.sideKeys),
    d1: decisionsBySide.get("d1")!,
    d2: decisionsBySide.get("d2")!,
  };
}

function buildPreviewSide(
  context: LegacyLineupLoadedContext,
  entries: LegacyLineupEntryInput[],
  disciplineId: string | null,
  disciplineSide: DisciplineSide,
  baseReasoning: string[],
  captainDecision: CaptainDecision,
  captainSlotsUsed: number,
  captainSlotsRemaining: number,
): AiLegacyLineupSuggestionSide {
  const requiredPlayers =
    (disciplineId
      ? context.disciplineSidePlayerCounts?.[`${disciplineId}::${disciplineSide}`] ??
        context.disciplinePlayerCounts[disciplineId] ??
        0
      : 0) ?? 0;

  if (!disciplineId) {
    return {
      disciplineId: null,
      disciplineSide,
      disciplineName: null,
      status: "blocked",
      requiredPlayers,
      selectedPlayers: 0,
      missingSlots: requiredPlayers,
      captainActivePlayerId: captainDecision.candidate?.activePlayerId ?? null,
      captainPlayerId: captainDecision.candidate?.playerId ?? null,
      captainName: captainDecision.status === "selected" ? captainDecision.candidate?.captainName ?? null : null,
      captainSlotsUsed,
      captainSlotsRemaining,
      captainSelectionStatus: captainDecision.status,
      expectedBaseScore: null,
      expectedCaptainBonus: null,
      expectedScore: 0,
      teamDisciplineRank: null,
      rankSourceStatus: null,
      selectedEntries: [],
      fatigueWarnings: [`Keine Disziplin fuer ${disciplineSide} konfiguriert.`],
      warnings: [`Keine Disziplin fuer ${disciplineSide} konfiguriert.`],
      reasoning: baseReasoning,
    };
  }

  const scorePreview = scoreLegacyLineupDisciplineSide({
    disciplineId,
    disciplineSide,
    entries,
    disciplineScores: context.disciplineScores,
    activePlayers: context.activePlayers,
    rosterPlayers: context.rosterPlayers,
    requiredPlayers,
    fatigueByPlayerId: context.fatigueByPlayerId ?? null,
    fatigueSourceStatus: context.fatigueSourceStatus ?? "missing_source",
    formCardsAvailable: null,
    formCardsSelected: null,
    formModifier: null,
    mutatorText: null,
    mutatorModifier: null,
  });

  const fatigueWarnings = [
    ...(scorePreview.modifierWarnings ?? []).filter((warning) => warning.toLowerCase().includes("fatigue")),
    ...scorePreview.entries
      .filter((entry) => (entry.fatigueCount ?? 0) > 0)
      .map((entry) => `${entry.name ?? entry.playerId}: Fatigue x${(entry.fatigueMultiplier ?? 1).toFixed(2)}`),
  ];
  const criticalWarnings = [
    ...scorePreview.validationWarnings.filter(
      (warning) =>
        warning.includes("Missing discipline score") || warning.includes("is incomplete"),
    ),
    ...scorePreview.missingScores.map((score) => `Missing score: ${score}`),
  ];
  const sideWarnings = [
    ...criticalWarnings,
    ...scorePreview.validationWarnings.filter(
      (warning) =>
        !warning.includes("Missing discipline score") && !warning.includes("is incomplete"),
    ),
  ];
  const selectedEntries: AiLegacyLineupSelectedPlayer[] = scorePreview.entries.map((entry) => ({
    playerId: entry.playerId,
    activePlayerId: entry.activePlayerId ?? null,
    name: entry.name ?? null,
    isCaptain: Boolean(entry.isCaptain),
    baseScore: entry.baseDisciplineScore ?? null,
    fatigueCount: entry.fatigueCount ?? null,
    fatigueMultiplier: entry.fatigueMultiplier ?? null,
    fatigueAdjustedScore: entry.fatigueAdjustedScore ?? null,
    captainBonus: entry.captainBonus ?? null,
    finalContribution: entry.finalContribution ?? null,
  }));
  const selectedPlayers = scorePreview.selectedPlayers ?? scorePreview.entries.length;
  const missingSlots = Math.max(0, requiredPlayers - selectedPlayers);
  const rankEntry = context.teamDisciplineRanks?.[disciplineId] ?? null;
  const status = getSideStatus({
    disciplineId,
    selectedPlayers,
    requiredPlayers,
    missingScores: scorePreview.missingScores,
    warnings: criticalWarnings,
  });

  return {
    disciplineId,
    disciplineSide,
    disciplineName: getDisciplineName(context, disciplineId),
    requiredPlayers,
    status,
    selectedPlayers,
    missingSlots,
    captainActivePlayerId: captainDecision.candidate?.activePlayerId ?? null,
    captainPlayerId: captainDecision.candidate?.playerId ?? null,
    captainName: captainDecision.status === "selected" ? captainDecision.candidate?.captainName ?? null : null,
    captainSlotsUsed,
    captainSlotsRemaining,
    captainSelectionStatus: captainDecision.status,
    expectedBaseScore: scorePreview.baseScore ?? null,
    expectedCaptainBonus: scorePreview.captainBonusTotal ?? null,
    expectedScore: scorePreview.totalScore,
    teamDisciplineRank: rankEntry?.rank ?? null,
    rankSourceStatus: rankEntry?.sourceStatus ?? null,
    selectedEntries,
    fatigueWarnings,
    warnings: sideWarnings,
    reasoning: [
      ...baseReasoning,
      ...(captainDecision.status === "selected" && captainDecision.candidate?.captainName
        ? [`Captain: ${captainDecision.candidate.captainName}`]
        : captainDecision.status === "skipped_limit_reached"
          ? ["Captain uebersprungen: Saisonlimit erreicht"]
          : captainDecision.status === "skipped_not_worthwhile"
            ? ["Captain gespart: Ertrag/Diszi diesen Spieltag nicht lohnend"]
            : captainDecision.status === "skipped_saving_for_later"
              ? ["Captain gespart: Slot fuer spaeter/staerkere Seite aufgehoben"]
              : ["Kein Captain-Vorschlag"]),
    ],
  };
}

/**
 * Der Formkarten-Zug wird NICHT hier gerechnet: er hängt an `buildAiLegacyLineupModifiers`
 * (Aufsteller-Schicht), und die importiert diese Engine — umgekehrt gäbe es einen Zyklus.
 * Deshalb reicht der Aufrufer die Antwort herein. Die Kopplung liegt damit in der
 * REIHENFOLGE: erst Formkarten, dann Kapitän. Der Aufstellungs-Teil davor
 * (`buildAiLegacyLineupSuggestion`) bleibt unberührt — er entscheidet weiterhin ohne
 * Formkarten- und ohne Kapitänswissen, und die Entries, die der Resolver bekommt, sind exakt
 * die, die auch gespeichert werden.
 *
 * Ohne Resolver (Aufrufer ohne Formkarten-Schicht) verhält sich die Kapitänswahl wie vorher.
 */
export type AiLegacyLineupPreviewOptions = {
  resolveNegativeFormCardSides?: (entries: LegacyLineupEntryInput[]) => Iterable<DisciplineSide>;
};

export function buildAiLegacyLineupPreview(
  context: LegacyLineupLoadedContext,
  source: "sqlite" | "prisma" = "sqlite",
  options: AiLegacyLineupPreviewOptions = {},
): AiLegacyLineupPreview {
  const suggestion = buildAiLegacyLineupSuggestion(context);
  const captainRuleStatus = context.captainRule?.sourceStatus ?? "missing_source";

  let entries: Array<LegacyLineupEntryInput & { isCaptain: boolean }> = suggestion.entries.map((entry) => ({
    ...entry,
    isCaptain: false,
  }));
  const d1BaseReasoning = suggestion.debugReasoning.filter((line) => line.startsWith("D1"));
  const d2BaseReasoning = suggestion.debugReasoning.filter((line) => line.startsWith("D2"));
  const d1DisciplineId = context.contextMeta.d1DisciplineId;
  const d2DisciplineId = context.contextMeta.d2DisciplineId;

  // Formkarten-Entscheidung ZUERST: sie geht als hartes Konzessionssignal in die Kapitänswahl
  // ein. Der Resolver bekommt die fertige Aufstellung (ohne Kapitäns-Flags — die Formkartenwahl
  // liest sie nicht), damit er dieselben Karten sieht, die später gespeichert werden.
  const negativeFormCardSides = new Set<DisciplineSide>(
    options.resolveNegativeFormCardSides?.(suggestion.entries) ?? [],
  );

  const captainPlan = buildCaptainDecisions(context, entries, {
    d1DisciplineId,
    d2DisciplineId,
    negativeFormCardSides,
  });
  entries = captainPlan.entries;

  const d1 = buildPreviewSide(
    context,
    entries,
    d1DisciplineId,
    "d1",
    d1BaseReasoning,
    captainPlan.d1,
    captainPlan.captainSlotsUsed,
    captainPlan.captainSlotsRemaining,
  );
  const d2 = buildPreviewSide(
    context,
    entries,
    d2DisciplineId,
    "d2",
    d2BaseReasoning,
    captainPlan.d2,
    captainPlan.captainSlotsUsed,
    captainPlan.captainSlotsRemaining,
  );

  const validation = validateLegacyLineupContext(
    {
      ...context,
      entries,
    },
    {
      enforceCompleteness: false,
      seasonCaptainLimit: context.captainRule?.seasonCaptainSlots,
      captainUsedBeforeCurrentDraft: captainPlan.captainSlotsUsed,
      captainUsedBeforeCurrentDraftSides: captainPlan.captainUsedBeforeCurrentDraftSides,
    },
  );

  const fullScorePreview = buildLegacyLineupAggregateScore(
    [
      d1DisciplineId
        ? scoreLegacyLineupDisciplineSide({
            disciplineId: d1DisciplineId,
            disciplineSide: "d1",
            entries,
            disciplineScores: context.disciplineScores,
            activePlayers: context.activePlayers,
            rosterPlayers: context.rosterPlayers,
            requiredPlayers: context.disciplineSidePlayerCounts?.[`${d1DisciplineId}::d1`] ?? context.disciplinePlayerCounts[d1DisciplineId] ?? null,
            fatigueByPlayerId: context.fatigueByPlayerId ?? null,
            fatigueSourceStatus: context.fatigueSourceStatus ?? "missing_source",
            formCardsAvailable: null,
            formCardsSelected: null,
            formModifier: null,
            mutatorText: null,
            mutatorModifier: null,
          })
        : null,
      d2DisciplineId
        ? scoreLegacyLineupDisciplineSide({
            disciplineId: d2DisciplineId,
            disciplineSide: "d2",
            entries,
            disciplineScores: context.disciplineScores,
            activePlayers: context.activePlayers,
            rosterPlayers: context.rosterPlayers,
            requiredPlayers: context.disciplineSidePlayerCounts?.[`${d2DisciplineId}::d2`] ?? context.disciplinePlayerCounts[d2DisciplineId] ?? null,
            fatigueByPlayerId: context.fatigueByPlayerId ?? null,
            fatigueSourceStatus: context.fatigueSourceStatus ?? "missing_source",
            formCardsAvailable: null,
            formCardsSelected: null,
            formModifier: null,
            mutatorText: null,
            mutatorModifier: null,
          })
        : null,
    ].filter((entry): entry is NonNullable<typeof entry> => Boolean(entry)),
  );

  const warnings = [
    ...suggestion.warnings,
    ...captainPlan.d1.warnings,
    ...captainPlan.d2.warnings,
    ...validation.errors,
    ...validation.warnings,
  ];
  // Getrennt vom Warnungskanal: reines Entscheidungsprotokoll der Captain-KI.
  const captainDecisions = [...captainPlan.d1.decisions, ...captainPlan.d2.decisions];
  const status = getPreviewStatus(d1, d2, warnings);
  const strategyExplanation = buildStrategyProfileExplanation(context);
  const explanation = [
    strategyExplanation,
    buildSideExplanation(d1.disciplineName, d1.selectedPlayers, d1.requiredPlayers, d1.captainName, d1.fatigueWarnings, d1.warnings),
    buildSideExplanation(d2.disciplineName, d2.selectedPlayers, d2.requiredPlayers, d2.captainName, d2.fatigueWarnings, d2.warnings),
  ]
    .filter((entry): entry is string => Boolean(entry))
    .join(" | ");

  return {
    source,
    readOnly: true,
    teamId: context.teamId,
    teamCode: context.team.shortCode,
    teamName: context.team.name,
    matchdayId: context.matchdayId,
    status,
    captainRuleStatus,
    captainSlotsUsed: captainPlan.captainSlotsUsed,
    captainSlotsRemaining: captainPlan.captainSlotsRemaining,
    totalExpectedScore: fullScorePreview.totalScore,
    expectedScore: fullScorePreview.totalScore,
    warnings,
    captainDecisions,
    explanation,
    debugReasoning: [...(strategyExplanation ? [`Strategy: ${strategyExplanation}`] : []), ...suggestion.debugReasoning],
    d1,
    d2,
    entries,
    scorePreview: {
      ...fullScorePreview,
      validationWarnings: [...validation.warnings, ...fullScorePreview.validationWarnings],
    },
  };
}
