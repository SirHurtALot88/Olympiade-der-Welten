/**
 * MATRIX-STAND beim Anlegen (30.12., `lib/player-generator/matrix-stand.ts`): setzt den Stempel und zieht die gespeicherten
 * Eignungen der beiden getauschten Disziplinen nach (gespeicherter Wert plus Rang-Unterschied alt -> neu, wie bei der
 * Attribut-Verteilung). Nur beim Anlegen; Laden und Saisonwechsel schalten nie um.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildCoreStatsFromDisciplineRatings, buildLeagueDisciplineRatingsForPlayers } from "@/lib/player-formulas/discipline-rating-engine";
import { MATRIX_TAUSCH_JE_STAND, matrixStandNeuesSpiel } from "@/lib/player-generator/matrix-stand";

const runde = (x: number) => Math.round(x * 100) / 100;

export function stempleMatrixStandNeuesSpiel(gameState: GameState): GameState {
  const stand = matrixStandNeuesSpiel();
  if (gameState.seasonState.matrixStand || stand === "alt") return gameState;
  const alt = buildLeagueDisciplineRatingsForPlayers(gameState.players, "alt");
  const neu = buildLeagueDisciplineRatingsForPlayers(gameState.players, stand);
  const players = gameState.players.map((p) => {
    const vorher = alt.get(p.id);
    const nachher = neu.get(p.id);
    if (!vorher || !nachher || !p.disciplineRatings) return p;
    const disciplineRatings = { ...p.disciplineRatings };
    for (const id of Object.keys(MATRIX_TAUSCH_JE_STAND[stand])) {
      const wert = disciplineRatings[id];
      if (wert == null) continue;
      disciplineRatings[id] = runde(Math.min(100, Math.max(0, wert + (nachher[id] ?? 0) - (vorher[id] ?? 0))));
    }
    const kernAlt = buildCoreStatsFromDisciplineRatings(p.disciplineRatings, p.coreStats);
    const kernNeu = buildCoreStatsFromDisciplineRatings(disciplineRatings, p.coreStats);
    const coreStats = { ...p.coreStats };
    for (const k of Object.keys(coreStats) as Array<keyof typeof coreStats>) coreStats[k] = runde((coreStats[k] ?? 0) + (kernNeu[k] ?? 0) - (kernAlt[k] ?? 0));
    return { ...p, disciplineRatings, coreStats };
  });
  return { ...gameState, players, seasonState: { ...gameState.seasonState, matrixStand: stand } };
}
