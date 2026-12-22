/**
 * DER SPIELSTAND EINES PLAYOFF-SPIELS (Teil 2, 22.12.): das Playoff steht nicht im Spielplan. Damit Rechnung und Arena-Ansicht
 * dieselbe Saat, Kulisse und dasselbe Format bekommen, bekommt jedes Spiel einen eigenen Spieltag, der nur hier existiert:
 * Begegnung und Disziplin werden in eine KOPIE des Spielstands gelegt. Nie speichern. Rein, ohne Server-Module.
 */
import type { GameState, LineupDraft } from "@/lib/data/olyDataTypes";

export const playoffSpieltagId = (seasonId: string, duellNr: number, spielIndex: number) => `${seasonId}-playoff-${duellNr}-${spielIndex + 1}`;

export function playoffSpielstand(
  gameState: GameState,
  spiel: { matchdayId: string; disziplinId: string; heimTeamId: string; gastTeamId: string; entwuerfe?: readonly LineupDraft[] },
): GameState {
  const plan = gameState.seasonState.disciplineSchedule ?? [];
  // Der Slot der Disziplin aus dem Saisonplan, nur unter dem neuen Spieltag; bei zwei Vorkommen das mit mehr Spielern.
  const slot =
    plan
      .flatMap((e) => [e.discipline1, e.discipline2])
      .filter((s) => s?.disciplineId === spiel.disziplinId)
      .sort((a, b) => (b?.playerCount ?? 0) - (a?.playerCount ?? 0))[0] ?? null;
  const name = gameState.disciplines?.find((d) => d.id === spiel.disziplinId)?.name ?? spiel.disziplinId;
  return {
    ...gameState,
    matchdayState: { ...gameState.matchdayState, matchdayId: spiel.matchdayId, status: "planning" as GameState["matchdayState"]["status"] },
    seasonState: {
      ...gameState.seasonState,
      lineupDrafts: [...(gameState.seasonState.lineupDrafts ?? []), ...(spiel.entwuerfe ?? [])],
      schedule: [
        ...(gameState.seasonState.schedule ?? []),
        { id: spiel.matchdayId, matchdayId: spiel.matchdayId, homeTeamId: spiel.heimTeamId, awayTeamId: spiel.gastTeamId, status: "scheduled" },
      ],
      disciplineSchedule: [
        ...plan,
        {
          seasonId: gameState.season.id,
          matchdayId: spiel.matchdayId,
          matchdayIndex: gameState.season.matchdayIds.length + 1,
          matchdayLabel: `Playoff · ${name}`,
          discipline1: slot,
          discipline2: null,
          sourceStatus: plan[0]?.sourceStatus ?? ("generated" as never),
          sourceNote: null,
        },
      ],
    },
  };
}
