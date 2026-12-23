/**
 * AUF-/ABSTIEGS-PLAYOFF (19.12., Scheibe AUF1, Transfer-Gesamtkonzept Abschnitt 11e).
 *
 * Chris (18.12. 23:42): „ein kleines Playoff-Element um Aufstieg und Abstieg, damit am Ende der Saison Spannung drin ist“.
 *
 * Regel (nur mit Stempel `seasonState.aufstiegPlayoff` = "neu", `lib/resolve/aufstieg-playoff.ts`):
 *  - Liga 2 Platz 1 und 2 steigen fest auf, Liga 1 die letzten beiden Plätze (19, 20 bei 20 Teams) fest ab.
 *  - Zwei Playoff-Duelle: Liga 1 Platz N-3 (17) gegen Liga 2 Platz 4 und Liga 1 Platz N-2 (18) gegen Liga 2 Platz 3.
 *    Der Sieger spielt in der nächsten Saison in Liga 1, der Verlierer in Liga 2.
 *  - Best of 3 mit ausgelosten Disziplinen (je Duell drei eigene, aus den 20). Jede Disziplin entscheidet die Stärke
 *    der beiden Kader in dieser Disziplin (Ø der besten sechs Eignungswerte, Verletzte zählen nicht, dieselbe Rechnung
 *    wie Transfermarkt und Verkaufs-Einschätzung). Der Zufall steckt nur in der Auslosung und in einer festen, aus der
 *    Saison abgeleiteten Zahl je Spiel (kein Math.random, jede Neuberechnung liefert dasselbe Ergebnis).
 *  - In dieser Scheibe läuft jedes Duell in der Schnell-Wertung, auch mit menschlichen Teams (die Arena-Variante kommt
 *    später). Das Ergebnis steht im Saisonwechsel vor dem Transferfenster, weil Liga und Ruf an der Liga hängen.
 *
 * Reine Funktionen, schreiben nichts. Zahlen sind Startwerte, nicht gemessen. Wer auf-/absteigt, fragt `lib/season/auf-abstieg.ts`.
 */
import type { GameState, LeagueMovementPlayoffRecord } from "@/lib/data/olyDataTypes";
import { isPlayerAvailabilityInjured } from "@/lib/fatigue/fatigue-injury-service";
import { ARENA_RESOLVED_DISCIPLINE_IDS } from "@/lib/battle/arena-resolved-disciplines";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { berechneStaerke } from "@/lib/market/transfermarkt-kaderstaerke";

/** Plätze, die fest auf- bzw. absteigen (Liga 2 Platz 1..2, Liga 1 die letzten 2). */
export const PLAYOFF_FEST = 2;
/** Zahl der Playoff-Duelle (Liga 1 Platz N-3 und N-2 gegen Liga 2 Platz 4 und 3). */
export const PLAYOFF_DUELLE = 2;
/** Best of 3: zwei Siege entscheiden. */
export const PLAYOFF_SIEGE = 2;
export const PLAYOFF_SPIELE_MAX = 3;
/** Streuung der Siegchance: Stärkeunterschied d (Eignungspunkte) ergibt p = 1 / (1 + e^(-d / PLAYOFF_SKALA)). Startwert. */
export const PLAYOFF_SKALA = 6;
/** Mindestgröße einer Liga, damit Fest- und Playoff-Plätze nicht überlappen (2 + 2 oben, 2 + 2 unten, plus ein Mittelfeld). */
export const PLAYOFF_MIN_LIGA = 6;

export type PlayoffTeam = { teamId: string; teamName: string; rank: number };

export type PlayoffSpiel = {
  disziplinId: string;
  disziplinName: string;
  staerkeLiga1: number;
  staerkeLiga2: number;
  siegerTeamId: string | null;
};

export type PlayoffDuell = {
  /** 1 = Liga 1 Platz N-3 gegen Liga 2 Platz 4, 2 = Liga 1 Platz N-2 gegen Liga 2 Platz 3. */
  nr: number;
  liga1: PlayoffTeam;
  liga2: PlayoffTeam;
  spiele: PlayoffSpiel[];
  siegeLiga1: number;
  siegeLiga2: number;
  siegerTeamId: string;
  verliererTeamId: string;
};

/** Plätze, die in der Tabelle zu markieren sind (Liga-Größe N, `fest` = PLAYOFF_FEST). */
export type PlayoffPlaetze = {
  liga1PlayoffVon: number;
  liga1PlayoffBis: number;
  liga1AbstiegVon: number;
  liga2AufstiegBis: number;
  liga2PlayoffVon: number;
  liga2PlayoffBis: number;
};

export function playoffPlaetze(ligaGroesse: number): PlayoffPlaetze {
  return {
    liga1PlayoffVon: ligaGroesse - PLAYOFF_FEST - PLAYOFF_DUELLE + 1,
    liga1PlayoffBis: ligaGroesse - PLAYOFF_FEST,
    liga1AbstiegVon: ligaGroesse - PLAYOFF_FEST + 1,
    liga2AufstiegBis: PLAYOFF_FEST,
    liga2PlayoffVon: PLAYOFF_FEST + 1,
    liga2PlayoffBis: PLAYOFF_FEST + PLAYOFF_DUELLE,
  };
}

/** Welche Zone ein Tabellenplatz in der Playoff-Regel hat; `null` = Mittelfeld. */
export function playoffZone(tier: "liga1" | "liga2", rank: number, ligaGroesse: number): "aufstieg" | "abstieg" | "playoff" | null {
  const p = playoffPlaetze(ligaGroesse);
  if (tier === "liga1") {
    if (rank >= p.liga1AbstiegVon) return "abstieg";
    return rank >= p.liga1PlayoffVon && rank <= p.liga1PlayoffBis ? "playoff" : null;
  }
  if (rank <= p.liga2AufstiegBis) return "aufstieg";
  return rank >= p.liga2PlayoffVon && rank <= p.liga2PlayoffBis ? "playoff" : null;
}

function fnv(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Eine feste Zahl in [0, 1) aus einem Text (kein Math.random). */
function zahlAus(text: string): number {
  return fnv(text) / 4294967296;
}

/** Die Disziplinen der Auslosung, je Saison fest: gemischt nach dem Hash von Saison und Stelle. */
export function losePlayoffDisziplinen(seasonId: string, anzahl: number): string[] {
  // Nur Disziplinen, die zwei Teams gegeneinander in der Arena spielen (Mini-DM und Battlefield gibt es nur zu viert).
  // Zeitfahren fehlt, weil die Arena dort andere Punkte zeigt als gerechnet werden (22.12.) — gezeigt muss gebucht sein.
  const ids = (DISZIPLINEN_GEORDNET as readonly string[]).filter((id) => ARENA_RESOLVED_DISCIPLINE_IDS.has(id) && id !== "time-trial");
  const gemischt = ids
    .map((id) => ({ id, schluessel: fnv(`${seasonId}|playoff-los|${id}`) }))
    .sort((a, b) => a.schluessel - b.schluessel || a.id.localeCompare(b.id))
    .map((e) => e.id);
  return gemischt.slice(0, anzahl);
}

/** Siegchance des Liga-1-Teams in einer Disziplin aus dem Stärkeunterschied (Liga 1 minus Liga 2). */
export function playoffSiegChance(staerkeLiga1: number, staerkeLiga2: number): number {
  return 1 / (1 + Math.exp(-(staerkeLiga1 - staerkeLiga2) / PLAYOFF_SKALA));
}

function staerkeJeDisziplin(gameState: GameState, teamId: string, disziplinId: string, verletzt: ReadonlySet<string>): number {
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const werte: number[] = [];
  for (const eintrag of gameState.rosters) {
    if (eintrag.teamId !== teamId || verletzt.has(eintrag.playerId)) continue;
    const wert = spielerNachId.get(eintrag.playerId)?.disciplineRatings?.[disziplinId];
    if (typeof wert === "number" && Number.isFinite(wert)) werte.push(wert);
  }
  return berechneStaerke(werte);
}

function disziplinName(gameState: GameState, disziplinId: string): string {
  return gameState.disciplines?.find((d) => d.id === disziplinId)?.name ?? disziplinId;
}

/**
 * Rechnet die zwei Duelle. `liga1` und `liga2` sind die Tabellen der ABGESCHLOSSENEN Saison (Rang 1..N, nie `null`).
 * Gibt eine leere Liste zurück, wenn eine Liga zu klein ist.
 */
export function berechnePlayoffDuelle(gameState: GameState, liga1: readonly PlayoffTeam[], liga2: readonly PlayoffTeam[]): PlayoffDuell[] {
  const n = liga1.length;
  if (n < PLAYOFF_MIN_LIGA || liga2.length < PLAYOFF_FEST + PLAYOFF_DUELLE) return [];
  const seasonId = gameState.season.id;
  const verletzt = new Set(
    (gameState.seasonState.playerAvailabilityState ?? []).filter((e) => isPlayerAvailabilityInjured(e)).map((e) => e.playerId),
  );
  const los = losePlayoffDisziplinen(seasonId, PLAYOFF_DUELLE * PLAYOFF_SPIELE_MAX);
  const p = playoffPlaetze(n);
  const duelle: PlayoffDuell[] = [];
  for (let i = 0; i < PLAYOFF_DUELLE; i++) {
    // Duell 1: Liga 1 Platz N-3 gegen Liga 2 Platz 4. Duell 2: Liga 1 Platz N-2 gegen Liga 2 Platz 3.
    const team1 = liga1[p.liga1PlayoffVon - 1 + i];
    const team2 = liga2[p.liga2PlayoffBis - 1 - i];
    if (!team1 || !team2) continue;
    const spiele: PlayoffSpiel[] = [];
    let siege1 = 0;
    let siege2 = 0;
    for (let s = 0; s < PLAYOFF_SPIELE_MAX && siege1 < PLAYOFF_SIEGE && siege2 < PLAYOFF_SIEGE; s++) {
      const disziplinId = los[i * PLAYOFF_SPIELE_MAX + s];
      const st1 = staerkeJeDisziplin(gameState, team1.teamId, disziplinId, verletzt);
      const st2 = staerkeJeDisziplin(gameState, team2.teamId, disziplinId, verletzt);
      const wurf = zahlAus(`${seasonId}|playoff|${team1.teamId}|${team2.teamId}|${s}`);
      const liga1Gewinnt = wurf < playoffSiegChance(st1, st2);
      if (liga1Gewinnt) siege1++;
      else siege2++;
      spiele.push({
        disziplinId,
        disziplinName: disziplinName(gameState, disziplinId),
        staerkeLiga1: Math.round(st1 * 10) / 10,
        staerkeLiga2: Math.round(st2 * 10) / 10,
        siegerTeamId: liga1Gewinnt ? team1.teamId : team2.teamId,
      });
    }
    const liga1Sieger = siege1 > siege2;
    duelle.push({
      nr: i + 1,
      liga1: team1,
      liga2: team2,
      spiele,
      siegeLiga1: siege1,
      siegeLiga2: siege2,
      siegerTeamId: liga1Sieger ? team1.teamId : team2.teamId,
      verliererTeamId: liga1Sieger ? team2.teamId : team1.teamId,
    });
  }
  return duelle;
}

/** Kompakte Form fürs Protokoll im Spielstand (nur IDs und Ränge, Namen kommen beim Anzeigen aus den Teams). */
export function playoffFuerProtokoll(duelle: readonly PlayoffDuell[]): LeagueMovementPlayoffRecord[] {
  return duelle.map((d) => ({
    nr: d.nr,
    liga1TeamId: d.liga1.teamId,
    liga1Rang: d.liga1.rank,
    liga2TeamId: d.liga2.teamId,
    liga2Rang: d.liga2.rank,
    spiele: d.spiele.map((s) => ({ disziplinId: s.disziplinId, siegerTeamId: s.siegerTeamId, staerkeLiga1: s.staerkeLiga1, staerkeLiga2: s.staerkeLiga2 })),
    siegerTeamId: d.siegerTeamId,
  }));
}
