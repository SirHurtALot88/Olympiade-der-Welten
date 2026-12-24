/**
 * DER PLAYOFF-SPIELTAG (Teil 2/3, 22.12.): das Playoff steht nicht im Spielplan. Damit Einsatzliste, Rechnung und Arena-Ansicht
 * ganz normal funktionieren, bekommt jedes Duell bis zu zwei eigene Spieltage, die nur in einer KOPIE des Spielstands stehen:
 * Runde 1 = Spiel 1 (D1) und Spiel 2 (D2), Runde 2 = Entscheidungsspiel (nur D1). Nie diese Kopie speichern. Rein.
 */
import type { GameState, LineupDraft, PlayoffArenaDuell } from "@/lib/data/olyDataTypes";

export const playoffSpieltagId = (seasonId: string, duellNr: number, runde: number) => `${seasonId}-playoff-${duellNr}-r${runde}`;
export const istPlayoffSpieltagId = (matchdayId: string | null | undefined): boolean => /-playoff-\d+-r[12]$/.test(matchdayId ?? "");

/** Duell-Nummer aus der Spieltags-Kennung; `null`, wenn es kein Playoff-Spieltag ist. */
export function findePlayoffSpieltagTeile(matchdayId: string | null | undefined): { duellNr: number } | null {
  const treffer = /-playoff-(\d+)-r[12]$/.exec(matchdayId ?? "");
  return treffer ? { duellNr: Number(treffer[1]) } : null;
}

/** Spiel 1 und 2 sind Runde 1, Spiel 3 ist die Entscheidung. `spielIndex` 0-basiert. */
export const playoffRundeVonSpiel = (spielIndex: number): 1 | 2 => (spielIndex < 2 ? 1 : 2);
export const playoffSeiteVonSpiel = (spielIndex: number): "d1" | "d2" => (spielIndex === 1 ? "d2" : "d1");
export const playoffDisziplinenDerRunde = (duell: PlayoffArenaDuell, runde: 1 | 2): string[] =>
  runde === 1 ? duell.disziplinen.slice(0, 2) : duell.disziplinen.slice(2, 3);

export function findePlayoffRunde(gameState: GameState, matchdayId: string | null | undefined): { duell: PlayoffArenaDuell; runde: 1 | 2 } | null {
  // Erst die Kennung: ein normaler Spieltag braucht vom Spielstand hier nichts.
  if (!matchdayId || !istPlayoffSpieltagId(matchdayId)) return null;
  const serie = gameState.seasonState.playoffSerie;
  if (!serie || serie.seasonId !== gameState.season.id) return null;
  for (const duell of serie.duelle) {
    for (const runde of [1, 2] as const) {
      if (playoffSpieltagId(serie.seasonId, duell.nr, runde) === matchdayId) return { duell, runde };
    }
  }
  return null;
}

/**
 * Die Kopie mit dem Playoff-Spieltag als aktuellem Spieltag; unverändert, wenn `matchdayId` keiner ist. `entwuerfe` ersetzen die
 * gespeicherten Aufstellungen derselben Teams (so spielt die Ansicht genau die gerechneten ab).
 */
export function playoffSicht(gameState: GameState, matchdayId: string | null | undefined, entwuerfe: readonly LineupDraft[] = []): GameState {
  const gefunden = findePlayoffRunde(gameState, matchdayId);
  if (!gefunden || !matchdayId) return gameState;
  const { duell, runde } = gefunden;
  const ersetzt = new Set(entwuerfe.map((e) => `${e.teamId}|${e.matchdayId}`));
  const lineupDrafts = [...(gameState.seasonState.lineupDrafts ?? []).filter((e) => !ersetzt.has(`${e.teamId}|${e.matchdayId}`)), ...entwuerfe];
  // Schon eine Kopie dieses Spieltags: nichts doppelt anlegen.
  if (gameState.season.matchdayIds.includes(matchdayId)) {
    return entwuerfe.length === 0 ? gameState : { ...gameState, seasonState: { ...gameState.seasonState, lineupDrafts } };
  }
  const plan = gameState.seasonState.disciplineSchedule ?? [];
  // Der Slot der Disziplin aus dem Saisonplan; bei zwei Vorkommen das mit mehr Spielern.
  const slot = (disziplinId: string | undefined) =>
    plan
      .flatMap((e) => [e.discipline1, e.discipline2])
      .filter((s) => s != null && s.disciplineId === disziplinId)
      .sort((a, b) => (b?.playerCount ?? 0) - (a?.playerCount ?? 0))[0] ?? null;
  const [d1, d2] = playoffDisziplinenDerRunde(duell, runde);
  const index = gameState.season.matchdayIds.length + runde;
  // Die Entscheidung liegt NACH Spiel 1 und 2: beide Spieltage stehen in der Zeitleiste, sonst sperrt eine Verletzung aus Runde 1 nicht.
  const neueIds = runde === 2 ? [playoffSpieltagId(gameState.season.id, duell.nr, 1), matchdayId] : [matchdayId];
  return {
    ...gameState,
    season: { ...gameState.season, currentMatchday: index, matchdayIds: [...gameState.season.matchdayIds, ...neueIds] },
    matchdayState: { ...gameState.matchdayState, matchdayId, status: "planning" as GameState["matchdayState"]["status"] },
    seasonState: {
      ...gameState.seasonState,
      lineupDrafts,
      schedule: [
        ...(gameState.seasonState.schedule ?? []),
        { id: matchdayId, matchdayId, homeTeamId: duell.liga1TeamId, awayTeamId: duell.liga2TeamId, status: "scheduled" },
      ],
      disciplineSchedule: [
        ...plan,
        {
          seasonId: gameState.season.id,
          matchdayId,
          matchdayIndex: index,
          matchdayLabel: runde === 1 ? "Playoff · Spiel 1 und 2" : "Playoff · Entscheidungsspiel",
          discipline1: slot(d1),
          discipline2: slot(d2),
          sourceStatus: plan[0]?.sourceStatus ?? ("generated" as never),
          sourceNote: null,
        },
      ],
    },
  };
}
