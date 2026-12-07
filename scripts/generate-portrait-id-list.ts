import { readFileSync } from "node:fs";

import { PORTRAIT_ID_LIST_PATH, PORTRAIT_MAP_PATH, portraitIdListFromMap, writePortraitIdList } from "@/lib/player-import/portrait-id-list";

// Erzeugt data/generated/player-portrait-ids.json (sortierte Id-Liste, ohne Pfade) aus der
// vollen Karte data/generated/player-portrait-map.json. Der Browser lädt nur die Liste
// (lib/data/mediaAssets.ts), der Server die volle Karte (lib/data/playerPortraitMap.ts).
//
// Nach jeder Änderung an player-portrait-map.json laufen lassen:
//   npm run portraits:ids

const portraitMap = JSON.parse(readFileSync(PORTRAIT_MAP_PATH, "utf8")) as Record<string, string>;
writePortraitIdList(portraitMap);
console.log(`${portraitIdListFromMap(portraitMap).length} Porträt-Ids -> ${PORTRAIT_ID_LIST_PATH}`);
