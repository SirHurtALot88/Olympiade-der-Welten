/**
 * Vorstandstyp (Antreiber, Kaufmann, Kassenwart) aus Finanzwert und Ambition des Vereins. Eine Quelle fuer Gespraech, Tisch und die Auswahl der
 * Vorstandsziele (`lib/board/ziel-pool.ts`); ohne weitere Importe, damit beide Seiten sie ohne Kreis lesen koennen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";

export type VorstandCharakterArt = "antreiber" | "kaufmann" | "kassenwart";

export function vorstandCharakterFuer(gameState: Pick<GameState, "teamIdentities">, teamId: string): { charakter: VorstandCharakterArt; sparneigung: number } {
  const identity = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const fin = typeof identity?.finances === "number" ? (identity.finances > 10 ? identity.finances / 10 : identity.finances) : 5;
  const amb = typeof identity?.ambition === "number" ? (identity.ambition > 10 ? identity.ambition / 10 : identity.ambition) : 5;
  const sparneigung = fin - Math.max(0, amb - 5);
  return { charakter: sparneigung < 3.5 ? "antreiber" : sparneigung < 7 ? "kaufmann" : "kassenwart", sparneigung: Math.round(sparneigung * 10) / 10 };
}
