import type { GameState, SponsorOfferComponent } from "@/lib/data/olyDataTypes";
import { mvsErsatzFuer } from "@/lib/resolve/mvs-ersatz";
import { ruhmRangwert, saisonMedaillenPunkte } from "@/lib/foundation/medaillen-punkte-saison";
import { istLeihZiel, werteLeihZiel } from "@/lib/sponsor/sponsor-leih-ziele";
import { buildTeamSeasonOverviewRows, type TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import { buildPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { computeTeamExpectation } from "@/lib/board/team-season-objectives-service";
import { calculateFacilityIncome, calculateFacilityUpkeep, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { computeTeamBeliebtheitFromGameState } from "@/lib/economy/team-beliebtheit";
import { getTeamDisplaySalaryTotal } from "@/lib/sponsor/sponsor-team-salary-display";
import {
  evaluateSponsorV4Axis, sponsorV4AxisDefinition, sponsorV4AxisKeyFromSpecialKey,
  type SponsorV4AxisTerms,
} from "@/lib/sponsor/sponsor-v4-axes";
import {
  FAN_INFRASTRUCTURE_LEVEL_CAP,
  fanInfrastructureLevelSum,
  getTeamAxisRank,
  parseAxisTargetValue,
  computeTransferWindowNet,
  SPONSOR_OBJ_BRACKET_HERO,
  SPONSOR_OBJ_DISCIPLINE_GOOD_RANK,
  SPONSOR_OBJ_FATIGUE_CAP,
  SPONSOR_OBJ_GOLDEN_DISCIPLINE_RANK,
  SPONSOR_OBJ_TALENT_JUMP_ATTRIBUTE_POINTS,
  SPONSOR_OBJ_TITLE_SHOCK_WEAK_RANK,
  type SponsorAxisKey,
} from "@/lib/sponsor/sponsor-special-objectives";
import { zaehleEntwickelteSpieler } from "@/lib/progression/spieler-entwicklung-zaehler";

/**
 * WARUM DIESE DATEI DEN VOLLEN 27+6-ZIEL-KATALOG WEITER AUSWERTET, OBWOHL IHN NICHTS MEHR ERZEUGT:
 *
 * `sponsor-special-objectives.ts` hat seit 2026-08 keine Erzeugungsseite mehr fuer Bonus-/Golden-Ziele
 * (Audit-Befund: 1024 gemessene Angebots-Komponenten, ALLE eine V4-Achse, KEINE einzige ein
 * Katalog-Ziel — `SPONSOR_V3_CARDS` bietet seit dem V4-Umbau nur noch Basis- und Achsenkarten an).
 * Die Auswertung unten (`evaluateSpecialComponentForObjective`, `computeObjectiveProgressMetric`,
 * `evaluateSpecialComponentStage`) bleibt trotzdem VOLLSTAENDIG bestehen: 32 in echten Spielstaenden
 * bereits UNTERSCHRIEBENE Vertraege tragen genau diese Alt-Ziel-Schluessel (u. a. `form_color_cover`,
 * `axis_rank_top`, `salary_pressure_max`, `axis_ascension`, `momentum_series`, `rival_humiliation`,
 * `beliebtheit_climb`, `market_value_growth`, `fan_cult_player`, `discipline_specialist`,
 * `underdog_story`, `fan_infrastructure`, `discipline_dominance`). Wuerde man ihre Auswertung mit
 * aufraeumen, fiele jeder dieser Vertraege auf `fraction = 0` und `sponsorV3Settle` (fraction·G − p·G)
 * zoege dauerhaft nur noch den eingepreisten Abschlag ab, ohne je auszuzahlen — eine stille
 * Verschlechterung in jedem bestehenden Spielstand, nicht in einem neuen. Deshalb: Erzeugung raus,
 * Auswertung bleibt. `form_color_cover` steht bewusst NICHT mehr im (entfernten) Key-Katalog, aber
 * hier — es ist kein Waisen-Zweig, echte Spielstaende benutzen den Key weiterhin.
 *
 * GENAU DESHALB WAR PR #1384s ANNAHME NUR TEILWEISE RICHTIG: die PR liess diese Datei bewusst
 * unangetasst, mit der Begruendung "Altziele, die nicht mehr erzeugt werden" — richtig fuer die
 * ERZEUGUNGSSEITE (siehe oben), falsch fuer die AUSWERTUNGSSEITE. `underdog_story`/`golden_fairytale`
 * (`expectedRankForTeam` unten) vergleichen einen aus `computeTeamExpectation` gewonnenen erwarteten
 * Rang mit dem tatsaechlichen Endrang (`finalRankForTeam`) — und laufen damit in dasselbe
 * 16-vs-32-Rangraum-Problem, das PR #1384 im Sponsor-Vertragsmodell (`sponsor-v3-offer-service.ts`)
 * gefixt hat: bei aktivem Liga-Split ist der Endrang liga-lokal (1..LEAGUE_SIZE), der erwartete Rang
 * ohne explizites `gameState` aber weiter global (1..TEAM_COUNT_TOTAL). Fix: `expectedRankForTeam`
 * reicht `gameState` jetzt durch, exakt das Muster aus PR #1379 (`getExpectationRankObjective`).
 */
export function evaluateSponsorRankObjective(currentRank: number | null, targetRank: number) {
  if (currentRank == null) return "open" as const;
  if (currentRank <= targetRank) return "completed" as const;
  if (currentRank <= targetRank + 2) return "at_risk" as const;
  return "failed" as const;
}

export function evaluateSponsorImprovementObjective(startRank: number | null, currentRank: number | null, targetImprovement: number) {
  if (startRank == null || currentRank == null) return "open" as const;
  const improvement = startRank - currentRank;
  if (improvement >= targetImprovement) return "completed" as const;
  if (improvement >= targetImprovement - 1) return "at_risk" as const;
  return "open" as const;
}

export function evaluateSpecialComponentForObjective(
  gameState: GameState,
  teamId: string,
  component: SponsorOfferComponent,
): "open" | "completed" | "at_risk" {
  const specialKey = component.specialKey ?? "";
  const rows = buildTeamSeasonOverviewRows({ gameState });
  const row = rows.find((entry) => entry.teamId === teamId) ?? null;

  if (specialKey === "axis_rank_top") {
    const parsed = parseAxisTargetValue(component.targetValue);
    if (!parsed) {
      return "open";
    }
    const axisRank = getTeamAxisRank(rows, teamId, parsed.axis as SponsorAxisKey, gameState);
    if (axisRank.rank == null) {
      return "open";
    }
    if (axisRank.rank <= parsed.topRank) {
      return "completed";
    }
    if (axisRank.rank <= parsed.topRank + 2) {
      return "at_risk";
    }
    return "open";
  }

  if (specialKey === "salary_pressure_max") {
    const target = typeof component.targetValue === "number" ? component.targetValue : Number(component.targetValue);
    const salary = row?.salaryTotal ?? getTeamDisplaySalaryTotal(gameState, teamId);
    if (!Number.isFinite(target) || target <= 0) {
      return "open";
    }
    if (salary <= target) {
      return "completed";
    }
    if (salary <= target * 1.05) {
      return "at_risk";
    }
    return "open";
  }

  if (specialKey === "transfer_profit_min") {
    const target = typeof component.targetValue === "number" ? component.targetValue : 5;
    return (row?.transferNet ?? 0) >= target ? "completed" : (row?.transferNet ?? 0) >= target - 2 ? "at_risk" : "open";
  }
  if (specialKey === "discipline_top3_count") {
    // FIX (Fable-Review): vorher wurde nur nach teamId + Rang gefiltert, OHNE Saison-Filter — dadurch
    // leckten Disziplin-Performances aus Vorsaisons in die Zählung. Jetzt über currentSeasonPerformances
    // (dieselbe saison-korrekte Quelle wie discipline_dominance) laufen. Der Rang-Schwellwert wird — falls
    // im targetValue als "rank:N;count:M" kodiert — daraus gelesen, sonst der Legacy-Default Top 3.
    const parsed = parseRankCountTargetValue(component.targetValue);
    const rankThreshold = parsed?.rank ?? 3;
    const target = parsed?.count ?? (typeof component.targetValue === "number" ? component.targetValue : 2);
    const performances = currentSeasonPerformances(gameState, teamId).filter(
      (entry) => (entry.rankInDiscipline ?? 99) <= rankThreshold,
    );
    return performances.length >= target ? "completed" : performances.length >= target - 1 ? "at_risk" : "open";
  }
  if (specialKey === "fan_infrastructure") {
    // Greift, sobald mindestens ein Income-Gebäude (fan_shop / arena_upgrade) auf L1 steht. Die
    // eigentliche Höhe der Auszahlung skaliert dann in der Settlement mit der Gesamtstufe (siehe
    // fanInfrastructureLevelSum / die Settlement-Skalierung) — hier nur die Ja/Nein-Schwelle.
    const target = typeof component.targetValue === "number" ? component.targetValue : 1;
    const levelSum = fanInfrastructureLevelSum(gameState, teamId);
    if (levelSum >= target) return "completed";
    return "open";
  }
  if (specialKey === "beat_expected_rank") {
    // targetValue = beim Signing eingefrorene absolute Ziel-Platzierung (erwartete Qualität − margin).
    const target = typeof component.targetValue === "number" ? component.targetValue : Number(component.targetValue);
    const rank = row?.rank ?? null;
    if (rank == null || !Number.isFinite(target)) return "open";
    if (rank <= target) return "completed";
    if (rank <= target + 2) return "at_risk";
    return "open";
  }
  if (specialKey === "form_color_cover") {
    const rosterPlayerIds = new Set(
      gameState.rosters.filter((entry) => entry.teamId === teamId).map((entry) => entry.playerId),
    );
    const colors = new Set(
      gameState.players
        .filter((player) => rosterPlayerIds.has(player.id))
        .map((player) => player.className)
        .filter(Boolean),
    );
    const parsedTarget =
      typeof component.targetValue === "number"
        ? component.targetValue
        : typeof component.targetValue === "string"
          ? Number.parseInt(component.targetValue, 10)
          : NaN;
    const targetColors = Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : 4;
    return colors.size >= targetColors ? "completed" : colors.size >= targetColors - 1 ? "at_risk" : "open";
  }
  return "open";
}

// =====================================================================================================
// TEIL B — mehrstufige Auswertung (erreichte Stufe / Fraction 0..1) für die neuen Sponsor-Bonusziele.
//
// `evaluateSpecialComponentStage` liefert statt des binären "open|completed" eine ERREICHTE STUFE als
// Fraction 0..1. Bestehende binäre Keys (ohne `stages`) fallen auf den Legacy-Evaluator zurück (0 oder 1).
// Neue mehrstufige Keys nutzen eine "höher = besser"-Metrik + die aufsteigenden `stages` der Komponente.
// `fan_infrastructure` skaliert weiterhin kontinuierlich (levelSum / CAP).
// =====================================================================================================

export type SponsorObjectiveStageResult = {
  /** Erreichte Auszahlungs-Fraction in [0,1]. */
  fraction: number;
  /** Index der höchsten erreichten Stufe (-1 = keine). */
  stageIndex: number;
  /** Roh-Metrik ("höher = besser"), oder null wenn nicht berechenbar. */
  metric: number | null;
  /** Beschriftung der erreichten Stufe (oder der Legacy-Status). */
  reachedLabel: string;
};

const MARKET_VALUE_BRACKET_STARTS = [0, 12.5, 17.5, 22.5, 30, 37.5, 45, 55, 70];

function marketValueBracketId(marketValue: number | null | undefined): number {
  if (marketValue == null || !Number.isFinite(marketValue)) return 0;
  let bracket = 0;
  for (let index = 0; index < MARKET_VALUE_BRACKET_STARTS.length; index += 1) {
    if (marketValue >= MARKET_VALUE_BRACKET_STARTS[index]!) bracket = index;
  }
  return bracket;
}

/** bracketScore je Spieler (1 = Bester seiner Marktwert-Klasse), gespiegelt aus der Beliebtheits-Logik. */
function buildBracketScoreMap(gameState: GameState): Map<string, number> {
  const ratingMap = buildPlayerRatingContractMap(gameState);
  const members = new Map<number, Array<{ playerId: string; mvs: number }>>();
  // Regel `mvsErsatz`: der Held der Klasse ist, wer die meisten Medaillenpunkte hat (`mvs` heißt hier nur noch „Rangwert“).
  const medaillen = mvsErsatzFuer(gameState) === "neu" ? saisonMedaillenPunkte(gameState) : null;
  for (const [playerId, row] of ratingMap) {
    const mvs = medaillen
      ? ruhmRangwert(medaillen.get(playerId), row.ppsSeason)
      : typeof row.mvs === "number" && Number.isFinite(row.mvs) ? row.mvs : 0;
    if (mvs <= 0) continue;
    const bracketId = marketValueBracketId(row.marketValue);
    const list = members.get(bracketId) ?? [];
    list.push({ playerId, mvs });
    members.set(bracketId, list);
  }
  const scoreByPlayerId = new Map<string, number>();
  for (const list of members.values()) {
    const sorted = list.sort((left, right) => right.mvs - left.mvs);
    const count = sorted.length;
    sorted.forEach((member, index) => {
      scoreByPlayerId.set(member.playerId, count <= 1 ? 1 : 1 - index / (count - 1));
    });
  }
  return scoreByPlayerId;
}

function rosterPlayerIdsForTeam(gameState: GameState, teamId: string): Set<string> {
  return new Set(gameState.rosters.filter((entry) => entry.teamId === teamId).map((entry) => entry.playerId));
}

function currentSeasonPerformances(gameState: GameState, teamId: string) {
  const seasonMatchdayResultIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((record) => record.seasonId === gameState.season.id)
      .map((record) => record.id),
  );
  return (gameState.seasonState.playerDisciplinePerformances ?? []).filter(
    (perf) => perf.teamId === teamId && seasonMatchdayResultIds.has(perf.matchdayResultId),
  );
}

/** Endrang eines Teams aus der Tabelle (Fallback startplatz). */
function finalRankForTeam(gameState: GameState, teamId: string, row: TeamManagementSnapshotRow | null): number | null {
  const standing = (gameState.seasonState.standings ?? {})[teamId] as { rank?: number; startplatz?: number } | undefined;
  if (typeof standing?.rank === "number" && Number.isFinite(standing.rank)) return standing.rank;
  if (typeof row?.rank === "number" && Number.isFinite(row.rank)) return row.rank;
  if (typeof standing?.startplatz === "number" && Number.isFinite(standing.startplatz)) return standing.startplatz;
  return null;
}

/** Eingefrorener Saison-Start-Tabellenplatz eines Teams (Kellerkind-Referenz), sonst null. */
function startRankForTeam(gameState: GameState, teamId: string): number | null {
  const standing = (gameState.seasonState.standings ?? {})[teamId] as { startplatz?: number } | undefined;
  if (typeof standing?.startplatz === "number" && Number.isFinite(standing.startplatz)) return standing.startplatz;
  return null;
}

/**
 * DER GLEICHE 16-VS-32-RANGRAUM-BUG WIE IM SPONSOR-VERTRAGSMODELL (PR #1384), NUR HIER:
 * `finalRankForTeam` liest `row.rank`/`standings[teamId].rank` — bei aktivem Liga-Split liga-lokal
 * 1..LEAGUE_SIZE (`team-management-overview.ts` Zeile ~204). `computeTeamExpectation` rankt dagegen
 * ALLE Teams aus `rowsByTeamId`, also global 1..TEAM_COUNT_TOTAL — AUSSER man uebergibt `gameState`,
 * dann skaliert sie seit #1379 (`resolveLeagueScopedRows`) selbst auf die eigene Liga herunter.
 * Ohne `gameState` (wie es hier bis zu diesem Fix stand) bekommt jedes Liga-2-Team einen erwarteten
 * Rang von ~17..32, der nie mit seinem liga-lokalen Endrang 1..16 vergleichbar ist — `underdog_story`
 * / `golden_fairytale` (die einzigen Aufrufer, ueber `computeObjectiveProgressMetric`) zeigten so
 * pauschal ein Overachievement von rund +LEAGUE_SIZE Raengen, auch wenn ein Team seine Erwartung
 * exakt getroffen hat. Nachgemessen am Live-Save-Abbild: Liga-2-Team auf liga-lokalem Rang 8/16,
 * global erwarteter Rang 24 statt liga-lokal erwarteter Rang 8 → Metrik 16 statt der korrekten 0.
 */
function expectedRankForTeam(gameState: GameState, rows: TeamManagementSnapshotRow[], teamId: string): number | null {
  const rowsByTeamId = new Map(rows.map((row) => [row.teamId, row] as const));
  const row = rowsByTeamId.get(teamId);
  if (!row) return null;
  return computeTeamExpectation({ row, rowsByTeamId, identity: null, gameState }).expectedRank;
}

function parseRivalTeamId(targetValue: SponsorOfferComponent["targetValue"]): string | null {
  const raw = typeof targetValue === "string" ? targetValue : "";
  const match = /^rival:(.*)$/.exec(raw);
  return match && match[1] ? match[1] : null;
}

/**
 * Parst ein "rank:N;count:M"-targetValue (stärke-skalierte Disziplin-Ziele, Fable-Review). N = geforderter
 * Disziplin-Rang (z. B. Top 5), M = geforderte Spielerzahl. Gibt null zurück, wenn das Format nicht passt
 * (dann greift der Legacy-Default). Reihenfolge/Whitespace tolerant.
 */
/** Liest den Wert eines `tag:value`-Segments aus einem targetValue (z. B. "mvbase:123.4" → "123.4"). */
function taggedTargetValue(targetValue: SponsorOfferComponent["targetValue"], tag: string): string | null {
  if (typeof targetValue !== "string") return null;
  const match = new RegExp(`(?:^|;)${tag}:([^;]*)`).exec(targetValue);
  return match ? match[1] ?? null : null;
}

export function parseRankCountTargetValue(
  targetValue: SponsorOfferComponent["targetValue"],
): { rank: number; count: number } | null {
  if (typeof targetValue !== "string") return null;
  const rankMatch = /rank:\s*(\d+)/.exec(targetValue);
  const countMatch = /count:\s*(\d+)/.exec(targetValue);
  if (!rankMatch || !countMatch) return null;
  const rank = Number(rankMatch[1]);
  const count = Number(countMatch[1]);
  if (!Number.isFinite(rank) || !Number.isFinite(count) || rank <= 0 || count <= 0) return null;
  return { rank, count };
}

/**
 * Roh-Metrik ("höher = besser") eines Bonusziels. null → nicht berechenbar (Ziel gilt als offen).
 * Behandelt sowohl die 14 Standard- als auch die 6 Golden-Keys.
 */
export function computeObjectiveProgressMetric(
  gameState: GameState,
  teamId: string,
  component: SponsorOfferComponent,
): number | null {
  const key = component.specialKey ?? "";
  const rows = buildTeamSeasonOverviewRows({ gameState });
  const row = rows.find((entry) => entry.teamId === teamId) ?? null;

  switch (key) {
    case "underdog_story":
    case "golden_fairytale": {
      const expected = expectedRankForTeam(gameState, rows, teamId);
      const final = finalRankForTeam(gameState, teamId, row);
      if (expected == null || final == null) return null;
      return expected - final;
    }
    case "momentum_series": {
      // Zahl der Spieltage, an denen das Team beim Gesamtscore im oberen Drittel der Liga lag.
      const matchdayIdByResultId = new Map(
        (gameState.seasonState.matchdayResults ?? [])
          .filter((record) => record.seasonId === gameState.season.id)
          .map((record) => [record.id, record.matchdayId] as const),
      );
      const scoresByMatchday = new Map<string, Map<string, number>>();
      for (const result of gameState.seasonState.disciplineResults ?? []) {
        const matchdayId = matchdayIdByResultId.get(result.matchdayResultId);
        if (!matchdayId) continue;
        const teamScores = scoresByMatchday.get(matchdayId) ?? new Map<string, number>();
        teamScores.set(result.teamId, (teamScores.get(result.teamId) ?? 0) + (result.totalScore ?? 0));
        scoresByMatchday.set(matchdayId, teamScores);
      }
      let strong = 0;
      for (const teamScores of scoresByMatchday.values()) {
        const ranked = [...teamScores.entries()].sort((left, right) => right[1] - left[1]);
        const cutoff = Math.max(1, Math.ceil(ranked.length / 3));
        const index = ranked.findIndex(([id]) => id === teamId);
        if (index >= 0 && index < cutoff) strong += 1;
      }
      return strong;
    }
    case "discipline_dominance": {
      const rosterSize = rosterPlayerIdsForTeam(gameState, teamId).size;
      if (rosterSize === 0) return 0;
      // Der geforderte Disziplin-Rang ist stärke-skaliert im targetValue eingefroren (Fable #3); Fallback
      // auf die ENV-Konstante für Alt-Angebote ohne eingefrorenen Rang.
      const targetRank = typeof component.targetValue === "number" ? component.targetValue : Number(component.targetValue);
      const goodRank = Number.isFinite(targetRank) && targetRank > 0 ? targetRank : SPONSOR_OBJ_DISCIPLINE_GOOD_RANK;
      const good = new Set(
        currentSeasonPerformances(gameState, teamId)
          .filter((perf) => (perf.rankInDiscipline ?? 99) <= goodRank)
          .map((perf) => perf.playerId),
      );
      return (100 * good.size) / rosterSize;
    }
    case "axis_ascension": {
      const parsed = parseAxisTargetValue(component.targetValue);
      if (!parsed) return null;
      const axisRank = getTeamAxisRank(rows, teamId, parsed.axis as SponsorAxisKey, gameState);
      if (axisRank.rank == null) return null;
      // targetValue kodiert die Baseline-Platzierung → Verbesserung = baseline − aktuell.
      return parsed.topRank - axisRank.rank;
    }
    case "fan_cult_player": {
      const rosterIds = rosterPlayerIdsForTeam(gameState, teamId);
      const bracket = buildBracketScoreMap(gameState);
      const playersById = new Map(gameState.players.map((p) => [p.id, p] as const));
      let best = 0;
      for (const id of rosterIds) {
        const score = (bracket.get(id) ?? 0) * 100;
        const player = playersById.get(id);
        const fanBonus = player?.traitsPositive?.includes("FanFavorite") ? 10 : 0;
        best = Math.max(best, Math.min(100, score + fanBonus));
      }
      return best;
    }
    case "homegrown_elevation": {
      const bracket = buildBracketScoreMap(gameState);
      const homegrown = homegrownPlayerIds(gameState, teamId);
      let best = 0;
      for (const id of homegrown) {
        best = Math.max(best, (bracket.get(id) ?? 0) * 100);
      }
      return best;
    }
    case "rival_humiliation":
    case "golden_rival_deluxe": {
      const rivalId = parseRivalTeamId(component.targetValue);
      if (!rivalId) return null;
      const ownRank = finalRankForTeam(gameState, teamId, row);
      const rivalRow = rows.find((entry) => entry.teamId === rivalId) ?? null;
      const rivalRank = finalRankForTeam(gameState, rivalId, rivalRow);
      if (ownRank == null || rivalRank == null) return null;
      return rivalRank - ownRank;
    }
    case "solvency_series": {
      const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
      return typeof team?.cash === "number" ? team.cash : 0;
    }
    case "transfer_trader":
      return computeTransferWindowNet(gameState, teamId, gameState.season.id);
    case "sustainability_architect": {
      const facilities = getTeamFacilityState(gameState, teamId);
      // Wie beim echten Saison-End-Credit (facility-season-end-service): die Arena-Einnahme skaliert
      // mit dem persistierten Beliebtheitsfaktor des Teams. Ohne diesen Faktor überschätzt das Ziel
      // die tatsächlich gutgeschriebene Einnahme. Alle anderen Gebäude bleiben flach (Faktor 1).
      const arenaPopularityFactor = computeTeamBeliebtheitFromGameState(gameState, teamId).value;
      const income = calculateFacilityIncome(facilities, { arenaPopularityFactor });
      const upkeep = calculateFacilityUpkeep(facilities);
      // Neufassung "Selbsttragende Infrastruktur" (Fable #6): Deckungsgrad = wie viel % des Unterhalts durch
      // Einnahmen gedeckt werden. Teilnahme-Gate: ohne Einkommensgebäude (Level-Summe ≥ 2) ist das Ziel
      // offen (null) — kein Gratis-Payout fürs Nichtstun, und reine Nicht-Einkommens-Gebäude erfüllen es nicht.
      if (fanInfrastructureLevelSum(gameState, teamId) < 2) return null;
      if (upkeep <= 0) return income > 0 ? 100 : 0;
      return Math.max(0, (100 * income) / upkeep);
    }
    case "fatigue_management": {
      const rosterIds = rosterPlayerIdsForTeam(gameState, teamId);
      if (rosterIds.size === 0) return 0;
      // Frische-Cap ist stärke-skaliert im targetValue eingefroren (Fable #7); Fallback auf die Konstante.
      const capTarget = typeof component.targetValue === "number" ? component.targetValue : Number(component.targetValue);
      const cap = Number.isFinite(capTarget) && capTarget > 0 ? capTarget : SPONSOR_OBJ_FATIGUE_CAP;
      // Die Mechanik (Verletzungs-Rolls, Match-Scoring) misst gegen die REINE Match-Fatigue aus
      // playerAvailabilityState (via getPlayerCurrentFatigue), NICHT gegen player.fatigue — letztere
      // trägt zusätzlich die aufsummierte Trainings-Fatigue-Schicht. Das Ziel spiegelt deshalb genau
      // dieselbe Availability-Fatigue wie die Mechanik: availability?.fatigue ?? player.fatigue ?? 0.
      const availabilityFatigueByPlayerId = new Map<string, number>();
      for (const entry of gameState.seasonState.playerAvailabilityState ?? []) {
        if (entry.teamId === teamId) availabilityFatigueByPlayerId.set(entry.playerId, entry.fatigue);
      }
      const fresh = gameState.players.filter((player) => {
        if (!rosterIds.has(player.id)) return false;
        const availabilityFatigue = availabilityFatigueByPlayerId.get(player.id);
        const matchFatigue =
          typeof availabilityFatigue === "number"
            ? availabilityFatigue
            : typeof player.fatigue === "number"
              ? player.fatigue
              : 0;
        return matchFatigue <= cap;
      }).length;
      return (100 * fresh) / rosterIds.size;
    }
    case "form_color_cover": {
      const rosterIds = rosterPlayerIdsForTeam(gameState, teamId);
      const colors = new Set(
        gameState.players.filter((player) => rosterIds.has(player.id)).map((player) => player.className).filter(Boolean),
      );
      return colors.size;
    }
    case "market_value_growth": {
      const baseRaw = taggedTargetValue(component.targetValue, "mvbase");
      const baseMv = baseRaw != null ? Number(baseRaw) : NaN;
      if (!Number.isFinite(baseMv) || baseMv <= 0) return null;
      const nowMv = row?.marketValueTotal ?? 0;
      return (100 * (nowMv - baseMv)) / baseMv;
    }
    case "discipline_specialist": {
      const discId = taggedTargetValue(component.targetValue, "discipline");
      if (!discId) return null;
      const teamCount = gameState.teams.length || 32;
      const scoreByTeam = new Map<string, number>();
      for (const result of gameState.seasonState.disciplineResults ?? []) {
        if (result.disciplineId !== discId) continue;
        scoreByTeam.set(result.teamId, (scoreByTeam.get(result.teamId) ?? 0) + (result.totalScore ?? 0));
      }
      if (scoreByTeam.size === 0) return null;
      const ranked = [...scoreByTeam.entries()].sort((left, right) => right[1] - left[1]);
      const index = ranked.findIndex(([id]) => id === teamId);
      if (index < 0) return null;
      // Invertierter Rang: Rang 1 → teamCount (höchster Metrikwert), damit die Stufen "höher = besser" passen.
      return teamCount - (index + 1) + 1;
    }
    case "beliebtheit_climb":
      return computeTeamBeliebtheitFromGameState(gameState, teamId).value * 100;
    case "captain_era": {
      const rosterIds = rosterPlayerIdsForTeam(gameState, teamId);
      const captainRecord = (gameState.teamCaptains ?? []).find(
        (entry) => entry.teamId === teamId && entry.seasonId === gameState.season.id,
      );
      const captainPlayerId = captainRecord?.playerId ?? null;
      if (!captainPlayerId || !rosterIds.has(captainPlayerId)) return 0;
      const topResult = currentSeasonPerformances(gameState, teamId).some(
        (perf) => perf.playerId === captainPlayerId && (perf.rankInDiscipline ?? 99) <= 10,
      );
      return topResult ? 3 : 1;
    }
    case "injury_prevention": {
      const rosterIds = rosterPlayerIdsForTeam(gameState, teamId);
      const injuries = (gameState.seasonState.playerAvailabilityState ?? []).filter(
        (entry) =>
          entry.teamId === teamId &&
          rosterIds.has(entry.playerId) &&
          entry.injuryStatus === "injured" &&
          (entry.injuredAtSeasonId == null || entry.injuredAtSeasonId === gameState.season.id),
      ).length;
      return injuries === 0 ? 3 : injuries <= 2 ? 2 : injuries <= 4 ? 1 : 0;
    }
    case "debt_payoff": {
      const baseRaw = taggedTargetValue(component.targetValue, "debtbase");
      const baseDebt = baseRaw != null ? Number(baseRaw) : NaN;
      if (!Number.isFinite(baseDebt) || baseDebt <= 0) return null;
      const outstanding = (gameState.seasonState.loans ?? [])
        .filter((loan) => loan.borrowerTeamId === teamId && loan.status === "active")
        .reduce((sum, loan) => sum + (loan.principalOutstanding ?? 0), 0);
      return Math.max(0, Math.min(100, (100 * (baseDebt - outstanding)) / baseDebt));
    }
    case "facility_condition": {
      const facilities = getTeamFacilityState(gameState, teamId);
      const conditions = Object.values(facilities.facilities ?? {})
        .filter((facility) => facility?.enabled)
        .map((facility) => facility.conditionPct ?? 0);
      if (conditions.length < 2) return null;
      return conditions.reduce((sum, value) => sum + value, 0) / conditions.length;
    }
    case "contract_stability": {
      const raw = taggedTargetValue(component.targetValue, "expiring");
      const ids = raw ? raw.split(",").filter(Boolean) : [];
      if (ids.length === 0) return null;
      const rosterByPlayerId = new Map(
        gameState.rosters.filter((entry) => entry.teamId === teamId).map((entry) => [entry.playerId, entry] as const),
      );
      let renewed = 0;
      for (const id of ids) {
        const entry = rosterByPlayerId.get(id);
        if (entry && (entry.contractLength ?? 0) > 1) renewed += 1;
      }
      return renewed;
    }
    case "golden_crowd_favorites": {
      const rosterIds = rosterPlayerIdsForTeam(gameState, teamId);
      const bracket = buildBracketScoreMap(gameState);
      let heroes = 0;
      for (const id of rosterIds) {
        if ((bracket.get(id) ?? 0) >= SPONSOR_OBJ_BRACKET_HERO) heroes += 1;
      }
      return heroes;
    }
    case "golden_talent_forge": {
      /**
       * Zahl der (eigenen) Spieler mit echter Entwicklung in DIESER Saison.
       *
       * HIER STAND DERSELBE FEHLER WIE IN DER ACHSE `entwicklung` (Meldung `u3wlh4`): gerechnet
       * wurde `after.marketValuePreview − before.marketValue`, und `before.marketValue` ist in
       * allen 1017 gemessenen Ereignissen 0. Das Sonderziel zaehlte damit „Spieler mit Marktwert
       * ueber 6" statt entwickelter Spieler — bei einem Ziel, das sich „hart" nennt.
       *
       * Beide Regeln laufen jetzt ueber `zaehleEntwickelteSpieler`; der Befund und die Messung
       * stehen im Kopf jener Datei. `SPONSOR_OBJ_TALENT_JUMP_ATTRIBUTE_POINTS` ist die HAERTERE Schwelle dieses
       * Sonderziels (env-steuerbar) und bleibt es — sie zaehlt jetzt nur Attributpunkte statt
       * Marktwert.
       */
      return zaehleEntwickelteSpieler(gameState, teamId, SPONSOR_OBJ_TALENT_JUMP_ATTRIBUTE_POINTS);
    }
    case "golden_discipline_monopoly": {
      const goodRank = SPONSOR_OBJ_GOLDEN_DISCIPLINE_RANK;
      const players = new Set(
        currentSeasonPerformances(gameState, teamId)
          .filter((perf) => (perf.rankInDiscipline ?? 99) <= goodRank)
          .map((perf) => perf.playerId),
      );
      return players.size;
    }
    case "golden_title_shock": {
      // Nur "schwache" Teams (eingefrorene Qualitäts-Platzierung hoch) sind eignungsberechtigt.
      const raw = typeof component.targetValue === "string" ? component.targetValue : "";
      const match = /^title_shock:(\d+)$/.exec(raw);
      const qualityRank = match ? Number.parseInt(match[1]!, 10) : Number.NaN;
      if (Number.isFinite(qualityRank) && qualityRank < SPONSOR_OBJ_TITLE_SHOCK_WEAK_RANK) {
        return 0; // starkes Team → Titel-Schock zählt nicht.
      }
      const final = finalRankForTeam(gameState, teamId, row);
      if (final == null) return 0;
      if (final <= 1) return 3;
      if (final <= 2) return 2;
      if (final <= 3) return 1;
      return 0;
    }
    case "budget_overachiever": {
      // Guter Endrang, aber nur solange der Kaderwert unter dem beim Signing eingefrorenen Deckel bleibt.
      const capRaw = taggedTargetValue(component.targetValue, "mwcap");
      const cap = capRaw != null ? Number(capRaw) : Number.NaN;
      const squadMv = row?.marketValueTotal ?? 0;
      if (Number.isFinite(cap) && cap > 0 && squadMv > cap) return 0; // Deckel gesprengt → kein Bonus.
      const final = finalRankForTeam(gameState, teamId, row);
      if (final == null) return null;
      const teamCount = gameState.teams.length || 32;
      return teamCount - final + 1; // invertierter Rang: besser platziert = höher.
    }
    case "cellar_escape": {
      const final = finalRankForTeam(gameState, teamId, row);
      if (final == null) return null;
      const teamCount = gameState.teams.length || 32;
      // Kellerkind-Bedingung: nur Teams, die tatsächlich IN der Kellerzone (Bottom-5, eingefrorener
      // Saison-Startplatz) begonnen haben, können sie „verlassen". Ohne diese Prüfung zahlte das Ziel
      // rein anhand des invertierten ENDrangs — ein weak-squad-Team im Mittelfeld kassierte „raus aus
      // Bottom-5", ohne je im Keller gewesen zu sein. Fehlt der Startplatz (Alt-Save), wird nicht
      // gegatet (lenientes Verhalten wie zuvor), statt legitime Auszahlungen fälschlich zu nullen.
      const startRank = startRankForTeam(gameState, teamId);
      if (startRank != null && startRank < teamCount - 4) return 0; // Start außerhalb Bottom-5 → kein Aufstieg.
      return teamCount - final + 1; // invertierter Rang; Stufen prüfen "raus aus der Kellerzone".
    }
    case "giant_killer": {
      // Zahl der Spieltage, an denen das Team den Tagesscore mindestens EINES Top-4-Teams (nach Endrang) übertraf.
      const results = gameState.seasonState.disciplineResults ?? [];
      if (results.length === 0) return null;
      const topTeams = new Set<string>();
      for (const team of gameState.teams) {
        const teamRow = rows.find((entry) => entry.teamId === team.teamId) ?? null;
        const teamRank = finalRankForTeam(gameState, team.teamId, teamRow);
        if (teamRank != null && teamRank <= 4) topTeams.add(team.teamId);
      }
      if (topTeams.size === 0) return null;
      const scoreByMatchdayTeam = new Map<string, Map<string, number>>();
      for (const result of results) {
        const md = result.matchdayResultId;
        if (!scoreByMatchdayTeam.has(md)) scoreByMatchdayTeam.set(md, new Map());
        const perTeam = scoreByMatchdayTeam.get(md)!;
        perTeam.set(result.teamId, (perTeam.get(result.teamId) ?? 0) + (result.totalScore ?? 0));
      }
      let kills = 0;
      for (const perTeam of scoreByMatchdayTeam.values()) {
        const own = perTeam.get(teamId);
        if (own == null) continue;
        for (const top of topTeams) {
          if (top === teamId) continue;
          const topScore = perTeam.get(top);
          if (topScore != null && own > topScore) {
            kills += 1;
            break;
          }
        }
      }
      return kills;
    }
    default:
      return null;
  }
}

function homegrownPlayerIds(gameState: GameState, teamId: string): Set<string> {
  const rosterEntries = gameState.rosters.filter((entry) => entry.teamId === teamId);
  const rosterIds = new Set(rosterEntries.map((entry) => entry.playerId));
  const homegrown = new Set<string>();
  // (a) Versprochene Rolle „Talent“ = selbst entwickelter Nachwuchs. (Das Rollen-Etikett des Kadereintrags ist entfernt, Chris
  // 25.11.: jeder Kaufweg schrieb dort „Nachwuchs“, damit zaehlte jeder gekaufte Spieler als Eigengewaechs.)
  for (const entry of rosterEntries) {
    if (entry.promisedRole === "prospect") homegrown.add(entry.playerId);
  }
  // (b) transferHistory-Quelle draft/nachwuchs/academy (Zugang zum Team via Nachwuchs).
  for (const t of gameState.transferHistory ?? []) {
    if (t.toTeamId !== teamId || !rosterIds.has(t.playerId)) continue;
    const source = String(t.source ?? "").toLowerCase();
    if (/draft|nachwuchs|academy|prospect|youth/.test(source)) homegrown.add(t.playerId);
  }
  return homegrown;
}

/**
 * DIE IM VERTRAG EINGEFRORENEN ACHSEN-KONDITIONEN EINER SPECIAL-KOMPONENTE — oder null, wenn die
 * Komponente gar keine V4-Achse ist.
 *
 * WARUM DAS EINE EIGENE, EXPORTIERTE FUNKTION IST: bis hierher stand diese Term-Ableitung inline in
 * `evaluateSpecialComponentStage`. Seit der Analytics Room denselben Fortschritt WAEHREND der Saison
 * anzeigt (`lib/facilities/analytics-live-progress.ts`), gaebe es sonst zwei Stellen, die aus
 * demselben `targetValue` Konditionen lesen — und damit die Moeglichkeit, dass Anzeige und Abrechnung
 * auseinanderlaufen. Eine Anzeige, die etwas anderes sagt als die Abrechnung, ist schlimmer als keine
 * Anzeige. Also: EINE Ableitung, beide Pfade lesen hier.
 *
 * Verhalten unveraendert gegenueber der inline-Fassung: `axisbase` faellt auf 0 zurueck, `axisscale`
 * und `axisoffset` auf die Katalogwerte der Achse (Altvertraege ohne Tags bleiben damit lesbar).
 */
export function sponsorV4AxisTermsFromComponent(
  component: SponsorOfferComponent,
): SponsorV4AxisTerms | null {
  const axisKey = sponsorV4AxisKeyFromSpecialKey(component.specialKey ?? "");
  if (!axisKey) return null;
  const definition = sponsorV4AxisDefinition(axisKey);
  const number = (tag: string, fallback: number) => {
    const raw = taggedTargetValue(component.targetValue, tag);
    const parsed = raw != null ? Number(raw) : NaN;
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  return {
    key: axisKey,
    baseline: number("axisbase", 0),
    scale: number("axisscale", definition.scale),
    offset: number("axisoffset", definition.offset),
  };
}

/**
 * Mehrstufige Auswertung: erreichte Stufe / Fraction 0..1 einer special-Komponente. Generalisiert den
 * bisherigen binären Pfad — bestehende binäre Keys (ohne `stages`) liefern weiterhin 0 oder 1.
 */
export function evaluateSpecialComponentStage(
  gameState: GameState,
  teamId: string,
  component: SponsorOfferComponent,
): SponsorObjectiveStageResult {
  const key = component.specialKey ?? "";

  // DIE ZWEI LEIH-ZIELE (Frische, Achsen-Rang) — binaer und ohne Sockelabzug. Sie stehen VOR der
  // Achse, weil sie sie ersetzen; ein Neuvertrag traegt nie beides.
  if (istLeihZiel(key)) {
    const stand = werteLeihZiel(gameState, teamId, component);
    return {
      fraction: stand.fraction,
      stageIndex: stand.fraction > 0 ? 0 : -1,
      metric: stand.metric,
      reachedLabel: stand.reachedLabel,
    };
  }

  // V4-ACHSE: gemessen gegen die im Vertrag eingefrorene EIGENE Ausgangslage, nie gegen die Liga.
  // Die Konditionen stehen im targetValue, damit Anzeige und Settlement dieselbe Zahl lesen und ein
  // spaeterer Zustandswechsel den Vertrag nicht nachtraeglich verschiebt.
  const axisTerms = sponsorV4AxisTermsFromComponent(component);
  if (axisTerms) {
    const progress = evaluateSponsorV4Axis(gameState, teamId, axisTerms);
    return {
      fraction: progress.fraction,
      stageIndex: progress.fraction > 0 ? 0 : -1,
      metric: progress.metric,
      reachedLabel: `${progress.label} ${einheitMitZahl(progress.metric, progress.unit)} von ${einheitMitZahl(progress.target, progress.unit)}`,
    };
  }

  // Fan-Infrastruktur: kontinuierliche Skalierung (levelSum / CAP) — kein Stufen-Raster.
  if (key === "fan_infrastructure") {
    const levelSum = fanInfrastructureLevelSum(gameState, teamId);
    const fraction = Math.max(0, Math.min(1, levelSum / FAN_INFRASTRUCTURE_LEVEL_CAP));
    return {
      fraction,
      stageIndex: fraction > 0 ? 0 : -1,
      metric: levelSum,
      reachedLabel: `Fan-Infrastruktur ${levelSum}/${FAN_INFRASTRUCTURE_LEVEL_CAP}`,
    };
  }

  const stages = component.stages;
  if (stages && stages.length > 0) {
    const metric = computeObjectiveProgressMetric(gameState, teamId, component);
    if (metric == null) {
      return { fraction: 0, stageIndex: -1, metric: null, reachedLabel: "offen" };
    }
    const ascending = [...stages].sort((left, right) => left.threshold - right.threshold);
    let best = { fraction: 0, stageIndex: -1, label: "offen" };
    ascending.forEach((entry, index) => {
      if (metric >= entry.threshold) {
        best = { fraction: entry.fraction, stageIndex: index, label: entry.label };
      }
    });
    return { fraction: best.fraction, stageIndex: best.stageIndex, metric, reachedLabel: best.label };
  }

  // Legacy/binär: bestehender String-Evaluator → completed = volle Auszahlung.
  const status = evaluateSpecialComponentForObjective(gameState, teamId, component);
  return {
    fraction: status === "completed" ? 1 : 0,
    stageIndex: status === "completed" ? 0 : -1,
    metric: null,
    reachedLabel: status,
  };
}

/**
 * Zahl und Einheit — mit dem Leerzeichen dazwischen.
 *
 * Hier stand `${zahl}${einheit}` und daraus wurde „0Stufen von 2Stufen". Genau diese Schreibweise
 * hatte Chris auf der Sponsorenkarte schon einmal gemeldet („20Sprünge"); dort wurde sie repariert,
 * in der Abrechnungszeile blieb sie stehen. Jetzt gibt es eine Stelle statt zweier.
 */
function einheitMitZahl(wert: number, einheit: string): string {
  return `${wert} ${einheit}`.trim();
}

/**
 * WAS EIN SONDERZIEL GERADE STEHT — in Zahlen UND in lesbaren Worten, aus einer Hand.
 *
 * GEMELDET VON CHRIS: „Ich habe als Saisonziel den Ausbau von 2 Gebäuden meiner Wahl — das habe ich
 * bereits erledigt. Da würde ich erwarten, dass das Ziel schon als abgeschlossen da steht."
 *
 * Das Board-Ziel las bis hierher `evaluateSpecialComponentForObjective` — den BINAEREN Alt-Bewerter.
 * Der kennt die V4-Achsen nicht (sie kamen erst mit dem Stufen-Bewerter dazu) und faellt fuer jede
 * Achse durch bis zum abschliessenden `return "open"`. Ein Achsen-Ziel konnte auf dem Board also
 * NIE erfuellt aussehen, egal wie viel gebaut wurde. Zugleich reichte der Board-Bauer den rohen
 * `targetValue` durch — auf Chris' Bildschirm stand woertlich `axisbase:2;axisscale:2;axisoffset:0`.
 *
 * Diese Funktion ist die eine Stelle, die aus einer Sonderziel-Komponente Stand, Zielmarke und
 * Zwischenstand ableitet. Gerechnet wird nicht hier, sondern in `evaluateSpecialComponentStage` —
 * die Funktion formuliert nur, was dort herauskommt.
 */
export type SonderzielStand = {
  status: "open" | "at_risk" | "completed";
  /** Erreichter Anteil 0..1 — bei stufenlosen Achsen der anteilige Auszahlungsfaktor. */
  fraction: number;
  /** Lesbare Zielmarke („2 Stufen"), oder null wenn die Komponente keine bezifferbare Marke hat. */
  zielText: string | null;
  /** Lesbarer Zwischenstand („Ausbau 0 Stufen von 2 Stufen"). */
  standText: string;
};

export function beschreibeSonderziel(
  gameState: GameState,
  teamId: string,
  component: SponsorOfferComponent,
): SonderzielStand {
  const stand = evaluateSpecialComponentStage(gameState, teamId, component);
  const axisTerms = sponsorV4AxisTermsFromComponent(component);
  const achse = axisTerms ? evaluateSponsorV4Axis(gameState, teamId, axisTerms) : null;
  /**
   * ANTEILIG HEISST NICHT ERFUELLT. Eine Achse zahlt auf jedem Zwischenstand — „abgeschlossen" darf
   * trotzdem erst stehen, wenn die Marke wirklich erreicht ist. Alles dazwischen ist `at_risk`:
   * angefangen, aber noch nicht durch. Das ist der Status, den die Ziel-Ansicht schon kennt.
   */
  const status = stand.fraction >= 1 ? "completed" : stand.fraction > 0 ? "at_risk" : "open";
  return {
    status,
    fraction: stand.fraction,
    zielText: achse ? einheitMitZahl(achse.target, achse.unit) : null,
    standText: stand.reachedLabel,
  };
}
