import { writeFileSync } from "node:fs";
import path from "node:path";

// Id-Liste für den Browser: dieselben Spieler-Ids wie in player-portrait-map.json, sortiert,
// ohne Pfade. Wird von scripts/generate-portrait-id-list.ts und vom Charakter-Import geschrieben.
export const PORTRAIT_MAP_PATH = path.resolve(process.cwd(), "data/generated/player-portrait-map.json");
export const PORTRAIT_ID_LIST_PATH = path.resolve(process.cwd(), "data/generated/player-portrait-ids.json");

export function portraitIdListFromMap(portraitMap: Record<string, string>): string[] {
  return Object.keys(portraitMap).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export function portraitIdListJson(portraitMap: Record<string, string>): string {
  return `${JSON.stringify(portraitIdListFromMap(portraitMap))}\n`;
}

export function writePortraitIdList(portraitMap: Record<string, string>, outPath = PORTRAIT_ID_LIST_PATH) {
  writeFileSync(outPath, portraitIdListJson(portraitMap), "utf8");
}
