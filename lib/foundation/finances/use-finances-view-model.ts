"use client";

/**
 * React-Hook zur Finanzseite. Die Rechnung selbst steht in `finances-view-model.ts` ohne "use client", weil sie auch vom Server gebraucht wird (Saisonkredit-Vorschau
 * in der Saisonkette, Waechter `tests/server-kette-ohne-client-module.test.ts`).
 */
import { useMemo } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildFinancesViewModel } from "@/lib/foundation/finances/finances-view-model";
import type { FinancesViewModel } from "@/lib/foundation/finances/finances-types";

export * from "@/lib/foundation/finances/finances-view-model";

/**
 * React hook wrapper around `buildFinancesViewModel`. Hosts should prefer
 * this over calling the builder directly so the model is memoized per
 * render the same way `useCreditsViewModel` is.
 */
export function useFinancesViewModel(gameState: GameState, teamId: string | null): FinancesViewModel {
  return useMemo(() => buildFinancesViewModel(gameState, teamId), [gameState, teamId]);
}
