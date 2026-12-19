/**
 * KENNZAHLEN FUER TABELLEN-SORTIERER (19.12., Fehlerklasse 7 / F5): Punkte, Diff und erzielte Punkte je Team aus dem
 * Spielstand, damit jede Tabelle ausserhalb der Buchung (Arena-Stand, HUD, Saisonstand-Leichtzeile, Briefing)
 * mit `vergleicheTabellenKennzahlen` sortiert statt mit einer eigenen Kette.
 *
 * Punkte und Diff kommen aus `seasonState.standings` (gebucht), die erzielten Punkte aus den gebuchten
 * Ergebniszeilen (`summiereSaisonSeitenstand`). Die Summe wird je `disciplineResults`-Liste einmal gebildet.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { TabellenKennzahlen } from "@/lib/standings/standings-tiebreaker-policy";
import { summiereSaisonSeitenstand, type SaisonSeitenstand } from "@/lib/standings/standings-verhaeltnis";

type StandGameState = Pick<GameState, "seasonState" | "season">;

const SEITENSTAND_MEMO = new WeakMap<object, Map<string, SaisonSeitenstand> | null>();

/** Saison-Seitenstand je Team der laufenden Saison, je Ergebnisliste einmal gerechnet. `null` ohne Duell-Zeilen. */
export function saisonSeitenstandJeTeam(gameState: StandGameState): Map<string, SaisonSeitenstand> | null {
  const liste = gameState.seasonState?.disciplineResults;
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id ?? null;
  if (!liste || !seasonId) return null;
  const memoKey = liste as object;
  if (SEITENSTAND_MEMO.has(memoKey)) return SEITENSTAND_MEMO.get(memoKey) ?? null;
  const aus = summiereSaisonSeitenstand(gameState, seasonId);
  SEITENSTAND_MEMO.set(memoKey, aus);
  return aus;
}

export function tabellenKennzahlenVon(gameState: StandGameState, teamId: string): TabellenKennzahlen {
  const stand = gameState.seasonState?.standings?.[teamId];
  const seiten = saisonSeitenstandJeTeam(gameState)?.get(teamId) ?? null;
  return {
    punkte: typeof stand?.points === "number" ? stand.points : 0,
    diff: typeof stand?.verhaeltnis === "number" ? stand.verhaeltnis : null,
    erzielt: seiten ? seiten.fuer : null,
  };
}
