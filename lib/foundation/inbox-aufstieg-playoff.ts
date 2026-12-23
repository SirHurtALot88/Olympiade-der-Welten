/**
 * POSTFACH-MELDUNG „Auf-/Abstiegs-Playoff“ (19.12., Scheibe AUF1).
 *
 * Quelle ist das Protokoll des Auf-/Abstiegs (`seasonState.leagueMovementLogs[0].playoff`, `lib/season/aufstieg-playoff.ts`); die Meldung
 * ist aus ihm abgeleitet und braucht keinen eigenen Zustand. Jedes menschliche Team, das auf- oder absteigt oder in einem Duell
 * stand, bekommt eine Meldung (Kennung mit Log-Nummer und Team, also einmal je Saison). Sie steht im Saisonwechsel und in den ersten zwei
 * Spieltagen der neuen Saison; reine Info, sie hält nie einen Spieltag auf. Vorher, solange das Duell offen ist, steht die
 * Ansage mit Gegner und Disziplinen; „Weiter“ führt über den Spielfluss hin. Rein, kein React.
 */
import type { GameInboxItem, GameState, LeagueMovementPlayoffRecord, Team } from "@/lib/data/olyDataTypes";
import { playoffAbweichung } from "@/lib/season/league-movement-service";
import { standDesDuells } from "@/lib/season/playoff-anlegen";
import { offenePlayoffSerie } from "@/lib/season/playoff-lage";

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

/** Vor dem Auf-/Abstieg: die Ansage „du spielst im Playoff“ (22.12.), solange das eigene Duell offen ist. */
function buildPlayoffAnsage({ saveId, gameState, team, createdAt }: Eingabe): GameInboxItem[] {
  const serie = offenePlayoffSerie(gameState);
  const duell = serie?.duelle.find((d) => d.liga1TeamId === team.teamId || d.liga2TeamId === team.teamId);
  if (!serie || !duell || standDesDuells(duell).naechstesSpiel == null) return [];
  const inLiga1 = duell.liga1TeamId === team.teamId;
  const gegner = teamName(gameState, inLiga1 ? duell.liga2TeamId : duell.liga1TeamId);
  const [erste, zweite, dritte] = duell.disziplinen.map((id) => disziplinName(gameState, id));
  return [
    {
      itemId: `aufstieg_playoff_ansage:${saveId}:${serie.seasonId}:${team.teamId}`,
      saveId,
      seasonId: gameState.season.id,
      matchday: gameState.matchdayState.matchdayId,
      teamId: team.teamId,
      // "task", nicht "result": Ergebnisse landen unter „Berichte“, hier ist eine Aufstellung zu machen.
      category: "task",
      severity: "warning",
      title: inLiga1 ? `Playoff um den Klassenerhalt gegen ${gegner}` : `Playoff um den Aufstieg gegen ${gegner}`,
      description: [
        `Ein Extra-Spieltag, Best of 3: ${erste} und ${zweite}, bei Gleichstand entscheidet ${dritte}. Du stellst selbst auf, mit Kapitän und restlichen Formkarten. Der Sieger spielt nächste Saison in Liga 1. Verletzungen und Zuschauer zählen wie an jedem Spieltag, Ligapunkte und Gehälter gibt es nicht.`,
        playoffAbweichung(gameState),
      ]
        .filter(Boolean)
        .join(" "),
      ctaLabel: "Playoff aufstellen",
      targetView: "lineup",
      targetParams: { team: team.teamId },
      status: "open",
      createdAt,
      source: "aufstieg_playoff",
    },
  ];
}

export function buildAufstiegPlayoffMeldung(input: Eingabe): GameInboxItem[] {
  if (offenePlayoffSerie(input.gameState)) return buildPlayoffAnsage(input);
  const log = input.gameState.seasonState.leagueMovementLogs?.[0];
  if (!log?.playoff || log.playoff.length === 0 || !istFrisch(input.gameState, log.seasonId)) return [];
  const teamId = input.team.teamId;
  const duell = log.playoff.find((d) => d.liga1TeamId === teamId || d.liga2TeamId === teamId);
  const festAuf = log.promotedTeamIds.includes(teamId) && !duell;
  const festAb = log.relegatedTeamIds.includes(teamId) && !duell;
  // Passte das Playoff nicht zur Tabelle, erfährt es jeder Mensch, auch ohne eigenes Duell.
  if (!duell && !festAuf && !festAb && !log.playoffHinweis) return [];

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
  } else if (festAb) {
    title = "Abstieg in Liga 2";
    description = "Ihr steigt als einer der zwei letzten Plätze der Liga 1 direkt ab, ohne Playoff.";
  } else {
    title = "Playoff und Endtabelle weichen ab";
    description = "";
  }
  if (log.playoffHinweis) description = [description, log.playoffHinweis].filter(Boolean).join(" ");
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
