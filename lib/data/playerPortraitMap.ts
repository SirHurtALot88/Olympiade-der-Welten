// NUR SERVER (API-Route, Spielstand-Hydrierung, Import-Dienste): volle Porträt-Karte
// mit den Dateipfaden. Der Browser importiert diese Datei nicht; er kennt über
// data/generated/player-portrait-ids.json nur, OB eine Spieler-Id eine Karte hat
// (lib/data/mediaAssets.ts). Liste neu erzeugen: npm run portraits:ids
import playerPortraitMap from "@/data/generated/player-portrait-map.json";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { Player } from "@/lib/data/olyDataTypes";
import { PLAYER_PORTRAIT_OVERRIDES } from "@/lib/data/playerPortraitOverrides";

const portraitPathByPlayerId: Record<string, string> = {
  ...(playerPortraitMap as Record<string, string>),
  ...PLAYER_PORTRAIT_OVERRIDES,
};

export function getPlayerPortraitPathById(playerId: string) {
  return portraitPathByPlayerId[playerId] ?? null;
}

export function attachPlayerPortraitPath(player: Player): Player {
  return {
    ...player,
    portraitPath: player.portraitPath ?? portraitPathByPlayerId[player.id] ?? null,
    portraitUrl: getPlayerPortraitBrowserUrl(player.id, player.portraitUrl, player.portraitPath ?? portraitPathByPlayerId[player.id] ?? null),
  };
}

export function countMappedPlayerPortraits() {
  return Object.keys(portraitPathByPlayerId).length;
}
