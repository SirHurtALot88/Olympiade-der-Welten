import { ZIEL_POOL_KATALOG, type ZielPoolKey } from "@/lib/board/ziel-pool";

/**
 * Was die Vorstandsziele am Saisonende fürs Vertrauen buchen (`boardConfidenceDelta`). Eine Wahrheit für die Vergabe
 * (`team-season-objectives-service`, `vorstand-ziele-erweitert`) und die Anzeige im Office („erfüllt +x, verfehlt −y“).
 * Hier stehen nur die Ziele, die eine feste Stufe haben; das Saisonziel („Erwartung übertreffen“) bucht nach Platz.
 */
export const ZIEL_VERTRAUEN = {
  "finance-salary-ratio": { erfuellt: 0.3, knapp: -0.15, verfehlt: -0.4 },
  "roster-form-color-cover": { erfuellt: 0.2, knapp: 0, verfehlt: -0.2 },
  "player-top20-repeat": { erfuellt: 0.55, knapp: -0.15, verfehlt: -0.5 },
  "player-top20-breakthrough": { erfuellt: 0.35, knapp: -0.15, verfehlt: -0.5 },
  "board-vertragslaufzeiten": { erfuellt: 0.3, knapp: 0, verfehlt: -0.4 },
} as const;

export type ZielMitFesterStufe = keyof typeof ZIEL_VERTRAUEN;

export function zielVertrauen(objectiveId: string): { erfuellt: number; knapp: number; verfehlt: number } | null {
  if (Object.prototype.hasOwnProperty.call(ZIEL_VERTRAUEN, objectiveId)) return ZIEL_VERTRAUEN[objectiveId as ZielMitFesterStufe];
  // VORSTAND_ZIEL_POOL: die neuen Ziele buchen nach dem Katalog.
  const pool = objectiveId.startsWith("pool-") ? ZIEL_POOL_KATALOG[objectiveId.slice(5) as ZielPoolKey] : undefined;
  return pool ? { erfuellt: pool.plus, knapp: 0, verfehlt: pool.minus } : null;
}

/** Saisonziel „Erwartung übertreffen“: 0,1 plus 0,12 je Platz besser als die Erwartung nach Kaderstärke. */
export function erwartungsVertrauen(erwarteterPlatz: number, platz: number): number {
  return Math.min(4, Math.max(-3, Math.round((0.1 + (erwarteterPlatz - platz) * 0.12) * 100) / 100));
}
