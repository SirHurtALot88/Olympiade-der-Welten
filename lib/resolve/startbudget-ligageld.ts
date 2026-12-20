/**
 * STARTBUDGET JE LIGA (Gehaltskonzept Schritt 7, Stempel `ligageld`, Chris 20.12.: "ich will das mal ingame testen").
 *
 * Konzept `transferwelt/gehalt-ligageld-fable-20-12.md` 15.4 (Schritt 7) und 15.9: Mit dem Ligageld bekommt Liga 2 nur noch die Haelfte des Geldes von Liga 1. Starten beide
 * Ligen mit den alten Startbudgets, schrumpft Liga 2 unter dem neuen Geld auf rund 10,7 Spieler (Lehre 4). Das Startbudget muss also je Liga zum Geld passen:
 * Liga 1 im Schnitt etwa 320 (heute 266 im Abbild), Liga 2 etwa 170 (heute 225), die Summe bleibt gleich (kein zusaetzliches Geld im Spiel).
 *
 * REGEL: `team.budget` (die Basis fuer Budget-Rang, Draft-Stufen 200/260/300, Sponsor-Qualitaetsrang, Vorstand) wird beim ANLEGEN eines neuen Battle-Spiels je Liga mit
 * einem Faktor skaliert, so dass `Schnitt Liga 2 / Schnitt Liga 1 = 170 / 320` und die Summe gleich bleibt. Die Reihenfolge der Teams INNERHALB einer Liga aendert sich nicht
 * (ein Faktor je Liga, streng monoton). Es gibt keinen harten Deckel und keine Mindestgrenze; die Spreizung der Liga bleibt wie sie ist.
 *
 * WANN: nur beim Anlegen eines neuen Spiels mit dem Stempel `ligageld` = `neu` (`lib/resolve/ligageld.ts`, Rueckweg `OLY_LIGAGELD=alt`). Ein laufender Spielstand behaelt seine
 * Budgets (die Kasse ist laengst gebucht). Der Faktor steht zur Anzeige und Messung im Startbudget-Stempel (`seasonState.startbudgetStaffel.ligageldStart`); kein Rechenweg liest
 * ihn spaeter, die Regel ist mit dem Anlegen vollzogen. Rein, ohne Prozessvariable.
 */
import type { LeagueTier } from "@/lib/season/league-split";

/** Schnitt-Startbudget Liga 1 und Liga 2 laut Konzept 15.9 (nur das Verhaeltnis zaehlt, die Summe bleibt die des Spiels). */
export const STARTBUDGET_LIGAGELD_ZIEL = { liga1: 320, liga2: 170 } as const;
/** Liga 2 startet mit gut der Haelfte des Liga-1-Schnitts (170 / 320). */
export const STARTBUDGET_LIGAGELD_VERHAELTNIS = STARTBUDGET_LIGAGELD_ZIEL.liga2 / STARTBUDGET_LIGAGELD_ZIEL.liga1;

export type StartbudgetLigageldFaktoren = { liga1: number; liga2: number };

type TeamMitBudget = { teamId: string; budget?: number | null };

/**
 * Die zwei Faktoren: Schnitt Liga 2 danach = Schnitt Liga 1 danach x 170/320, Summe aller Budgets gleich.
 * `null`, wenn eine Liga leer ist oder ihr Schnitt nicht positiv (dann bleibt alles wie es ist).
 */
export function startbudgetLigageldFaktoren(
  teams: ReadonlyArray<TeamMitBudget>,
  leagueByTeamId: Readonly<Record<string, LeagueTier>> | null | undefined,
): StartbudgetLigageldFaktoren | null {
  if (!leagueByTeamId) return null;
  const summe = { liga1: 0, liga2: 0 };
  const anzahl = { liga1: 0, liga2: 0 };
  for (const team of teams) {
    const tier = leagueByTeamId[team.teamId];
    if (tier !== "liga1" && tier !== "liga2") continue;
    summe[tier] += Number.isFinite(team.budget) ? (team.budget as number) : 0;
    anzahl[tier] += 1;
  }
  if (anzahl.liga1 === 0 || anzahl.liga2 === 0 || summe.liga1 <= 0 || summe.liga2 <= 0) return null;
  const gesamt = summe.liga1 + summe.liga2;
  const schnitt1 = gesamt / (anzahl.liga1 + STARTBUDGET_LIGAGELD_VERHAELTNIS * anzahl.liga2);
  const schnitt2 = STARTBUDGET_LIGAGELD_VERHAELTNIS * schnitt1;
  return { liga1: schnitt1 / (summe.liga1 / anzahl.liga1), liga2: schnitt2 / (summe.liga2 / anzahl.liga2) };
}

/** Wendet die Faktoren auf `budget` an (ganze C). Teams ohne Liga bleiben unberuehrt. Gibt `faktoren: null` zurueck, wenn nichts zu tun ist. */
export function startbudgetLigageldAnwenden<T extends TeamMitBudget>(
  teams: ReadonlyArray<T>,
  leagueByTeamId: Readonly<Record<string, LeagueTier>> | null | undefined,
): { teams: T[]; faktoren: StartbudgetLigageldFaktoren | null } {
  const faktoren = startbudgetLigageldFaktoren(teams, leagueByTeamId);
  if (!faktoren || !leagueByTeamId) return { teams: [...teams], faktoren: null };
  return {
    faktoren,
    teams: teams.map((team) => {
      const tier = leagueByTeamId[team.teamId];
      if (tier !== "liga1" && tier !== "liga2") return team;
      return { ...team, budget: Math.round((team.budget ?? 0) * faktoren[tier]) };
    }),
  };
}

/** Das Einnahmen-Verhaeltnis Liga 2 zu Liga 1 fuer die Startkasse und das Start-Gehalt der Auslandsklubs mit Ligageld (statt 0,85). */
export const STARTBUDGET_LIGAGELD_AUSLAND_LIGA2 = STARTBUDGET_LIGAGELD_VERHAELTNIS;
