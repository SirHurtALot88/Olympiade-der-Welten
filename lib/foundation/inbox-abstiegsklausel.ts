/**
 * POSTFACH-BRIEF „Abstiegsklausel greift“ (29.12., `lib/contracts/abstiegs-klausel.ts`). Aus den gekuerzten Vertraegen abgeleitet, ohne
 * eigenen Zustand: je menschlichem Team einmal je Abstieg, im Saisonwechsel und in den ersten zwei Spieltagen danach.
 */
import type { GameInboxItem, GameState, Team } from "@/lib/data/olyDataTypes";

type Eingabe = { saveId: string; gameState: GameState; team: Team; createdAt: string };

const SICHTBAR_SPIELTAGE = 2;
const c = (wert: number) => (Math.round(wert * 10) / 10).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function buildAbstiegsKlauselMeldung({ saveId, gameState, team, createdAt }: Eingabe): GameInboxItem[] {
  const log = gameState.seasonState.leagueMovementLogs?.[0];
  if (!log?.relegatedTeamIds.includes(team.teamId)) return [];
  const gewertet = (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).length;
  if (gameState.season.id !== log.seasonId && gewertet >= SICHTBAR_SPIELTAGE) return [];
  const gekuerzt = gameState.rosters.filter((r) => r.teamId === team.teamId && !r.leihe && r.abstiegsKuerzung?.seasonId === log.seasonId);
  if (gekuerzt.length === 0) return [];
  let vorher = 0;
  let nachher = 0;
  const zeilen = gekuerzt.map((r) => {
    const voll = r.abstiegsKuerzung!.vollesJahresgehalt;
    const neu = r.negotiatedAnnualSalary ?? r.salary;
    vorher += voll;
    nachher += neu;
    return { voll, text: `${gameState.players.find((p) => p.id === r.playerId)?.name ?? r.playerId} ${c(neu)} statt ${c(voll)} C` };
  });
  zeilen.sort((a, b) => b.voll - a.voll);
  return [
    {
      itemId: `abstiegsklausel:${saveId}:${log.seasonId}:${team.teamId}`,
      saveId,
      seasonId: gameState.season.id,
      matchday: gameState.matchdayState.matchdayId,
      teamId: team.teamId,
      category: "result",
      severity: "info",
      title: `Abstiegsklausel: ihr spart ${c(vorher - nachher)} C Gehalt je Saison`,
      description: `${gekuerzt.length} Verträge sinken ab der neuen Saison um 25 %, zusammen von ${c(vorher)} auf ${c(nachher)} C je Saison. Beim Wiederaufstieg gelten wieder die alten Gehälter. ${zeilen.map((z) => z.text).join(", ")}.`,
      ctaLabel: "Verträge ansehen",
      targetView: "teams",
      targetParams: { team: team.teamId },
      status: "open",
      createdAt,
      source: "aufstieg_playoff",
    },
  ];
}
