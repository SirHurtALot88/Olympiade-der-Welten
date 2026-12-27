import type { GameState } from "@/lib/data/olyDataTypes";
import { listGmIdsMitPortraet, getGmAussehen, gmPortraetPfad } from "@/lib/foundation/gm-aussehen";

/** Zuerst das Bild aus dem Mockup, dann ihm aehnliche; wer in diesem Spielstand als GM einen Klub fuehrt, scheidet aus. */
export function assistentinPortrait(gameState: GameState): string | null {
  const vergeben = new Set(Object.values(gameState.seasonState.teamGeneralManagers ?? {}).map((a) => a.gmId));
  const wahl = [
    "gm-culture-keeper-09",
    "gm-systems-tinkerer-05",
    "gm-culture-keeper-03",
    "gm-depth-spammer-07",
    ...listGmIdsMitPortraet().filter((id) => getGmAussehen(id)?.geschlecht === "w"),
  ];
  return gmPortraetPfad(wahl.find((id) => !vergeben.has(id)) ?? wahl[0]);
}
