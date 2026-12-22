/**
 * POSTFACH-MELDUNG „Auf-/Abstiegs-Playoff“ (19.12., Scheibe AUF1).
 *
 * Quelle ist das Protokoll des Auf-/Abstiegs (`seasonState.leagueMovementLogs[0].playoff`, `lib/season/aufstieg-playoff.ts`); die Meldung
 * ist aus ihm abgeleitet und braucht keinen eigenen Zustand. Jedes menschliche Team, das auf- oder absteigt oder in einem Duell
 * stand, bekommt eine Meldung (Kennung mit Log-Nummer und Team, also einmal je Saison). Sie steht im Saisonwechsel und in den ersten zwei
 * Spieltagen der neuen Saison; reine Info, sie hält nie einen Spieltag auf. Rein, kein React.
 */
import type { GameInboxItem, GameState, LeagueMovementPlayoffRecord, Team } from "@/lib/data/olyDataTypes";

type Eingabe = { saveId: string; gameState: GameState; team: Team; createdAt: string };

/** So viele gewertete Spieltage der neuen Saison bleibt die Meldung stehen. */
const SICHTBAR_SPIELTAGE = 2;

function teamName(gameState: GameState, teamId: string): string {
  return gameState.teams.find((t) => t.teamId === teamId)?.name ?? teamId;
}

function disziplinName(gameState: GameState, disziplinId: string): string {
  return gameState.disciplines?.find((d) => d.id === disziplinId)?.name ?? disziplinId;
}

function seriePunkte(duell: LeagueMovementPlayoffRecord): { liga1: number; liga2: number } {
  let liga1 = 0;
  let liga2 = 0;
  for (const spiel of duell.spiele) {
    if (spiel.siegerTeamId === duell.liga1TeamId) liga1++;
    else liga2++;
  }
  return { liga1, liga2 };
}

/** Ist das Protokoll noch „frisch“: Saisonwechsel selbst oder höchstens zwei gewertete Spieltage der Folgesaison? */
function istFrisch(gameState: GameState, logSeasonId: string): boolean {
  if (gameState.season.id === logSeasonId) return true;
  const gewertet = (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).length;
  return gewertet < SICHTBAR_SPIELTAGE;
}

export function buildAufstiegPlayoffMeldung(input: Eingabe): GameInboxItem[] {
  const log = input.gameState.seasonState.leagueMovementLogs?.[0];
  if (!log?.playoff || log.playoff.length === 0 || !istFrisch(input.gameState, log.seasonId)) return [];
  const teamId = input.team.teamId;
  const duell = log.playoff.find((d) => d.liga1TeamId === teamId || d.liga2TeamId === teamId);
  const festAuf = log.promotedTeamIds.includes(teamId) && !duell;
  const festAb = log.relegatedTeamIds.includes(teamId) && !duell;
  if (!duell && !festAuf && !festAb) return [];

  let title: string;
  let description: string;
  if (duell) {
    const { liga1, liga2 } = seriePunkte(duell);
    const gegner = duell.liga1TeamId === teamId ? duell.liga2TeamId : duell.liga1TeamId;
    const eigeneLiga = duell.liga1TeamId === teamId ? 1 : 2;
    const gewonnen = duell.siegerTeamId === teamId;
    const eigeneSiege = eigeneLiga === 1 ? liga1 : liga2;
    const gegnerSiege = eigeneLiga === 1 ? liga2 : liga1;
    const folge = eigeneLiga === 1 ? (gewonnen ? "Klassenerhalt: ihr bleibt in Liga 1." : "Abstieg: ihr spielt nächste Saison in Liga 2.") : gewonnen ? "Aufstieg: ihr spielt nächste Saison in Liga 1." : "Kein Aufstieg: ihr bleibt in Liga 2.";
    title = `Playoff ${gewonnen ? "gewonnen" : "verloren"} gegen ${teamName(input.gameState, gegner)} (${eigeneSiege}:${gegnerSiege})`;
    const spiele = duell.spiele
      .map((s) => `${disziplinName(input.gameState, s.disziplinId)} ${s.siegerTeamId ? `an ${teamName(input.gameState, s.siegerTeamId)}` : "unentschieden"}`)
      .join(", ");
    description = `${folge} Best of 3 gegen ${teamName(input.gameState, gegner)} (Liga 1 Platz ${duell.liga1Rang} gegen Liga 2 Platz ${duell.liga2Rang}). Die Disziplinen wurden ausgelost und ${duell.spiele.some((s) => s.staerkeLiga1 != null) ? "in der Schnell-Wertung gerechnet" : "in der Arena gespielt"}: ${spiele}.`;
  } else if (festAuf) {
    title = "Aufstieg in Liga 1";
    description = "Ihr steigt als einer der zwei besten Plätze der Liga 2 direkt in Liga 1 auf, ohne Playoff.";
  } else {
    title = "Abstieg in Liga 2";
    description = "Ihr steigt als einer der zwei letzten Plätze der Liga 1 direkt ab, ohne Playoff.";
  }
  return [
    {
      itemId: `aufstieg_playoff:${input.saveId}:${log.seasonId}:${teamId}`,
      saveId: input.saveId,
      seasonId: input.gameState.season.id,
      matchday: input.gameState.matchdayState.matchdayId,
      teamId,
      category: "result",
      severity: "info",
      title,
      description,
      ctaLabel: "Zum Saisonstand",
      targetView: "seasonV2",
      targetParams: { team: teamId },
      status: "open",
      createdAt: input.createdAt,
      source: "aufstieg_playoff",
    },
  ];
}
