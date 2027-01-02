/** Medaillenpunkte je Spieler in der laufenden Saison (Spieltagsplatz im ganzen Feld), Werte aus `medaillen-punkte.ts`. */
import type { GameState } from "@/lib/data/olyDataTypes";
import { leerePlaetze, spielerMedaillenPunkte, zaehleSpielerPlatz, type SpielerPlaetze } from "@/lib/foundation/medaillen-punkte";

export function saisonMedaillenPunkte(gameState: GameState): Map<string, number> {
  const ergebnisIds = new Set(
    (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.id),
  );
  const plaetze = new Map<string, SpielerPlaetze>();
  for (const e of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (!ergebnisIds.has(e.matchdayResultId) || !e.playerId || !e.rankInDiscipline) continue;
    let stand = plaetze.get(e.playerId);
    if (!stand) plaetze.set(e.playerId, (stand = leerePlaetze()));
    zaehleSpielerPlatz(stand, e.rankInDiscipline);
  }
  return new Map([...plaetze].map(([id, p]) => [id, spielerMedaillenPunkte(p)] as const));
}

/** Rangwert für „wer ist der Held“: Medaillenpunkte, bei Gleichstand die Saison-PP. 0 = noch nichts geleistet. */
export function ruhmRangwert(medaillenPunkte: number | undefined, ppSaison: number | null | undefined): number {
  return (medaillenPunkte ?? 0) * 100_000 + Math.max(0, ppSaison ?? 0);
}
