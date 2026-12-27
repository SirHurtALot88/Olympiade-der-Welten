import { gemerkt } from "@/lib/foundation/rechen-merker";
import { verleihPufferFuer } from "@/lib/finance/geldverleiher";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamCashSalarySoftTarget, getTeamSalarySum } from "@/lib/ai/ai-cash-salary-target-service";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { isSeasonOne } from "@/lib/season/transfer-season-policy";
import { getSeasonEconomyFactorWindow } from "@/lib/season/season-economy-factors";
import { getTeamOutstandingDebt } from "@/lib/finance/loan-service";
import { NOT_RESERVE_PUFFER_FAKTOR, notReserveAktivFuer } from "@/lib/resolve/not-reserve";

/** League-median salary anchor for S2+ buffer (teams with thin salary history). */
export const PLANNER_LEAGUE_SALARY_BUFFER_RATIO = 0.35;

export const PLANNER_LIQUIDITY_BUFFER_MW_RATIO = 0.1;
export const PLANNER_LIQUIDITY_BUFFER_MIN = 3;

/** Anteil der offenen Restschuld, der zusätzlich als Vorsichts-Puffer aufgeschlagen wird. */
export const PLANNER_DEBT_CAUTION_RATIO = 0.15;
/** Deckelt den Restschuld-Aufschlag relativ zum Kader-Marktwert, damit er nicht ausufert. */
export const PLANNER_DEBT_CAUTION_CAP_MW_RATIO = 0.5;

function round(value: number) {
  return Math.round(value * 100) / 100;
}

export function usesSingleCashPlanningPolicy(gameState: GameState): boolean {
  return !isSeasonOne(gameState.season.id);
}

export function resolveTeamRosterMarketValue(gameState: GameState, teamId: string): number {
  const playerById = new Map(gameState.players.map((player) => [player.id, player] as const));
  return round(
    gameState.rosters
      .filter((entry) => entry.teamId === teamId)
      .reduce((sum, entry) => {
        const player = playerById.get(entry.playerId);
        const economy = resolvePlayerEconomyContract({ player, rosterEntry: entry });
        return sum + (economy.marketValue ?? 0);
      }, 0),
  );
}

export function getLeagueMedianTeamSalary(gameState: GameState): number {
  // Gefragt je Klub und Verleiher: im Rechen-Merker nur einmal je Spielstand (sonst jedes Mal alle Kader aller Klubs).
  return gemerkt("liga-median-gehalt", gameState, () => rechneLeagueMedianTeamSalary(gameState));
}

function rechneLeagueMedianTeamSalary(gameState: GameState): number {
  const salaries = gameState.teams
    .map((team) => getTeamSalarySum(gameState, team.teamId))
    .filter((value) => value > 0)
    .sort((left, right) => left - right);
  if (salaries.length === 0) return 0;
  const mid = Math.floor(salaries.length / 2);
  return salaries.length % 2 === 1
    ? salaries[mid]!
    : round((salaries[mid - 1]! + salaries[mid]!) / 2);
}

/**
 * Vorsichts-Aufschlag aus offener Restschuld (siehe docs/design/kredit-system.md, KI-Anbindung):
 * ein verschuldetes Team hält einen größeren Cash-Puffer, gedeckelt relativ zum Kader-Marktwert,
 * damit ein extrem hoch verschuldetes kleines Team nicht den Puffer sprengt.
 */
function resolveDebtCautionBuffer(gameState: GameState, teamId: string, rosterMw: number): number {
  const outstandingDebt = getTeamOutstandingDebt(gameState, teamId);
  if (outstandingDebt <= 0) return 0;
  const raw = outstandingDebt * PLANNER_DEBT_CAUTION_RATIO;
  const cap = Math.max(PLANNER_LIQUIDITY_BUFFER_MIN, rosterMw * PLANNER_DEBT_CAUTION_CAP_MW_RATIO);
  return round(Math.min(raw, cap));
}

/**
 * S1-MW-Rücklagequote, Finanz-Vorsicht-skaliert (Bug #106): dieselbe Finance-Achse, die den S2+
 * Soft-Ratio unten steuert (`getTeamCashSalarySoftTarget`, 0.25–0.75 symmetrisch um 0.5), skaliert
 * hier die MW-Basisquote um denselben Faktor. Bei neutralem `finances` (5 → Soft-Ratio 0.5) bleibt
 * die Quote exakt `PLANNER_LIQUIDITY_BUFFER_MW_RATIO` (0.1) — unverändertes Verhalten im Default-Fall.
 *
 * VORHER: `resolveTeamLiquidityBufferTarget` gab `mwBuffer` für Saison 1 zurück, BEVOR überhaupt
 * irgendein Finance-Wert gelesen wurde — ein finanziell vorsichtiges Team (hohe `identity.finances`)
 * bekam exakt dieselbe Kader-Rücklage wie ein finanziell sorgloses Team mit identischem Kader-
 * Marktwert. Für S2+ floss dieselbe Finance-Achse längst ein (`baseSoftRatio` unten); S1 blieb außen vor.
 */
function resolveSeason1LiquidityBufferMwRatio(gameState: GameState, teamId: string): number {
  const softRatio = getTeamCashSalarySoftTarget(gameState, teamId);
  return Math.round(PLANNER_LIQUIDITY_BUFFER_MW_RATIO * (softRatio / 0.5) * 1000) / 1000;
}

/**
 * S2+ liquidity buffer: finance-scaled cash/salary target (0.25–0.75× own salary),
 * floored by league-median salary anchor. Excess cash above this buffer is spendable.
 */
export function resolveTeamLiquidityBufferTarget(gameState: GameState, teamId: string): number {
  const rosterMw = resolveTeamRosterMarketValue(gameState, teamId);
  const debtCautionBuffer = resolveDebtCautionBuffer(gameState, teamId, rosterMw);
  if (!usesSingleCashPlanningPolicy(gameState)) {
    const mwRatio = resolveSeason1LiquidityBufferMwRatio(gameState, teamId);
    return round(Math.max(PLANNER_LIQUIDITY_BUFFER_MIN, rosterMw * mwRatio) + debtCautionBuffer);
  }
  const mwBuffer = round(Math.max(PLANNER_LIQUIDITY_BUFFER_MIN, rosterMw * PLANNER_LIQUIDITY_BUFFER_MW_RATIO) + debtCautionBuffer);
  const salary = getTeamSalarySum(gameState, teamId);
  if (salary <= 0) {
    const leagueMedian = getLeagueMedianTeamSalary(gameState);
    if (leagueMedian <= 0) return mwBuffer;
    return round(Math.max(PLANNER_LIQUIDITY_BUFFER_MIN, leagueMedian * PLANNER_LEAGUE_SALARY_BUFFER_RATIO) + debtCautionBuffer);
  }
  const teamCash = gameState.teams.find((entry) => entry.teamId === teamId)?.cash ?? 0;
  const baseSoftRatio = getTeamCashSalarySoftTarget(gameState, teamId);

  // Hysteresis: build buffer up to `high`, but once above it, lower the effective buffer target
  // back down toward `low` so cash is deterministically spendable again (no infinite hoarding).
  const factorWindow = getSeasonEconomyFactorWindow({
    saveId: gameState.season.id,
    seasonId: gameState.season.id,
    seasonState: gameState.seasonState,
  }).map((entry) => entry.factor);
  const next2Min = Math.min(factorWindow[0] ?? 1, factorWindow[1] ?? 1, factorWindow[2] ?? 1);
  const next2Max = Math.max(factorWindow[0] ?? 1, factorWindow[1] ?? 1, factorWindow[2] ?? 1);

  // If upcoming salary factors look worse (<1), be a bit more cautious; if clearly better (>1),
  // allow a bit more risk (smaller buffer).
  const cautionBump =
    next2Min < 1 ? (1 - next2Min) * 0.35 + (next2Min < 0.85 ? 0.06 : 0) : 0;
  const riskRelief = next2Max > 1.05 ? (next2Max - 1.05) * 0.12 : 0;
  const lowRatio = Math.max(0.18, Math.min(0.95, baseSoftRatio + cautionBump - riskRelief));
  const highRatio = Math.max(lowRatio + 0.08, Math.min(1.0, lowRatio + 0.18));

  const cashRatio = salary > 0 ? teamCash / salary : 0;
  // Stempel `notReserve` (Chris, 20.12.): nur eine kleine Notreserve, der Rest ist zum Ausgeben da.
  const pufferFaktor = notReserveAktivFuer(gameState) ? NOT_RESERVE_PUFFER_FAKTOR : 1;
  const ownBuffer = salary * (cashRatio + 0.01 >= highRatio ? lowRatio : highRatio) * pufferFaktor;
  const leagueMedian = getLeagueMedianTeamSalary(gameState);
  const leagueAnchor = leagueMedian > 0 ? leagueMedian * PLANNER_LEAGUE_SALARY_BUFFER_RATIO * pufferFaktor : 0;
  return round(Math.max(PLANNER_LIQUIDITY_BUFFER_MIN, ownBuffer, leagueAnchor) + debtCautionBuffer);
}

export function resolveTeamSpendableCashForPlanning(
  gameState: GameState,
  teamId: string,
  teamCash: number,
): number {
  // GELDVERLEIHER: sein Verleih-Puffer ist kein Geld zum Ausgeben (lib/finance/geldverleiher.ts).
  const buffer = resolveTeamLiquidityBufferTarget(gameState, teamId) + verleihPufferFuer(gameState, teamId);
  return round(Math.max(0, teamCash - buffer));
}

export function resolveTeamCashHeadroom(gameState: GameState, teamId: string, teamCash?: number): number {
  const cash = teamCash ?? gameState.teams.find((entry) => entry.teamId === teamId)?.cash ?? 0;
  return resolveTeamSpendableCashForPlanning(gameState, teamId, cash);
}
