/**
 * Was das Saisonziel WIRKLICH fürs Vertrauen bucht. Das Ziel des Vorstands selbst bringt nichts Festes: gebucht wird nach Platz gegen die
 * Erwartung aus der Kaderstärke (`erwartungsVertrauen`, Ziel `expectation-rank`). Ein höheres oder tieferes Ziel aus dem Budget-Gespräch
 * legt nur einen Zusatz obendrauf (`AMBITION_FOLGE`). Anzeige liest dieselbe Funktion wie die Buchung.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { erwartungsVertrauen } from "@/lib/board/ziel-vertrauen";

export type BudgetZielBuchung = {
  /** Erwarteter Platz aus der Kaderstärke (null vor dem Draft: noch kein Kader). */
  erwartung: number | null;
  /** Teams in der Liga, soweit bekannt. */
  teams: number | null;
  /** Vertrauen für einen Endplatz; null ohne Erwartung. */
  fuerPlatz: (platz: number) => number | null;
};

export function budgetZielBuchung(gameState: GameState, teamId: string): BudgetZielBuchung {
  const ziel = (gameState.seasonState.teamSeasonObjectives ?? []).find(
    (o) => o.seasonId === gameState.season.id && o.teamId === teamId && o.objectiveId === "expectation-rank",
  );
  const treffer = /#(\d+)\s*\/\s*(\d+)/.exec(ziel?.detail ?? "");
  const erwartung = treffer ? Number(treffer[1]) : null;
  const teams = treffer ? Number(treffer[2]) : null;
  return { erwartung, teams, fuerPlatz: (platz) => (erwartung == null ? null : erwartungsVertrauen(erwartung, platz)) };
}

const vz = (v: number) => `${v > 0.001 ? "+" : v < -0.001 ? "−" : "±"}${Math.abs(v).toFixed(2).replace(".", ",")}`;

/** Ein Satz für die Stellen, die früher „erreicht +x · verfehlt −y“ sagten. `zusatz` = Extra aus dem gewählten Ehrgeiz. */
export function zielBuchungSatz(buchung: BudgetZielBuchung, zielRang: number | null, zusatz: { ok: number; nein: number }): string {
  const nachPlatz =
    zielRang != null && buchung.fuerPlatz(zielRang) != null
      ? `Vertrauen zählt nach Endplatz: Platz ${zielRang} bringt ${vz(buchung.fuerPlatz(zielRang)!)}, je Platz ±0,12`
      : "Vertrauen zählt nach Endplatz: die Erwartung treffen bringt +0,10, je Platz ±0,12";
  if (Math.abs(zusatz.ok) < 0.001 && Math.abs(zusatz.nein) < 0.001) return nachPlatz;
  return `${nachPlatz}; dazu aus deinem Ziel: erreicht ${vz(zusatz.ok)}, verfehlt ${vz(zusatz.nein)}`;
}
