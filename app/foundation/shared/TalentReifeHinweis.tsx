"use client";

import type { GameState } from "@/lib/data/olyDataTypes";
import { talentReifeFuer } from "@/lib/scouting/talent-reife";
import "./talent-reife.css";

/** Der Chip „Fast ausgereift“ (`talent-reife.ts`); ohne Anlass nichts. */
export function TalentReifeHinweis(props: { gameState: GameState | null | undefined; teamId: string | null | undefined; playerId: string }) {
  const reife = talentReifeFuer(props.gameState, props.teamId, props.playerId);
  if (!reife) return null;
  return (
    <span className="talent-reife" title={reife.titel} data-testid="talent-reife">
      {reife.text}
    </span>
  );
}
