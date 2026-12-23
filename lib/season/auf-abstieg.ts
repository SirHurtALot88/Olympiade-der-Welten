/**
 * AUF-/ABSTIEG, EINE QUELLE FÜR ALLE ANZEIGEN (22.12.).
 *
 * Zwei Regeln (Stempel `seasonState.aufstiegPlayoff`, `lib/resolve/aufstieg-playoff.ts`):
 *  - "alt": Liga 2 Platz 1 bis 3 steigen auf, die letzten 3 der Liga 1 ab.
 *  - "neu": 2 feste Auf-/Absteiger, dazu zwei Playoff-Duelle (`lib/season/aufstieg-playoff.ts`).
 *
 * Wer am Saisonende wirklich wechselt, steht in den Duellen (`playoffErgebnisFuer`): erst das Protokoll des Auf-/Abstiegs, sonst das am
 * letzten Spieltag festgeschriebene Ergebnis. Keine Anzeige rechnet ein Duell selbst nach.
 */
import type { GameState, LeagueMovementPlayoffRecord } from "@/lib/data/olyDataTypes";
import { PLAYOFF_DUELLE, PLAYOFF_FEST, playoffPlaetze } from "@/lib/season/aufstieg-playoff";
import { RELEGATION_COUNT } from "@/lib/season/league-split";

export type AufAbGrenzen = {
  /** Liga 2: Plätze 1..aufstiegBis steigen fest auf. */
  aufstiegBis: number;
  /** Liga 2: Plätze bis hierher sind noch im Rennen (fest oder Playoff). */
  aufstiegChanceBis: number;
  /** Liga 1: ab diesem Platz geht es fest runter. */
  abstiegVon: number;
  /** Liga 1: ab diesem Platz ist der Klassenerhalt in Gefahr (fest oder Playoff). */
  gefahrVon: number;
};

export function aufAbGrenzen(ligaGroesse: number, mitPlayoff: boolean): AufAbGrenzen {
  if (mitPlayoff) {
    const p = playoffPlaetze(ligaGroesse);
    return { aufstiegBis: p.liga2AufstiegBis, aufstiegChanceBis: p.liga2PlayoffBis, abstiegVon: p.liga1AbstiegVon, gefahrVon: p.liga1PlayoffVon };
  }
  const von = ligaGroesse - RELEGATION_COUNT + 1;
  return { aufstiegBis: RELEGATION_COUNT, aufstiegChanceBis: RELEGATION_COUNT, abstiegVon: von, gefahrVon: von };
}

/** Plätze je Liga, um die noch gespielt wird (Titelrennen, „Lage"): 3 bisher, 4 mit Playoff. */
export function bewegungsPlaetze(mitPlayoff: boolean): number {
  return mitPlayoff ? PLAYOFF_FEST + PLAYOFF_DUELLE : RELEGATION_COUNT;
}

/**
 * Steigt ein Team nach dem Endstand auf oder ab? `playoff` = die Duelle dieser Saison; `null`/`undefined` = alte Regel.
 * Eine leere Liste heißt: Playoff-Regel, aber Duelle unbekannt (dann nur die festen Plätze).
 */
export function aufAbErgebnis(input: {
  liga: number | null;
  rank: number | null;
  ligaGroesse: number;
  teamId?: string | null;
  playoff?: readonly LeagueMovementPlayoffRecord[] | null;
}): { aufstieg: boolean; abstieg: boolean } {
  const { liga, rank, ligaGroesse, teamId, playoff } = input;
  if (liga == null || rank == null) return { aufstieg: false, abstieg: false };
  const g = aufAbGrenzen(ligaGroesse, playoff != null);
  const duell = teamId ? playoff?.find((d) => d.liga1TeamId === teamId || d.liga2TeamId === teamId) : undefined;
  // Wer im Duell stand, für den entscheidet allein das Duell (auch wenn sein Tabellenplatz inzwischen ein fester wäre).
  if (duell) {
    const verloren = duell.siegerTeamId !== teamId;
    return liga === 1 ? { aufstieg: false, abstieg: verloren } : { aufstieg: !verloren, abstieg: false };
  }
  if (liga === 1) return { aufstieg: false, abstieg: rank >= g.abstiegVon };
  return { aufstieg: rank <= g.aufstiegBis, abstieg: false };
}

/** Die gespielten Duelle einer Saison, `null`, wenn es (noch) keine gibt. */
export function playoffErgebnisFuer(
  gameState: { seasonState: Pick<GameState["seasonState"], "leagueMovementLogs" | "aufstiegPlayoffErgebnis"> },
  seasonId: string,
): LeagueMovementPlayoffRecord[] | null {
  const log = (gameState.seasonState.leagueMovementLogs ?? []).find((l) => l.seasonId === seasonId);
  if (log) return log.playoff ?? null;
  const fest = gameState.seasonState.aufstiegPlayoffErgebnis;
  return fest?.seasonId === seasonId ? fest.duelle : null;
}

/** Wie das Duell eines Teams ausging, in einem Satz; `null`, wenn es in keinem stand. Ersetzt nach dem Saisonende die Abstands-Sätze. */
export function playoffSatz(teamId: string | null | undefined, duelle: readonly LeagueMovementPlayoffRecord[] | null | undefined): string | null {
  const d = teamId ? duelle?.find((x) => x.liga1TeamId === teamId || x.liga2TeamId === teamId) : undefined;
  if (!d) return null;
  const gewonnen = d.siegerTeamId === teamId;
  if (d.liga1TeamId === teamId) return gewonnen ? "Playoff gewonnen · bleibt in Liga 1" : "Playoff verloren · steigt ab";
  return gewonnen ? "Playoff gewonnen · steigt auf" : "Playoff verloren · bleibt in Liga 2";
}

export type PlayoffPaarung = {
  nr: number;
  liga1TeamId: string;
  liga1Rang: number;
  liga2TeamId: string;
  liga2Rang: number;
  /** `null`, solange das Duell noch nicht gespielt ist. */
  ergebnis: { siegerTeamId: string; siegeLiga1: number; siegeLiga2: number; spiele: LeagueMovementPlayoffRecord["spiele"] } | null;
};

/** Die gespielten Duelle in Anzeigeform. */
export function playoffPaarungenAusErgebnis(duelle: readonly LeagueMovementPlayoffRecord[]): PlayoffPaarung[] {
  return duelle.map((d) => ({
    nr: d.nr,
    liga1TeamId: d.liga1TeamId,
    liga1Rang: d.liga1Rang,
    liga2TeamId: d.liga2TeamId,
    liga2Rang: d.liga2Rang,
    ergebnis: {
      siegerTeamId: d.siegerTeamId,
      siegeLiga1: d.spiele.filter((s) => s.siegerTeamId === d.liga1TeamId).length,
      siegeLiga2: d.spiele.filter((s) => s.siegerTeamId === d.liga2TeamId).length,
      spiele: d.spiele,
    },
  }));
}

/** Die Paarungen nach heutigem Tabellenstand (Liga 1 Platz N-3 gegen Liga 2 Platz 4, N-2 gegen 3); leer, solange Plätze fehlen. */
export function playoffPaarungenNachTabelle(
  zeilen: ReadonlyArray<{ teamId: string; rank: number | null; leagueTier?: "liga1" | "liga2" | null }>,
  ligaGroesse: number,
): PlayoffPaarung[] {
  const p = playoffPlaetze(ligaGroesse);
  const bei = (tier: "liga1" | "liga2", rank: number) => zeilen.find((z) => z.leagueTier === tier && z.rank === rank)?.teamId;
  const paarungen: PlayoffPaarung[] = [];
  for (let i = 0; i < PLAYOFF_DUELLE; i++) {
    const liga1Rang = p.liga1PlayoffVon + i;
    const liga2Rang = p.liga2PlayoffBis - i;
    const liga1TeamId = bei("liga1", liga1Rang);
    const liga2TeamId = bei("liga2", liga2Rang);
    if (liga1TeamId && liga2TeamId) paarungen.push({ nr: i + 1, liga1TeamId, liga1Rang, liga2TeamId, liga2Rang, ergebnis: null });
  }
  return paarungen;
}
