/**
 * Was das Saisonziel WIRKLICH fürs Vertrauen bucht. Das Ziel des Vorstands selbst bringt nichts Festes: gebucht wird nach Platz gegen die
 * Erwartung aus der Kaderstärke (`erwartungsVertrauen`, Ziel `expectation-rank`). Ein ausgehandeltes höheres oder tieferes Ziel ERSETZT es
 * (`vorstandEinZiel`): die Erwartung wandert um dieselben Plätze mit. Anzeige liest dieselbe Funktion wie die Buchung.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { erwartungsVertrauen } from "@/lib/board/ziel-vertrauen";
import { vorstandEinZielAktivFuer } from "@/lib/resolve/vorstand-ein-ziel";

export type BudgetZielBuchung = {
  /** Erwarteter Platz aus der Kaderstärke (null vor dem Draft: noch kein Kader). */
  erwartung: number | null;
  /** Teams in der Liga, soweit bekannt. */
  teams: number | null;
  /** Vertrauen für einen Endplatz; null ohne Erwartung. */
  fuerPlatz: (platz: number) => number | null;
};

/** `neuesZiel`: der Rang, der gerade verhandelt wird (Vorschau vor der Unterschrift); ohne ihn zählt der gespeicherte Stand. */
export function budgetZielBuchung(gameState: GameState, teamId: string, neuesZiel?: number | null): BudgetZielBuchung {
  const ziel = (gameState.seasonState.teamSeasonObjectives ?? []).find(
    (o) => o.seasonId === gameState.season.id && o.teamId === teamId && o.objectiveId === "expectation-rank",
  );
  const treffer = /#(\d+)\s*\/\s*(\d+)/.exec(ziel?.detail ?? "");
  let erwartung = treffer ? Number(treffer[1]) : null;
  const teams = treffer ? Number(treffer[2]) : null;
  const gebuchtesZiel = Number(/(\d+)/.exec(String(ziel?.targetValue ?? ""))?.[1] ?? NaN);
  if (erwartung != null && neuesZiel != null && Number.isFinite(gebuchtesZiel) && vorstandEinZielAktivFuer(gameState)) {
    erwartung = Math.max(1, Math.min(teams ?? Number.MAX_SAFE_INTEGER, erwartung + (neuesZiel - gebuchtesZiel)));
  }
  return { erwartung, teams, fuerPlatz: (platz) => (erwartung == null ? null : erwartungsVertrauen(erwartung, platz)) };
}

const vz = (v: number) => `${v > 0.001 ? "+" : v < -0.001 ? "−" : "±"}${Math.abs(v).toFixed(2).replace(".", ",")}`;

/** Ein Satz für die Stellen, die früher „erreicht +x · verfehlt −y“ sagten. `zusatz` = Extra aus dem gewählten Ehrgeiz. */
export function zielBuchungSatz(buchung: BudgetZielBuchung, zielRang: number | null, zusatz: { ok: number; nein: number }, herkunft = "deinem Ziel"): string {
  const nachPlatz =
    zielRang != null && buchung.fuerPlatz(zielRang) != null
      ? `Vertrauen zählt nach Endplatz: Platz ${zielRang} bringt ${vz(buchung.fuerPlatz(zielRang)!)}, je Platz ±0,12`
      : "Vertrauen zählt nach Endplatz: die Erwartung treffen bringt +0,10, je Platz ±0,12";
  if (Math.abs(zusatz.ok) < 0.001 && Math.abs(zusatz.nein) < 0.001) return nachPlatz;
  return `${nachPlatz}; dazu aus ${herkunft}: erreicht ${vz(zusatz.ok)}, verfehlt ${vz(zusatz.nein)}`;
}
