/**
 * LIGA-FORMAT 40 (18.12., Chris: zwei Ligen mit je 20 Teams, 40 Teams im neuen Spiel).
 *
 * WAS DAS FORMAT IST: ein NEU angelegtes Spiel startet mit 40 statt 32 Teams (die acht neuen Teams L-D, C-K, C-D, L-B, H-T, P-I, W-D, S-E),
 * zwei Ligen zu je 20, Startkasse aus der festen Tabelle unten (Blatt Uebersicht der team-finanzen-rework.xlsx,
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
 * Platz = Rang nach Startkasse. Gleiches Budget ist nach Team-ID geordnet, die Rangfolge passt zur Startkasse (Test).
 */
import type { LeagueTier } from "@/lib/season/league-split";

export const LIGA_40_GROESSE = 20;
export const LIGA_40_TEAM_ANZAHL = 40;

/** Die acht Teams, die das alte 32er-Spiel nicht kennt. */
export const LIGA_40_NEUE_TEAM_IDS: readonly string[] = ["L-D", "C-K", "C-D", "L-B", "H-T", "P-I", "W-D", "S-E"];

export type Liga40Zeile = { teamId: string; liga: LeagueTier; startkasse: number; budget: number };

export const LIGA_40_TABELLE: readonly Liga40Zeile[] = [
  { teamId: "H-T", liga: "liga2", startkasse: 468, budget: 330 },
  { teamId: "C-C", liga: "liga2", startkasse: 456, budget: 320 },
  { teamId: "G-G", liga: "liga1", startkasse: 444, budget: 310 },
  { teamId: "M-M", liga: "liga1", startkasse: 442, budget: 310 },
  { teamId: "L-R", liga: "liga1", startkasse: 435, budget: 305 },
  { teamId: "Z-H", liga: "liga1", startkasse: 433, budget: 305 },
  { teamId: "C-S", liga: "liga1", startkasse: 426, budget: 300 },
  { teamId: "L-D", liga: "liga1", startkasse: 424, budget: 300 },
  { teamId: "P-S", liga: "liga1", startkasse: 422, budget: 300 },
  { teamId: "R-L", liga: "liga1", startkasse: 415, budget: 295 },
  { teamId: "W-L", liga: "liga1", startkasse: 408, budget: 290 },
  { teamId: "H-R", liga: "liga1", startkasse: 401, budget: 285 },
  { teamId: "S-S", liga: "liga1", startkasse: 394, budget: 280 },
  { teamId: "B-P", liga: "liga1", startkasse: 387, budget: 275 },
  { teamId: "N-N", liga: "liga1", startkasse: 380, budget: 270 },
  { teamId: "N-W", liga: "liga1", startkasse: 373, budget: 265 },
  { teamId: "T-T", liga: "liga1", startkasse: 366, budget: 260 },
  { teamId: "W-D", liga: "liga1", startkasse: 359, budget: 255 },
  { teamId: "W-W", liga: "liga1", startkasse: 357, budget: 255 },
  { teamId: "V-D", liga: "liga1", startkasse: 350, budget: 250 },
  { teamId: "M-S", liga: "liga2", startkasse: 343, budget: 245 },
  { teamId: "D-P", liga: "liga2", startkasse: 336, budget: 240 },
  { teamId: "C-D", liga: "liga1", startkasse: 329, budget: 235 },
  { teamId: "V-V", liga: "liga2", startkasse: 327, budget: 235 },
  { teamId: "T-G", liga: "liga2", startkasse: 320, budget: 230 },
  { teamId: "L-K", liga: "liga2", startkasse: 313, budget: 225 },
  { teamId: "R-C", liga: "liga2", startkasse: 306, budget: 220 },
  { teamId: "T-C", liga: "liga2", startkasse: 294, budget: 210 },
  { teamId: "S-C", liga: "liga2", startkasse: 287, budget: 205 },
  { teamId: "P-C", liga: "liga2", startkasse: 280, budget: 200 },
  { teamId: "S-E", liga: "liga2", startkasse: 278, budget: 200 },
  { teamId: "D-L", liga: "liga2", startkasse: 271, budget: 195 },
  { teamId: "L-B", liga: "liga2", startkasse: 264, budget: 190 },
  { teamId: "U-A", liga: "liga2", startkasse: 262, budget: 190 },
  { teamId: "B-B", liga: "liga2", startkasse: 255, budget: 185 },
  { teamId: "V-W", liga: "liga2", startkasse: 248, budget: 180 },
  { teamId: "A-A", liga: "liga2", startkasse: 241, budget: 175 },
  { teamId: "C-K", liga: "liga1", startkasse: 234, budget: 170 },
  { teamId: "R-R", liga: "liga2", startkasse: 232, budget: 170 },
  { teamId: "P-I", liga: "liga2", startkasse: 225, budget: 165 },
];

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
