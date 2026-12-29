/**
 * LIGA-FORMAT 40 (18.12., Chris: zwei Ligen mit je 20 Teams, 40 Teams im neuen Spiel).
 *
 * WAS DAS FORMAT IST: ein NEU angelegtes Spiel startet mit 40 statt 32 Teams (die acht neuen Teams L-D, C-K, C-D, L-B, H-T, P-I, W-D, S-E),
 * zwei Ligen zu je 20, Startkasse aus den Budgets unten (Ausgang: Blatt Uebersicht der team-finanzen-rework.xlsx,
 * Spalte "Startkasse nachher"; Chris 18.12.: "nur noch auf Startkasse verweisen, alles andere ist alt").
 *
 * LIGA-ZUORDNUNG (Chris/PM 19.12.): Die 32 BESTANDSTEAMS BEHALTEN IHRE BISHERIGE LIGA (die Zuordnung des 2 x 16-Spiels nach Budget-Startrang,
 * `buildInitialLeagueAssignment` bei 32 Teams); die Spalte `liga` der Tabelle ist nur fuer die 8 NEUEN Teams massgeblich und fuer die
 * Bestandsteams eine Abschrift der bisherigen Liga. Eine neue Zuordnungstabelle darf Bestand nie ueberschreiben (Test tests/liga-format-40.test.ts).
 *
 * DER STEMPEL IST DIE TEAMZAHL IM SPIELSTAND: ein laufender Spielstand mit 32 Teams und 2 x 16 bleibt unberuehrt, jeder Rechenweg liest
 * Liga- und Teamzahl aus dem Spielstand (`ligaGroesseFuer`, `teamAnzahlFuer` in lib/season/league-split.ts), nie aus einer Prozessvariable.
 * Der Schalter entscheidet nur, mit welcher Teamliste ein NEUES Spiel angelegt wird.
 *
 * SCHALTER `OLY_LIGA_FORMAT` (nur Server, compose + deploy/hetzner/.env):
 *   "40" | "an" | "neu"            neue Spiele mit 40 Teams (2 x 20)
 *   nicht gesetzt | "alt" | "aus"  neue Spiele mit den bisherigen 32 Teams (2 x 16), Rueckweg
 *
 * TEAM.BUDGET der 40: aus der Startkasse abgeleitet. Startkasse = budget + Staffel-Aufschlag (20 + 2 x (40 - Platz)) + Kader-Zuschlag 40,
 * Platz = Rang nach Startkasse. Gleiches Budget ist nach Team-ID geordnet. Ein neues
 * Budget fuer einen Klub aendert nur seine Zeile; die Startkassen aller Klubs rechnen sich daraus.
 */
import type { LeagueTier } from "@/lib/season/league-split";

export const LIGA_40_GROESSE = 20;
export const LIGA_40_TEAM_ANZAHL = 40;

/** Die acht Teams, die das alte 32er-Spiel nicht kennt. */
export const LIGA_40_NEUE_TEAM_IDS: readonly string[] = ["L-D", "C-K", "C-D", "L-B", "H-T", "P-I", "W-D", "S-E"];

export type Liga40Zeile = { teamId: string; liga: LeagueTier; startkasse: number; budget: number };

/** Je Klub EINE Zahl (`budget`); die Startkasse folgt daraus (Formel im Kopf). Sortiert nach Budget, bei Gleichstand nach Team-ID. */
const LIGA_40_BUDGETS: ReadonlyArray<readonly [teamId: string, liga: LeagueTier, budget: number]> = [
  ["H-T", "liga2", 330],
  ["G-G", "liga1", 310],
  ["M-M", "liga1", 310],
  ["L-R", "liga1", 305],
  ["Z-H", "liga1", 305],
  ["C-S", "liga1", 300],
  ["L-D", "liga1", 300],
  ["P-S", "liga1", 300],
  ["R-L", "liga1", 295],
  ["W-L", "liga1", 290],
  ["H-R", "liga1", 285],
  ["S-S", "liga1", 280],
  ["B-P", "liga1", 275],
  ["N-N", "liga1", 270],
  ["N-W", "liga1", 265],
  ["T-T", "liga1", 260],
  ["W-D", "liga1", 255],
  ["W-W", "liga1", 255],
  ["V-D", "liga1", 250],
  ["M-S", "liga2", 245],
  ["D-P", "liga2", 240],
  ["C-D", "liga1", 235],
  ["V-V", "liga2", 235],
  ["T-G", "liga2", 230],
  ["L-K", "liga2", 225],
  ["C-C", "liga2", 220], // Chris 29.12.: sparsam, Mittelfeld der Liga 2 (vorher 320)
  ["R-C", "liga2", 220],
  ["T-C", "liga2", 210],
  ["S-C", "liga2", 205],
  ["P-C", "liga2", 200],
  ["S-E", "liga2", 200],
  ["D-L", "liga2", 195],
  ["L-B", "liga2", 190],
  ["U-A", "liga2", 190],
  ["B-B", "liga2", 185],
  ["V-W", "liga2", 180],
  ["A-A", "liga2", 175],
  ["C-K", "liga1", 170],
  ["R-R", "liga2", 170],
  ["P-I", "liga2", 165],
];

/** Startkasse = budget + Staffel-Aufschlag (`lib/resolve/startbudget-staffel.ts`: 20 + 2 x (40 - Platz)) + Kader-Zuschlag 40 (Test: gleich der Startkasse im neuen Spiel). */
export const LIGA_40_TABELLE: readonly Liga40Zeile[] = [...LIGA_40_BUDGETS]
  .sort((a, b) => b[2] - a[2] || a[0].localeCompare(b[0]))
  .map(([teamId, liga, budget], index) => ({ teamId, liga, budget, startkasse: budget + 20 + 2 * (LIGA_40_GROESSE * 2 - 1 - index) + 40 }));

export type LigaFormat = "alt" | "40";

/** Schalter fuer NEUE Spiele (nur Server). Standard: 32 Teams wie bisher; compose setzt "40". */
export function ligaFormatSchalter(): LigaFormat {
  const w = (process.env.OLY_LIGA_FORMAT ?? "").trim().toLowerCase();
  return w === "40" || w === "an" || w === "neu" ? "40" : "alt";
}

const ZEILE_NACH_TEAM = new Map(LIGA_40_TABELLE.map((zeile) => [zeile.teamId, zeile] as const));

export function liga40Zeile(teamId: string): Liga40Zeile | null {
  return ZEILE_NACH_TEAM.get(teamId) ?? null;
}

/** Liga-Zuordnung der 40 Teams; `null`, wenn die Teamliste nicht genau die 40 der Tabelle sind. */
export function liga40Zuordnung(teamIds: readonly string[]): Record<string, LeagueTier> | null {
  if (teamIds.length !== LIGA_40_TEAM_ANZAHL) return null;
  const zuordnung: Record<string, LeagueTier> = {};
  for (const teamId of teamIds) {
    const zeile = ZEILE_NACH_TEAM.get(teamId);
    if (!zeile) return null;
    zuordnung[teamId] = zeile.liga;
  }
  return zuordnung;
}
