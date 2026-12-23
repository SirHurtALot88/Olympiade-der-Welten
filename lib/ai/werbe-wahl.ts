/**
 * DIE CASH CREATORS HOLEN SPIELER, DIE SICH VERMARKTEN LASSEN (22.12., Stempel `geldverleiher`, Chris: „extra Spieler zu holen, die hohe Marketing-Values haben,
 * die Fans geil finden“). Kein eigenes Mass: die Vermarktbarkeit ist die der Marketing-Seite (`marketabilityFuer`, Fan-Profil des Klubs eingerechnet).
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { GELDVERLEIHER, istGeldverleiher } from "@/lib/finance/geldverleiher";
import { marketabilityFuer } from "@/lib/marketing/marketing-kontext";
import { WERBE_STAR } from "@/lib/marketing/marketing-modell";

import type { OrganicPlayerView } from "./organic-squad/types";

/** Haengt den Vermarktungs-Zuschlag an die Kandidaten (-1 bis +1 mal Gewicht); fuer alle anderen Teams dieselbe Liste. */
export function mitWerbeBonus<T extends OrganicPlayerView>(gameState: GameState, teamId: string, kandidaten: T[], spielerJeId?: ReadonlyMap<string, Player>): T[] {
  if (!istGeldverleiher(gameState, teamId)) return kandidaten;
  const spieler = spielerJeId ?? new Map(gameState.players.map((p) => [p.id, p] as const));
  return kandidaten.map((view) => {
    const player = spieler.get(view.playerId);
    if (!player) return view;
    const wert = marketabilityFuer(gameState, teamId, player);
    const lage = Math.max(-1, Math.min(1, (wert - WERBE_STAR.marketabilityNeutral) / 30));
    return { ...view, werbeBonus: Math.round(lage * GELDVERLEIHER.werbeKaufWert * 10) / 10 };
  });
}
