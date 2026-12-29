/**
 * POSTFACH-BRIEF „Liga-Klausel greift“ (29.12., `lib/contracts/abstiegs-klausel.ts`). Aus den umgestellten Vertraegen abgeleitet, ohne
 * eigenen Zustand: je menschlichem Team einmal je Auf- oder Abstieg, im Saisonwechsel und in den ersten zwei Spieltagen danach.
 */
import type { GameInboxItem, GameState, Team } from "@/lib/data/olyDataTypes";

type Eingabe = { saveId: string; gameState: GameState; team: Team; createdAt: string };

const SICHTBAR_SPIELTAGE = 2;
const c = (wert: number) => (Math.round(wert * 10) / 10).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function buildAbstiegsKlauselMeldung({ saveId, gameState, team, createdAt }: Eingabe): GameInboxItem[] {
  const log = gameState.seasonState.leagueMovementLogs?.[0];
  const ab = log?.relegatedTeamIds.includes(team.teamId) ?? false;
  if (!log || (!ab && !log.promotedTeamIds.includes(team.teamId))) return [];
  const gewertet = (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).length;
  if (gameState.season.id !== log.seasonId && gewertet >= SICHTBAR_SPIELTAGE) return [];
  const neueLiga = ab ? "liga2" : "liga1";
  const alteLiga = ab ? "liga1" : "liga2";
  const umgestellt = gameState.rosters.filter((r) => r.teamId === team.teamId && !r.leihe && r.ligaGehalt?.seit === log.seasonId && r.ligaGehalt.aktiv === neueLiga);
  if (umgestellt.length === 0) return [];
  let vorher = 0;
  let nachher = 0;
  const zeilen = umgestellt.map((r) => {
    const alt = r.ligaGehalt![alteLiga];
    const neu = r.ligaGehalt![neueLiga];
    vorher += alt;
    nachher += neu;
    return { alt, text: `${gameState.players.find((p) => p.id === r.playerId)?.name ?? r.playerId} ${c(neu)} statt ${c(alt)} C` };
  });
  zeilen.sort((a, b) => b.alt - a.alt);
  return [
    {
      itemId: `abstiegsklausel:${saveId}:${log.seasonId}:${team.teamId}`,
      saveId,
      seasonId: gameState.season.id,
      matchday: gameState.matchdayState.matchdayId,
      teamId: team.teamId,
      category: "result",
      severity: "info",
      title: ab ? `Abstiegsklausel: ihr spart ${c(vorher - nachher)} C Gehalt je Saison` : `Aufstiegsklausel: ${c(nachher - vorher)} C mehr Gehalt je Saison`,
      description: `${umgestellt.length} Verträge ${ab ? "sinken" : "steigen"} ab der neuen Saison, zusammen von ${c(vorher)} auf ${c(nachher)} C je Saison. ${ab ? "Beim Wiederaufstieg" : "Bei einem Abstieg"} gelten wieder die vorherigen Gehälter. ${zeilen.map((z) => z.text).join(", ")}.`,
      ctaLabel: "Verträge ansehen",
      targetView: "teams",
      targetParams: { team: team.teamId },
      status: "open",
      createdAt,
      source: "aufstieg_playoff",
    },
  ];
}
