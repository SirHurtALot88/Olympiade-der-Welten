// Nur serverseitig/Seed: haengt die Attributtabelle (oly-player-attributes.json, ~1,9 MB) an die Spieler.
// Bewusst NICHT in mediaAssets.ts: das wird von ~70 Client-Komponenten importiert, und die Tabelle
// gehoerte dadurch in jedes Browser-Paket (Messung 06.12., docs/design/bundle-groessen-06-12.md).
import type { GameState } from "@/lib/data/olyDataTypes";
import { attachTeamLogoPath } from "@/lib/data/mediaAssets";
import { attachPlayerPortraitPath } from "@/lib/data/playerPortraitMap";
import { hydratePlayersWithAttributeSheet } from "@/lib/data/playerAttributeSheetData";
import { repairImportedPlayerData } from "@/lib/data/playerImportRepairs";

export function hydrateGameStateMedia(gameState: GameState, options?: { wirtschaft?: "neu" | "gespeichert" }): GameState {
  return {
    ...gameState,
    teams: gameState.teams.map(attachTeamLogoPath),
    players: repairImportedPlayerData(hydratePlayersWithAttributeSheet(gameState.players), options).map(attachPlayerPortraitPath),
  };
}
